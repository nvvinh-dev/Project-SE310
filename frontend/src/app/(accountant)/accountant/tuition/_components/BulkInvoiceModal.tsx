"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  ApiErrorAlert,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Icons,
  Input,
  LoadingSpinner,
  Modal,
  Select,
  Textarea,
} from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMoney } from "@/lib/format";
import {
  INVOICE_BULK_SCOPE_LABELS,
  INVOICE_SKIP_REASON_LABELS,
  type BulkInvoicePreviewResponse,
  type BulkInvoiceRequest,
  type BulkInvoiceResponse,
  type BulkInvoiceSkippedChild,
  type InvoiceBulkScopeType,
  type InvoiceSkipReason,
  type TuitionFeeResponse,
} from "@/types/tuition";
import {
  useBulkInvoiceClasses,
  useCreateBulkInvoices,
  usePreviewBulkInvoices,
  type BulkInvoiceClass,
} from "../_lib/tuition-api";
import {
  amountRules,
  bulkClassRules,
  bulkGradeLevelRules,
  bulkScopeTypeRules,
  invoiceDescriptionRules,
  MAX_INVOICE_DESCRIPTION_LENGTH,
  toBulkInvoiceFormValues,
  toBulkInvoiceRequest,
  type BulkInvoiceFormValues,
} from "../_lib/tuition-rules";

interface BulkInvoiceModalProps {
  fee: TuitionFeeResponse;
  onClose: () => void;
  onSuccess: (result: BulkInvoiceResponse) => void;
}

// Bản xem trước gắn với đúng body đã gửi: form đổi khác body này thì bản xem trước hết hiệu lực
interface PreviewState {
  request: BulkInvoiceRequest;
  scopeLabel: string;
  result: BulkInvoicePreviewResponse;
}

const SCOPE_TYPES: InvoiceBulkScopeType[] = ["class", "gradeLevel", "school"];

// Khối suy ra từ lớp đang hoạt động, giữ thứ tự backend trả (Mầm, Chồi, Lá)
function toGradeLevels(classes: BulkInvoiceClass[]) {
  const gradeLevels = new Map<number, string>();
  for (const item of classes) gradeLevels.set(item.gradeLevel.id, item.gradeLevel.name);
  return [...gradeLevels].map(([id, name]) => ({ value: String(id), label: name }));
}

// Body ứng với giá trị đang có trên form, null khi chưa chọn phạm vi. Dùng để biết bản xem trước còn hiệu lực
function toCurrentRequest(values: Partial<BulkInvoiceFormValues>, tuitionFeeId: string): BulkInvoiceRequest | null {
  if (!values.scopeType) return null;
  return toBulkInvoiceRequest(
    {
      description: values.description ?? "",
      amount: values.amount ?? "",
      scopeType: values.scopeType,
      classId: values.classId ?? "",
      gradeLevelId: values.gradeLevelId ?? "",
    },
    tuitionFeeId
  );
}

function groupSkipped(skipped: BulkInvoiceSkippedChild[]) {
  const groups = new Map<InvoiceSkipReason, string[]>();
  for (const child of skipped) groups.set(child.reason, [...(groups.get(child.reason) ?? []), child.childFullName]);
  return [...groups];
}

// FR-TUITION-10 (SCR-ACC-02, "Lập hóa đơn hàng loạt"): biểu phí, mô tả kỳ thu, số tiền và phạm vi; phải xem trước rồi
// mới lập được, đổi bất kỳ ô nào thì phải xem trước lại. Lập xong phụ huynh của từng trẻ nhận thông báo. Form giữ giá
// trị khi chuyển sang hộp thoại xác nhận rồi quay lại (useForm mặc định không xóa giá trị của ô đã ẩn)
export function BulkInvoiceModal({ fee, onClose, onSuccess }: BulkInvoiceModalProps) {
  const previewMutation = usePreviewBulkInvoices();
  const createMutation = useCreateBulkInvoices();
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [confirming, setConfirming] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<BulkInvoiceFormValues>({ defaultValues: toBulkInvoiceFormValues(fee) });

  const values = useWatch({ control });
  const needsClasses = values.scopeType === "class" || values.scopeType === "gradeLevel";
  const classesQuery = useBulkInvoiceClasses(needsClasses);
  const currentRequest = toCurrentRequest(values, fee.id);
  const isPreviewCurrent =
    preview !== null && currentRequest !== null && JSON.stringify(preview.request) === JSON.stringify(currentRequest);

  const classes = classesQuery.data;
  const classOptions = (classes ?? []).map((item) => ({ value: item.id, label: item.name }));
  const gradeLevelOptions = toGradeLevels(classes ?? []);
  const classesError = classesQuery.isError ? toApiError(classesQuery.error).message : null;
  const retryClasses = () => void classesQuery.refetch();

  const amountPreview = Number(values.amount) > 0 ? `Tương ứng ${formatMoney(Number(values.amount))}` : undefined;
  const isPending = previewMutation.isPending || createMutation.isPending;
  // Phạm vi lớp hay khối mà chưa có danh sách lớp thì chưa có ô chọn, không xem trước được
  const isScopeUnavailable = needsClasses && (classes === undefined || classes.length === 0);

  const scopeLabelOf = (formValues: BulkInvoiceFormValues) => {
    if (formValues.scopeType === "class") {
      return `Lớp ${classOptions.find((option) => option.value === formValues.classId)?.label ?? ""}`;
    }
    if (formValues.scopeType === "gradeLevel") {
      return `Khối ${gradeLevelOptions.find((option) => option.value === formValues.gradeLevelId)?.label ?? ""}`;
    }
    return INVOICE_BULK_SCOPE_LABELS.school;
  };

  // bulkScopeTypeRules đã chặn phạm vi rỗng nên tới đây luôn có phạm vi
  const runPreview = handleSubmit((formValues) => {
    if (formValues.scopeType === "") return;
    const request = toBulkInvoiceRequest({ ...formValues, scopeType: formValues.scopeType }, fee.id);
    const scopeLabel = scopeLabelOf(formValues);
    createMutation.reset();
    setPreview(null);
    previewMutation.mutate(request, { onSuccess: (result) => setPreview({ request, scopeLabel, result }) });
  });

  const handleClose = () => {
    if (!isPending) onClose();
  };

  // 409 (không còn trẻ nào để lập) hay lỗi khác: quay về form, hiện message và bỏ bản xem trước đã cũ
  const confirmCreate = () => {
    if (!preview) return;
    createMutation.mutate(preview.request, {
      onSuccess,
      onError: () => {
        setConfirming(false);
        setPreview(null);
      },
    });
  };

  if (confirming && preview) {
    return (
      <ConfirmBulkInvoiceDialog
        preview={preview}
        isPending={createMutation.isPending}
        onBack={() => {
          if (!createMutation.isPending) setConfirming(false);
        }}
        onConfirm={confirmCreate}
      />
    );
  }

  const canCreate = isPreviewCurrent && preview.result.creatableCount > 0;

  return (
    <Modal
      isOpen
      onClose={handleClose}
      size="lg"
      title="Lập hóa đơn hàng loạt"
      description="Lập cùng một hóa đơn cho mọi trẻ đang xếp lớp trong một lớp, một khối hoặc toàn trường. Trẻ đã có hóa đơn cùng mô tả được bỏ qua."
      closeOnBackdropClick={!isPending}
      closeOnEscape={!isPending}
      showCloseButton={!isPending}
    >
      <form onSubmit={runPreview} noValidate className="space-y-4">
        <ApiErrorAlert error={createMutation.error ?? previewMutation.error} />

        <fieldset disabled={isPending} className="min-w-0 space-y-4">
          {/* Trường chỉ có một biểu phí chung (D39 mục 4) nên biểu phí là giá trị cố định, không phải ô chọn */}
          <div className="space-y-1">
            <p className="text-sm font-semibold text-on-surface">
              Biểu phí<span className="ml-1 text-error">*</span>
            </p>
            <p className="rounded-2xl border border-slate-200/90 bg-surface-container-low/60 px-4 py-2.5 text-sm text-on-surface wrap-anywhere">
              {fee.description} · {formatMoney(fee.amount)}
            </p>
          </div>

          <Textarea
            label="Mô tả kỳ thu"
            required
            autoFocus
            maxLength={MAX_INVOICE_DESCRIPTION_LENGTH}
            showCount
            currentValue={values.description ?? ""}
            helperText="Ví dụ “Học phí tháng 12/2026”. Trẻ đã có hóa đơn cùng mô tả sẽ được bỏ qua."
            error={errors.description?.message}
            {...register("description", invoiceDescriptionRules)}
          />
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            label="Số tiền mỗi hóa đơn (đồng)"
            required
            error={errors.amount?.message}
            helperText={amountPreview}
            {...register("amount", amountRules)}
          />

          <fieldset
            className="min-w-0 space-y-2"
            aria-describedby={errors.scopeType ? "bulk-scope-error" : undefined}
          >
            <legend className="text-sm font-semibold text-on-surface">
              Phạm vi<span className="ml-1 text-error">*</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {SCOPE_TYPES.map((scopeType) => (
                <label
                  key={scopeType}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-on-surface has-[:checked]:border-primary has-[:checked]:bg-primary-fixed/30"
                >
                  <input
                    type="radio"
                    value={scopeType}
                    className="w-4 h-4 accent-primary"
                    {...register("scopeType", bulkScopeTypeRules)}
                  />
                  {INVOICE_BULK_SCOPE_LABELS[scopeType]}
                </label>
              ))}
            </div>
            {errors.scopeType?.message && (
              <p id="bulk-scope-error" className="text-xs text-error font-medium">
                {errors.scopeType.message}
              </p>
            )}
          </fieldset>

          {needsClasses &&
            (classesQuery.isPending ? (
              <LoadingSpinner label="Đang tải danh sách lớp..." />
            ) : classes === undefined ? (
              <ErrorAlert title="Không tải được danh sách lớp" message={classesError ?? ""} onRetry={retryClasses} />
            ) : classes.length === 0 ? (
              <EmptyState title="Chưa có lớp đang hoạt động" message="Chưa có trẻ nào được xếp lớp để lập hóa đơn." />
            ) : (
              <>
                {classesError && (
                  <ErrorAlert title="Không tải lại được danh sách lớp" message={classesError} onRetry={retryClasses} />
                )}
                {values.scopeType === "class" ? (
                  <Select
                    key="class"
                    label="Lớp"
                    required
                    placeholder="Chọn lớp"
                    options={classOptions}
                    error={errors.classId?.message}
                    {...register("classId", bulkClassRules)}
                  />
                ) : (
                  <Select
                    key="gradeLevel"
                    label="Khối"
                    required
                    placeholder="Chọn khối"
                    options={gradeLevelOptions}
                    error={errors.gradeLevelId?.message}
                    {...register("gradeLevelId", bulkGradeLevelRules)}
                  />
                )}
              </>
            ))}
        </fieldset>

        {previewMutation.isPending && <LoadingSpinner label="Đang xem trước..." />}
        {preview && isPreviewCurrent && <PreviewSummary result={preview.result} />}
        {preview && !isPreviewCurrent && (
          <p className="flex items-start gap-2 text-sm text-on-surface-variant">
            <span className="shrink-0" aria-hidden="true">
              <Icons.Info />
            </span>
            Thông tin đã đổi sau lần xem trước. Bấm “Xem trước” lại trước khi lập hóa đơn.
          </p>
        )}

        <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
          <Button variant="outline" onClick={handleClose} disabled={isPending} className="sm:flex-1 min-h-11 sm:min-h-0">
            Hủy
          </Button>
          <Button
            type="submit"
            variant="outline"
            icon={<Icons.Eye />}
            isLoading={previewMutation.isPending}
            disabled={createMutation.isPending || isScopeUnavailable}
            className="sm:flex-1 min-h-11 sm:min-h-0"
          >
            Xem trước
          </Button>
          {/* Chưa xem trước, bản xem trước đã cũ hay không còn trẻ nào để lập thì khóa */}
          <Button
            icon={<Icons.FileText />}
            disabled={!canCreate || isPending}
            onClick={() => setConfirming(true)}
            className="sm:flex-1 min-h-11 sm:min-h-0"
          >
            Lập hóa đơn
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function SkippedList({ skipped }: { skipped: BulkInvoiceSkippedChild[] }) {
  return (
    <>
      {groupSkipped(skipped).map(([reason, names]) => (
        <div key={reason} className="space-y-1">
          <p className="text-on-surface">
            Bỏ qua {names.length} trẻ {INVOICE_SKIP_REASON_LABELS[reason] ?? reason}:
          </p>
          <ul className="max-h-40 overflow-y-auto rounded-xl bg-white/70 px-4 py-2 list-disc list-inside space-y-0.5">
            {names.map((name, index) => (
              <li key={`${name}-${index}`} className="wrap-anywhere">
                {name}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

// Kết quả xem trước: số hóa đơn sẽ lập và trẻ bị bỏ qua. Không còn trẻ nào để lập thì nói rõ vì sao
function PreviewSummary({ result }: { result: BulkInvoicePreviewResponse }) {
  const { creatableCount, skipped } = result;
  const headline =
    creatableCount > 0
      ? `Sẽ lập ${creatableCount} hóa đơn.`
      : skipped.length > 0
        ? "Không còn trẻ nào để lập: mọi trẻ trong phạm vi đã có hóa đơn cùng mô tả."
        : "Phạm vi đã chọn chưa có trẻ nào đang xếp lớp.";

  return (
    <div
      role="status"
      className={`space-y-2 rounded-2xl border p-4 text-sm ${
        creatableCount > 0 ? "border-primary/30 bg-primary-fixed/20" : "border-amber-300 bg-amber-50"
      }`}
    >
      <p className="font-semibold text-on-surface">{headline}</p>
      {skipped.length > 0 && <SkippedList skipped={skipped} />}
    </div>
  );
}

interface ConfirmBulkInvoiceDialogProps {
  preview: PreviewState;
  isPending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}

// Nhắc lại mô tả, số tiền, phạm vi và số hóa đơn; lập xong phụ huynh của từng trẻ nhận thông báo. Hủy là quay lại form
function ConfirmBulkInvoiceDialog({ preview, isPending, onBack, onConfirm }: ConfirmBulkInvoiceDialogProps) {
  const { request, scopeLabel, result } = preview;
  const rows = [
    { label: "Mô tả", value: request.description, className: "whitespace-pre-wrap wrap-anywhere" },
    { label: "Số tiền", value: `${formatMoney(request.amount)} mỗi hóa đơn`, className: "font-semibold" },
    { label: "Phạm vi", value: scopeLabel, className: "wrap-anywhere" },
    { label: "Số hóa đơn", value: String(result.creatableCount), className: "font-semibold" },
  ];

  return (
    <ConfirmDialog
      isOpen
      onClose={onBack}
      onConfirm={onConfirm}
      isLoading={isPending}
      title="Xác nhận lập hóa đơn hàng loạt"
      cancelText="Quay lại"
      confirmText="Lập hóa đơn"
      message={
        <div className="w-full min-w-0 space-y-3 text-left">
          <dl className="rounded-2xl border border-slate-200/90 bg-surface-container-low/60 p-4 space-y-2">
            {rows.map((row) => (
              <div key={row.label} className="flex flex-col sm:flex-row sm:gap-3">
                <dt className="sm:w-28 shrink-0 text-on-surface-variant">{row.label}</dt>
                <dd className={`min-w-0 text-on-surface ${row.className}`}>{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="font-semibold text-on-surface">Phụ huynh của {result.creatableCount} trẻ sẽ nhận thông báo.</p>
        </div>
      }
    />
  );
}
