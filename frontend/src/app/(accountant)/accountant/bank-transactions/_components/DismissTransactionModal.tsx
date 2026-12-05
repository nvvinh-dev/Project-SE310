"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ApiErrorAlert, Button, ConfirmDialog, Icons, Modal, Textarea } from "@/components";
import type { BankTransactionResponse } from "@/types/bank-transaction";
import { useDismissBankTransaction } from "../_lib/bank-transactions-api";
import {
  MAX_RESOLUTION_NOTE_LENGTH,
  resolutionNoteRules,
  type DismissTransactionFormValues,
} from "../_lib/bank-transaction-rules";
import { TransactionSummary } from "./TransactionSummary";

interface DismissTransactionModalProps {
  transaction: BankTransactionResponse;
  onClose: () => void;
  onSuccess: (transaction: BankTransactionResponse) => void;
}

// SCR-ACC-08 vùng 5, Hành vi 3 (FR-TUITION-09): nhập ghi chú trong Modal rồi xác nhận lại bằng ConfirmDialog vì giao
// dịch sẽ không gán được vào hóa đơn nào nữa (BR-TUITION-16)
export function DismissTransactionModal({ transaction, onClose, onSuccess }: DismissTransactionModalProps) {
  const dismiss = useDismissBankTransaction();
  // Có giá trị là đang ở bước xác nhận; quay lại bước 1 thì ô ghi chú hiện lại nội dung vừa nhập
  const [confirmedNote, setConfirmedNote] = useState<string | null>(null);
  const [lastNote, setLastNote] = useState("");

  if (confirmedNote !== null) {
    return (
      <ConfirmDialog
        isOpen
        onClose={() => {
          dismiss.reset();
          setLastNote(confirmedNote);
          setConfirmedNote(null);
        }}
        onConfirm={() =>
          dismiss.mutate({ id: transaction.id, body: { note: confirmedNote.trim() } }, { onSuccess })
        }
        isLoading={dismiss.isPending}
        title="Xác nhận đánh dấu đã xử lý ngoài"
        cancelText="Quay lại"
        confirmText="Đánh dấu"
        variant="warning"
        message={
          <div className="w-full min-w-0 space-y-3 text-left">
            <TransactionSummary transaction={transaction} />
            <p className="text-on-surface whitespace-pre-wrap wrap-anywhere">
              <span className="text-on-surface-variant">Ghi chú: </span>
              {confirmedNote.trim()}
            </p>
            <p className="flex items-start gap-2 font-semibold text-amber-800">
              <span className="shrink-0 text-amber-600" aria-hidden="true">
                <Icons.Alert />
              </span>
              Giao dịch sẽ không gán được vào hóa đơn nào nữa. Không hoàn tác được.
            </p>
            <ApiErrorAlert error={dismiss.error} />
          </div>
        }
      />
    );
  }

  return <DismissNoteForm transaction={transaction} defaultNote={lastNote} onClose={onClose} onNext={setConfirmedNote} />;
}

interface DismissNoteFormProps {
  transaction: BankTransactionResponse;
  defaultNote: string;
  onClose: () => void;
  onNext: (note: string) => void;
}

function DismissNoteForm({ transaction, defaultNote, onClose, onNext }: DismissNoteFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<DismissTransactionFormValues>({ defaultValues: { note: defaultNote } });

  const note = useWatch({ control, name: "note" });

  return (
    <Modal isOpen onClose={onClose} size="lg" title="Đánh dấu đã xử lý ngoài hệ thống">
      <form onSubmit={handleSubmit(({ note: value }) => onNext(value))} noValidate className="space-y-4">
        <TransactionSummary transaction={transaction} />

        <Textarea
          label="Ghi chú"
          required
          autoFocus
          rows={3}
          maxLength={MAX_RESOLUTION_NOTE_LENGTH}
          showCount
          currentValue={note ?? ""}
          placeholder="Ví dụ: Đã hoàn lại 500.000 đ chuyển thừa cho phụ huynh"
          helperText="Giao dịch sẽ không gán được vào hóa đơn nào nữa."
          error={errors.note?.message}
          {...register("note", resolutionNoteRules)}
        />

        <div className="flex items-center gap-3 pt-2">
          <Button variant="outline" onClick={onClose} className="flex-1 min-h-11 sm:min-h-0">
            Hủy
          </Button>
          <Button type="submit" className="flex-1 min-h-11 sm:min-h-0">
            Tiếp tục
          </Button>
        </div>
      </form>
    </Modal>
  );
}
