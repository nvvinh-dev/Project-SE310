"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient, toApiError } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type { WeeklyMenuResponse } from "@/types/menu";

export const WEEKLY_MENU_QUERY_KEY = "weekly-menus";

// childId = null khi chưa có con nào để đối chiếu dị ứng; thực đơn vẫn là dữ liệu toàn trường
export const weeklyMenuQueryKey = (weekStartDate: string, childId: string | null) =>
  [WEEKLY_MENU_QUERY_KEY, { weekStartDate, childId }] as const;

/**
 * Hook tải thực đơn tuần của nhà trường (FR-MENU-02, UC-MENU-02, AC-MENU-02).
 * - weekStartDate: ngày thứ Hai của tuần dạng yyyy-MM-dd.
 * - childId: con đang chọn; có thì backend trả thêm matchedAllergenCodes là dị nguyên của ngày trùng với dị
 *   nguyên của con (FR-MENU-03). enabled = false khi chưa biết danh sách con, để không tải hai lần.
 * - Tuần chưa có thực đơn (404 Not Found) được xem là trạng thái rỗng hợp lệ (UC-MENU-02 E1),
 *   trả về data: null để giao diện hiển thị EmptyState mà không báo lỗi đỏ (SCR-PAR-07).
 * - retry: false theo frontend-conventions.md §3.3 để tránh trễ 7 giây khi người dùng chọn tuần chưa có thực đơn.
 */
export function useWeeklyMenu(
  weekStartDate: string,
  childId: string | null,
  options: { enabled?: boolean } = {}
) {
  return useQuery<WeeklyMenuResponse | null>({
    queryKey: weeklyMenuQueryKey(weekStartDate, childId),
    queryFn: async () => {
      if (!weekStartDate) return null;
      try {
        const res = await apiClient.get<ApiResponse<WeeklyMenuResponse>>(
          "/api/weekly-menus",
          {
            params: childId ? { weekStartDate, childId } : { weekStartDate },
          }
        );
        return res.data.data ?? null;
      } catch (err: unknown) {
        // Tuần chưa có thực đơn: backend trả 404 "Chưa có thực đơn cho tuần này."
        // ui-screens.md SCR-PAR-07: hiển thị "Nhà trường chưa đăng thực đơn cho tuần này.", không phải lỗi.
        if (toApiError(err).status === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: Boolean(weekStartDate) && (options.enabled ?? true),
    retry: false,
  });
}
