namespace NhaTre.Application.DTOs.Users;

// Admin đặt lại mật khẩu cho nhân sự chưa tự quản; tài khoản tự quản khôi phục bằng OTP (D20)
public record ResetPasswordRequest(string NewPassword);
