"use client";

import { useEffect, useState } from "react";
import { ErrorAlert, NoticeBanner, Select } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMoney } from "@/lib/format";
import {
  BANK_TRANSACTION_STATUSES,
  BANK_TRANSACTION_STATUS_LABELS,
  type BankTransactionResponse,
  type BankTransactionStatus,
} from "@/types/bank-transaction";
import { useBankTransactions } from "./_lib/bank-transactions-api";
import { BankTransactionList } from "./_components/BankTransactionList";
import { DismissTransactionModal } from "./_components/DismissTransactionModal";
import { MatchTransactionModal } from "./_components/MatchTransactionModal";

const ALL = "";

const STATUS_FILTER_OPTIONS = [
  ...BANK_TRANSACTION_STATUSES.map((status) => ({ value: status, label: BANK_TRANSACTION_STATUS_LABELS[status] })),
  { value: ALL, label: "Tất cả" },
];

function isBankTransactionStatus(value: string): value is BankTransactionStatus {
  return (BANK_TRANSACTION_STATUSES as string[]).includes(value);
}

// SCR-ACC-08 (FR-TUITION-09): Kế toán xem giao dịch ngân hàng vào tài khoản của trường và xử lý giao dịch chưa tự khớp:
// gán vào một hóa đơn hoặc đánh dấu đã xử lý ngoài hệ thống (D21 mục 3). Không hoàn tác, sửa hay xóa giao dịch
// (BR-TUITION-16); người và thời điểm xử lý do backend lấy từ phiên (D44 mục 4)
export default function BankTransactionsPage() {
  // Mặc định "Chưa khớp": việc Kế toán cần làm (SCR-ACC-08, vùng 1)
  const [status, setStatus] = useState<string>("Unmatched");
  const [page, setPage] = useState(1);
  const [matchTarget, setMatchTarget] = useState<BankTransactionResponse | null>(null);
  const [dismissTarget, setDismissTarget] = useState<BankTransactionResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const statusFilter = isBankTransactionStatus(status) ? status : null;
  const transactionsQuery = useBankTransactions(statusFilter);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const transactions = transactionsQuery.data;

  // Lỗi khi chưa có dữ liệu thì thay cả danh sách; lỗi lúc tải lại thì giữ danh sách cũ và báo ở trên
  const loadError = transactionsQuery.isError ? toApiError(transactionsQuery.error).message : null;
  const retry = () => void transactionsQuery.refetch();

  const emptyTitle =
    statusFilter === "Unmatched"
      ? "Không có giao dịch nào cần đối soát."
      : statusFilter === null
        ? "Chưa có giao dịch nào"
        : `Không có giao dịch “${BANK_TRANSACTION_STATUS_LABELS[statusFilter]}”`;
  const emptyMessage =
    statusFilter === "Unmatched"
      ? "Giao dịch có đúng mã thanh toán và số tiền sẽ tự khớp với hóa đơn."
      : "Giao dịch chuyển khoản vào tài khoản của trường sẽ hiện ở đây.";

  return (
    <div className="py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-on-surface">Đối soát chuyển khoản</h1>
        <p className="text-sm text-on-surface-variant">
          Xem giao dịch chuyển vào tài khoản của trường và xử lý giao dịch chưa tự khớp với hóa đơn.
        </p>
      </div>

      {notice && <NoticeBanner message={notice} onClose={() => setNotice(null)} />}

      <section aria-labelledby="transactions-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="transactions-heading" className="text-lg font-bold text-on-surface">
            Giao dịch
          </h2>
          <div className="sm:w-56">
            <Select
              aria-label="Lọc theo trạng thái"
              options={STATUS_FILTER_OPTIONS}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {loadError && transactions && (
          <ErrorAlert title="Không tải lại được danh sách giao dịch" message={loadError} onRetry={retry} />
        )}

        <BankTransactionList
          transactions={transactions}
          isInitialLoading={transactionsQuery.isPending}
          fullError={loadError !== null && !transactions ? loadError : null}
          onRetry={retry}
          emptyTitle={emptyTitle}
          emptyMessage={emptyMessage}
          page={page}
          onPageChange={setPage}
          onMatch={(transaction) => {
            setNotice(null);
            setMatchTarget(transaction);
          }}
          onDismiss={(transaction) => {
            setNotice(null);
            setDismissTarget(transaction);
          }}
        />
      </section>

      {matchTarget && (
        <MatchTransactionModal
          transaction={matchTarget}
          onClose={() => setMatchTarget(null)}
          onSuccess={(result) => {
            setMatchTarget(null);
            setNotice(
              `Đã gán giao dịch ${formatMoney(result.amount)} vào hóa đơn “${result.invoiceDescription ?? ""}” của ${result.invoiceChildFullName ?? ""}. Hóa đơn đã chuyển “Đã thanh toán”.`
            );
          }}
        />
      )}

      {dismissTarget && (
        <DismissTransactionModal
          transaction={dismissTarget}
          onClose={() => setDismissTarget(null)}
          onSuccess={(result) => {
            setDismissTarget(null);
            setNotice(`Đã đánh dấu giao dịch ${formatMoney(result.amount)} là đã xử lý ngoài hệ thống.`);
          }}
        />
      )}
    </div>
  );
}
