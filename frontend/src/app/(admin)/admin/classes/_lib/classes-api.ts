"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  AssignAssistantTeachersRequest,
  AssignClassRequest,
  AssignHomeroomTeacherRequest,
  BatchAssignClassRequest,
  ClassPlacementResponse,
  ClassResponse,
  GradeLevelResponse,
  SaveClassRequest,
} from "@/types/class";
import { USERS_QUERY_KEY } from "../../users/_lib/users-api";

export const GRADE_LEVELS_QUERY_KEY = ["grade-levels"] as const;
export const CLASSES_QUERY_KEY = ["classes"] as const;
export const CLASS_PLACEMENTS_QUERY_KEY = ["class-placements"] as const;

// Thao tác ghi thành công luôn trả bản ghi sau khi đổi; thiếu data thì coi như lỗi
function unwrap<T>(res: { data: ApiResponse<T> }): T {
  const data = res.data.data;
  if (data === null) throw new Error("Phản hồi không có dữ liệu.");
  return data;
}

// 3 khối cố định theo thứ tự Mầm, Chồi, Lá (D39 mục 3); không đổi trong lúc chạy nên không tải lại
export function useGradeLevels() {
  return useQuery({
    queryKey: GRADE_LEVELS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<GradeLevelResponse[]>>("/api/grade-levels");
      return res.data.data ?? [];
    },
    staleTime: Infinity,
  });
}

// Chỉ lớp đang hoạt động, xếp theo khối rồi theo tên
export function useClasses() {
  return useQuery({
    queryKey: CLASSES_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<ClassResponse[]>>("/api/classes");
      return res.data.data ?? [];
    },
  });
}

// Trẻ toàn trường kèm lớp hiện tại, gồm cả trẻ chưa xếp lớp. Trẻ chưa có hồ sơ thì không có ở đây
export function useClassPlacements() {
  return useQuery({
    queryKey: CLASS_PLACEMENTS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<ClassPlacementResponse[]>>("/api/class-placements");
      return res.data.data ?? [];
    },
  });
}

// Tạo lớp (FR-CLASS-03, FR-CLASS-04). Xong thì tải lại danh sách lớp (SCR-ADM-03 hành vi 8)
export function useCreateClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: SaveClassRequest) =>
      unwrap(await apiClient.post<ApiResponse<ClassResponse>>("/api/classes", body)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
  });
}

// Sửa khối, tên, sĩ số. Thành công thì thay ngay lớp đó bằng bản ghi API trả về. Tải lại cả khi lỗi:
// 409 hạ sĩ số tối đa dưới số trẻ, đổi khối lớp còn trẻ thường do Admin khác vừa xếp trẻ vào lớp
export function useUpdateClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ classId, body }: { classId: string; body: SaveClassRequest }) =>
      unwrap(await apiClient.put<ApiResponse<ClassResponse>>(`/api/classes/${classId}`, body)),
    onSuccess: (updated) =>
      queryClient.setQueryData<ClassResponse[]>(CLASSES_QUERY_KEY, (classes) =>
        classes?.map((cls) => (cls.id === updated.id ? updated : cls))
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
  });
}

// Lưu trữ lớp, một chiều (BR-CLASS-05). Thành công thì bỏ ngay lớp khỏi danh sách, vì GET /api/classes
// chỉ trả lớp đang hoạt động. Tải lại cả khi lỗi: 409 lớp vừa có trẻ được xếp vào
export function useArchiveClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (classId: string) =>
      unwrap(await apiClient.post<ApiResponse<ClassResponse>>(`/api/classes/${classId}/archive`)),
    onSuccess: (archived) =>
      queryClient.setQueryData<ClassResponse[]>(CLASSES_QUERY_KEY, (classes) =>
        classes?.filter((cls) => cls.id !== archived.id)
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
  });
}

// Gán, đổi hay bỏ (teacherUserId = null) giáo viên chủ nhiệm. Thành công thì thay ngay lớp đó bằng bản
// ghi API trả về, không chờ tải lại. Xong thì tải lại danh sách lớp, kể cả khi lỗi: 404, 409 thường do
// Admin khác vừa đổi lớp đó. Lỗi thì tải lại cả danh sách tài khoản, vì tài khoản được chọn có thể vừa
// bị vô hiệu hóa hay đổi vai trò
export function useAssignHomeroomTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ classId, body }: { classId: string; body: AssignHomeroomTeacherRequest }) =>
      unwrap(await apiClient.put<ApiResponse<ClassResponse>>(`/api/classes/${classId}/homeroom-teacher`, body)),
    onSuccess: (updated) =>
      queryClient.setQueryData<ClassResponse[]>(CLASSES_QUERY_KEY, (classes) =>
        classes?.map((cls) => (cls.id === updated.id ? updated : cls))
      ),
    onError: () => queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
  });
}

// Thay toàn bộ danh sách giáo viên phụ của một lớp (FR-CLASS-02). Thành công thì thay ngay lớp đó bằng
// bản ghi API trả về. Xong thì tải lại danh sách lớp, kể cả khi lỗi: 409 thường do Admin khác vừa gán
// một người trong danh sách làm giáo viên chủ nhiệm của lớp. Lỗi thì tải lại cả danh sách tài khoản, vì
// tài khoản được chọn có thể vừa bị vô hiệu hóa hay đổi vai trò
export function useAssignAssistantTeachers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ classId, body }: { classId: string; body: AssignAssistantTeachersRequest }) =>
      unwrap(await apiClient.put<ApiResponse<ClassResponse>>(`/api/classes/${classId}/assistant-teachers`, body)),
    onSuccess: (updated) =>
      queryClient.setQueryData<ClassResponse[]>(CLASSES_QUERY_KEY, (classes) =>
        classes?.map((cls) => (cls.id === updated.id ? updated : cls))
      ),
    onError: () => queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
  });
}

// Xếp, chuyển hay gỡ (classId = null) lớp của một trẻ. Thành công thì thay ngay dòng của trẻ bằng bản
// ghi API trả về. Tải lại danh sách trẻ cả khi lỗi: 409 "ngày sinh vừa được cập nhật" hay 404 trẻ không
// còn thì danh sách đang hiện đã cũ. Tải lại cả danh sách lớp, vì số trẻ của lớp đổi theo, và 409 lớp
// đã đủ sĩ số tối đa hay vừa bị lưu trữ nghĩa là danh sách lớp đang hiện đã cũ (FR-CLASS-04)
export function useAssignClass() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ childId, body }: { childId: string; body: AssignClassRequest }) =>
      unwrap(await apiClient.put<ApiResponse<ClassPlacementResponse>>(`/api/class-placements/${childId}`, body)),
    onSuccess: (updated) =>
      queryClient.setQueryData<ClassPlacementResponse[]>(CLASS_PLACEMENTS_QUERY_KEY, (placements) =>
        placements?.map((placement) => (placement.childId === updated.childId ? updated : placement))
      ),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CLASS_PLACEMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
      ]),
  });
}

// Xếp hoặc chuyển nhiều trẻ vào một lớp trong một lần gửi, tất cả hoặc không (D39 mục 21, AC-CLASS-13).
// Thành công thì thay ngay dòng của các trẻ bằng bản ghi API trả về. Như useAssignClass, tải lại danh sách
// trẻ và danh sách lớp cả khi lỗi: 409 lớp không đủ chỗ, vừa lưu trữ hay dữ liệu vừa đổi nghĩa là số trẻ
// của lớp hay lớp của trẻ đang hiện đã cũ
export function useAssignClassBatch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: BatchAssignClassRequest) =>
      unwrap(await apiClient.put<ApiResponse<ClassPlacementResponse[]>>("/api/class-placements/batch", body)),
    onSuccess: (updated) => {
      const byChildId = new Map(updated.map((placement) => [placement.childId, placement]));
      queryClient.setQueryData<ClassPlacementResponse[]>(CLASS_PLACEMENTS_QUERY_KEY, (placements) =>
        placements?.map((placement) => byChildId.get(placement.childId) ?? placement)
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CLASS_PLACEMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY }),
      ]),
  });
}
