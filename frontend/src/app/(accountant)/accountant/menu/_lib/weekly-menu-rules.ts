import {
  MENU_DAY_LABELS,
  MENU_DAYS_OF_WEEK,
  type MenuDayOfWeek,
  type MenuEntryRequest,
  type WeeklyMenuResponse,
} from "@/types/menu";

// Mỗi ô là mô tả của một ngày, chỉ số 0 ứng với thứ Hai (dayOfWeek = chỉ số + 1). Ô trống là ngày không có
// thực đơn. allergenCodes cùng chỉ số: mã dị nguyên đã chọn của ngày đó, giữ theo thứ tự danh mục (FR-MENU-03)
export interface WeeklyMenuFormValues {
  descriptions: string[];
  allergenCodes: string[][];
}

export const MAX_MENU_DESCRIPTION_LENGTH = 1000;

// Tên ngày trong câu thông báo, viết đúng như MenuRuleExtensions của backend ("thứ Ba", không phải "Thứ Ba")
const DAY_NAMES_IN_MESSAGE: Record<MenuDayOfWeek, string> = {
  1: "thứ Hai",
  2: "thứ Ba",
  3: "thứ Tư",
  4: "thứ Năm",
  5: "thứ Sáu",
  6: "thứ Bảy",
  7: "Chủ nhật",
};

// Thực đơn có 1–7 ngày và không có cách xóa trắng, nên chặn Lưu khi mọi ô đều trống (SCR-ACC-06, Hành vi 4).
// Cùng câu với backend
export const EMPTY_MENU_MESSAGE = "Thực đơn tuần phải có ít nhất một ngày.";

type FieldRules = { validate: Record<string, (value: string) => true | string> };

type AllergenFieldRules = {
  validate: Record<string, (value: string[], values: WeeklyMenuFormValues) => true | string>;
};

// Khớp MenuRuleExtensions của backend: đo sau khi trim vì backend lưu bản đã trim. Ô trống hợp lệ: ngày đó
// không gửi lên
export function menuDescriptionRules(dayOfWeek: MenuDayOfWeek): FieldRules {
  return {
    validate: {
      maxLength: (value) =>
        value.trim().length <= MAX_MENU_DESCRIPTION_LENGTH ||
        `Thực đơn ${DAY_NAMES_IN_MESSAGE[dayOfWeek]} không được dài quá ${MAX_MENU_DESCRIPTION_LENGTH} ký tự.`,
    },
  };
}

// Ngày không có món thì không gửi lên, nên dị nguyên đã chọn của ngày đó sẽ mất mà Kế toán không biết. Chặn Lưu
// và báo dưới nhóm ô dị nguyên. Quy tắc chỉ có ở client: backend không nhận ngày không có mô tả. Câu báo gọi tên
// ngày như nhãn ô ("thứ 2"), không theo câu của backend, vì nằm ngay dưới nhóm ô "Dị nguyên thứ 2"
export function menuAllergenRules(dayOfWeek: MenuDayOfWeek, index: number): AllergenFieldRules {
  return {
    validate: {
      hasDescription: (codes, values) =>
        codes.length === 0 ||
        (values.descriptions[index] ?? "").trim() !== "" ||
        `Thực đơn ${MENU_DAY_LABELS[dayOfWeek].toLowerCase()} đã chọn dị nguyên nhưng chưa có món: nhập món hoặc bỏ chọn dị nguyên.`,
    },
  };
}

// Ngày không có trong entries thì để ô trống, không dị nguyên (SCR-ACC-06, Hành vi 1)
export function toWeeklyMenuFormValues(menu: WeeklyMenuResponse | null): WeeklyMenuFormValues {
  const entryOf = (dayOfWeek: MenuDayOfWeek) => menu?.entries.find((entry) => entry.dayOfWeek === dayOfWeek);
  return {
    descriptions: MENU_DAYS_OF_WEEK.map((dayOfWeek) => entryOf(dayOfWeek)?.description ?? ""),
    allergenCodes: MENU_DAYS_OF_WEEK.map((dayOfWeek) => entryOf(dayOfWeek)?.allergenCodes ?? []),
  };
}

// Chỉ gửi những ngày còn mô tả, đã trim (SCR-ACC-06, Hành vi 2 và 3). Mỗi ngày gửi đủ mã dị nguyên: sửa thì
// backend thay toàn bộ, ngày gửi rỗng là bỏ hết dị nguyên của ngày đó (FR-MENU-03)
export function toMenuEntries(values: WeeklyMenuFormValues): MenuEntryRequest[] {
  return MENU_DAYS_OF_WEEK.map((dayOfWeek, index) => ({
    dayOfWeek,
    description: (values.descriptions[index] ?? "").trim(),
    allergenCodes: values.allergenCodes[index] ?? [],
  })).filter((entry) => entry.description !== "");
}
