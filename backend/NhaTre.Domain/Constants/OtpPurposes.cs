namespace NhaTre.Domain.Constants;

/// Mục đích của mã OTP (D20). Mã của mục đích này không dùng được cho mục đích khác: giá trị nằm trong cả
/// users.otp_challenge lẫn dữ liệu được ký HMAC.
/// KHÔNG gõ chuỗi tay ở Service hay Controller — luôn dùng hằng số ở đây.
public static class OtpPurposes
{
    public const string Activation = "activation";        // kích hoạt theo lời mời của Admin
    public const string PasswordReset = "password_reset"; // khôi phục mật khẩu
    public const string EmailChange = "email_change";     // đổi email, hai mã cho hai địa chỉ
}
