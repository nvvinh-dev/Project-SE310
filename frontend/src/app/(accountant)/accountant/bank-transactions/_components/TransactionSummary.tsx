import { formatMeasurementDateTime } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import type { BankTransactionResponse } from "@/types/bank-transaction";

// Dòng nhắc giao dịch đang xử lý, dùng ở cả hai hộp thoại của SCR-ACC-08
export function TransactionSummary({ transaction }: { transaction: BankTransactionResponse }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-surface-container-low/60 p-4 text-sm space-y-1">
      <p className="font-semibold text-on-surface">{formatMoney(transaction.amount)}</p>
      <p className="text-on-surface whitespace-pre-wrap wrap-anywhere">
        “{transaction.content || "(nội dung trống)"}”
      </p>
      <p className="text-xs text-on-surface-variant">
        {formatMeasurementDateTime(transaction.transactionAtUtc)} ·{" "}
        <span className="font-mono break-all">{transaction.transactionId}</span>
      </p>
    </div>
  );
}
