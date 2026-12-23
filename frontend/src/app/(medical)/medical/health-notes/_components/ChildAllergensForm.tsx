"use client";

import { useEffect, useId, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button, Checkbox, ErrorAlert, LoadingSpinner } from "@/components";
import { toApiError } from "@/lib/axios";
import { useAllergens, useChildAllergens } from "@/lib/allergens-api";
import type { AllergenResponse, SchoolChildResponse } from "@/types/health";
import { useUpdateChildAllergens } from "../_lib/child-allergens-api";

interface ChildAllergensFormValues {
  allergenCodes: string[];
}

interface ChildAllergensFormProps {
  selectedChild: SchoolChildResponse | null;
  onSuccess: (child: SchoolChildResponse, allergens: AllergenResponse[]) => void;
  onError: (err: unknown) => void;
  onStartSubmit: () => void;
  onSettled: () => void;
}

// Dị nguyên của trẻ (SCR-MED-03, FR-HEALTH-08): nhóm ô chọn 10 dị nguyên, đánh dấu sẵn dị nguyên hiện có.
// Lưu gửi toàn bộ danh sách; bỏ hết thì gửi [] (D39 mục 19)
export function ChildAllergensForm({
  selectedChild,
  onSuccess,
  onError,
  onStartSubmit,
  onSettled,
}: ChildAllergensFormProps) {
  const formId = useId();
  const childId = selectedChild?.id ?? null;
  const allergensQuery = useAllergens();
  const childAllergensQuery = useChildAllergens(childId);
  const updateMutation = useUpdateChildAllergens(childId);
  const prevChildIdRef = useRef<string | null>(childId);

  const savedCodes = childAllergensQuery.data?.map((a) => a.code);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm<ChildAllergensFormValues>({
    defaultValues: { allergenCodes: savedCodes ?? [] },
  });

  // Đổi trẻ thì nạp dị nguyên của trẻ mới; cùng trẻ thì chỉ nạp lại khi chưa sửa dở (giống ô lưu ý)
  const savedKey = savedCodes?.join(",");
  useEffect(() => {
    if (prevChildIdRef.current !== childId) {
      prevChildIdRef.current = childId;
      reset({ allergenCodes: savedKey ? savedKey.split(",") : [] });
      return;
    }
    if (!isDirty) {
      reset({ allergenCodes: savedKey ? savedKey.split(",") : [] });
    }
  }, [childId, savedKey, isDirty, reset]);

  const catalog = allergensQuery.data;
  // Chưa tải xong dị nguyên hiện có của trẻ thì khóa form: lưu lúc này sẽ ghi đè bằng danh sách rỗng
  const hasChildData = childAllergensQuery.data !== undefined;
  const isFormDisabled = !selectedChild || !hasChildData || updateMutation.isPending;

  const onSubmit = (values: ChildAllergensFormValues) => {
    if (!selectedChild) return;
    onStartSubmit();
    updateMutation.mutate(
      { allergenCodes: values.allergenCodes },
      {
        onSuccess: (allergens) => {
          reset({ allergenCodes: allergens.map((a) => a.code) });
          onSuccess(selectedChild, allergens);
        },
        onError: (err) => onError(err),
        onSettled: () => onSettled(),
      }
    );
  };

  const renderBody = () => {
    if (allergensQuery.isPending) {
      return <LoadingSpinner label="Đang tải danh mục dị nguyên..." />;
    }
    if (!catalog) {
      return (
        <ErrorAlert
          title="Không tải được danh mục dị nguyên"
          message={toApiError(allergensQuery.error).message}
          onRetry={() => void allergensQuery.refetch()}
        />
      );
    }
    if (selectedChild && childAllergensQuery.isPending) {
      return <LoadingSpinner label="Đang tải dị nguyên của trẻ..." />;
    }
    if (selectedChild && !hasChildData) {
      return (
        <ErrorAlert
          title="Không tải được dị nguyên của trẻ"
          message={toApiError(childAllergensQuery.error).message}
          onRetry={() => void childAllergensQuery.refetch()}
        />
      );
    }

    return (
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Đã có dị nguyên mà tải lại lỗi: giữ lựa chọn đang hiện, báo ở trên (ui-screens.md §4.2) */}
        {childAllergensQuery.isError && hasChildData && (
          <ErrorAlert
            title="Không tải lại được dị nguyên của trẻ"
            message={toApiError(childAllergensQuery.error).message}
            onRetry={() => void childAllergensQuery.refetch()}
          />
        )}

        <Controller
          control={control}
          name="allergenCodes"
          render={({ field }) => {
            const selected = field.value ?? [];
            // Giữ mã theo thứ tự danh mục để so thay đổi không lệch vì thứ tự bấm
            const toggle = (code: string, checked: boolean) =>
              field.onChange(
                catalog
                  .map((allergen) => allergen.code)
                  .filter((c) => (c === code ? checked : selected.includes(c)))
              );

            return (
              <fieldset className="space-y-2" aria-describedby={`${formId}-hint`}>
                <legend className="text-sm font-semibold text-on-surface">Dị nguyên</legend>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
                  {catalog.map((allergen) => (
                    <Checkbox
                      key={allergen.code}
                      label={allergen.name}
                      checked={selected.includes(allergen.code)}
                      disabled={isFormDisabled}
                      onBlur={field.onBlur}
                      onChange={(event) => toggle(allergen.code, event.target.checked)}
                    />
                  ))}
                </div>
                <p id={`${formId}-hint`} className="text-xs text-on-surface-variant">
                  Chỉ dị nguyên được chọn mới được đối chiếu với thực đơn. Dị ứng thuốc, bệnh nền và dị ứng
                  khác ghi ở ô lưu ý.
                </p>
              </fieldset>
            );
          }}
        />

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            isLoading={updateMutation.isPending}
            disabled={isFormDisabled}
            className="min-h-11"
          >
            Lưu
          </Button>
        </div>
      </form>
    );
  };

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-xs">
      <div className="mb-4 border-b border-slate-100 pb-3">
        <h2 className="text-base font-bold text-on-surface">Dị nguyên của trẻ</h2>
        <p className="text-xs text-on-surface-variant mt-0.5 wrap-anywhere">
          {selectedChild
            ? `Cập nhật dị nguyên cho trẻ: ${selectedChild.fullName}`
            : "Vui lòng chọn một trẻ ở trên để xem và cập nhật dị nguyên"}
        </p>
      </div>
      {renderBody()}
    </div>
  );
}
