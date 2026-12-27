using NhaTre.Application.DTOs.Auth;

namespace NhaTre.Application.Interfaces;

public interface IAccountSelfService
{
    Task<SelfServiceOutcome> ActivateAsync(SetPasswordWithOtpRequest request);
    Task<SelfServiceOutcome> ResetPasswordAsync(SetPasswordWithOtpRequest request);

    // Chỉ kiểm hạn mức rồi xếp hàng. Success không có nghĩa là đã gửi thư
    SelfServiceOutcome RequestPasswordReset(ForgotPasswordRequest request);

    // Phần chạy nền của RequestPasswordReset
    Task SendPasswordResetCodeAsync(string normalizedEmail);

    Task<SelfServiceOutcome> ChangePasswordAsync(Guid userId, ChangePasswordRequest request);
    Task<SelfServiceOutcome> RequestEmailChangeAsync(Guid userId, EmailChangeRequest request);
    Task<SelfServiceOutcome> ConfirmEmailChangeAsync(Guid userId, ConfirmEmailChangeRequest request);
}
