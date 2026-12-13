import type { ClassResponse } from "@/types/class";

// Sắp họ tên theo kiểu tiếng Việt: theo tên (chữ cuối) từ A đến Z, trùng tên thì theo cả họ tên.
// Collator "vi" xếp đúng chữ có dấu (A < Ă < Â, D < Đ)
const vietnameseCollator = new Intl.Collator("vi", { sensitivity: "base" });
const givenName = (fullName: string) => fullName.trim().split(/\s+/).at(-1) ?? "";

export function compareVietnameseName(a: string, b: string): number {
  return vietnameseCollator.compare(givenName(a), givenName(b)) || vietnameseCollator.compare(a, b);
}

// Hai ô chọn bắt đầu rỗng (ui-screens.md §4.3). Bỏ giáo viên chủ nhiệm và gỡ lớp đi bằng nút riêng
// gửi null, nên ở hai form này bắt buộc phải chọn
type FieldRules = { validate: Record<string, (value: string) => true | string> };

export const teacherUserIdRules: FieldRules = {
  validate: {
    required: (value) => value !== "" || "Giáo viên chủ nhiệm không được để trống.",
  },
};

export const classIdRules: FieldRules = {
  validate: {
    required: (value) => value !== "" || "Lớp không được để trống.",
  },
};

// Form tạo và sửa lớp (SCR-ADM-03 vùng 4). Ô sĩ số là chuỗi; để trống là không giới hạn, gửi null
export interface ClassFormValues {
  gradeLevelId: string;
  name: string;
  minCapacity: string;
  maxCapacity: string;
}

// Khớp SaveClassRequestValidator của backend (cùng giới hạn, cùng câu thông báo). Tên đo sau khi trim
// vì backend lưu bản đã trim. Khối bắt đầu rỗng, không chọn sẵn
export const gradeLevelIdRules: FieldRules = {
  validate: {
    required: (value) => value !== "" || "Khối không được để trống.",
  },
};

export const classNameRules: FieldRules = {
  validate: {
    notEmpty: (value) => value.trim().length > 0 || "Tên lớp không được để trống.",
    maxLength: (value) => value.trim().length <= 100 || "Tên lớp không được dài quá 100 ký tự.",
  },
};

// "" → null (không giới hạn); chuỗi không phải số nguyên dương → NaN để rule báo lỗi
export function parseCapacity(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function capacityValidators(label: "tối thiểu" | "tối đa") {
  return {
    integer: (value: string) => !Number.isNaN(parseCapacity(value)) || `Sĩ số ${label} phải là số nguyên.`,
    atLeastOne: (value: string) => {
      const capacity = parseCapacity(value);
      return capacity === null || Number.isNaN(capacity) || capacity >= 1 || `Sĩ số ${label} phải từ 1 trở lên.`;
    },
  };
}

// D51: khi đặt cả hai thì tối thiểu không lớn hơn tối đa. Lỗi gắn ở ô tối thiểu; ô tối đa khai báo deps
// để đổi tối đa thì ô tối thiểu được kiểm lại
export const minCapacityRules = {
  validate: {
    ...capacityValidators("tối thiểu"),
    notAboveMax: (value: string, values: ClassFormValues) => {
      const min = parseCapacity(value);
      const max = parseCapacity(values.maxCapacity);
      if (min === null || max === null || Number.isNaN(min) || Number.isNaN(max)) return true;
      return min <= max || "Sĩ số tối thiểu không được lớn hơn sĩ số tối đa.";
    },
  },
};

export const maxCapacityRules = {
  deps: "minCapacity" as const,
  validate: capacityValidators("tối đa"),
};

// "36–48 tháng", dùng cho cả khối lẫn lớp (khoảng tuổi của lớp là của khối)
export function formatAgeRange({ minAgeMonths, maxAgeMonths }: { minAgeMonths: number; maxAgeMonths: number }): string {
  return `${minAgeMonths}–${maxAgeMonths} tháng`;
}

// "sĩ số 15–25", "tối thiểu 10", "tối đa 20", "không giới hạn sĩ số" (SCR-ADM-03 vùng 1)
export function formatCapacity({ minCapacity, maxCapacity }: ClassResponse): string {
  if (minCapacity !== null && maxCapacity !== null) return `sĩ số ${minCapacity}–${maxCapacity}`;
  if (minCapacity !== null) return `tối thiểu ${minCapacity}`;
  if (maxCapacity !== null) return `tối đa ${maxCapacity}`;
  return "không giới hạn sĩ số";
}

// Tối thiểu chỉ cảnh báo, không chặn xếp, chuyển hay gỡ trẻ (BR-CLASS-06, AC-CLASS-12)
export function isBelowMinCapacity({ minCapacity, childCount }: ClassResponse): boolean {
  return minCapacity !== null && childCount < minCapacity;
}

// Đã đủ sĩ số tối đa: xếp thêm trẻ thì backend trả 409 (BR-CLASS-06, AC-CLASS-10)
export function isFull({ maxCapacity, childCount }: ClassResponse): boolean {
  return maxCapacity !== null && childCount >= maxCapacity;
}

// Số tháng tuổi tròn, tính y như ClassAgeRules.AgeInMonths của backend: đủ thêm một tháng vào ngày trùng
// ngày sinh; tháng không có ngày đó (sinh ngày 31, sinh 29/2) thì đủ vào ngày cuối tháng. Hai ngày đều
// dạng yyyy-MM-dd; "hôm nay" là ngày theo giờ Việt Nam. Chỉ để gợi ý lớp, backend vẫn tự tính và quyết
// định (BR-CLASS-03)
export function ageInMonths(dateOfBirth: string, today: string): number {
  const [birthYear, birthMonth, birthDay] = dateOfBirth.split("-").map(Number);
  const [year, month, day] = today.split("-").map(Number);
  const months = (year - birthYear) * 12 + month - birthMonth;
  // Ngày sinh cộng months tháng rơi vào đúng tháng của hôm nay; kẹp về ngày cuối tháng như
  // DateOnly.AddMonths. Ngày 0 của tháng sau là ngày cuối tháng này (tháng của Date tính từ 0)
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.min(birthDay, lastDayOfMonth) > day ? months - 1 : months;
}

// Khoảng tuổi nửa mở [min, max): trẻ đúng 48 tháng vào khối Chồi, không vào khối Mầm (D39 mục 3)
export function fitsAgeRange(age: number, { minAgeMonths, maxAgeMonths }: ClassResponse): boolean {
  return age >= minAgeMonths && age < maxAgeMonths;
}

// Gom lớp theo khối, giữ thứ tự backend trả (GET /api/classes xếp theo khối rồi theo tên). Dùng cho ô chọn
// lớp; khối chưa có lớp thì không có nhóm
export function groupByGradeLevel(
  classes: ClassResponse[]
): { gradeLevel: ClassResponse["gradeLevel"]; classes: ClassResponse[] }[] {
  const groups: { gradeLevel: ClassResponse["gradeLevel"]; classes: ClassResponse[] }[] = [];
  for (const cls of classes) {
    const group = groups.find((g) => g.gradeLevel.id === cls.gradeLevel.id);
    if (group) group.classes.push(cls);
    else groups.push({ gradeLevel: cls.gradeLevel, classes: [cls] });
  }
  return groups;
}

// Trường chỉ có ngày yyyy-MM-dd → dd/MM/yyyy bằng cách tách chuỗi, không đổi múi giờ (ui-screens.md
// §4.4, frontend-conventions.md §6). Tạm đặt ở đây vì develop chưa có hàm ngày dùng chung; khi
// src/lib/ có hàm dd/MM/yyyy thì chuyển sang dùng hàm đó (frontend-conventions.md §1)
export function formatDateOnly(date: string): string {
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}/${month}/${year}` : date;
}
