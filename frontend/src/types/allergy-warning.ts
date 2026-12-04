// Phản chiếu DTO cảnh báo dị ứng (NhaTre.Application/DTOs/AllergyWarnings, FR-HEALTH-09, D39 mục 19). Mã dị
// nguyên xếp theo thứ tự danh mục; tên tiếng Việt lấy từ GET /api/allergens

// Một lần giáo viên xác nhận. allergenCodes là tập dị nguyên đang trùng lúc xác nhận (AC-HEALTH-22)
export interface AllergyAcknowledgementResponse {
  allergenCodes: string[];
  acknowledgedByTeacherName: string;
  acknowledgedAtUtc: string;
}

// Một trẻ lớp mình có cảnh báo dị ứng hôm nay. latestAcknowledgement khác null mà isAcknowledged = false nghĩa
// là thực đơn hoặc dị nguyên trùng đã đổi sau lần xác nhận đó, phải xác nhận lại
export interface HomeroomAllergyWarningResponse {
  childId: string;
  childFullName: string;
  matchedAllergenCodes: string[];
  menuDescription: string;
  isAcknowledged: boolean;
  latestAcknowledgement: AllergyAcknowledgementResponse | null;
}

// Server tự đặt ngày, người xác nhận và tập dị nguyên (UC-HEALTH-08 A3)
export interface CreateAllergyAcknowledgementRequest {
  childId: string;
}

// Y tế xem theo tuần: chỉ id, họ tên, mã dị nguyên trùng và đã xác nhận hay chưa (D45, D40 mục 3)
export interface AllergyWarningChildResponse {
  childId: string;
  childFullName: string;
  matchedAllergenCodes: string[];
  isAcknowledged: boolean;
}

// Một ngày có thực đơn trong tuần; dayOfWeek theo ISO 8601 (1 = thứ Hai ... 7 = Chủ nhật). Ngày không có trong
// thực đơn thì không có mặt; ngày có thực đơn mà không trẻ nào trùng thì children rỗng
export interface AllergyWarningDayResponse {
  date: string;
  dayOfWeek: number;
  children: AllergyWarningChildResponse[];
}
