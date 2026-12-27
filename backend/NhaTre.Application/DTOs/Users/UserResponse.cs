namespace NhaTre.Application.DTOs.Users;

// D45: chỉ họ tên, email, vai trò, trạng thái — không bao giờ có mật khẩu, hash, token_version hay dữ liệu OTP.
// PendingActivation không phụ thuộc IsActive: tài khoản chờ kích hoạt bị khóa có IsActive = false và
// PendingActivation = true, mở lại thì vẫn phải kích hoạt (D20)
public record UserResponse(
    Guid Id,
    string FullName,
    string Email,
    string Role,
    bool IsActive,
    bool SelfManaged,
    bool PendingActivation);
