// Phản chiếu DTO giao dịch ngân hàng (NhaTre.Application/DTOs/Tuition/BankTransactionResponse.cs), FR-TUITION-09

// Ba trạng thái, khớp BankTransactionStatuses của backend (D21 mục 2, 3), phân biệt hoa thường. Webhook đặt Matched
// hoặc Unmatched; Kế toán chỉ xử lý giao dịch Unmatched
export type BankTransactionStatus = "Matched" | "Unmatched" | "Dismissed";

export const BANK_TRANSACTION_STATUSES: BankTransactionStatus[] = ["Unmatched", "Matched", "Dismissed"];

// Nhãn theo ui-screens.md §4.4
export const BANK_TRANSACTION_STATUS_LABELS: Record<BankTransactionStatus, string> = {
  Matched: "Đã khớp",
  Unmatched: "Chưa khớp",
  Dismissed: "Đã xử lý ngoài",
};

// Bốn lý do không tự khớp, khớp UnmatchedReasons của backend (D21 mục 2). Lý do giữ nguyên sau khi Kế toán xử lý
export type UnmatchedReason = "NoInvoiceCode" | "AmbiguousInvoiceCode" | "AmountMismatch" | "InvoiceAlreadyPaid";

export const UNMATCHED_REASON_LABELS: Record<UnmatchedReason, string> = {
  NoInvoiceCode: "Không có mã thanh toán",
  AmbiguousInvoiceCode: "Có nhiều mã thanh toán",
  AmountMismatch: "Lệch số tiền",
  InvoiceAlreadyPaid: "Hóa đơn đã thanh toán",
};

// D45: không kèm số tài khoản nhận hay thông tin phụ huynh. Bốn trường invoice* chỉ có khi giao dịch đã khớp
export interface BankTransactionResponse {
  id: string;
  transactionId: string;
  amount: number;
  content: string;
  transactionAtUtc: string;
  status: BankTransactionStatus;
  unmatchedReason: UnmatchedReason | null;
  resolutionNote: string | null;
  resolvedAtUtc: string | null;
  invoiceId: string | null;
  invoicePaymentCode: string | null;
  invoiceDescription: string | null;
  invoiceChildFullName: string | null;
}

// Người và thời điểm xử lý do server lấy từ phiên (D44 mục 4)
export interface MatchBankTransactionRequest {
  invoiceId: string;
}

export interface DismissBankTransactionRequest {
  note: string;
}
