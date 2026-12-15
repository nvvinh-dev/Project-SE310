"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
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
import { getTodayVietnamDateString } from "@/lib/datetime";
import type { ClassPlacementResponse, ClassResponse } from "@/types/class";
import { useAssignClassBatch, useClassPlacements, useClasses } from "../_lib/classes-api";
import {
  ageInMonths,
  classIdRules,
  fitsAgeRange,
  formatAgeRange,
  formatCapacity,
  groupByGradeLevel,
  isFull,
} from "../_lib/class-rules";
import { PlacementClassBadge } from "./ClassBadges";

interface BatchAssignClassFormValues {
  classId: string;
}

interface BatchAssignClassModalProps {
  // Id trẻ đã chọn; trang chỉ mở hộp thoại khi có từ 1 đến 50 trẻ
  childIds: string[];
  onClose: () => void;
  onSuccess: (placements: ClassPlacementResponse[], cls: ClassResponse) => void;
}

// Xếp nhiều trẻ vào một lớp (SCR-ADM-03, D39 mục 21): chọn lớp → hộp thoại xác nhận → PUT
// /api/class-placements/batch. Tất cả hoặc không: 400 (có trẻ sai tuổi) hay 409 (lớp không đủ chỗ cho cả lô,
// vừa lưu trữ, có trẻ đã ở lớp này) thì không trẻ nào được xếp; quay lại bước chọn lớp, hiện nguyên message
// của backend, trang vẫn giữ lựa chọn để Admin bỏ bớt trẻ hay chọn lớp khác (AC-CLASS-13)
export function BatchAssignClassModal({ childIds, onClose, onSuccess }: BatchAssignClassModalProps) {
  const classesQuery = useClasses();
  const placementsQuery = useClassPlacements();
  const assignBatch = useAssignClassBatch();
  const isPending = assignBatch.isPending;
  const [confirmClass, setConfirmClass] = useState<ClassResponse | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<BatchAssignClassFormValues>({
    defaultValues: { classId: "" },
    mode: "onTouched",
  });
  const classId = useWatch({ control, name: "classId" });

  // Sau 400/409 danh sách trẻ được tải lại: đọc trẻ đã chọn từ bản mới nhất để danh sách trẻ, lớp hiện tại
  // và số trẻ chuyển lớp khớp với message vừa nhận. Trẻ không còn trong danh sách thì không gửi đi nữa
  const placements = useMemo(() => {
    const selected = new Set(childIds);
    return (placementsQuery.data ?? []).filter((placement) => selected.has(placement.childId));
  }, [placementsQuery.data, childIds]);

  // Lớp đã đủ sĩ số tối đa chỉ ghi "(đã đủ)", không khóa, như hộp thoại xếp từng trẻ: số trẻ trên màn hình
  // có thể đã cũ, backend là nơi quyết định và trả 409
  const classes = classesQuery.data ?? [];
  const classGroups = groupByGradeLevel(classes);
  const hasClasses = classGroups.length > 0;

  // Frontend tính sẵn tháng tuổi từng trẻ để chỉ lớp nhận được cả nhóm: khối có trẻ không hợp tuổi thì khóa,
  // vì backend sẽ từ chối cả lô (BR-CLASS-03, D39 mục 21). Backend vẫn tự tính và quyết định
  const today = getTodayVietnamDateString();
  const ages = new Map(placements.map((placement) => [placement.childId, ageInMonths(placement.dateOfBirth, today)]));
  const unfitCount = (cls: ClassResponse) =>
    placements.filter((placement) => !fitsAgeRange(ages.get(placement.childId) ?? 0, cls)).length;
  const hasClassForAll = classGroups.some((group) => unfitCount(group.classes[0]) === 0);

  // Lớp đang chọn vừa bị lưu trữ (409) thì rời danh sách lớp khi tải lại: đưa ô chọn về "Chọn lớp" thay vì
  // để trống
  const isClassGone = classId !== "" && classesQuery.data !== undefined && !classes.some((cls) => cls.id === classId);
  useEffect(() => {
    if (isClassGone) setValue("classId", "");
  }, [isClassGone, setValue]);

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
      {classesQuery.isPending || placementsQuery.isPending ? (
        <LoadingSpinner label="Đang tải danh sách lớp..." />
      ) : placements.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            title="Không còn trẻ nào để xếp"
            message="Các trẻ đã chọn không còn trong danh sách xếp lớp. Hãy đóng hộp thoại và chọn lại."
          />
          <Button variant="outline" onClick={onClose} className="w-full">
            Đóng
          </Button>
        </div>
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

          <SelectedChildren placements={placements} ages={ages} />

          {!hasClassForAll && (
            <p role="status" className="rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-800">
              Không có khối nào chứa tuổi của tất cả trẻ đã chọn. Hãy bỏ bớt trẻ khác khối tuổi rồi xếp từng nhóm.
            </p>
          )}

          <Select
            label="Lớp"
            required
            autoFocus
            placeholder="Chọn lớp"
            helperText="Tuổi tính theo số tháng tròn từ ngày sinh đã lưu trong hồ sơ trẻ."
            error={errors.classId?.message}
            {...register("classId", classIdRules)}
          >
            {classGroups.map((group) => {
              const unfit = unfitCount(group.classes[0]);
              return (
                <optgroup
                  key={group.gradeLevel.id}
                  label={`Khối ${group.gradeLevel.name} · ${formatAgeRange(group.classes[0])} · ${
                    unfit === 0 ? "hợp tuổi cả nhóm" : `${unfit} trẻ không hợp tuổi`
                  }`}
                >
                  {group.classes.map((cls) => (
                    <option key={cls.id} value={cls.id} disabled={unfit > 0}>
                      {classOptionLabel(cls)}
                    </option>
                  ))}
                </optgroup>
              );
            })}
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

// Họ tên, tháng tuổi và lớp hiện tại của trẻ đã chọn, cuộn trong khung khi chọn nhiều
function SelectedChildren({ placements, ages }: { placements: ClassPlacementResponse[]; ages: Map<string, number> }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-surface-container-lowest p-4 space-y-2">
      <p className="text-xs font-semibold text-on-surface-variant">Trẻ đã chọn ({placements.length})</p>
      <ul className="max-h-48 overflow-y-auto divide-y divide-slate-100">
        {placements.map((placement) => (
          <li key={placement.childId} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-on-surface break-words">{placement.fullName}</span>
              <span className="block text-xs text-on-surface-variant">{ages.get(placement.childId)} tháng tuổi</span>
            </span>
            <PlacementClassBadge name={placement.className} />
          </li>
        ))}
      </ul>
    </div>
  );
}
