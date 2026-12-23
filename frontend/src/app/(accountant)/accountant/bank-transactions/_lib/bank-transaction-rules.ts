// Hộp thoại "Gán vào hóa đơn": ô chọn hóa đơn bắt đầu rỗng, không chọn sẵn (SCR-ACC-08, Hành vi 2; ui-screens.md §4.3)
export interface MatchTransactionFormValues {
  invoiceId: string;
}

export interface DismissTransactionFormValues {
  note: string;
}

export const MAX_RESOLUTION_NOTE_LENGTH = 500;

type FieldRules = { validate: Record<string, (value: string) => true | string> };

export const invoiceIdRules: FieldRules = {
  validate: {
    required: (value) => value !== "" || "Vui lòng chọn hóa đơn.",
  },
};

// SCR-ACC-08, Hành vi 3; khớp DismissBankTransactionRequestValidator: đo sau trim vì backend lưu bản đã trim
export const resolutionNoteRules: FieldRules = {
  validate: {
    notEmpty: (value) => value.trim().length > 0 || "Vui lòng nhập ghi chú.",
    maxLength: (value) =>
      value.trim().length <= MAX_RESOLUTION_NOTE_LENGTH ||
      `Ghi chú không được vượt quá ${MAX_RESOLUTION_NOTE_LENGTH} ký tự.`,
  },
};
