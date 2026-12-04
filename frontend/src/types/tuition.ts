// Phản chiếu DTO học phí, hóa đơn và thanh toán (NhaTre.Application/DTOs/Tuition)

// Hai trạng thái hóa đơn, khớp InvoiceStatuses của backend (D40 mục 4). Hóa đơn mới luôn unpaid
// (BR-TUITION-09), chỉ chuyển sang paid khi Kế toán ghi nhận thanh toán
export type InvoiceStatus = "unpaid" | "paid";

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  unpaid: "Chưa thanh toán",
  paid: "Đã thanh toán",
};

// Hai hình thức nộp ngoài hệ thống, khớp PaymentMethods của backend (D21)
export type PaymentMethod = "Cash" | "BankTransfer";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  Cash: "Tiền mặt",
  BankTransfer: "Chuyển khoản",
};

// Biểu phí là một mức chung toàn trường: mô tả và số tiền (D39 mục 4)
export interface TuitionFeeResponse {
  id: string;
  description: string;
  amount: number;
}

export interface TuitionFeeRequest {
  description: string;
  amount: number;
}

// Hóa đơn phía Kế toán kèm họ tên trẻ. issuedAtUtc là thời điểm lập, theo UTC. paymentCode là mã thanh toán do server
// sinh lúc lập, không đổi khi sửa (D21 mục 1); phụ huynh ghi mã này vào nội dung chuyển khoản
export interface InvoiceResponse {
  id: string;
  childId: string;
  childFullName: string;
  amount: number;
  description: string;
  status: InvoiceStatus;
  issuedAtUtc: string;
  paymentCode: string;
}

// Hóa đơn phía Phụ huynh: FR-TUITION-05, UC-TUITION-04, D45
// Chỉ trả số tiền, mô tả (kỳ thu), trạng thái và thời điểm lập; không kèm họ tên trẻ hay biểu phí
export interface ChildInvoiceResponse {
  id: string;
  amount: number;
  description: string;
  status: InvoiceStatus;
  issuedAtUtc: string;
}

// Dùng cho cả lập và sửa. Không có trạng thái: hóa đơn mới luôn unpaid do server đặt (BR-TUITION-09)
export interface InvoiceRequest {
  childId: string;
  amount: number;
  description: string;
}

// Chỉ hình thức và mã giao dịch; số tiền, thời điểm, người ghi nhận do server đặt (BR-TUITION-11).
// Tiền mặt gửi externalReference null
export interface RecordPaymentRequest {
  paymentMethod: PaymentMethod;
  externalReference: string | null;
}

// Phạm vi lập hóa đơn hàng loạt, khớp InvoiceBulkScopeTypes của backend (FR-TUITION-10), phân biệt hoa thường
export type InvoiceBulkScopeType = "class" | "gradeLevel" | "school";

export const INVOICE_BULK_SCOPE_LABELS: Record<InvoiceBulkScopeType, string> = {
  class: "Một lớp",
  gradeLevel: "Một khối",
  school: "Toàn trường",
};

// id là chuỗi: Guid của lớp, id khối dạng "2" (gửi số → 400); toàn trường gửi null
export interface BulkInvoiceScope {
  type: InvoiceBulkScopeType;
  id: string | null;
}

// Body chung của xem trước và lập. Không có trạng thái: hóa đơn mới luôn unpaid (BR-TUITION-09)
export interface BulkInvoiceRequest {
  tuitionFeeId: string;
  amount: number;
  description: string;
  scope: BulkInvoiceScope;
}

// Lý do một trẻ bị bỏ qua, khớp InvoiceSkipReasons của backend
export type InvoiceSkipReason = "DuplicateDescription";

export const INVOICE_SKIP_REASON_LABELS: Record<InvoiceSkipReason, string> = {
  DuplicateDescription: "đã có hóa đơn cùng mô tả",
};

// D45: chỉ id, họ tên trẻ bị bỏ qua và lý do
export interface BulkInvoiceSkippedChild {
  childId: string;
  childFullName: string;
  reason: InvoiceSkipReason;
}

export interface BulkInvoicePreviewResponse {
  creatableCount: number;
  skipped: BulkInvoiceSkippedChild[];
}

export interface BulkInvoiceResponse {
  createdCount: number;
  skipped: BulkInvoiceSkippedChild[];
}

export interface PaymentResponse {
  id: string;
  invoiceId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  externalReference: string | null;
  paidAtUtc: string;
}

// Thông tin chuyển khoản của một hóa đơn unpaid thuộc con mình (FR-TUITION-07, D21 mục 1, D45).
// transferContent là mã thanh toán; qrImageUrl do backend dựng tới img.vietqr.io, frontend chỉ hiển thị
export interface PaymentInstructionResponse {
  bankName: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  transferContent: string;
  qrImageUrl: string;
}

// Ngân hàng giả lập (D57): chỉ số tiền và nội dung; tài khoản nhận luôn là tài khoản của trường
export interface MockBankTransferRequest {
  amount: number;
  content: string;
}

// Biên lai như app ngân hàng thật, không kèm kết quả đối soát vì ngân hàng không biết hóa đơn (D57)
export interface MockBankReceipt {
  transactionId: string;
  amount: number;
  content: string;
  transactionAtUtc: string;
}
