"use client";

import {
  Button,
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableError,
  TableHead,
  TableHeader,
  TableLoading,
  TableRow,
} from "@/components";
// Hàm chung đổi thời điểm Utc sang dd/MM/yyyy HH:mm giờ Việt Nam (ui-screens.md §4.4), không riêng cho số đo
import { formatMeasurementDateTime } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import { UNMATCHED_REASON_LABELS, type BankTransactionResponse } from "@/types/bank-transaction";
import { BankTransactionStatusBadge } from "./BankTransactionStatusBadge";

// Cỡ trang mặc định của frontend-conventions.md §3.4; SCR-ACC-08 không ghi cỡ riêng
export const BANK_TRANSACTION_PAGE_SIZE = 20;
const TABLE_COLUMNS = 7;

interface BankTransactionListProps {
  // undefined là chưa tải được lần nào
  transactions: BankTransactionResponse[] | undefined;
  isInitialLoading: boolean;
  // Lỗi thay cả danh sách, chỉ khi chưa có dữ liệu
  fullError: string | null;
  onRetry: () => void;
  emptyTitle: string;
  emptyMessage: string;
  page: number;
  onPageChange: (page: number) => void;
  onMatch: (transaction: BankTransactionResponse) => void;
  onDismiss: (transaction: BankTransactionResponse) => void;
}

// Cột "Lý do / Hóa đơn": đã khớp thì hiện hóa đơn (mô tả, họ tên trẻ); chưa khớp thì lý do; đã xử lý ngoài thì lý
// do kèm ghi chú (SCR-ACC-08, vùng 2)
function ResolutionDetail({ transaction }: { transaction: BankTransactionResponse }) {
  if (transaction.status === "Matched") {
    return (
      <div className="min-w-0 space-y-0.5">
        <p className="text-on-surface wrap-anywhere">{transaction.invoiceDescription}</p>
        <p className="text-xs text-on-surface-variant wrap-anywhere">
          {transaction.invoiceChildFullName}
          {transaction.invoicePaymentCode && ` · ${transaction.invoicePaymentCode}`}
        </p>
      </div>
    );
  }

  const reason = transaction.unmatchedReason ? UNMATCHED_REASON_LABELS[transaction.unmatchedReason] : null;

  return (
    <div className="min-w-0 space-y-0.5">
      {reason && <p className="text-on-surface">{reason}</p>}
      {transaction.status === "Dismissed" && transaction.resolutionNote && (
        <p className="text-xs text-on-surface-variant whitespace-pre-wrap wrap-anywhere">
          Ghi chú: {transaction.resolutionNote}
        </p>
      )}
    </div>
  );
}

// Chỉ giao dịch "Chưa khớp" có thao tác (SCR-ACC-08, Hành vi 1). Không có hoàn tác, sửa hay xóa (BR-TUITION-16)
function TransactionActions({
  transaction,
  onMatch,
  onDismiss,
}: {
  transaction: BankTransactionResponse;
  onMatch: (transaction: BankTransactionResponse) => void;
  onDismiss: (transaction: BankTransactionResponse) => void;
}) {
  if (transaction.status !== "Unmatched") return <span className="text-on-surface-variant">—</span>;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={() => onMatch(transaction)} className="min-h-11 sm:min-h-0">
        Gán
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDismiss(transaction)} className="min-h-11 sm:min-h-0">
        Đánh dấu
      </Button>
    </div>
  );
}

export function BankTransactionList({
  transactions,
  isInitialLoading,
  fullError,
  onRetry,
  emptyTitle,
  emptyMessage,
  page,
  onPageChange,
  onMatch,
  onDismiss,
}: BankTransactionListProps) {
  const all = transactions ?? [];

  // Giữ thứ tự backend trả về (mới nhất trước). Danh sách ngắn lại sau khi tải lại thì không đứng ở trang đã hết dữ liệu
  const totalPages = Math.max(1, Math.ceil(all.length / BANK_TRANSACTION_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = all.slice(
    (currentPage - 1) * BANK_TRANSACTION_PAGE_SIZE,
    currentPage * BANK_TRANSACTION_PAGE_SIZE
  );

  return (
    <div className="space-y-2">
      {/* Màn hình rộng (từ 1280px): bảng */}
      <div className="hidden xl:block">
        <Table>
          <TableHeader>
            <tr>
              <TableHead>Thời điểm</TableHead>
              <TableHead>Mã giao dịch</TableHead>
              <TableHead>Số tiền</TableHead>
              <TableHead>Nội dung</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Lý do / Hóa đơn</TableHead>
              <TableHead>Thao tác</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {isInitialLoading ? (
              <TableLoading colSpan={TABLE_COLUMNS} />
            ) : fullError !== null ? (
              <TableError colSpan={TABLE_COLUMNS} message={fullError} onRetry={onRetry} />
            ) : pageItems.length === 0 ? (
              <TableEmpty colSpan={TABLE_COLUMNS} title={emptyTitle} message={emptyMessage} />
            ) : (
              pageItems.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell className="text-on-surface-variant whitespace-nowrap">
                    {formatMeasurementDateTime(transaction.transactionAtUtc)}
                  </TableCell>
                  <TableCell className="max-w-40 font-mono text-xs break-all">{transaction.transactionId}</TableCell>
                  <TableCell className="font-semibold whitespace-nowrap">{formatMoney(transaction.amount)}</TableCell>
                  <TableCell className="max-w-56 whitespace-pre-wrap wrap-anywhere">
                    {transaction.content || <span className="text-on-surface-variant">(trống)</span>}
                  </TableCell>
                  <TableCell>
                    <BankTransactionStatusBadge status={transaction.status} />
                  </TableCell>
                  <TableCell className="max-w-64">
                    <ResolutionDetail transaction={transaction} />
                  </TableCell>
                  <TableCell>
                    <TransactionActions transaction={transaction} onMatch={onMatch} onDismiss={onDismiss} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dưới 1280px (tablet, điện thoại, laptop nhỏ có sidebar): mỗi giao dịch một thẻ */}
      <div className="xl:hidden">
        {isInitialLoading ? (
          <LoadingSpinner label="Đang tải danh sách giao dịch..." />
        ) : fullError !== null ? (
          <ErrorAlert message={fullError} onRetry={onRetry} />
        ) : pageItems.length === 0 ? (
          <EmptyState title={emptyTitle} message={emptyMessage} />
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pageItems.map((transaction) => (
              <li
                key={transaction.id}
                className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-lg font-bold text-on-surface">{formatMoney(transaction.amount)}</p>
                    <p className="text-xs text-on-surface-variant">
                      {formatMeasurementDateTime(transaction.transactionAtUtc)}
                    </p>
                  </div>
                  <BankTransactionStatusBadge status={transaction.status} />
                </div>
                <dl className="space-y-1.5 text-sm">
                  <div>
                    <dt className="text-xs text-on-surface-variant">Nội dung</dt>
                    <dd className="text-on-surface whitespace-pre-wrap wrap-anywhere">
                      {transaction.content || <span className="text-on-surface-variant">(trống)</span>}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Mã giao dịch</dt>
                    <dd className="font-mono text-xs text-on-surface break-all">{transaction.transactionId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">
                      {transaction.status === "Matched" ? "Hóa đơn" : "Lý do"}
                    </dt>
                    <dd>
                      <ResolutionDetail transaction={transaction} />
                    </dd>
                  </div>
                </dl>
                {transaction.status === "Unmatched" && (
                  <TransactionActions transaction={transaction} onMatch={onMatch} onDismiss={onDismiss} />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Chỉ hiện khi có hơn một trang và đã có dữ liệu (frontend-conventions.md §3.4) */}
      {!isInitialLoading && fullError === null && totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={all.length}
          pageSize={BANK_TRANSACTION_PAGE_SIZE}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
