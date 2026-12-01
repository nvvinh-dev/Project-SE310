import { toApiError } from "@/lib/axios";
import type { AttendanceStatus, BatchCheckInItemResponse } from "@/types/attendance";

// Đọc lỗi qua toApiError (ui-screens.md §4.2): có errors thì liệt kê từng dòng, không có thì lấy
// message của backend
export function readApiError(err: unknown): string {
  const apiErr = toApiError(err);
  return apiErr.errors && apiErr.errors.length > 0 ? apiErr.errors.join("\n") : apiErr.message;
}

export interface AttendanceStats {
  total: number;
  present: number;
  absentExcused: number;
  absentUnexcused: number;
  unrecorded: number;
}

export function calculateAttendanceStats(
  totalChildren: number,
  recordedStatuses: (AttendanceStatus | undefined)[]
): AttendanceStats {
  let present = 0;
  let absentExcused = 0;
  let absentUnexcused = 0;

  for (const status of recordedStatuses) {
    if (status === "Present") present++;
    else if (status === "AbsentExcused") absentExcused++;
    else if (status === "AbsentUnexcused") absentUnexcused++;
  }

  const unrecorded = Math.max(0, totalChildren - (present + absentExcused + absentUnexcused));

  return {
    total: totalChildren,
    present,
    absentExcused,
    absentUnexcused,
    unrecorded,
  };
}

export interface BatchCheckInSummary {
  savedCount: number;
  hasNewUnexcused: boolean;
  message: string;
}

// Tóm tắt kết quả các lô đã lưu (gộp cả lô trước nếu lớp > 50 trẻ và gặp lỗi giữa chừng)
export function summarizeBatchCheckIn(
  results: BatchCheckInItemResponse[]
): BatchCheckInSummary {
  const skipped = results.filter((r) => r.alreadyCheckedIn);
  const savedCount = results.length - skipped.length;
  const skippedText =
    skipped.length > 0
      ? ` ${skipped.length} trẻ đã được điểm danh trước đó, giữ nguyên: ${skipped
          .map((r) => r.attendance.childFullName)
          .join(", ")}.`
      : "";

  return {
    savedCount,
    hasNewUnexcused: results.some(
      (r) => !r.alreadyCheckedIn && r.attendance.status === "AbsentUnexcused"
    ),
    message: `Đã lưu điểm danh cho ${savedCount} trẻ.${skippedText}`,
  };
}
