import { ROLE_VIETNAMESE_LABELS } from "@/components/DashboardLayout";
import type { Role } from "@/types/auth";
import type { UserResponse } from "@/types/user";

export function accountStatus(user: UserResponse) {
  if (!user.isActive) return "inactive";
  return user.pendingActivation ? "pending" : "active";
}

// Không dựa riêng vào vai trò hiện tại: tài khoản từng là Phụ huynh vẫn tự quản.
export function isSelfManaged(user: UserResponse) {
  return user.selfManaged || user.role === "Parent" || user.pendingActivation;
}

// 5 vai trò cố định (D40 mục 1), lấy từ bảng tên tiếng Việt dùng chung để không khai báo lại lần nữa
export const ROLES = Object.keys(ROLE_VIETNAMESE_LABELS) as Role[];

export function isRole(value: string): value is Role {
  return (ROLES as string[]).includes(value);
}

// Quy tắc kiểm tra ô nhập, khớp UserRuleExtensions của backend (cùng giới hạn, cùng câu thông báo).
// Họ tên và email đo sau khi trim vì backend lưu bản đã trim; mật khẩu không trim
type FieldRules = { validate: Record<string, (value: string) => true | string> };

export const fullNameRules: FieldRules = {
  validate: {
    notEmpty: (value) => value.trim().length > 0 || "Họ tên không được để trống.",
    maxLength: (value) => value.trim().length <= 100 || "Họ tên không được dài quá 100 ký tự.",
  },
};

export { emailRules, passwordRules } from "@/lib/account-rules";

// Không có vai trò mặc định: ô chọn bắt đầu rỗng, chưa chọn thì không gửi (D43 mục 5)
export const roleRules: FieldRules = {
  validate: {
    required: (value) => isRole(value) || "Vai trò không được để trống.",
  },
};
