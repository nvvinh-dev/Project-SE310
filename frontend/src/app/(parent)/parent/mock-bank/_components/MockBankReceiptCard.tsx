import Link from "next/link";
import { formatVietnamDateTime } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import type { MockBankReceipt } from "@/types/tuition";

// SCR-PAR-10 vùng 3 — Biên lai. Cố ý không nói hóa đơn đã thanh toán chưa: ngân hàng không biết hóa đơn,
// việc khớp là của đối soát (D57, SCR-PAR-10 Hành vi 2)
export function MockBankReceiptCard({ receipt }: { receipt: MockBankReceipt }) {
  return (
    <section
      role="status"
      aria-labelledby="mock-bank-receipt-title"
      className="rounded-3xl border border-primary/20 bg-primary-fixed/30 p-4 sm:p-6 shadow-sm space-y-3 min-w-0"
    >
      <h2 id="mock-bank-receipt-title" className="text-lg font-bold text-on-surface">
        Biên lai chuyển khoản
      </h2>
      <dl className="grid grid-cols-1 sm:grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm min-w-0">
        <dt className="text-on-surface-variant">Mã giao dịch</dt>
        <dd className="font-mono font-semibold text-on-surface wrap-anywhere">{receipt.transactionId}</dd>
        <dt className="text-on-surface-variant">Số tiền</dt>
        <dd className="font-semibold text-on-surface tabular-nums">{formatMoney(receipt.amount)}</dd>
        <dt className="text-on-surface-variant">Nội dung</dt>
        <dd className="font-semibold text-on-surface wrap-anywhere whitespace-pre-wrap">
          &ldquo;{receipt.content}&rdquo;
        </dd>
        <dt className="text-on-surface-variant">Thời điểm</dt>
        <dd className="font-semibold text-on-surface tabular-nums">
          {formatVietnamDateTime(receipt.transactionAtUtc)}
        </dd>
      </dl>
      <p className="text-sm text-on-surface-variant leading-relaxed">
        Quay lại{" "}
        <Link
          href="/parent/tuition"
          className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80"
        >
          &ldquo;Học phí và hóa đơn&rdquo;
        </Link>{" "}
        và bấm kiểm tra lại trạng thái.
      </p>
    </section>
  );
}
