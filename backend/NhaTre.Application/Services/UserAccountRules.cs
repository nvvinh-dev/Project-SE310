using NhaTre.Application.DTOs.Users;
using NhaTre.Domain.Constants;

namespace NhaTre.Application.Services;

// Quy tắc vòng đời tài khoản (D39 mục 7). UserRepository gọi hàm này với dữ liệu đọc được sau khi
// đã khóa các Admin đang hoạt động, nên quy tắc được xét trong cùng transaction với câu UPDATE
public static class UserAccountRules
{
    private static readonly short AdminRoleId = Roles.ToRoleId(Roles.Admin);
    private static readonly short ParentRoleId = Roles.ToRoleId(Roles.Parent);

    // activeAdminCount tính cả tài khoản đích nếu đó là Admin đang hoạt động
    public static UserOutcome CheckDeactivation(short roleId, bool isActive, int activeAdminCount)
    {
        if (!isActive)
            return UserOutcome.AlreadyInactive;

        if (roleId == AdminRoleId && activeAdminCount <= 1)
            return UserOutcome.LastActiveAdmin;

        return UserOutcome.Success;
    }

    // Đổi sang vai trò đang có là thao tác lặp → 409, không tăng token_version (giống vô hiệu hóa hai lần).
    // Chỉ Admin đang hoạt động mới được tính khi hạ vai trò; hạ một Admin đã bị vô hiệu hóa không làm giảm
    // số Admin đang hoạt động. activeAdminCount tính cả tài khoản đích nếu đó là Admin đang hoạt động
    public static UserOutcome CheckRoleChange(
        short currentRoleId, bool isActive, bool pendingActivation, short newRoleId, int activeAdminCount)
    {
        if (currentRoleId == newRoleId)
            return UserOutcome.AlreadyHasRole;

        // D20: đổi vai trò lúc chờ kích hoạt sẽ tạo ra nhân sự không có mật khẩu
        if (pendingActivation)
            return UserOutcome.PendingActivation;

        if (currentRoleId == AdminRoleId && isActive && activeAdminCount <= 1)
            return UserOutcome.LastActiveAdminDemotion;

        return UserOutcome.Success;
    }

    // D20: nhân sự chuyển sang Phụ huynh lần đầu thì mật khẩu do Admin đặt bị hủy và phải kích hoạt. Tài khoản
    // đã tự quản (từng là Phụ huynh) giữ mật khẩu của chính chủ, không phải kích hoạt lại
    public static bool MustActivateAfterRoleChange(bool selfManaged, short newRoleId)
        => newRoleId == ParentRoleId && !selfManaged;
}
