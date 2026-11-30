"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Checkbox, Textarea } from "@/components";
import { addDaysToDateString, formatVietnamShortDate } from "@/lib/datetime";
import { MENU_DAYS_OF_WEEK, MENU_DAY_LABELS, type MenuEntryRequest, type WeeklyMenuResponse } from "@/types/menu";
import type { AllergenResponse } from "../_lib/allergens-api";
import {
  EMPTY_MENU_MESSAGE,
  MAX_MENU_DESCRIPTION_LENGTH,
  menuAllergenRules,
  menuDescriptionRules,
  toMenuEntries,
  toWeeklyMenuFormValues,
  type WeeklyMenuFormValues,
} from "../_lib/weekly-menu-rules";

interface WeeklyMenuFormProps {
  formId: string;
  weekStartDate: string;
  menu: WeeklyMenuResponse | null;
  // Danh mục dị nguyên theo thứ tự của backend; trang chỉ hiện form khi đã tải xong, vì Lưu mà thiếu danh mục
  // sẽ gửi rỗng và xóa dị nguyên đã lưu (FR-MENU-03)
  allergens: AllergenResponse[];
  isSaving: boolean;
  // Trả thực đơn backend đã lưu; lỗi thì ném ra, trang tự hiện lỗi của mutation
  onSave: (entries: MenuEntryRequest[]) => Promise<WeeklyMenuResponse>;
  onDirtyChange: (isDirty: boolean) => void;
}

// 7 ô thứ Hai tới Chủ nhật. Trang gắn key theo tuần: chỉ đổi tuần thì form nạp lại từ đầu. Nút Lưu nằm trên thanh
// chọn tuần, nối vào form bằng formId
export function WeeklyMenuForm({
  formId,
  weekStartDate,
  menu,
  allergens,
  isSaving,
  onSave,
  onDirtyChange,
}: WeeklyMenuFormProps) {
  // Tải lại được bản mới của tuần đang xem (Kế toán khác vừa sửa, hay vừa tạo thực đơn cho tuần đang trống; trang
  // tự tải lại khi quay về tab, quay lại tuần đã xem hay sau 409) thì điền theo bản mới (SCR-ACC-06, Hành vi 1, 7).
  // Ô đang sửa giữ phần đang gõ, ô chưa đụng nhận giá trị mới, để lần Lưu sau không gửi lại bản cũ của những ngày
  // Kế toán không sửa
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    control,
    formState: { errors, isDirty },
  } = useForm<WeeklyMenuFormValues>({
    values: toWeeklyMenuFormValues(menu),
    resetOptions: { keepDirtyValues: true },
  });

  const descriptions = useWatch({ control, name: "descriptions" });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  // Rời form (đổi tuần) thì không còn thay đổi chưa lưu
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const onSubmit = handleSubmit(async (values) => {
    const entries = toMenuEntries(values);
    if (entries.length === 0) {
      setError("root", { message: EMPTY_MENU_MESSAGE });
      return;
    }

    try {
      const saved = await onSave(entries);
      // Hiện đúng bản backend đã lưu (mô tả đã trim) và coi đó là mốc chưa thay đổi mới. reset() tự gộp
      // resetOptions nên phải tắt keepDirtyValues, nếu không ô vừa lưu vẫn giữ bản chưa trim và còn "thay đổi"
      reset(toWeeklyMenuFormValues(saved), { keepDirtyValues: false });
    } catch {
      // Lỗi API hiện ở ApiErrorAlert phía trên form và form giữ phần đang gõ. 400 thì sửa rồi lưu lại; 409 thì
      // trang tải lại thực đơn đã có, các ô chưa sửa nhận nội dung của thực đơn đó (Hành vi 2, 7)
    }
  });

  // Lỗi "phải có ít nhất một ngày" là lỗi của cả form, không tự mất như lỗi từng ô: gõ vào ô nào thì ẩn đi
  const clearEmptyMenuError = () => {
    if (errors.root) clearErrors("root");
  };

  return (
    <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
      {errors.root?.message && (
        <p role="alert" className="text-sm font-medium text-error">
          {errors.root.message}
        </p>
      )}

      {MENU_DAYS_OF_WEEK.map((dayOfWeek, index) => (
        <div
          key={dayOfWeek}
          className="space-y-3 border-t border-slate-200/80 pt-4 first-of-type:border-t-0 first-of-type:pt-0"
        >
          <Textarea
            label={`${MENU_DAY_LABELS[dayOfWeek]} · ${formatVietnamShortDate(
              addDaysToDateString(weekStartDate, index)
            ).slice(0, 5)}`}
            placeholder={menu ? "Để trống nếu ngày này không có thực đơn" : "Món ăn trong ngày"}
            maxLength={MAX_MENU_DESCRIPTION_LENGTH}
            showCount
            currentValue={descriptions?.[index] ?? ""}
            disabled={isSaving}
            error={errors.descriptions?.[index]?.message}
            {...register(`descriptions.${index}`, {
              ...menuDescriptionRules(dayOfWeek),
              onChange: clearEmptyMenuError,
              // Xóa hay nhập món thì kiểm lại dị nguyên của ngày đó: ngày có dị nguyên phải có món
              deps: [`allergenCodes.${index}`],
            })}
          />

          {/* FR-MENU-03: dị nguyên của món trong ngày, chọn trong danh mục cố định. Giữ mã theo thứ tự danh mục để
              so thay đổi với bản đã lưu không lệch vì thứ tự bấm */}
          <Controller
            control={control}
            name={`allergenCodes.${index}`}
            rules={menuAllergenRules(dayOfWeek, index)}
            render={({ field, fieldState }) => {
              const selected = field.value ?? [];
              const toggle = (code: string, checked: boolean) =>
                field.onChange(
                  allergens
                    .map((allergen) => allergen.code)
                    .filter((c) => (c === code ? checked : selected.includes(c)))
                );

              return (
                <fieldset
                  className="space-y-2"
                  aria-describedby={fieldState.error ? `${formId}-allergens-${index}-error` : undefined}
                >
                  <legend className="text-xs font-semibold text-on-surface-variant">
                    Dị nguyên {MENU_DAY_LABELS[dayOfWeek].toLowerCase()}
                  </legend>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-2 min-[420px]:grid-cols-2 lg:grid-cols-5">
                    {allergens.map((allergen) => (
                      <Checkbox
                        key={allergen.code}
                        label={allergen.name}
                        checked={selected.includes(allergen.code)}
                        disabled={isSaving}
                        onBlur={field.onBlur}
                        onChange={(event) => toggle(allergen.code, event.target.checked)}
                      />
                    ))}
                  </div>
                  {fieldState.error?.message && (
                    <p
                      id={`${formId}-allergens-${index}-error`}
                      role="alert"
                      className="text-xs font-medium text-error"
                    >
                      {fieldState.error.message}
                    </p>
                  )}
                </fieldset>
              );
            }}
          />
        </div>
      ))}
    </form>
  );
}
