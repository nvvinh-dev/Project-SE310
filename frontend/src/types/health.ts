export interface SchoolChildResponse {
  id: string;
  fullName: string;
  dateOfBirth: string;
  healthNotes: string | null;
}

export interface GrowthMeasurementResponse {
  id: string;
  childId: string;
  measuredAtUtc: string;
  heightCm: number | null;
  weightKg: number | null;
}

export interface GrowthMeasurementRequest {
  heightCm: number | null;
  weightKg: number | null;
}

// FR-HEALTH-06: Y tế ghi và cập nhật lưu ý sức khỏe của trẻ (UC-HEALTH-05, D39 mục 14)
export interface UpdateHealthNotesRequest {
  healthNotes: string | null;
}

// Tâm trạng: 4 giá trị theo D39 mục 1 & HealthMoods.cs
export const HEALTH_MOODS = ["Happy", "Normal", "Tired", "Fussy"] as const;
export type HealthMood = (typeof HEALTH_MOODS)[number];

export function isHealthMood(value: string): value is HealthMood {
  return HEALTH_MOODS.some((mood) => mood === value);
}

export const HEALTH_MOOD_LABELS: Record<HealthMood, string> = {
  Happy: "Vui vẻ",
  Normal: "Bình thường",
  Tired: "Mệt",
  Fussy: "Quấy khóc",
};

export const HEALTH_MOOD_OPTIONS = HEALTH_MOODS.map((mood) => ({
  value: mood,
  label: HEALTH_MOOD_LABELS[mood],
}));

export interface QuickHealthStatusRequest {
  childId: string;
  mood: HealthMood;
  temperatureCelsius: number | null;
  notes: string;
}

// D39 mục 21: ghi cho nhiều trẻ một lần, tối đa 50 dòng; một dòng sai là 400 cho cả lô
export interface BatchQuickHealthStatusRequest {
  items: QuickHealthStatusRequest[];
}

export interface QuickHealthStatusResponse {
  id: string;
  childId: string;
  childFullName: string;
  recordedAtUtc: string;
  mood: HealthMood;
  temperatureCelsius: number | null;
  notes: string;
}

// Lịch sử gộp Y tế xem (FR-HEALTH-04, D39 mục 9)
export type HealthHistoryItemType = "Incident" | "QuickHealthStatus" | "GrowthMeasurement";

export interface BaseHealthHistoryItem {
  id: string;
  type: HealthHistoryItemType;
  occurredAtUtc: string;
}

export interface IncidentHistoryItemResponse extends BaseHealthHistoryItem {
  type: "Incident";
  description: string;
  photoCount: number;
}

export interface QuickHealthStatusHistoryItemResponse extends BaseHealthHistoryItem {
  type: "QuickHealthStatus";
  mood: HealthMood;
  temperatureCelsius: number | null;
  notes: string;
}

export interface GrowthMeasurementHistoryItemResponse extends BaseHealthHistoryItem {
  type: "GrowthMeasurement";
  heightCm: number | null;
  weightKg: number | null;
}

export type HealthHistoryItemResponse =
  | IncidentHistoryItemResponse
  | QuickHealthStatusHistoryItemResponse
  | GrowthMeasurementHistoryItemResponse;

export interface HealthHistoryResponse {
  child: SchoolChildResponse;
  items: HealthHistoryItemResponse[];
}

// FR-HEALTH-05: Bản ghi sức khỏe nhanh phụ huynh xem (UC-HEALTH-04, D45)
export interface ChildQuickHealthStatusResponse {
  id: string;
  recordedAtUtc: string;
  mood: string;
  temperatureCelsius: number | null;
  notes: string;
}

// FR-HEALTH-05: Bản ghi số đo phụ huynh xem (UC-HEALTH-04, D45)
export interface ChildGrowthMeasurementResponse {
  id: string;
  measuredAtUtc: string;
  heightCm: number | null;
  weightKg: number | null;
}

// FR-HEALTH-05: Sức khỏe tổng hợp của con phụ huynh xem (api/parent-health.md)
export interface ChildHealthResponse {
  healthNotes: string | null;
  quickHealthStatuses: ChildQuickHealthStatusResponse[];
  growthMeasurements: ChildGrowthMeasurementResponse[];
}

// Danh mục dị nguyên cố định (FR-HEALTH-08, D39 mục 19). name là tên tiếng Việt đọc từ bảng allergens. Dùng ở
// thực đơn tuần của Kế toán (FR-MENU-03) và phía Phụ huynh, Y tế
export interface AllergenResponse {
  code: string;
  name: string;
}

// FR-HEALTH-08: Y tế gửi toàn bộ mã dị nguyên của trẻ; trường luôn có mặt, rỗng là bỏ hết (D39 mục 19)
export interface UpdateChildAllergensRequest {
  allergenCodes: string[];
}
