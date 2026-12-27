namespace NhaTre.Application.DTOs.Auth;

// Không nhận lại địa chỉ mới: đổi sang đúng địa chỉ đã lưu cùng yêu cầu gửi mã (D20)
public record ConfirmEmailChangeRequest(string OldEmailOtp, string NewEmailOtp);
