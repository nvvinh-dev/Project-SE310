"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  AllergyAcknowledgementResponse,
  CreateAllergyAcknowledgementRequest,
  HomeroomAllergyWarningResponse,
} from "@/types/allergy-warning";
import { HOMEROOM_CHILDREN_QUERY_KEY } from "../../attendance/_lib/attendance-api";

export const HOMEROOM_ALLERGY_WARNINGS_QUERY_KEY = ["homeroom-allergy-warnings"] as const;

// Thực đơn bị sửa sau khi đã xác nhận thì trẻ về "Chưa xác nhận"; trang đang mở tự tải lại mỗi 5 phút
// (SCR-TCH-05, AC-HEALTH-22)
const AUTO_REFRESH_MS = 5 * 60 * 1000;

// Cảnh báo hôm nay của lớp mình; backend tự lấy ngày hôm nay theo giờ Việt Nam. Dùng ở SCR-TCH-05 và nhãn đỏ
// ở SCR-TCH-01
export function useHomeroomAllergyWarnings() {
  return useQuery({
    queryKey: HOMEROOM_ALLERGY_WARNINGS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<HomeroomAllergyWarningResponse[]>>(
        "/api/homeroom-allergy-warnings"
      );
      return res.data.data ?? [];
    },
    refetchInterval: AUTO_REFRESH_MS,
  });
}

export function useAcknowledgeAllergyMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: CreateAllergyAcknowledgementRequest) => {
      const res = await apiClient.post<ApiResponse<AllergyAcknowledgementResponse>>(
        "/api/allergy-acknowledgements",
        request
      );
      return res.data.data;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: HOMEROOM_ALLERGY_WARNINGS_QUERY_KEY });
    },
    onError: () => {
      // 409 (thực đơn vừa đổi, trẻ không còn cảnh báo) hay 404 (trẻ vừa rời lớp) nghĩa là dữ liệu đang hiện đã
      // cũ: làm mới cả danh sách lớp, không rẽ nhánh theo mã lỗi (frontend-conventions.md §3.2, §5)
      void queryClient.invalidateQueries({ queryKey: HOMEROOM_CHILDREN_QUERY_KEY });
    },
  });
}
