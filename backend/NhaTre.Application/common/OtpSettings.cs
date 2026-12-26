namespace NhaTre.Application.Common;

// D20: khóa HMAC của mã OTP, đọc từ Otp:HmacKey (user-secrets) và kiểm độ dài lúc khởi động ở Program.cs.
// Null khi máy chưa đặt khóa: ứng dụng vẫn chạy, chỉ các thao tác cần OTP báo không gửi được thư
public sealed record OtpSettings(byte[]? HmacKey);
