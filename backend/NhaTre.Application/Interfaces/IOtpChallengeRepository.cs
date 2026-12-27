using NhaTre.Domain.Entities;

namespace NhaTre.Application.Interfaces;

public interface IOtpChallengeRepository
{
    // Thay hẳn yêu cầu đang chờ, nên mã gửi trước đó hết dùng được. false khi tài khoản không còn đủ điều kiện nhận mã
    // của mục đích này lúc UPDATE chạy (vừa bị khóa, vừa kích hoạt xong, vừa đổi email)
    Task<bool> SaveAsync(Guid userId, OtpChallenge challenge);

    // Kích hoạt hoặc khôi phục: kiểm mã, tiêu thụ mã và đặt mật khẩu trong cùng transaction (D20). Trả id tài khoản khi
    // thành công; null khi email lạ, tài khoản không đủ điều kiện hoặc mã không dùng được
    Task<Guid?> SetPasswordAsync(string normalizedEmail, string purpose, string code, string passwordHash);

    // Đổi sang địa chỉ đã lưu trong yêu cầu, không nhận địa chỉ từ client
    Task<EmailChangeResult> ChangeEmailAsync(Guid userId, string oldEmailCode, string newEmailCode);
}

public enum EmailChangeResult
{
    Success,
    InvalidCode,
    EmailTaken // tài khoản khác vừa dùng địa chỉ mới
}
