namespace NhaTre.Domain.Entities;

// Một yêu cầu OTP đang chờ xác nhận, lưu ở users.otp_challenge dạng jsonb (D20). Mỗi tài khoản chỉ có một:
// gửi lại hay yêu cầu mục đích khác thì thay hẳn cái cũ. Không chứa mã thô, chỉ có HMAC.
// Là record bất biến: đổi số lần thử là gán bản mới (with), EF so theo giá trị nên nhận ra thay đổi.
public sealed record OtpChallenge(
    string Purpose,
    string Nonce,
    string Email,
    string CodeHmac,
    DateTime ExpiresAtUtc,
    int AttemptsLeft,
    string? NewEmail = null,       // chỉ có khi đổi email
    string? NewEmailCodeHmac = null);
