"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  AttendanceResponse,
  BatchCheckInItemResponse,
  CheckInRequest,
  HomeroomChildResponse,
} from "@/types/attendance";

// Route hàng loạt nhận tối đa 50 dòng mỗi lần (D39 mục 21)
export const BATCH_MAX_ITEMS = 50;

export const HOMEROOM_CHILDREN_QUERY_KEY = ["homeroom-children"] as const;
// Mọi query điểm danh dùng chung tiền tố này: điểm danh xong thì làm mới cả màn hình lịch sử
export const ATTENDANCES_QUERY_KEY = ["attendances"] as const;

// Luôn gửi đúng một trong hai tham số; không gửi classId (ui-screens.md SCR-TCH-02 Hành vi 1, 2)
export type AttendanceQuery = { date: string } | { childId: string };

export const attendancesQueryKey = (query: AttendanceQuery) =>
  [...ATTENDANCES_QUERY_KEY, query] as const;

export function useHomeroomChildren() {
  return useQuery({
    queryKey: HOMEROOM_CHILDREN_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<HomeroomChildResponse[]>>(
        "/api/homeroom-children"
      );
      return res.data.data ?? [];
    },
  });
}

// query = null khi chưa đủ điều kiện gọi (ví dụ đang xem theo trẻ mà chưa chọn trẻ)
export function useAttendances(
  query: AttendanceQuery | null,
  options: { retry?: boolean } = {}
) {
  return useQuery({
    queryKey: query ? attendancesQueryKey(query) : [...ATTENDANCES_QUERY_KEY, "none"],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AttendanceResponse[]>>("/api/attendances", {
        params: query,
      });
      return res.data.data ?? [];
    },
    enabled: query !== null,
    retry: options.retry,
  });
}

export function useCheckInMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: CheckInRequest) => {
      const res = await apiClient.post<ApiResponse<AttendanceResponse>>(
        "/api/attendances",
        request
      );
      return res.data.data;
    },
    onSuccess: (created) => {
      // Đưa ngay bản ghi vừa tạo vào danh sách hôm nay để ba nút biến mất trước khi tải lại xong,
      // tránh bấm lần hai (SCR-TCH-01 Hành vi 2)
      if (created) {
        queryClient.setQueryData<AttendanceResponse[]>(
          attendancesQueryKey({ date: created.attendanceDate }),
          (old) =>
            old ? [...old.filter((a) => a.childId !== created.childId), created] : old
        );
      }
      void queryClient.invalidateQueries({ queryKey: ATTENDANCES_QUERY_KEY });
    },
    onError: () => {
      // 409: trẻ đã được điểm danh ở máy khác → cần điểm danh mới nhất. 404: trẻ vừa bị chuyển
      // khỏi lớp → cần danh sách lớp mới nhất (SCR-TCH-01 Hành vi 3). Làm mới cả hai, không rẽ
      // nhánh theo mã lỗi.
      void queryClient.invalidateQueries({ queryKey: ATTENDANCES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: HOMEROOM_CHILDREN_QUERY_KEY });
    },
  });
}

// Điểm danh cả lớp một lần (SCR-TCH-01, FR-ATT-01). Giáo viên phụ trách nhiều lớp có thể quá 50 trẻ:
// chia thành nhiều lần gửi, lần sau chỉ gửi khi lần trước thành công
export function useBatchCheckInMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (items: CheckInRequest[]) => {
      const results: BatchCheckInItemResponse[] = [];
      for (let i = 0; i < items.length; i += BATCH_MAX_ITEMS) {
        const res = await apiClient.post<ApiResponse<BatchCheckInItemResponse[]>>(
          "/api/attendances/batch",
          { items: items.slice(i, i + BATCH_MAX_ITEMS) }
        );
        results.push(...(res.data.data ?? []));
      }
      return results;
    },
    onSuccess: (results) => {
      // Đưa ngay mọi bản ghi vào danh sách hôm nay để các dòng chuyển sang đã điểm danh trước khi tải lại
      const first = results[0];
      if (first) {
        const byChild = new Map(results.map((r) => [r.childId, r.attendance]));
        queryClient.setQueryData<AttendanceResponse[]>(
          attendancesQueryKey({ date: first.attendance.attendanceDate }),
          (old) =>
            old ? [...old.filter((a) => !byChild.has(a.childId)), ...byChild.values()] : old
        );
      }
      void queryClient.invalidateQueries({ queryKey: ATTENDANCES_QUERY_KEY });
    },
    onError: () => {
      // 404 (có trẻ vừa rời lớp) hay 409 (trẻ vừa được điểm danh ở máy khác): làm mới cả hai, không
      // rẽ nhánh theo mã lỗi
      void queryClient.invalidateQueries({ queryKey: ATTENDANCES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: HOMEROOM_CHILDREN_QUERY_KEY });
    },
  });
}
