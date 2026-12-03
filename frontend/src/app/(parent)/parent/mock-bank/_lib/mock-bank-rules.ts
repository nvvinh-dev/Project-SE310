import type { RegisterOptions } from "react-hook-form";

// Giới hạn của form Ngân hàng giả lập (SCR-PAR-10 Hành vi 1), câu chữ khớp MockBankTransferRequestValidator.
// Không chặn nội dung "sai mã": thử chuyển sai là mục đích của màn hình
export const MAX_MOCK_BANK_AMOUNT_DIGITS = 10;
export const MAX_MOCK_BANK_CONTENT_LENGTH = 100;

export interface MockBankFormValues {
  amount: string;
  content: string;
}

export function validateMockBankAmount(value: string): true | string {
  const trimmed = value.trim();
  if (trimmed === "") return "Số tiền không được để trống.";
  if (!/^\d+$/.test(trimmed)) return "Số tiền phải là số nguyên, không có phần lẻ.";
  if (Number(trimmed) <= 0) return "Số tiền phải lớn hơn 0.";
  if (trimmed.replace(/^0+/, "").length > MAX_MOCK_BANK_AMOUNT_DIGITS) {
    return "Số tiền không được vượt quá 9.999.999.999 đ.";
  }
  return true;
}

export const mockBankAmountRules: RegisterOptions<MockBankFormValues, "amount"> = {
  validate: validateMockBankAmount,
};

// Đo độ dài sau khi bỏ khoảng trắng hai đầu, như nội dung gửi lên (ui-screens.md §4.3)
export const mockBankContentRules: RegisterOptions<MockBankFormValues, "content"> = {
  validate: (value) => {
    const trimmed = value.trim();
    if (trimmed === "") return "Nội dung chuyển khoản không được để trống.";
    if (trimmed.length > MAX_MOCK_BANK_CONTENT_LENGTH) {
      return `Nội dung chuyển khoản không được dài quá ${MAX_MOCK_BANK_CONTENT_LENGTH} ký tự.`;
    }
    return true;
  },
};
