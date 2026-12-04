import { BANK_TRANSACTION_STATUS_LABELS, type BankTransactionStatus } from "@/types/bank-transaction";

// Tông theo design-system.md §3.2, cùng khuôn InvoiceStatusBadge: "Đã khớp" tích cực, "Chưa khớp" cảnh báo (cần Kế
// toán xử lý), "Đã xử lý ngoài" trung tính (đã xong, không còn việc gì)
const STATUS_TONES: Record<BankTransactionStatus, { badge: string; dot: string }> = {
  Matched: { badge: "bg-primary-fixed/40 text-primary", dot: "bg-primary" },
  Unmatched: { badge: "bg-amber-100 text-amber-800", dot: "bg-amber-600" },
  Dismissed: { badge: "bg-slate-100 text-outline", dot: "bg-outline" },
};

export function BankTransactionStatusBadge({ status }: { status: BankTransactionStatus }) {
  const tone = STATUS_TONES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden="true"></span>
      {BANK_TRANSACTION_STATUS_LABELS[status]}
    </span>
  );
}
