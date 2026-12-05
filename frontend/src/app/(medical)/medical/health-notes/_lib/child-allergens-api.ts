"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { childAllergensQueryKey } from "@/lib/allergens-api";
import type { ApiResponse } from "@/types/auth";
import type { AllergenResponse, UpdateChildAllergensRequest } from "@/types/health";
import { ALLERGY_WARNINGS_QUERY_KEY } from "../../allergy-warnings/_lib/allergy-warnings-api";
import { SCHOOL_CHILDREN_QUERY_KEY } from "../../health/_lib/health-api";

// Y tế ghi dị nguyên của trẻ (FR-HEALTH-08, D39 mục 19): PUT /api/children/{childId}/allergens gửi toàn bộ danh
// sách mã, rỗng là bỏ hết. Response là danh sách sau khi thay, cùng dạng với GET
export function useUpdateChildAllergens(childId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: UpdateChildAllergensRequest) => {
      if (!childId) throw new Error("Chưa chọn trẻ.");
      const res = await apiClient.put<ApiResponse<AllergenResponse[]>>(
        `/api/children/${childId}/allergens`,
        body
      );
      return res.data.data ?? [];
    },
    onSuccess: (allergens) => {
      if (!childId) return;
      queryClient.setQueryData<AllergenResponse[]>(childAllergensQueryKey(childId), allergens);
      // Dị nguyên đổi thì cảnh báo tuần (SCR-MED-05) đã cũ
      void queryClient.invalidateQueries({ queryKey: ALLERGY_WARNINGS_QUERY_KEY });
    },
    onError: () => {
      // 404: trẻ vừa bị xóa → danh sách trẻ và dị nguyên đang hiện đã cũ; làm mới cả hai, không rẽ nhánh theo
      // mã lỗi (frontend-conventions.md §3.2, §5)
      void queryClient.invalidateQueries({ queryKey: SCHOOL_CHILDREN_QUERY_KEY });
      if (childId) {
        void queryClient.invalidateQueries({ queryKey: childAllergensQueryKey(childId) });
      }
    },
  });
}
