"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { usePrivateMutation } from "@/lib/usePrivateMutation";
import type { ApiResponse } from "@/types/auth";
import type {
  ChangeRoleRequest,
  CreateUserRequest,
  ResetPasswordRequest,
  UpdateUserRequest,
  UserResponse,
} from "@/types/user";

export const USERS_QUERY_KEY = ["users"] as const;

// Backend trả danh sách đã sắp xếp tài khoản mới tạo lên đầu
export function useUsers() {
  return useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<UserResponse[]>>("/api/users");
      return res.data.data ?? [];
    },
  });
}

// Tải lại danh sách kể cả khi lỗi:
// 404/409 thường do Admin khác vừa đổi tài khoản đó, danh sách đang hiện đã cũ
function useUserMutation<TVariables, TResult>(request: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();

  return usePrivateMutation(request, () => queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }));
}

export function useResendInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // Máy chủ chỉ gửi tới email đã lưu, không nhận địa chỉ thay thế.
      await apiClient.post<ApiResponse<null>>(`/api/users/${id}/resend-invitation`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
  });
}

async function unwrap(promise: Promise<{ data: ApiResponse<UserResponse> }>): Promise<UserResponse> {
  const res = await promise;
  return res.data.data as UserResponse;
}

export interface InvitationResult {
  user: UserResponse;
  warning: string | null;
}

// FR-AUTH-04: tài khoản đã lưu nhưng thư mời gửi lỗi thì API vẫn trả 2xx, phần chưa xong nằm ở message
async function unwrapInvitation(promise: Promise<{ data: ApiResponse<UserResponse> }>): Promise<InvitationResult> {
  const res = await promise;
  return { user: res.data.data as UserResponse, warning: res.data.message };
}

export function useCreateUser() {
  return useUserMutation((body: CreateUserRequest) =>
    unwrapInvitation(apiClient.post<ApiResponse<UserResponse>>("/api/users", body))
  );
}

export function useUpdateUser() {
  return useUserMutation(({ id, body }: { id: string; body: UpdateUserRequest }) =>
    unwrap(apiClient.put<ApiResponse<UserResponse>>(`/api/users/${id}`, body))
  );
}

export function useChangeRole() {
  return useUserMutation(({ id, body }: { id: string; body: ChangeRoleRequest }) =>
    unwrapInvitation(apiClient.post<ApiResponse<UserResponse>>(`/api/users/${id}/change-role`, body))
  );
}

export function useResetPassword() {
  return useUserMutation(({ id, body }: { id: string; body: ResetPasswordRequest }) =>
    unwrap(apiClient.post<ApiResponse<UserResponse>>(`/api/users/${id}/reset-password`, body))
  );
}

export function useSetUserActive() {
  return useUserMutation(({ id, active }: { id: string; active: boolean }) =>
    unwrap(apiClient.post<ApiResponse<UserResponse>>(`/api/users/${id}/${active ? "activate" : "deactivate"}`))
  );
}
