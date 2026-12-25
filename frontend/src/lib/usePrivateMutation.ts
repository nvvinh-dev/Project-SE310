"use client";

import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError, toApiError } from "@/lib/axios";

// TanStack lưu variables và error trong cache. Chỉ chuyển dữ liệu cho hàm gửi,
// không truyền mật khẩu/OTP vào mutate và không giữ AxiosError chứa config.data.
export function usePrivateMutation<TInput, TResult>(
  request: (input: TInput) => Promise<TResult>,
  onSettled?: () => Promise<void>
) {
  const pending = useRef<TInput | undefined>(undefined);
  const mutation = useMutation<TResult, ApiError, void>({
    gcTime: 0,
    retry: false,
    networkMode: "always",
    mutationFn: async () => {
      const input = pending.current;
      pending.current = undefined;
      if (input === undefined) throw new ApiError("Vui lòng nhập lại thông tin.", null, null);
      try {
        return await request(input);
      } catch (error) {
        throw toApiError(error);
      }
    },
    onSettled,
  });

  function mutate(input: TInput, callbacks?: {
    onSuccess?: (data: TResult) => void;
    onError?: (error: ApiError) => void;
  }) {
    if (pending.current !== undefined || mutation.isPending) return;
    pending.current = input;
    mutation.mutate(undefined, callbacks);
  }

  return { mutate, isPending: mutation.isPending, error: mutation.error, reset: mutation.reset };
}
