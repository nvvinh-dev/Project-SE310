"use client";

import { useFormContext } from "react-hook-form";
import { Input } from "@/components/Form";
import { otpRules, passwordRules } from "@/lib/account-rules";

export interface NewPasswordValues {
  newPassword: string;
  confirmPassword: string;
}

export function NewPasswordFields() {
  const { register, formState: { errors } } = useFormContext<NewPasswordValues>();

  return (
    <>
      <Input
        label="Mật khẩu mới"
        type="password"
        autoComplete="new-password"
        helperText="Từ 8 đến 128 ký tự."
        error={errors.newPassword?.message}
        {...register("newPassword", passwordRules)}
      />
      <Input
        label="Nhập lại mật khẩu mới"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword", {
          validate: (value, values) => value === values.newPassword || "Mật khẩu nhập lại không khớp.",
        })}
      />
    </>
  );
}

type OtpName = "otp" | "oldEmailOtp" | "newEmailOtp";

export function OtpField({ name, label }: { name: OtpName; label: string }) {
  const { register, formState: { errors } } = useFormContext<Record<OtpName, string>>();

  // Không dùng type="number": giữ nguyên số 0 đầu và cho phép dán cả mã.
  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      className="tracking-[0.4em] tabular-nums"
      label={label}
      error={errors[name]?.message}
      {...register(name, otpRules)}
    />
  );
}
