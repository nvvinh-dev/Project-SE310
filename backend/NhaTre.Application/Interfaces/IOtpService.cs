using NhaTre.Domain.Entities;

namespace NhaTre.Application.Interfaces;

public enum OtpCheck
{
    Valid,
    WrongCode, // sai mã: tính một lần thử (D54)
    Rejected   // không có yêu cầu, sai mục đích, đã hết hạn hoặc địa chỉ đã đổi: không tính lần thử
}

// Sinh và kiểm mã OTP. Không đọc hay ghi database
public interface IOtpService
{
    // Null khi máy chưa cấu hình Otp:HmacKey. newEmail chỉ truyền khi đổi email: sinh thêm mã thứ hai cho địa chỉ đó
    IssuedOtp? Issue(string purpose, Guid userId, string email, string? newEmail = null);

    // user phải là bản đọc sau khi đã khóa dòng, trong cùng transaction với câu UPDATE tiêu thụ mã
    OtpCheck Check(User user, string purpose, string code, string? newEmailCode = null);
}

// Mã thô chỉ tồn tại ở đây, từ lúc sinh tới lúc soạn thư. Là class chứ không phải record: record tự sinh ToString()
// in ra mọi trường, lỡ đưa vào log là lộ mã
public sealed class IssuedOtp
{
    public required OtpChallenge Challenge { get; init; }
    public required string Code { get; init; }
    public string? NewEmailCode { get; init; }
}
