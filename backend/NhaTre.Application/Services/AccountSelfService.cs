using NhaTre.Application.DTOs.Auth;
using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;
using NhaTre.Domain.Entities;

namespace NhaTre.Application.Services;

// Chủ tài khoản tự quản mật khẩu và email (FR-AUTH-04, D20). Không thao tác nào ở đây cấp JWT
public class AccountSelfService : IAccountSelfService
{
    private readonly IAuthRepository _authRepository;
    private readonly IUserRepository _userRepository;
    private readonly IOtpChallengeRepository _otpChallengeRepository;
    private readonly IOtpDeliveryService _otpDeliveryService;
    private readonly IOtpSendLimiter _otpSendLimiter;
    private readonly IPasswordResetQueue _passwordResetQueue;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ISecurityEventService _securityEventService;
    private readonly IRequestContext _requestContext;

    public AccountSelfService(
        IAuthRepository authRepository,
        IUserRepository userRepository,
        IOtpChallengeRepository otpChallengeRepository,
        IOtpDeliveryService otpDeliveryService,
        IOtpSendLimiter otpSendLimiter,
        IPasswordResetQueue passwordResetQueue,
        IPasswordHasher passwordHasher,
        ISecurityEventService securityEventService,
        IRequestContext requestContext)
    {
        _authRepository = authRepository;
        _userRepository = userRepository;
        _otpChallengeRepository = otpChallengeRepository;
        _otpDeliveryService = otpDeliveryService;
        _otpSendLimiter = otpSendLimiter;
        _passwordResetQueue = passwordResetQueue;
        _passwordHasher = passwordHasher;
        _securityEventService = securityEventService;
        _requestContext = requestContext;
    }

    public Task<SelfServiceOutcome> ActivateAsync(SetPasswordWithOtpRequest request)
        => SetPasswordWithOtpAsync(request, OtpPurposes.Activation, SecurityEventDetails.Activated);

    public Task<SelfServiceOutcome> ResetPasswordAsync(SetPasswordWithOtpRequest request)
        => SetPasswordWithOtpAsync(request, OtpPurposes.PasswordReset, SecurityEventDetails.PasswordReset);

    public SelfServiceOutcome RequestPasswordReset(ForgotPasswordRequest request)
    {
        var email = NormalizeEmail(request.Email);

        switch (_otpSendLimiter.TryAcquire(_requestContext.IpAddress, email))
        {
            case OtpSendDecision.IpLimitExceeded:
                return SelfServiceOutcome.SendLimitExceeded;

            // Vẫn báo thành công: email hết lượt có thể vì vừa được mời hoặc vừa khôi phục, báo 429 là tiết lộ trạng thái
            case OtpSendDecision.EmailLimitExceeded:
                return SelfServiceOutcome.Success;

            default:
                _passwordResetQueue.TryEnqueue(email);
                return SelfServiceOutcome.Success;
        }
    }

    // Tài khoản bị khóa, chờ kích hoạt hoặc do Admin quản lý mật khẩu bị loại ở câu UPDATE lưu mã, không có thư nào được gửi
    public async Task SendPasswordResetCodeAsync(string normalizedEmail)
    {
        var user = await _authRepository.FindByLoginIdentifierAsync(normalizedEmail);

        if (user is not null)
            await _otpDeliveryService.SendAsync(user, OtpPurposes.PasswordReset);
    }

    public async Task<SelfServiceOutcome> ChangePasswordAsync(Guid userId, ChangePasswordRequest request)
    {
        var user = await _authRepository.FindByIdAsync(userId);

        var refusal = CheckOwner(user, request.CurrentPassword);
        if (refusal is not null)
            return refusal.Value;

        // UPDATE chỉ khớp khi hash còn đúng là hash vừa kiểm: mật khẩu vừa bị đổi ở nơi khác thì mật khẩu hiện tại gửi lên
        // không còn đúng nữa
        if (!await _authRepository.ChangePasswordAsync(
                userId, user!.CredentialReference!, _passwordHasher.Hash(request.NewPassword)))
            return SelfServiceOutcome.WrongPassword;

        await RecordCompletedAsync(userId, SecurityEventDetails.PasswordChanged);
        return SelfServiceOutcome.Success;
    }

    public async Task<SelfServiceOutcome> RequestEmailChangeAsync(Guid userId, EmailChangeRequest request)
    {
        var user = await _authRepository.FindByIdAsync(userId);

        var refusal = CheckOwner(user, request.CurrentPassword);
        if (refusal is not null)
            return refusal.Value;

        var newEmail = NormalizeEmail(request.NewEmail);

        if (newEmail == user!.LoginIdentifier)
            return SelfServiceOutcome.SameEmail;

        if (await _userRepository.IsEmailTakenAsync(newEmail))
            return SelfServiceOutcome.EmailTaken;

        if (_otpSendLimiter.TryAcquire(_requestContext.IpAddress, user.LoginIdentifier, newEmail) != OtpSendDecision.Allowed)
            return SelfServiceOutcome.SendLimitExceeded;

        return await _otpDeliveryService.SendAsync(user, OtpPurposes.EmailChange, newEmail) switch
        {
            OtpDeliveryResult.Sent => SelfServiceOutcome.Success,
            OtpDeliveryResult.NotEligible => SelfServiceOutcome.AccountChanged,
            _ => SelfServiceOutcome.EmailNotSent
        };
    }

    public async Task<SelfServiceOutcome> ConfirmEmailChangeAsync(Guid userId, ConfirmEmailChangeRequest request)
    {
        var user = await _authRepository.FindByIdAsync(userId);

        if (user is null || !user.SelfManaged)
            return SelfServiceOutcome.NotSelfManaged;

        var result = await _otpChallengeRepository.ChangeEmailAsync(userId, request.OldEmailOtp, request.NewEmailOtp);

        if (result != EmailChangeResult.Success)
            return result == EmailChangeResult.EmailTaken ? SelfServiceOutcome.EmailTaken : SelfServiceOutcome.InvalidCode;

        await RecordCompletedAsync(userId, SecurityEventDetails.EmailChanged);
        return SelfServiceOutcome.Success;
    }

    private async Task<SelfServiceOutcome> SetPasswordWithOtpAsync(
        SetPasswordWithOtpRequest request, string purpose, string eventDetail)
    {
        // Hash trước khi tra tài khoản: hash tốn thời gian nhất, chỉ làm khi email tồn tại thì thời gian trả lời cho biết
        // email nào có tài khoản
        var passwordHash = _passwordHasher.Hash(request.NewPassword);

        var userId = await _otpChallengeRepository.SetPasswordAsync(
            NormalizeEmail(request.Email), purpose, request.Otp, passwordHash);

        if (userId is null)
            return SelfServiceOutcome.InvalidCode;

        await RecordCompletedAsync(userId.Value, eventDetail);
        return SelfServiceOutcome.Success;
    }

    // Quyền tự quản đi theo tài khoản chứ không theo vai trò (D20), nên xét ở đây thay vì ở [Authorize(Roles)]
    private SelfServiceOutcome? CheckOwner(User? user, string currentPassword)
    {
        if (user is null || !user.SelfManaged)
            return SelfServiceOutcome.NotSelfManaged;

        if (user.CredentialReference is null || !_passwordHasher.Verify(user.CredentialReference, currentPassword))
            return SelfServiceOutcome.WrongPassword;

        return null;
    }

    // D50: chủ tài khoản ở cả hai cột, ghi sau khi repository đã commit. Không kèm email cũ hay mới
    private Task RecordCompletedAsync(Guid userId, string detail)
        => _securityEventService.RecordAsync(
            SecurityEventTypes.SelfServiceCompleted,
            actorUserId: userId,
            targetUserId: userId,
            detail: detail);

    private static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();
}
