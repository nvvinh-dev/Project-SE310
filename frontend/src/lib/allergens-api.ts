"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type { AllergenResponse } from "@/types/health";

// Dị nguyên dùng ở Y tế, Giáo viên, Phụ huynh và Kế toán (FR-HEALTH-08, FR-HEALTH-09, FR-MENU-03), nên đặt ở
// src/lib (frontend-conventions.md §1)

export const ALLERGENS_QUERY_KEY = ["allergens"] as const;

// Tiền tố theo đường dẫn /api/children/{childId}/allergens, như các query khác theo trẻ
export const childAllergensQueryKey = (childId: string) =>
  ["children", childId, "allergens"] as const;

// Danh mục cố định 10 dị nguyên, không có API sửa (D39 mục 19), nên tải một lần cho cả phiên. Trả theo thứ tự
// danh mục, cùng thứ tự với mã dị nguyên của thực đơn và cảnh báo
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

async function fetchChildAllergens(childId: string) {
  const res = await apiClient.get<ApiResponse<AllergenResponse[]>>(
    `/api/children/${childId}/allergens`
  );
  return res.data.data ?? [];
}

// Dị nguyên Y tế đã ghi cho một trẻ. Trẻ ngoài phạm vi → 404, là kết quả bình thường khi danh sách trẻ đã cũ,
// nên không thử lại (frontend-conventions.md §3.3)
export function useChildAllergens(childId: string | null) {
  return useQuery({
    queryKey: childId ? childAllergensQueryKey(childId) : ["children", "empty", "allergens"],
    queryFn: () => fetchChildAllergens(childId ?? ""),
    enabled: childId !== null,
    retry: false,
  });
}

// Dị nguyên của nhiều trẻ một lượt (danh sách lưu ý của cả lớp)
export function useChildrenAllergens(childIds: string[]) {
  return useQueries({
    queries: childIds.map((childId) => ({
      queryKey: childAllergensQueryKey(childId),
      queryFn: () => fetchChildAllergens(childId),
      retry: false,
    })),
  });
}

// Đổi mã dị nguyên sang tên tiếng Việt theo danh mục, giữ thứ tự mã nhận được. Danh mục chưa tải được thì vẫn
// hiện mã: thông tin dị ứng không được mất khỏi màn hình chỉ vì danh mục lỗi
export function getAllergenNames(
  codes: readonly string[],
  allergens: readonly AllergenResponse[] | undefined
): string[] {
  const nameByCode = new Map((allergens ?? []).map((a) => [a.code, a.name]));
  return codes.map((code) => nameByCode.get(code) ?? code);
}
