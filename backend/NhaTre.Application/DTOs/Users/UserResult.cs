namespace NhaTre.Application.DTOs.Users;

// Thao tác trên tài khoản có nhiều kiểu thất bại (404, 409 vì nhiều lý do), nên Service trả
// kết quả kèm lý do để Controller chọn status code và message
public enum UserOutcome
{
    Success,
    UserNotFound,
    EmailTaken,
    SelfDeactivation,
    LastActiveAdmin,
    AlreadyInactive,
    AlreadyActive,
    SelfRoleChange,
    LastActiveAdminDemotion,
    AlreadyHasRole,
    PendingActivation,   // đổi vai trò khi đang chờ kích hoạt
    SelfManagedEmail,    // Admin đổi email của tài khoản tự quản
    SelfManagedPassword  // Admin đặt lại mật khẩu của tài khoản tự quản
}

public record UserResult(UserOutcome Outcome, UserResponse? User = null);
