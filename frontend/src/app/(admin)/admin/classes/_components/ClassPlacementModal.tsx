"use client";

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
import { getTodayVietnamDateString } from "@/lib/datetime";
import type { ClassPlacementResponse, ClassResponse } from "@/types/class";
import { useAssignClass, useClasses } from "../_lib/classes-api";
import {
  ageInMonths,
  classIdRules,
  fitsAgeRange,
  formatAgeRange,
  formatCapacity,
  formatDateOnly,
  groupByGradeLevel,
  isFull,
} from "../_lib/class-rules";
import { PlacementClassBadge } from "./ClassBadges";

interface AssignClassFormValues {
  classId: string;
}

interface AssignClassModalProps {
  placement: ClassPlacementResponse;
  onClose: () => void;
  onSuccess: (placement: ClassPlacementResponse) => void;
}

// Xếp trẻ chưa có lớp, hoặc chuyển trẻ sang lớp khác. Ô chọn hiện mọi lớp đang hoạt động, nhóm theo khối kèm
// khoảng tuổi. Frontend tính sẵn tháng tuổi của trẻ để chỉ ra khối hợp tuổi và khóa lớp không hợp tuổi, Admin
// không phải tự tính; backend vẫn tự tính từ ngày sinh đã lưu, sai nhóm tuổi trả 400 và hiện nguyên message
// (BR-CLASS-03, AC-CLASS-03)
export function AssignClassModal({ placement, onClose, onSuccess }: AssignClassModalProps) {
  const classesQuery = useClasses();
  const assignClass = useAssignClass();
  const isPending = assignClass.isPending;
  const isMove = placement.classId !== null;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AssignClassFormValues>({
    defaultValues: { classId: "" },
    mode: "onTouched",
  });

  // Lớp nhóm theo khối, giữ thứ tự backend trả (khối rồi tên lớp). Lớp hiện tại bị khóa: chọn lại đúng
  // lớp đó backend trả 409. Lớp đã đủ sĩ số tối đa chỉ ghi "(đã đủ)", không khóa: số trẻ trên màn hình
  // có thể đã cũ, backend là nơi quyết định và trả 409 (SCR-ADM-03 hành vi 5, AC-CLASS-10)
  const classGroups = groupByGradeLevel(classesQuery.data ?? []);
  const hasClasses = classGroups.length > 0;
  const childAge = ageInMonths(placement.dateOfBirth, getTodayVietnamDateString());
  const hasFittingClass = classGroups.some((group) => fitsAgeRange(childAge, group.classes[0]));

  const classOptionLabel = (cls: ClassResponse) => {
    const notes = [isFull(cls) ? "(đã đủ)" : "", cls.id === placement.classId ? "(hiện tại)" : ""]
      .filter(Boolean)
      .join(" ");
    return `${cls.name} · ${cls.childCount} trẻ · ${formatCapacity(cls)}${notes ? ` ${notes}` : ""}`;
  };

  function onSubmit(values: AssignClassFormValues) {
    assignClass.mutate({ childId: placement.childId, body: { classId: values.classId } }, { onSuccess });
  }

  const handleClose = () => {
    if (!isPending) onClose();
  };

  const retryClasses = () => void classesQuery.refetch();

  return (
    <Modal
      isOpen
      onClose={handleClose}
      size="lg"
      title={isMove ? "Chuyển lớp" : "Xếp lớp"}
      description="Chỉ xếp được vào lớp thuộc khối có khoảng tuổi chứa tuổi của trẻ và chưa đủ sĩ số tối đa."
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
          <ApiErrorAlert error={assignClass.error} />

          {classesQuery.isError && (
            <ErrorAlert
              title="Không tải lại được danh sách lớp"
              message={toApiError(classesQuery.error).message}
              onRetry={retryClasses}
            />
          )}

          <ChildSummary placement={placement} age={childAge} />

          {!hasFittingClass && <NoFittingClassNotice age={childAge} />}

          <fieldset disabled={isPending} className="min-w-0">
            <Select
              label={isMove ? "Lớp mới" : "Lớp"}
              required
              autoFocus
              placeholder="Chọn lớp"
              helperText="Tuổi tính theo số tháng tròn từ ngày sinh đã lưu trong hồ sơ trẻ."
              error={errors.classId?.message}
              {...register("classId", classIdRules)}
            >
              {classGroups.map((group) => {
                // Khối không chứa tuổi của trẻ thì khóa cả nhóm: backend sẽ từ chối (BR-CLASS-03)
                const fits = fitsAgeRange(childAge, group.classes[0]);
                return (
                  <optgroup
                    key={group.gradeLevel.id}
                    label={`Khối ${group.gradeLevel.name} · ${formatAgeRange(group.classes[0])} · ${fits ? "hợp tuổi" : "không hợp tuổi"}`}
                  >
                    {group.classes.map((cls) => (
                      <option key={cls.id} value={cls.id} disabled={!fits || cls.id === placement.classId}>
                        {classOptionLabel(cls)}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </Select>
          </fieldset>

          {/* Xếp, chuyển lớp làm trẻ hiện hoặc mất ngay ở màn hình của giáo viên (AUTH-RULE-06) */}
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {isMove
              ? `Sau khi lưu, ${placement.fullName} mất khỏi màn hình của giáo viên chủ nhiệm ${placement.className} và hiện ngay ở màn hình của giáo viên chủ nhiệm lớp mới.`
              : `Sau khi lưu, ${placement.fullName} hiện ngay ở màn hình của giáo viên chủ nhiệm lớp được chọn.`}
          </p>

          <div className="flex items-center gap-3 pt-2">
            <Button variant="outline" onClick={handleClose} disabled={isPending} className="flex-1">
              Hủy
            </Button>
            <Button type="submit" isLoading={isPending} className="flex-1">
              Lưu
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// Không khối nào chứa tuổi của trẻ: mọi lớp đều bị khóa, nói rõ lý do và cách gỡ
function NoFittingClassNotice({ age }: { age: number }) {
  return (
    <p role="status" className="rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-800">
      Chưa có lớp nào thuộc khối hợp với tuổi của trẻ ({age} tháng). Hãy tạo lớp ở khối phù hợp, hoặc nhờ Kế toán
      kiểm tra lại ngày sinh trong hồ sơ trẻ.
    </p>
  );
}

function ChildSummary({ placement, age }: { placement: ClassPlacementResponse; age: number }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-surface-container-lowest p-4 space-y-2">
      <div>
        <p className="font-semibold text-on-surface break-words">{placement.fullName}</p>
        <p className="text-xs text-on-surface-variant">
          Ngày sinh {formatDateOnly(placement.dateOfBirth)} ·{" "}
          <strong className="text-on-surface">{age} tháng tuổi</strong>
        </p>
      </div>
      <div className="flex items-center gap-2 text-xs text-on-surface-variant">
        <span>Lớp hiện tại:</span>
        <PlacementClassBadge name={placement.className} />
      </div>
    </div>
  );
}

interface RemoveFromClassDialogProps {
  placement: ClassPlacementResponse;
  onClose: () => void;
  onSuccess: (placement: ClassPlacementResponse) => void;
}

// Gỡ trẻ khỏi lớp (trẻ nghỉ học, D39 mục 2): gửi classId = null. Hồ sơ trẻ không bị xóa
export function RemoveFromClassDialog({ placement, onClose, onSuccess }: RemoveFromClassDialogProps) {
  const assignClass = useAssignClass();

  return (
    <ConfirmDialog
      isOpen
      onClose={onClose}
      onConfirm={() => assignClass.mutate({ childId: placement.childId, body: { classId: null } }, { onSuccess })}
      isLoading={assignClass.isPending}
      variant="warning"
      title="Gỡ trẻ khỏi lớp"
      confirmText="Gỡ lớp"
      message={
        <div className="space-y-3">
          <p>
            Gỡ <strong className="text-on-surface break-words">{placement.fullName}</strong> khỏi{" "}
            <strong className="text-on-surface">{placement.className}</strong>?
          </p>
          <p className="text-xs">
            Trẻ mất ngay khỏi màn hình của giáo viên chủ nhiệm lớp này. Hồ sơ trẻ vẫn giữ nguyên; bạn có thể xếp
            lại lớp sau.
          </p>
          <ApiErrorAlert error={assignClass.error} />
        </div>
      }
    />
  );
}
