namespace NhaTre.Application.DTOs.Auth;

// Dùng chung cho kích hoạt và khôi phục (FR-AUTH-04). Otp là chuỗi, không phải số, để giữ các số 0 đầu
public record SetPasswordWithOtpRequest(string Email, string Otp, string NewPassword);
