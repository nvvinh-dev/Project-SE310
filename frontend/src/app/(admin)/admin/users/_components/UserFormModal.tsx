"use client";

import { useForm, useWatch } from "react-hook-form";
import { Button, Input, Modal, Select } from "@/components";
import { ROLE_VIETNAMESE_LABELS } from "@/components/DashboardLayout";
import type { Role } from "@/types/auth";
import type { UserResponse } from "@/types/user";
import { useCreateUser, useUpdateUser, type InvitationResult } from "../_lib/users-api";
import { ROLES, emailRules, fullNameRules, isSelfManaged, passwordRules, roleRules } from "../_lib/user-rules";
import { ApiErrorAlert } from "./ApiErrorAlert";

const ROLE_OPTIONS = ROLES.map((role) => ({ value: role, label: ROLE_VIETNAMESE_LABELS[role] }));

interface CreateUserFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: Role | "";
}

interface CreateUserModalProps {
  onClose: () => void;
  onSuccess: (result: InvitationResult) => void;
}

export function CreateUserModal({ onClose, onSuccess }: CreateUserModalProps) {
  const createUser = useCreateUser();
  const isPending = createUser.isPending;

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateUserFormValues>({
    // Vai trò để rỗng: Admin phải tự chọn, không có vai trò chọn sẵn (D43 mục 5)
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "", role: "" },
    mode: "onTouched",
    // Gỡ cả giá trị lẫn lỗi mật khẩu khi chuyển sang mời Phụ huynh.
    shouldUnregister: true,
  });
  const role = useWatch({ control, name: "role" });
  const inviting = role === "Parent";

  function onSubmit(values: CreateUserFormValues) {
    if (!values.role) return;
    const identity = { fullName: values.fullName.trim(), email: values.email.trim() };
    createUser.mutate(
      values.role === "Parent"
        ? { ...identity, role: values.role }
        : { ...identity, role: values.role, password: values.password },
      { onSuccess }
    );
  }

  const handleClose = () => {
    if (!isPending) onClose();
  };

  return (
    <Modal
      isOpen
      onClose={handleClose}
      size="lg"
      title="Thêm tài khoản"
      description="Chọn vai trò để mời phụ huynh hoặc tạo tài khoản nhân sự."
      className="max-h-[90dvh] overflow-y-auto"
      closeOnBackdropClick={!isPending}
      closeOnEscape={!isPending}
      showCloseButton={!isPending}
    >
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <ApiErrorAlert error={createUser.error} />

        <fieldset disabled={isPending} className="min-w-0 space-y-4">
          <Input
            autoFocus
            label="Họ tên"
            required
            autoComplete="off"
            placeholder="Nguyễn Văn A"
            error={errors.fullName?.message}
            {...register("fullName", fullNameRules)}
          />

          <Input
            label="Email đăng nhập"
            required
            type="email"
            autoComplete="off"
            placeholder="nhanvien@truong.edu.vn"
            error={errors.email?.message}
            {...register("email", emailRules)}
          />

          <Select
            label="Vai trò"
            required
            placeholder="Chọn vai trò"
            options={ROLE_OPTIONS}
            error={errors.role?.message}
            {...register("role", roleRules)}
          />

          {inviting ? (
            <p className="rounded-2xl bg-surface-container-low p-3 text-sm leading-relaxed text-on-surface-variant">
              Phụ huynh sẽ nhận mã kích hoạt qua email và tự đặt mật khẩu. Chỉ liên kết trẻ sau khi kích hoạt.
            </p>
          ) : role ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Mật khẩu"
                required
                type="password"
                autoComplete="new-password"
                helperText="Từ 8 đến 128 ký tự."
                error={errors.password?.message}
                {...register("password", passwordRules)}
              />

              <Input
                label="Nhập lại mật khẩu"
                required
                type="password"
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                {...register("confirmPassword", {
                  validate: (value, formValues) =>
                    value === formValues.password || "Mật khẩu nhập lại không khớp.",
                })}
              />
            </div>
          ) : null}
        </fieldset>

        <div className="flex items-center gap-3 pt-2">
          <Button variant="outline" onClick={handleClose} disabled={isPending} className="min-h-11 flex-1 sm:min-h-0">
            Hủy
          </Button>
          <Button type="submit" isLoading={isPending} className="min-h-11 flex-1 sm:min-h-0">
            {inviting ? "Gửi lời mời" : "Tạo tài khoản"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface EditUserFormValues {
  fullName: string;
  email: string;
}

interface EditUserModalProps {
  user: UserResponse;
  onClose: () => void;
  onSuccess: (user: UserResponse) => void;
}

export function EditUserModal({ user, onClose, onSuccess }: EditUserModalProps) {
  const updateUser = useUpdateUser();
  const managed = isSelfManaged(user);
  const isPending = updateUser.isPending;

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<EditUserFormValues>({
    defaultValues: { fullName: user.fullName, email: user.email },
    mode: "onTouched",
  });

  function onSubmit(values: EditUserFormValues) {
    updateUser.mutate(
      { id: user.id, body: { fullName: values.fullName.trim(), email: managed ? user.email : values.email.trim() } },
      { onSuccess }
    );
  }

  const handleClose = () => {
    if (!isPending) onClose();
  };

  return (
    <Modal
      isOpen
      onClose={handleClose}
      size="lg"
      title="Sửa tài khoản"
      description={managed ? "Chỉ chủ tài khoản mới có thể đổi email và mật khẩu." : "Sửa họ tên và email đăng nhập."}
      closeOnBackdropClick={!isPending}
      closeOnEscape={!isPending}
      showCloseButton={!isPending}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <ApiErrorAlert error={updateUser.error} />

        <fieldset disabled={isPending} className="min-w-0 space-y-4">
          <Input
            autoFocus
            label="Họ tên"
            required
            autoComplete="off"
            error={errors.fullName?.message}
            {...register("fullName", fullNameRules)}
          />

          <Input
            label="Email đăng nhập"
            required
            type="email"
            autoComplete="off"
            error={errors.email?.message}
            readOnly={managed}
            className={managed ? "bg-surface-container-low! cursor-default" : ""}
            {...register("email", emailRules)}
          />
        </fieldset>

        <div className="flex items-center gap-3 pt-2">
          <Button variant="outline" onClick={handleClose} disabled={isPending} className="min-h-11 flex-1 sm:min-h-0">
            Hủy
          </Button>
          <Button type="submit" isLoading={isPending} disabled={!isDirty} className="min-h-11 flex-1 sm:min-h-0">
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Modal>
  );
}
