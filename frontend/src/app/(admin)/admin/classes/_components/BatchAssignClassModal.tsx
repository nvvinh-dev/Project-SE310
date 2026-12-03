"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  ApiErrorAlert,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  Modal,
  Select,
} from "@/components";
import { toApiError } from "@/lib/axios";
import type { ClassPlacementResponse, ClassResponse } from "@/types/class";
import { useAssignClassBatch, useClasses } from "../_lib/classes-api";
import { classIdRules, formatAgeRange, formatCapacity, groupByGradeLevel, isFull } from "../_lib/class-rules";
import { PlacementClassBadge } from "./ClassBadges";

interface BatchAssignClassFormValues {
  classId: string;
}

interface BatchAssignClassModalProps {
  // Trẻ đã chọn theo thứ tự trong danh sách; trang chỉ mở hộp thoại khi có từ 1 đến 50 trẻ
  placements: ClassPlacementResponse[];
  onClose: () => void;
  onSuccess: (placements: ClassPlacementResponse[], cls: ClassResponse) => void;
}

// Xếp nhiều trẻ vào một lớp (SCR-ADM-03, D39 mục 21): chọn lớp → hộp thoại xác nhận → PUT
// /api/class-placements/batch. Tất cả hoặc không: 400 (có trẻ sai tuổi) hay 409 (lớp không đủ chỗ cho cả lô,
// vừa lưu trữ, có trẻ đã ở lớp này) thì không trẻ nào được xếp; quay lại bước chọn lớp, hiện nguyên message
// của backend, trang vẫn giữ lựa chọn để Admin bỏ bớt trẻ hay chọn lớp khác (AC-CLASS-13)
export function BatchAssignClassModal({ placements, onClose, onSuccess }: BatchAssignClassModalProps) {
  const classesQuery = useClasses();
  const assignBatch = useAssignClassBatch();
  const isPending = assignBatch.isPending;
  const [confirmClass, setConfirmClass] = useState<ClassResponse | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BatchAssignClassFormValues>({
    defaultValues: { classId: "" },
    mode: "onTouched",
  });

  // Lớp đã đủ sĩ số tối đa chỉ ghi "(đã đủ)", không khóa, như hộp thoại xếp từng trẻ: số trẻ trên màn hình
  // có thể đã cũ, backend là nơi quyết định và trả 409
  const classes = classesQuery.data ?? [];
  const classGroups = groupByGradeLevel(classes);
  const hasClasses = classGroups.length > 0;

  const classOptionLabel = (cls: ClassResponse) =>
    `${cls.name} · ${cls.childCount} trẻ · ${formatCapacity(cls)}${isFull(cls) ? " (đã đủ)" : ""}`;

  function onSubmit(values: BatchAssignClassFormValues) {
    const cls = classes.find((item) => item.id === values.classId);
    if (!cls) return;
    assignBatch.reset();
    setConfirmClass(cls);
  }

  function confirm() {
    if (!confirmClass) return;
    const cls = confirmClass;
    assignBatch.mutate(
      { classId: cls.id, childIds: placements.map((placement) => placement.childId) },
      {
        onSuccess: (updated) => onSuccess(updated, cls),
        // Lỗi thì quay lại bước chọn lớp, message hiện ở đầu form
        onError: () => setConfirmClass(null),
      }
    );
  }

  const handleClose = () => {
    if (!isPending) onClose();
  };

  const retryClasses = () => void classesQuery.refetch();

  if (confirmClass) {
    const movingCount = placements.filter((placement) => placement.classId !== null).length;

    return (
      <ConfirmDialog
        isOpen
        onClose={() => {
          if (!isPending) setConfirmClass(null);
        }}
        onConfirm={confirm}
        isLoading={isPending}
        variant="primary"
        title="Xếp nhiều trẻ vào lớp"
        confirmText={`Xếp ${placements.length} trẻ`}
        message={
          <div className="space-y-3">
            <p>
              Xếp <strong className="text-on-surface">{placements.length} trẻ</strong> vào{" "}
              <strong className="text-on-surface">{confirmClass.name}</strong>?
            </p>
            {/* Xếp, chuyển lớp làm trẻ hiện hoặc mất ngay ở màn hình của giáo viên (AUTH-RULE-06) */}
            <p className="text-xs">
              Các trẻ hiện ngay ở màn hình của giáo viên chủ nhiệm và giáo viên phụ {confirmClass.name}.
              {movingCount > 0 &&
                ` ${movingCount} trẻ đang ở lớp khác sẽ được chuyển sang và mất khỏi màn hình của giáo viên lớp cũ.`}{" "}
              Nếu có một trẻ không xếp được thì không trẻ nào được xếp.
            </p>
          </div>
        }
      />
    );
  }

  return (
    <Modal
      isOpen
      onClose={handleClose}
      size="lg"
      title={`Xếp ${placements.length} trẻ vào lớp`}
      description="Chỉ xếp được khi mọi trẻ đã chọn đều thuộc khoảng tuổi của khối và lớp còn đủ chỗ cho cả nhóm."
      closeOnBackdropClick={!isPending}
      closeOnEscape={!isPending}
      showCloseButton={!isPending}
    >
      {classesQuery.isPending ? (
        <LoadingSpinner label="Đang tải danh sách lớp..." />
      ) : !classesQuery.data ? (
        <ErrorAlert
          title="Không tải được danh sách lớp"
          message={toApiError(classesQuery.error).message}
          onRetry={retryClasses}
        />
      ) : !hasClasses ? (
        <div className="space-y-4">
          <EmptyState title="Chưa có lớp nào" message="Hệ thống chưa có lớp học nào để xếp trẻ vào." />
          <Button variant="outline" onClick={onClose} className="w-full">
            Đóng
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <ApiErrorAlert error={assignBatch.error} />

          {classesQuery.isError && (
            <ErrorAlert
              title="Không tải lại được danh sách lớp"
              message={toApiError(classesQuery.error).message}
              onRetry={retryClasses}
            />
          )}

          <SelectedChildren placements={placements} />

          <Select
            label="Lớp"
            required
            autoFocus
            placeholder="Chọn lớp"
            helperText="Tuổi tính theo số tháng tròn từ ngày sinh đã lưu trong hồ sơ trẻ."
            error={errors.classId?.message}
            {...register("classId", classIdRules)}
          >
            {classGroups.map((group) => (
              <optgroup
                key={group.gradeLevel.id}
                label={`Khối ${group.gradeLevel.name} · ${formatAgeRange(group.classes[0])}`}
              >
                {group.classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {classOptionLabel(cls)}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>

          <div className="flex items-center gap-3 pt-2">
            <Button variant="outline" onClick={handleClose} className="flex-1">
              Hủy
            </Button>
            <Button type="submit" className="flex-1">
              Tiếp tục
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// Họ tên và lớp hiện tại của trẻ đã chọn, cuộn trong khung khi chọn nhiều
function SelectedChildren({ placements }: { placements: ClassPlacementResponse[] }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-surface-container-lowest p-4 space-y-2">
      <p className="text-xs font-semibold text-on-surface-variant">Trẻ đã chọn ({placements.length})</p>
      <ul className="max-h-48 overflow-y-auto divide-y divide-slate-100">
        {placements.map((placement) => (
          <li key={placement.childId} className="flex items-center justify-between gap-3 py-2">
            <span className="text-sm font-semibold text-on-surface break-words min-w-0">{placement.fullName}</span>
            <PlacementClassBadge name={placement.className} />
          </li>
        ))}
      </ul>
    </div>
  );
}
