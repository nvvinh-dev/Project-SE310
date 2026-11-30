"use client";

import { useForm } from "react-hook-form";
import {
  ApiErrorAlert,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Input,
  LoadingSpinner,
  Modal,
  Select,
} from "@/components";
import { toApiError } from "@/lib/axios";
import type { ClassResponse, SaveClassRequest } from "@/types/class";
import { useArchiveClass, useCreateClass, useGradeLevels, useUpdateClass } from "../_lib/classes-api";
import {
  type ClassFormValues,
  classNameRules,
  formatAgeRange,
  gradeLevelIdRules,
  maxCapacityRules,
  minCapacityRules,
  parseCapacity,
} from "../_lib/class-rules";

interface ClassFormModalProps {
  // Không truyền là tạo lớp mới, truyền là sửa lớp đó
  cls?: ClassResponse;
  onClose: () => void;
  onSuccess: (cls: ClassResponse) => void;
}

function toFormValues(cls?: ClassResponse): ClassFormValues {
  return {
    gradeLevelId: cls ? String(cls.gradeLevel.id) : "",
    name: cls?.name ?? "",
    minCapacity: cls?.minCapacity?.toString() ?? "",
    maxCapacity: cls?.maxCapacity?.toString() ?? "",
  };
}

// Vùng 4: tạo lớp (POST /api/classes) và sửa lớp (PUT /api/classes/{id}) dùng chung một form. Khối chọn 1
// trong 3, khi sửa thì khóa nếu lớp còn trẻ; sĩ số để trống là không giới hạn (FR-CLASS-03, FR-CLASS-04).
// Tên trùng, hạ sĩ số tối đa dưới số trẻ, đổi khối lớp vừa có trẻ → 409, hiện message của backend
export function ClassFormModal({ cls, onClose, onSuccess }: ClassFormModalProps) {
  const isEdit = cls !== undefined;
  const gradeLevelsQuery = useGradeLevels();
  const createClass = useCreateClass();
  const updateClass = useUpdateClass();
  const mutation = isEdit ? updateClass : createClass;
  const isPending = mutation.isPending;
  // D39 mục 3: chỉ đổi khối khi lớp chưa có trẻ
  const isGradeLocked = isEdit && cls.childCount > 0;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ClassFormValues>({
    defaultValues: toFormValues(cls),
    mode: "onTouched",
  });

  const gradeLevelOptions = (gradeLevelsQuery.data ?? []).map((gradeLevel) => ({
    value: String(gradeLevel.id),
    label: `${gradeLevel.name} · ${formatAgeRange(gradeLevel)}`,
  }));

  function onSubmit(values: ClassFormValues) {
    const body: SaveClassRequest = {
      // Ô khối bị khóa thì gửi lại khối hiện tại của lớp
      gradeLevelId: isGradeLocked ? cls.gradeLevel.id : Number(values.gradeLevelId),
      name: values.name.trim(),
      minCapacity: parseCapacity(values.minCapacity),
      maxCapacity: parseCapacity(values.maxCapacity),
    };

    if (isEdit) {
      updateClass.mutate({ classId: cls.id, body }, { onSuccess });
    } else {
      createClass.mutate(body, { onSuccess });
    }
  }

  const handleClose = () => {
    if (!isPending) onClose();
  };

  const retryGradeLevels = () => void gradeLevelsQuery.refetch();

  return (
    <Modal
      isOpen
      onClose={handleClose}
      size="lg"
      title={isEdit ? `Sửa lớp ${cls.name}` : "Tạo lớp"}
      description={
        isEdit
          ? "Đổi tên, sĩ số, hoặc đổi khối khi lớp chưa có trẻ."
          : "Lớp mới chưa có trẻ và giáo viên. Khoảng tuổi của lớp là khoảng tuổi của khối."
      }
      closeOnBackdropClick={!isPending}
      closeOnEscape={!isPending}
      showCloseButton={!isPending}
    >
      {gradeLevelsQuery.isPending ? (
        <LoadingSpinner label="Đang tải danh sách khối..." />
      ) : !gradeLevelsQuery.data ? (
        <ErrorAlert
          title="Không tải được danh sách khối"
          message={toApiError(gradeLevelsQuery.error).message}
          onRetry={retryGradeLevels}
        />
      ) : gradeLevelOptions.length === 0 ? (
        <div className="space-y-4">
          <EmptyState title="Chưa có khối nào" message="Hệ thống chưa có khối lớp nào để tạo lớp." />
          <Button variant="outline" onClick={onClose} className="w-full">
            Đóng
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <ApiErrorAlert error={mutation.error} />

          <fieldset disabled={isPending} className="min-w-0 space-y-4">
            <Select
              label="Khối"
              required
              autoFocus={!isEdit}
              placeholder={isEdit ? undefined : "Chọn khối"}
              options={gradeLevelOptions}
              disabled={isGradeLocked}
              helperText={
                isGradeLocked
                  ? `Lớp đang có ${cls.childCount} trẻ nên không đổi được khối. Hãy chuyển hoặc gỡ hết trẻ trước.`
                  : undefined
              }
              error={errors.gradeLevelId?.message}
              {...register("gradeLevelId", gradeLevelIdRules)}
            />

            <Input
              label="Tên lớp"
              required
              autoFocus={isEdit}
              autoComplete="off"
              placeholder="Ví dụ: Mầm 2"
              helperText="Không trùng tên lớp khác, kể cả lớp đã lưu trữ."
              error={errors.name?.message}
              {...register("name", classNameRules)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Sĩ số tối thiểu"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Không giới hạn"
                helperText="Để trống là không giới hạn. Lớp ít trẻ hơn chỉ hiện cảnh báo."
                error={errors.minCapacity?.message}
                {...register("minCapacity", minCapacityRules)}
              />
              <Input
                label="Sĩ số tối đa"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Không giới hạn"
                helperText={
                  isEdit
                    ? `Để trống là không giới hạn. Không nhỏ hơn số trẻ đang có (${cls.childCount} trẻ).`
                    : "Để trống là không giới hạn. Lớp đã đủ thì không xếp thêm trẻ."
                }
                error={errors.maxCapacity?.message}
                {...register("maxCapacity", maxCapacityRules)}
              />
            </div>
          </fieldset>

          <div className="flex items-center gap-3 pt-2">
            <Button variant="outline" onClick={handleClose} disabled={isPending} className="flex-1">
              Hủy
            </Button>
            <Button type="submit" isLoading={isPending} className="flex-1">
              {isEdit ? "Lưu" : "Tạo lớp"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

interface ArchiveClassDialogProps {
  cls: ClassResponse;
  onClose: () => void;
  onSuccess: (cls: ClassResponse) => void;
}

// Lưu trữ một chiều, không mở lại được (SCR-ADM-03 hành vi 10, BR-CLASS-05). Lớp vừa có trẻ được xếp
// vào → 409, hiện message; danh sách lớp được tải lại
export function ArchiveClassDialog({ cls, onClose, onSuccess }: ArchiveClassDialogProps) {
  const archiveClass = useArchiveClass();

  return (
    <ConfirmDialog
      isOpen
      onClose={onClose}
      onConfirm={() => archiveClass.mutate(cls.id, { onSuccess })}
      isLoading={archiveClass.isPending}
      variant="warning"
      title={`Lưu trữ lớp ${cls.name}`}
      confirmText="Lưu trữ"
      message={
        <div className="space-y-3">
          <p>
            Lưu trữ lớp <strong className="text-on-surface break-words">{cls.name}</strong>?
          </p>
          <p className="text-xs">
            Lớp sẽ không còn ở danh sách xếp lớp và phân công. Giáo viên của lớp bị gỡ. Ảnh hoạt động của lớp
            vẫn được giữ. Không mở lại được.
          </p>
          <ApiErrorAlert error={archiveClass.error} />
        </div>
      }
    />
  );
}
