// Phản chiếu DTO thực đơn tuần (NhaTre.Application/DTOs/Menu). Kế toán và Phụ huynh nhận cùng một dạng vì
// thực đơn là dữ liệu toàn trường (BR-MENU-02)

// Ngày trong tuần theo ISO 8601: 1 = thứ Hai ... 7 = Chủ nhật
export type MenuDayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const MENU_DAYS_OF_WEEK: readonly MenuDayOfWeek[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * Bảng nhãn thứ trong tuần theo wireframe SCR-PAR-07 và SCR-ACC-06.
 */
export const MENU_DAY_LABELS: Record<MenuDayOfWeek, string> = {
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
  7: "Chủ nhật",
};

// allergenCodes là mã trong danh mục dị nguyên (GET /api/allergens), xếp theo thứ tự danh mục; rỗng là ngày đó
// không có dị nguyên. matchedAllergenCodes chỉ có khi Phụ huynh xem kèm childId: dị nguyên của ngày trùng với
// dị nguyên của con (rỗng là không trùng); không kèm childId thì null (FR-MENU-03, D39 mục 19)
export interface MenuEntryResponse {
  dayOfWeek: MenuDayOfWeek;
  description: string;
  allergenCodes: string[];
  matchedAllergenCodes: string[] | null;
}

// weekStartDate là ngày thứ Hai, dạng yyyy-MM-dd. Entries xếp theo ngày, chỉ gồm những ngày có thực đơn
export interface WeeklyMenuResponse {
  id: string;
  weekStartDate: string;
  entries: MenuEntryResponse[];
}

// allergenCodes không trùng mã, chỉ gồm mã trong danh mục; mã sai hay trùng → 400 (FR-MENU-03)
export interface MenuEntryRequest {
  dayOfWeek: MenuDayOfWeek;
  description: string;
  allergenCodes: string[];
}

// Tạo thực đơn cho tuần chưa có: entries chỉ gồm những ngày có mô tả, 1–7 ngày
export interface CreateWeeklyMenuRequest {
  weekStartDate: string;
  entries: MenuEntryRequest[];
}

// Sửa gửi lại đủ các ngày còn mô tả: ngày không gửi bị gỡ khỏi thực đơn. Không đổi được tuần
export interface UpdateWeeklyMenuRequest {
  entries: MenuEntryRequest[];
}
