namespace NhaTre.Application.Interfaces;

public enum OtpSendDecision
{
    Allowed,
    IpLimitExceeded,
    EmailLimitExceeded
}

// OtpSendPolicy của D54: 1 lần/phút và 5 lần/giờ mỗi địa chỉ, 20 lần/giờ mỗi IP. Không dùng [EnableRateLimiting] như
// LoginPolicy được vì phải đếm theo email trong body hoặc email đã lưu, middleware chạy trước khi biết giá trị đó
public interface IOtpSendLimiter
{
    // Gọi trước khi gửi và trước khi tra tài khoản, để email không tồn tại cũng bị đếm. Đổi email thì truyền cả hai địa chỉ
    OtpSendDecision TryAcquire(string? ipAddress, params string[] normalizedEmails);
}
