import type { Role } from "./auth";

// Phản chiếu UserResponse của backend: không bao giờ có mật khẩu hay hash (D45)
export interface UserResponse {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
  selfManaged: boolean;
  pendingActivation: boolean;
}

// Vai trò bắt buộc chọn tường minh, không có giá trị mặc định (D43 mục 5)
export type CreateUserRequest = {
  fullName: string;
  email: string;
} & (
  | { role: "Parent"; password?: never }
  | { role: Exclude<Role, "Parent">; password: string }
);

// Với tài khoản tự quản, giữ nguyên email đã lưu (BR-AUTH-08).
export interface UpdateUserRequest {
  fullName: string;
  email: string;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface ChangeRoleRequest {
  role: Role;
}
