export type AttendanceStatus = "Present" | "AbsentExcused" | "AbsentUnexcused";

export interface HomeroomChildResponse {
  id: string;
  fullName: string;
  healthNotes: string | null;
}

export interface CheckInRequest {
  childId: string;
  status: AttendanceStatus;
}

export interface AttendanceResponse {
  id: string;
  childId: string;
  childFullName: string;
  attendanceDate: string; // "YYYY-MM-DD"
  checkInTimeUtc: string; // ISO string
  status: AttendanceStatus;
}

// D39 mục 21: điểm danh cả lớp một lần, tối đa 50 trẻ mỗi lần gửi
export interface BatchCheckInRequest {
  items: CheckInRequest[];
}

// alreadyCheckedIn = true: trẻ đã có bản điểm danh hôm nay, lô bỏ qua và attendance là bản cũ (AC-ATT-11)
export interface BatchCheckInItemResponse {
  childId: string;
  alreadyCheckedIn: boolean;
  attendance: AttendanceResponse;
}

// FR-ATT-02: Phụ huynh xem lịch sử điểm danh của con mình (D45)
export interface ChildAttendanceResponse {
  id: string;
  attendanceDate: string; // "YYYY-MM-DD"
  checkInTimeUtc: string; // ISO string
  status: AttendanceStatus;
}

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  Present: "Có mặt",
  AbsentExcused: "Vắng có phép",
  AbsentUnexcused: "Vắng không phép",
};
