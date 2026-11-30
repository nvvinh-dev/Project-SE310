"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";

// Phản chiếu AllergenResponse (NhaTre.Application/DTOs/Health). name là tên tiếng Việt đọc từ bảng allergens
export interface AllergenResponse {
  code: string;
  name: string;
}

export const ALLERGENS_QUERY_KEY = ["allergens"] as const;

// Danh mục cố định 10 dị nguyên, không có API sửa (D39 mục 19), nên tải một lần cho cả phiên. Trả theo thứ tự
// danh mục, cùng thứ tự với allergenCodes của thực đơn
export function useAllergens() {
  return useQuery({
    queryKey: ALLERGENS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AllergenResponse[]>>("/api/allergens");
      return res.data.data ?? [];
    },
    staleTime: Infinity,
  });
}
