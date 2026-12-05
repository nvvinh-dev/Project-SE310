"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type { AllergyWarningDayResponse } from "@/types/allergy-warning";

export const ALLERGY_WARNINGS_QUERY_KEY = ["allergy-warnings"] as const;

export const allergyWarningsQueryKey = (weekStartDate: string) =>
  [...ALLERGY_WARNINGS_QUERY_KEY, { weekStartDate }] as const;

// Cảnh báo dị ứng cả tuần của toàn trường (SCR-MED-05, FR-HEALTH-09). weekStartDate là thứ Hai, dạng
// yyyy-MM-dd; tuần chưa có thực đơn thì backend trả danh sách rỗng
export function useAllergyWarnings(weekStartDate: string) {
  return useQuery({
    queryKey: allergyWarningsQueryKey(weekStartDate),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AllergyWarningDayResponse[]>>(
        "/api/allergy-warnings",
        { params: { weekStartDate } }
      );
      return res.data.data ?? [];
    },
  });
}
