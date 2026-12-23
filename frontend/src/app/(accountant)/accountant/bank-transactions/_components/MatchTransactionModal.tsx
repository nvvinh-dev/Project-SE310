"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { ApiErrorAlert, Button, ConfirmDialog, ErrorAlert, Icons, LoadingSpinner, Modal, Select } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMoney } from "@/lib/format";
import type { BankTransactionResponse } from "@/types/bank-transaction";
import type { InvoiceResponse } from "@/types/tuition";
import { useInvoices } from "../../tuition/_lib/tuition-api";
import { useMatchBankTransaction } from "../_lib/bank-transactions-api";
import { invoiceIdRules, type MatchTransactionFormValues } from "../_lib/bank-transaction-rules";
import { TransactionSummary } from "./TransactionSummary";

interface MatchTransactionModalProps {
  transaction: BankTransactionResponse;
  onClose: () => void;
  onSuccess: (transaction: BankTransactionResponse) => void;
}

const UNPAID_FILTERS = { childId: null, status: "unpaid" } as const;

// SCR-ACC-08 vùng 3, 4 (FR-TUITION-09): chọn hóa đơn trong Modal rồi xác nhận lại bằng ConfirmDialog vì gán không hoàn
// tác được (BR-TUITION-16), cùng khuôn RecordPaymentModal
export function MatchTransactionModal({ transaction, onClose, onSuccess }: MatchTransactionModalProps) {
  const match = useMatchBankTransaction();
  // Có giá trị là đang ở bước xác nhận. Chụp hóa đơn lúc sang bước 2, để danh sách tải lại không làm đổi nội dung xác nhận
  const [confirmedInvoice, setConfirmedInvoice] = useState<InvoiceResponse | null>(null);
  // Quay lại bước 1 thì ô chọn hiện lại hóa đơn vừa xác nhận
  const [lastInvoiceId, setLastInvoiceId] = useState("");

  if (confirmedInvoice) {
    return (
      <ConfirmMatchDialog
        transaction={transaction}
        invoice={confirmedInvoice}
        isPending={match.isPending}
        error={match.error}
        onBack={() => {
          match.reset();
          setLastInvoiceId(confirmedInvoice.id);
          setConfirmedInvoice(null);
        }}
        onConfirm={() =>
          match.mutate({ id: transaction.id, body: { invoiceId: confirmedInvoice.id } }, { onSuccess })
        }
      />
    );
  }

  return (
    <SelectInvoiceForm
      transaction={transaction}
      defaultInvoiceId={lastInvoiceId}
      onClose={onClose}
      onNext={setConfirmedInvoice}
    />
  );
}

interface SelectInvoiceFormProps {
  transaction: BankTransactionResponse;
  defaultInvoiceId: string;
  onClose: () => void;
  onNext: (invoice: InvoiceResponse) => void;
}

function invoiceOptionLabel(invoice: InvoiceResponse) {
  return `${invoice.childFullName} · ${invoice.description} · ${invoice.paymentCode}`;
}

// Bước 1: danh sách hóa đơn "Chưa thanh toán", lọc phía client theo đúng số tiền giao dịch (backend trả 409 khi lệch).
// Không chọn sẵn hóa đơn nào, kể cả khi chỉ có một (ui-screens.md §4.3)
function SelectInvoiceForm({ transaction, defaultInvoiceId, onClose, onNext }: SelectInvoiceFormProps) {
  const invoicesQuery = useInvoices(UNPAID_FILTERS);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MatchTransactionFormValues>({
    defaultValues: { invoiceId: defaultInvoiceId },
  });

  const candidates = (invoicesQuery.data ?? []).filter((invoice) => invoice.amount === transaction.amount);
  const loadError = invoicesQuery.isError ? toApiError(invoicesQuery.error).message : null;
  const retry = () => void invoicesQuery.refetch();

  const goToConfirm = handleSubmit(({ invoiceId }) => {
    const invoice = candidates.find((item) => item.id === invoiceId);
    if (invoice) onNext(invoice);
  });

  const hasCandidates = invoicesQuery.data !== undefined && candidates.length > 0;

  return (
    <Modal isOpen onClose={onClose} size="lg" title="Gán vào hóa đơn">
      <form onSubmit={goToConfirm} noValidate className="space-y-4">
        <TransactionSummary transaction={transaction} />

        {invoicesQuery.isPending ? (
          <LoadingSpinner label="Đang tải hóa đơn chưa thanh toán..." />
        ) : loadError !== null && invoicesQuery.data === undefined ? (
          <ErrorAlert title="Không tải được danh sách hóa đơn" message={loadError} onRetry={retry} />
        ) : (
          <>
            {loadError !== null && (
              <ErrorAlert title="Không tải lại được danh sách hóa đơn" message={loadError} onRetry={retry} />
            )}
            {hasCandidates ? (
              <Select
                label={`Hóa đơn chưa thanh toán có số tiền ${formatMoney(transaction.amount)}`}
                required
                placeholder="Chọn hóa đơn"
                options={candidates.map((invoice) => ({ value: invoice.id, label: invoiceOptionLabel(invoice) }))}
                error={errors.invoiceId?.message}
                {...register("invoiceId", invoiceIdRules)}
              />
            ) : (
              <p className="rounded-2xl border border-slate-200/90 bg-surface-container-low/60 p-4 text-sm text-on-surface">
                Không có hóa đơn chưa thanh toán nào có số tiền {formatMoney(transaction.amount)}. Nếu đây là tiền
                chuyển thừa hay thiếu, hãy hoàn lại cho phụ huynh rồi đánh dấu đã xử lý.
              </p>
            )}
          </>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Button variant="outline" onClick={onClose} className="flex-1 min-h-11 sm:min-h-0">
            Hủy
          </Button>
          <Button type="submit" disabled={!hasCandidates} className="flex-1 min-h-11 sm:min-h-0">
            Tiếp tục
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface ConfirmMatchDialogProps {
  transaction: BankTransactionResponse;
  invoice: InvoiceResponse;
  isPending: boolean;
  error: unknown;
  onBack: () => void;
  onConfirm: () => void;
}

// Bước 2: lỗi API (404, 409 giao dịch hay hóa đơn vừa được xử lý ở nơi khác) hiện ngay trong hộp thoại; danh sách đã
// tự tải lại. Chỉ đóng khi thành công; Quay lại là về bước 1
function ConfirmMatchDialog({ transaction, invoice, isPending, error, onBack, onConfirm }: ConfirmMatchDialogProps) {
  return (
    <ConfirmDialog
      isOpen
      onClose={onBack}
      onConfirm={onConfirm}
      isLoading={isPending}
      title="Xác nhận gán giao dịch"
      cancelText="Quay lại"
      confirmText="Gán"
      message={
        <div className="w-full min-w-0 space-y-3 text-left">
          <p className="text-on-surface wrap-anywhere">
            Gán giao dịch <span className="font-mono break-all">{transaction.transactionId}</span> (
            {formatMoney(transaction.amount)}) vào hóa đơn “{invoice.description}” của{" "}
            <span className="font-semibold">{invoice.childFullName}</span>.
          </p>
          <p className="flex items-start gap-2 font-semibold text-amber-800">
            <span className="shrink-0 text-amber-600" aria-hidden="true">
              <Icons.Alert />
            </span>
            Hóa đơn sẽ chuyển “Đã thanh toán”. Không hoàn tác được.
          </p>
          <ApiErrorAlert error={error} />
        </div>
      }
    />
  );
}
