namespace NhaTre.Domain.Constants;

/// Giá trị cột security_events.detail của các sự kiện có detail cố định (D50).
/// role_changed không có hằng số ở đây: detail là tên vai trò mới, lấy từ Roles (ví dụ Roles.Admin).
/// Sự kiện khác không có trong danh sách này thì để detail rỗng.
/// KHÔNG gõ chuỗi tay ở Service hay Controller — luôn dùng hằng số ở đây hoặc ở Roles.
public static class SecurityEventDetails
{
    public const string Linked = "linked";           // guardian_link_changed: tạo liên kết phụ huynh–trẻ
    public const string Unlinked = "unlinked";       // guardian_link_changed: gỡ liên kết
    // account_activation_changed: Admin mở lại tài khoản; self_service_completed: chủ tài khoản kích hoạt
    public const string Activated = "activated";
    public const string Deactivated = "deactivated"; // account_activation_changed: vô hiệu hóa tài khoản
    public const string PasswordReset = "password_reset";     // self_service_completed: khôi phục bằng OTP
    public const string PasswordChanged = "password_changed"; // self_service_completed: đổi khi đang đăng nhập
    public const string EmailChanged = "email_changed";       // self_service_completed: đổi email bằng hai mã
    public const string BankAuto = "bank_auto";      // invoice_marked_paid: webhook ngân hàng tự đối soát (D21 mục 2)
    public const string BankMatched = "bank_matched"; // invoice_marked_paid: Kế toán gán giao dịch chưa khớp (D21 mục 3)
}
