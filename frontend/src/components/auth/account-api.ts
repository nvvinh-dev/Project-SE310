import { apiClient } from "@/lib/axios";
import { usePrivateMutation } from "@/lib/usePrivateMutation";
import type { ApiResponse } from "@/types/auth";

type AccountRequest =
  | { path: "forgot-password"; body: { email: string } }
  | { path: "activate" | "reset-password"; body: { email: string; otp: string; newPassword: string } }
  | { path: "change-password"; body: { currentPassword: string; newPassword: string } }
  | { path: "email-change/request"; body: { currentPassword: string; newEmail: string } }
  | { path: "email-change/confirm"; body: { oldEmailOtp: string; newEmailOtp: string } };

// Các thao tác tự quản trả 200 hoặc 202, không cấp phiên đăng nhập.
export function useAccountRequest() {
  return usePrivateMutation(async ({ path, body }: AccountRequest) => {
    await apiClient.post<ApiResponse<null>>(`/api/auth/${path}`, body);
  });
}
