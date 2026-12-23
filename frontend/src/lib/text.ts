// So sánh không phân biệt hoa thường và dấu tiếng Việt, để gõ "nguyen" vẫn tìm ra "Nguyễn".
// Dùng chung cho mọi vai trò (frontend-conventions.md §1)
export function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

// Sắp họ tên theo kiểu tiếng Việt: theo tên (chữ cuối) từ A đến Z, trùng tên thì theo cả họ tên.
// Collator "vi" xếp đúng chữ có dấu (A < Ă < Â, D < Đ)
const vietnameseCollator = new Intl.Collator("vi", { sensitivity: "base" });
const givenName = (fullName: string) => fullName.trim().split(/\s+/).at(-1) ?? "";

export function compareVietnameseName(a: string, b: string): number {
  return vietnameseCollator.compare(givenName(a), givenName(b)) || vietnameseCollator.compare(a, b);
}

// Tài khoản và trẻ test của nhóm có họ tên bắt đầu bằng "[TEST]". Các màn ẩn chúng khỏi danh sách và
// ô chọn; dữ liệu trong DB giữ nguyên
const TEST_NAME_PREFIX = "[TEST]";

export function isTestName(fullName: string): boolean {
  return fullName.trimStart().startsWith(TEST_NAME_PREFIX);
}
