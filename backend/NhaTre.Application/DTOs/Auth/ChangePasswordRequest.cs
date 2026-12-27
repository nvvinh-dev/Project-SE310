namespace NhaTre.Application.DTOs.Auth;

// Tài khoản lấy từ claim sub, không nhận userId từ client (D44)
public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
