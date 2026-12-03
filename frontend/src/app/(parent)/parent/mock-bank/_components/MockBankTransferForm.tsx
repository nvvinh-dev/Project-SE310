"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { ApiErrorAlert, Button, ConfirmDialog, ErrorAlert, Input } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMoney } from "@/lib/format";
import type { MockBankReceipt } from "@/types/tuition";
import { useMockBankTransfer } from "../_lib/mock-bank-api";
import {
  MAX_MOCK_BANK_CONTENT_LENGTH,
  mockBankAmountRules,
  mockBankContentRules,
  validateMockBankAmount,
  type MockBankFormValues,
} from "../_lib/mock-bank-rules";
import { MockBankReceiptCard } from "./MockBankReceiptCard";

const EMPTY_VALUES: MockBankFormValues = { amount: "", content: "" };

// Query amount chỉ nhận chuỗi chữ số, giá trị lạ thì để trống cho phụ huynh tự nhập
function readPrefill(searchParams: URLSearchParams): MockBankFormValues {
  const amount = searchParams.get("amount") ?? "";
  return {
    amount: /^\d+$/.test(amount) ? amount : "",
    content: searchParams.get("content") ?? "",
  };
}

// SCR-PAR-10 vùng 2, 3 — Form chuyển khoản và biên lai (D57, UC-TUITION-07, AC-TUITION-27).
// Số tiền, nội dung điền sẵn từ SCR-PAR-06 và sửa được; tài khoản nhận là nhãn cố định vì backend tự điền
// tài khoản của trường
export function MockBankTransferForm() {
  const searchParams = useSearchParams();
  const transfer = useMockBankTransfer();
  const isPending = transfer.isPending;
  const [isConfirming, setIsConfirming] = useState(false);
  const [receipt, setReceipt] = useState<MockBankReceipt | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MockBankFormValues>({ defaultValues: readPrefill(searchParams) });
  const amount = useWatch({ control, name: "amount" });
  const content = useWatch({ control, name: "content" });
  const trimmedAmount = amount.trim();
  const trimmedContent = content.trim();
  // Số tiền hợp lệ thì đọc lại dạng 1.500.000 ₫ ngay dưới ô để khỏi gõ thừa, thiếu số 0
  const isAmountValid = validateMockBankAmount(amount) === true;

  const submit = () =>
    transfer.mutate(
      { amount: Number(trimmedAmount), content: trimmedContent },
      {
        // Thành công: hiện biên lai, xóa form (SCR-PAR-10 Hành vi 2)
        onSuccess: (data) => {
          setIsConfirming(false);
          setReceipt(data);
          reset(EMPTY_VALUES);
        },
        // Lỗi: giữ nguyên chữ đã nhập, coi như chưa chuyển (SCR-PAR-10 Hành vi 3)
        onError: () => setIsConfirming(false),
      }
    );

  // SCR-PAR-10 Hành vi 3 và ui-screens.md §4.2 dòng 502: 502 hiện message của backend. Riêng 404 nghĩa là backend
  // không bật ngân hàng giả lập (route bị gỡ, D46 mục 2) và màn hình phải ghi "Ngân hàng giả lập đang tắt."
  // thay cho câu chung "Không tìm thấy đường dẫn yêu cầu." — ngoại lệ duy nhất do đặc tả màn hình quy định
  const transferError = transfer.error ? toApiError(transfer.error) : null;

  return (
    <div className="space-y-6 min-w-0">
      {receipt && <MockBankReceiptCard receipt={receipt} />}

      <section
        aria-labelledby="mock-bank-form-title"
        className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 sm:p-6 shadow-sm space-y-4 min-w-0"
      >
        <h2 id="mock-bank-form-title" className="text-lg font-bold text-on-surface">
          Chuyển khoản
        </h2>

        <form
          onSubmit={handleSubmit(() => {
            transfer.reset();
            setIsConfirming(true);
          })}
          noValidate
          className="space-y-4"
        >
          {transferError &&
            (transferError.status === 404 ? (
              <ErrorAlert title="Không thực hiện được" message="Ngân hàng giả lập đang tắt." />
            ) : (
              <ApiErrorAlert error={transfer.error} />
            ))}

          <div className="space-y-1.5 min-w-0">
            <p className="text-sm font-semibold text-on-surface">Chuyển đến</p>
            <p className="rounded-2xl border border-slate-200 bg-surface-container-low px-4 py-2.5 text-sm text-on-surface">
              Tài khoản của trường
            </p>
          </div>

          {/* Ô chữ với bàn phím số thay cho type="number": không tự làm tròn, không nhận "1e6" */}
          <Input
            label="Số tiền (₫)"
            required
            inputMode="numeric"
            autoComplete="off"
            disabled={isPending}
            error={errors.amount?.message}
            helperText={isAmountValid ? formatMoney(Number(trimmedAmount)) : undefined}
            {...register("amount", mockBankAmountRules)}
          />

          <div className="space-y-1">
            <Input
              label="Nội dung"
              required
              autoComplete="off"
              disabled={isPending}
              error={errors.content?.message}
              {...register("content", mockBankContentRules)}
            />
            <p
              className={`text-right text-xs font-medium ${
                trimmedContent.length > MAX_MOCK_BANK_CONTENT_LENGTH
                  ? "text-error font-bold"
                  : "text-on-surface-variant"
              }`}
            >
              {trimmedContent.length}/{MAX_MOCK_BANK_CONTENT_LENGTH}
            </p>
            <p className="sr-only" aria-live="polite">
              {trimmedContent.length > MAX_MOCK_BANK_CONTENT_LENGTH
                ? `Nội dung đang vượt quá ${MAX_MOCK_BANK_CONTENT_LENGTH} ký tự`
                : ""}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:justify-end">
            <Button type="submit" isLoading={isPending} className="min-h-11 sm:min-h-0">
              Chuyển khoản
            </Button>
          </div>
        </form>
      </section>

      {/* Chuyển khoản không hoàn tác được nên luôn qua hộp thoại xác nhận (ui-screens.md §4.3) */}
      {isConfirming && (
        <ConfirmDialog
          isOpen
          onClose={() => setIsConfirming(false)}
          onConfirm={submit}
          isLoading={isPending}
          variant="primary"
          title="Xác nhận chuyển khoản?"
          confirmText="Chuyển khoản"
          cancelText="Quay lại"
          message={
            <div className="space-y-2 text-left">
              <p>
                Chuyển <strong className="text-on-surface tabular-nums">{formatMoney(Number(trimmedAmount))}</strong>{" "}
                vào tài khoản của trường với nội dung:
              </p>
              <p className="rounded-xl bg-surface-container-low px-3 py-2 font-semibold text-on-surface wrap-anywhere whitespace-pre-wrap">
                {trimmedContent}
              </p>
              <p>Giao dịch đã chuyển không hủy được.</p>
            </div>
          }
        />
      )}
    </div>
  );
}
