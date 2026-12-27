using NhaTre.Application.DTOs.Users;
using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;
using NhaTre.Domain.Entities;

namespace NhaTre.Application.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ISecurityEventService _securityEventService;
    private readonly IOtpDeliveryService _otpDeliveryService;
    private readonly IOtpSendLimiter _otpSendLimiter;
    private readonly IRequestContext _requestContext;

    public UserService(
        IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        ISecurityEventService securityEventService,
        IOtpDeliveryService otpDeliveryService,
        IOtpSendLimiter otpSendLimiter,
        IRequestContext requestContext)
    {
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _securityEventService = securityEventService;
        _otpDeliveryService = otpDeliveryService;
        _otpSendLimiter = otpSendLimiter;
        _requestContext = requestContext;
    }

    public async Task<IReadOnlyList<UserResponse>> GetUsersAsync()
    {
        var users = await _userRepository.GetAllAsync();
        return users.Select(ToResponse).ToList();
    }

    public async Task<UserResponse?> GetUserByIdAsync(Guid id)
    {
        var user = await _userRepository.FindByIdAsync(id);
        return user is null ? null : ToResponse(user);
    }

    public async Task<UserResult> CreateUserAsync(CreateUserRequest request)
    {
        var email = NormalizeEmail(request.Email);

        if (await _userRepository.IsEmailTakenAsync(email))
            return new UserResult(UserOutcome.EmailTaken);

        // D20: Phụ huynh tạo ở trạng thái chờ, không có mật khẩu. Nhân sự: hash ngay khi nhận, không lưu bản thô
        var selfManaged = request.Role == Roles.Parent;

        // D54: xét hạn mức trước khi ghi, để 429 nghĩa là chưa có gì thay đổi
        if (selfManaged && !CanSendInvitation(email))
            return new UserResult(UserOutcome.InvitationLimitExceeded);

        var user = new User
        {
            Id = Guid.NewGuid(),
            RoleId = Roles.ToRoleId(request.Role),
            FullName = request.FullName.Trim(),
            LoginIdentifier = email,
            CredentialReference = selfManaged ? null : _passwordHasher.Hash(request.Password!),
            IsActive = true,
            SelfManaged = selfManaged,
            CreatedAt = DateTime.UtcNow
        };

        if (!await _userRepository.AddAsync(user))
            return new UserResult(UserOutcome.EmailTaken);

        // Gửi lỗi thì vẫn giữ tài khoản chờ: xóa đi là mất dữ liệu Admin vừa nhập, còn gửi lại thì lúc nào cũng được
        var invitationFailed = selfManaged && !await SendInvitationAsync(user);

        return new UserResult(UserOutcome.Success, ToResponse(user), invitationFailed);
    }

    public async Task<UserResult> UpdateUserAsync(Guid id, UpdateUserRequest request)
    {
        var user = await _userRepository.FindByIdAsync(id);

        if (user is null)
            return new UserResult(UserOutcome.UserNotFound);

        var fullName = request.FullName.Trim();
        var email = NormalizeEmail(request.Email);

        // D20: Admin không đổi email thay chủ tài khoản tự quản, kể cả sau khi đổi vai trò. Gửi lại đúng email
        // đang lưu thì được: đó là cách form sửa họ tên gửi lên
        if (user.SelfManaged && email != user.LoginIdentifier)
            return new UserResult(UserOutcome.SelfManagedEmail);

        if (await _userRepository.IsEmailTakenAsync(email, exceptUserId: id))
            return new UserResult(UserOutcome.EmailTaken);

        var outcome = await _userRepository.UpdateProfileAsync(id, fullName, email);
        if (outcome != UserOutcome.Success)
            return new UserResult(outcome);

        return new UserResult(UserOutcome.Success, ToResponse(user) with { FullName = fullName, Email = email });
    }

    public async Task<UserResult> DeactivateUserAsync(Guid id, Guid actorUserId)
    {
        // BR-USER-05: Admin không vô hiệu hóa chính mình. Không phụ thuộc dữ liệu nên xét trước khi đọc DB
        if (id == actorUserId)
            return new UserResult(UserOutcome.SelfDeactivation);

        var user = await _userRepository.FindByIdAsync(id);

        if (user is null)
            return new UserResult(UserOutcome.UserNotFound);

        // Đã vô hiệu hóa hay là Admin đang hoạt động cuối cùng do repository xét khi đã khóa các Admin,
        // không xét trên bản vừa đọc ở trên
        var outcome = await _userRepository.DeactivateAsync(id);

        if (outcome != UserOutcome.Success)
            return new UserResult(outcome);

        // D50: ghi sau khi repository đã commit — gọi trong transaction đang khóa các Admin sẽ treo request
        await _securityEventService.RecordAsync(
            SecurityEventTypes.AccountActivationChanged,
            actorUserId: actorUserId,
            targetUserId: id,
            detail: SecurityEventDetails.Deactivated);

        return new UserResult(UserOutcome.Success, ToResponse(user) with { IsActive = false });
    }

    // Chỉ gỡ khóa. Tài khoản đang chờ kích hoạt thì mở lại vẫn chờ (D20)
    public async Task<UserResult> ActivateUserAsync(Guid id, Guid actorUserId)
    {
        var user = await _userRepository.FindByIdAsync(id);

        if (user is null)
            return new UserResult(UserOutcome.UserNotFound);

        if (user.IsActive)
            return new UserResult(UserOutcome.AlreadyActive);

        // UPDATE chỉ khớp khi tài khoản còn bị vô hiệu hóa: request khác mở lại trước thì không dòng nào khớp
        if (!await _userRepository.ActivateAsync(id))
            return new UserResult(UserOutcome.AlreadyActive);

        await _securityEventService.RecordAsync(
            SecurityEventTypes.AccountActivationChanged,
            actorUserId: actorUserId,
            targetUserId: id,
            detail: SecurityEventDetails.Activated);

        return new UserResult(UserOutcome.Success, ToResponse(user) with { IsActive = true });
    }

    // Chỉ cho nhân sự chưa tự quản (D20). Đặt lại được cả tài khoản đang bị vô hiệu hóa; trạng thái giữ nguyên
    public async Task<UserResult> ResetPasswordAsync(Guid id, ResetPasswordRequest request, Guid actorUserId)
    {
        var user = await _userRepository.FindByIdAsync(id);

        if (user is null)
            return new UserResult(UserOutcome.UserNotFound);

        // UPDATE cũng xét self_managed: tài khoản vừa chuyển sang Phụ huynh giữa lúc đọc và lúc ghi thì không
        // dòng nào khớp
        if (user.SelfManaged
            || !await _userRepository.ResetPasswordAsync(id, _passwordHasher.Hash(request.NewPassword)))
            return new UserResult(UserOutcome.SelfManagedPassword);

        // D50: sự kiện này không có detail; không bao giờ ghi mật khẩu hay hash
        await _securityEventService.RecordAsync(
            SecurityEventTypes.PasswordResetByAdmin,
            actorUserId: actorUserId,
            targetUserId: id);

        return new UserResult(UserOutcome.Success, ToResponse(user));
    }

    // Đổi được cả tài khoản đang bị vô hiệu hóa; trạng thái giữ nguyên
    public async Task<UserResult> ChangeRoleAsync(Guid id, ChangeRoleRequest request, Guid actorUserId)
    {
        // BR-USER-05: Admin không đổi vai trò của chính mình. Không phụ thuộc dữ liệu nên xét trước khi đọc DB
        if (id == actorUserId)
            return new UserResult(UserOutcome.SelfRoleChange);

        var user = await _userRepository.FindByIdAsync(id);

        if (user is null)
            return new UserResult(UserOutcome.UserNotFound);

        var newRoleId = Roles.ToRoleId(request.Role);

        // D20: sang Phụ huynh lần đầu thì mời kích hoạt. Tài khoản đang bị vô hiệu hóa thì chưa mời, Admin mở lại rồi gửi
        // sau. D54: xét hạn mức trước khi ghi như lúc tạo tài khoản
        var willInvite = user.IsActive && UserAccountRules.MustActivateAfterRoleChange(user.SelfManaged, newRoleId);
        if (willInvite && !CanSendInvitation(user.LoginIdentifier))
            return new UserResult(UserOutcome.InvitationLimitExceeded);

        // Trùng vai trò, đang chờ kích hoạt hay là Admin đang hoạt động cuối cùng do repository xét khi đã khóa
        // các Admin
        var outcome = await _userRepository.ChangeRoleAsync(id, newRoleId);

        if (outcome != UserOutcome.Success)
            return new UserResult(outcome);

        // D50: ghi sau khi repository đã commit, như vô hiệu hóa. detail là vai trò mới (hằng số Roles,
        // validator đã chặn giá trị khác): users chỉ giữ vai trò hiện tại, nên đây là chỗ duy nhất tra
        // được ai đã đổi vai trò của tài khoản, kể cả nâng lên Admin
        await _securityEventService.RecordAsync(
            SecurityEventTypes.RoleChanged,
            actorUserId: actorUserId,
            targetUserId: id,
            detail: request.Role);

        // Đọc lại thay vì sửa bản cũ: chuyển sang Phụ huynh lần đầu còn đổi cả chế độ tự quản và trạng thái chờ
        var updated = (await _userRepository.FindByIdAsync(id))!;
        var invitationSent = willInvite && await SendInvitationAsync(updated);

        return new UserResult(
            UserOutcome.Success,
            ToResponse(updated),
            InvitationFailed: updated.PendingActivation && updated.IsActive && !invitationSent);
    }

    // Chỉ gửi tới email đã lưu (D20). Mã cũ hết dùng được ngay khi mã mới được lưu
    public async Task<UserResult> ResendInvitationAsync(Guid id)
    {
        var user = await _userRepository.FindByIdAsync(id);

        if (user is null)
            return new UserResult(UserOutcome.UserNotFound);

        if (!user.PendingActivation)
            return new UserResult(UserOutcome.NotPendingActivation);

        if (!user.IsActive)
            return new UserResult(UserOutcome.InvitationWhileInactive);

        if (!CanSendInvitation(user.LoginIdentifier))
            return new UserResult(UserOutcome.InvitationLimitExceeded);

        return await _otpDeliveryService.SendAsync(user, OtpPurposes.Activation) switch
        {
            OtpDeliveryResult.Sent => new UserResult(UserOutcome.Success, ToResponse(user)),
            // Vừa kích hoạt xong hoặc vừa bị khóa giữa lúc đọc và lúc lưu mã
            OtpDeliveryResult.NotEligible => new UserResult(UserOutcome.NotPendingActivation),
            _ => new UserResult(UserOutcome.InvitationNotSent)
        };
    }

    private bool CanSendInvitation(string normalizedEmail)
        => _otpSendLimiter.TryAcquire(_requestContext.IpAddress, normalizedEmail) == OtpSendDecision.Allowed;

    private async Task<bool> SendInvitationAsync(User user)
        => await _otpDeliveryService.SendAsync(user, OtpPurposes.Activation) == OtpDeliveryResult.Sent;

    // D20: email là login_identifier, chuẩn hóa trước khi lưu và trước khi so trùng
    private static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private static UserResponse ToResponse(User user)
        => new(
            user.Id,
            user.FullName,
            user.LoginIdentifier,
            Roles.FromRoleId(user.RoleId),
            user.IsActive,
            user.SelfManaged,
            user.PendingActivation);
}
