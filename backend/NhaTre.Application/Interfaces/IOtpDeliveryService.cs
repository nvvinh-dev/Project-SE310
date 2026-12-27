using NhaTre.Domain.Entities;

namespace NhaTre.Application.Interfaces;

public enum OtpDeliveryResult
{
    Sent,
    NotEligible, // tài khoản vừa đổi trạng thái, không còn nhận được mã của mục đích này
    NotSent      // chưa cấu hình hoặc SMTP lỗi; tài khoản giữ nguyên, người dùng yêu cầu gửi lại
}

public interface IOtpDeliveryService
{
    // Sinh mã, lưu thay mã cũ rồi gửi thư. Caller phải qua IOtpSendLimiter trước. newEmail chỉ truyền khi đổi email:
    // gửi hai mã riêng tới hai địa chỉ
    Task<OtpDeliveryResult> SendAsync(User user, string purpose, string? newEmail = null);
}
