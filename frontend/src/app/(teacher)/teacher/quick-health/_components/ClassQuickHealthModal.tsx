"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { ApiErrorAlert, Button, Input, Modal, NoticeBanner, Select, Textarea } from "@/components";
import { toApiError } from "@/lib/axios";
import type { HomeroomChildResponse } from "@/types/attendance";
import type { QuickHealthStatusRequest } from "@/types/health";
import { HEALTH_MOOD_OPTIONS, isHealthMood } from "@/types/health";
import { BATCH_MAX_ITEMS } from "@/app/(teacher)/teacher/attendance/_lib/attendance-api";
import {
  moodRules,
  notesRules,
  parseBatchRowError,
  parseTemperatureValue,
  temperatureRules,
} from "../_lib/quick-health-rules";

interface RowValues {
  mood: string;
  temperatureCelsius: string;
  notes: string;
}

interface FormValues {
  rows: RowValues[];
}

type RowField = keyof RowValues;
const ROW_FIELDS: RowField[] = ["mood", "temperatureCelsius", "notes"];

const isRowFilled = (row: RowValues | undefined) =>
  Boolean(row && ROW_FIELDS.some((f) => row[f].trim() !== ""));

type FieldRules = { validate: Record<string, (value: string) => true | string> };

// Dòng để trống thì bỏ qua (không gửi); dòng đã nhập thì kiểm như form từng trẻ
function whenFilled(index: number, rules: FieldRules) {
  return {
    validate: Object.fromEntries(
      Object.entries(rules.validate).map(([name, fn]) => [
        name,
        (value: string, form: FormValues) =>
          isRowFilled(form.rows?.[index]) ? fn(value) : true,
      ])
    ),
  };
}

interface ClassQuickHealthModalProps {
  childrenList: HomeroomChildResponse[];
  isSubmitting: boolean;
  onSubmit: (items: QuickHealthStatusRequest[]) => Promise<void>;
  onClose: () => void;
}

// Ghi sức khỏe nhanh cho cả lớp (SCR-TCH-03, D39 mục 21): mỗi trẻ một dòng, chỉ gửi dòng đã nhập,
// tối đa 50 dòng. 400 thì đánh dấu đỏ đúng dòng theo errors, không dòng nào được lưu (AC-HEALTH-19)
export function ClassQuickHealthModal({
  childrenList,
  isSubmitting,
  onSubmit,
  onClose,
}: ClassQuickHealthModalProps) {
  // Dòng của form đánh số theo danh sách lúc mở hộp thoại; danh sách lớp tải lại (ví dụ sau 404 vì trẻ
  // vừa rời lớp) thì chỉ ẩn trẻ không còn trong lớp, không dời dòng để dữ liệu đã nhập không lệch sang trẻ khác
  const [rowChildren] = useState(childrenList);
  const isStillInClass = (childId: string) => childrenList.some((c) => c.id === childId);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      rows: rowChildren.map(() => ({ mood: "", temperatureCelsius: "", notes: "" })),
    },
    mode: "onTouched",
    // Dòng của trẻ đã rời lớp bị gỡ khỏi màn hình thì cũng rời khỏi form: không kiểm, không gửi
    shouldUnregister: true,
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);

  const onFormSubmit = async (values: FormValues) => {
    setFormError(null);
    setApiError(null);

    // Vị trí trong lô gửi đi → vị trí dòng trên màn hình, để gắn lỗi items[i] về đúng trẻ
    const rowIndexes = values.rows.flatMap((row, i) =>
      isRowFilled(row) && isStillInClass(rowChildren[i].id) ? [i] : []
    );
    if (rowIndexes.length === 0) {
      setFormError("Nhập tình trạng cho ít nhất một trẻ.");
      return;
    }
    if (rowIndexes.length > BATCH_MAX_ITEMS) {
      setFormError(`Mỗi lần ghi tối đa ${BATCH_MAX_ITEMS} trẻ. Lưu bớt rồi ghi tiếp.`);
      return;
    }

    const items: QuickHealthStatusRequest[] = [];
    for (const i of rowIndexes) {
      const row = values.rows[i];
      if (!isHealthMood(row.mood)) return;
      items.push({
        childId: rowChildren[i].id,
        mood: row.mood,
        temperatureCelsius: parseTemperatureValue(row.temperatureCelsius),
        notes: row.notes.trim(),
      });
    }

    try {
      await onSubmit(items);
    } catch (err) {
      const apiErr = toApiError(err);
      const rowErrors = (apiErr.errors ?? []).map(parseBatchRowError);
      let allMapped = rowErrors.length > 0;
      rowErrors.forEach((rowError) => {
        const rowIndex = rowError ? rowIndexes[rowError.index] : undefined;
        if (!rowError || rowIndex === undefined || !ROW_FIELDS.includes(rowError.field as RowField)) {
          allMapped = false;
          return;
        }
        setError(`rows.${rowIndex}.${rowError.field as RowField}`, { message: rowError.message });
      });
      if (allMapped) setFormError("Có dòng chưa hợp lệ, chưa trẻ nào được lưu. Sửa các ô tô đỏ rồi lưu lại.");
      else setApiError(err);
    }
  };

  return (
    <Modal
      isOpen
      onClose={isSubmitting ? () => {} : onClose}
      closeOnBackdropClick={false}
      size="xl"
      className="lg:max-w-4xl"
      title="Ghi sức khỏe nhanh cho cả lớp"
      description="Chỉ nhập cho những trẻ cần ghi; dòng để trống sẽ bỏ qua. Mỗi dòng đã nhập cần tâm trạng và ghi chú."
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(onFormSubmit)(e);
        }}
        className="space-y-4"
      >
        <ul className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
          {rowChildren.map((child, i) => {
            if (!isStillInClass(child.id)) return null;
            const rowErrors = errors.rows?.[i];
            return (
              <li
                key={child.id}
                className={`rounded-2xl border p-3 space-y-2 ${
                  rowErrors ? "border-error/60 bg-error-container/20" : "border-slate-200/90"
                }`}
              >
                <p className="font-semibold text-on-surface break-words">{child.fullName}</p>
                <div className="grid grid-cols-1 sm:grid-cols-[11rem_8rem_1fr] gap-2">
                  <Select
                    aria-label={`Tâm trạng của ${child.fullName}`}
                    placeholder="-- Tâm trạng --"
                    options={HEALTH_MOOD_OPTIONS}
                    {...register(`rows.${i}.mood`, whenFilled(i, moodRules))}
                    error={rowErrors?.mood?.message}
                    disabled={isSubmitting}
                  />
                  <Input
                    aria-label={`Nhiệt độ của ${child.fullName} (°C)`}
                    type="text"
                    inputMode="decimal"
                    placeholder="°C"
                    {...register(`rows.${i}.temperatureCelsius`, whenFilled(i, temperatureRules))}
                    error={rowErrors?.temperatureCelsius?.message}
                    disabled={isSubmitting}
                  />
                  <Textarea
                    aria-label={`Ghi chú của ${child.fullName}`}
                    placeholder="Ghi chú"
                    rows={1}
                    maxLength={1000}
                    // Bảng nhiều trẻ: ô ghi chú thấp như các ô cùng dòng, kéo giãn được khi ghi dài
                    className="min-h-11!"
                    {...register(`rows.${i}.notes`, whenFilled(i, notesRules))}
                    error={rowErrors?.notes?.message}
                    disabled={isSubmitting}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        {formError && (
          <NoticeBanner role="alert" message={formError} onClose={() => setFormError(null)} />
        )}
        {Boolean(apiError) && <ApiErrorAlert error={apiError} />}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-11"
          >
            Hủy
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting} className="min-h-11">
            Lưu cho cả lớp
          </Button>
        </div>
      </form>
    </Modal>
  );
}
