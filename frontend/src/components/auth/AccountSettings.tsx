"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { FormProvider, useForm } from "react-hook-form";
import { ApiErrorAlert } from "@/components/ApiErrorAlert";
import { Button } from "@/components/Button";
import { Input } from "@/components/Form";
import { Icons } from "@/components/Icons";
import { Modal } from "@/components/Modal";
import { useAuth } from "@/context/AuthContext";
import { emailRules } from "@/lib/account-rules";
import { useAccountRequest } from "./account-api";
import { NewPasswordFields, OtpField, type NewPasswordValues } from "./CredentialFields";
import { useCooldown } from "./useCooldown";

interface AccountValues extends NewPasswordValues {
  currentPassword: string;
  newEmail: string;
  oldEmailOtp: string;
  newEmailOtp: string;
}

type Step = "password" | "email" | "confirm";

const OTP_VALID_MS = 10 * 60_000; // D20

export function AccountSettings() {
  const [step, setStep] = useState<Step | null>(null);
  // Lần gửi mã đổi email gần nhất, giữ lại khi đóng hộp thoại để người dùng mở hộp thư lấy mã
  const [sent, setSent] = useState<{ email: string; expiresAt: number } | null>(null);
  const { clearSession } = useAuth();
  const request = useAccountRequest();
  const resend = useCooldown();
  const retry = useCooldown();
  const form = useForm<AccountValues>({ mode: "onTouched", shouldUnregister: true });
  const { register, reset, handleSubmit, formState: { errors } } = form;

  function switchStep(next: Step | null, email = "") {
    reset({ newEmail: email });
    request.reset();
    setStep(next);
  }

  // Còn mã trong hạn thì vào thẳng bước nhập hai mã, không bắt xin mã mới
  function openStep(fallback: "password" | "email") {
    switchStep(sent && Date.now() < sent.expiresAt ? "confirm" : fallback);
  }

  const wait = step === "email" ? Math.max(resend.seconds, retry.seconds) : retry.seconds;
  const label = step === "password" ? "Lưu mật khẩu mới" : step === "email" ? "Gửi mã" : "Xác nhận đổi email";

  function submit(values: AccountValues) {
    if (request.isPending || wait) return;
    const { currentPassword, newPassword, newEmail, oldEmailOtp, newEmailOtp } = values;
    request.mutate(
      step === "password"
        ? { path: "change-password", body: { currentPassword, newPassword } }
        : step === "email"
          ? { path: "email-change/request", body: { currentPassword, newEmail: newEmail.trim() } }
          : { path: "email-change/confirm", body: { oldEmailOtp, newEmailOtp } },
      {
        onSuccess: () => {
          if (step === "email") {
            // Xóa mật khẩu ngay khi chuyển bước. Gửi lại cần nhập lại mật khẩu hiện tại.
            switchStep("confirm");
            setSent({ email: newEmail.trim(), expiresAt: Date.now() + OTP_VALID_MS });
            resend.start();
            return;
          }
          reset();
          // D48: máy chủ đã thu hồi mọi phiên. RoleGuard đưa người dùng về đăng nhập.
          clearSession(step === "password"
            ? "Đã đổi mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới."
            : "Đã đổi email. Vui lòng đăng nhập bằng email mới.");
        },
        onError: (error) => {
          if (error.status === 429) retry.start();
          // Máy chủ lưu mã mới trước khi gửi thư, nên gửi lỗi thì mã cũ cũng không dùng được nữa.
          if (step === "email" && (!error.status || error.status >= 500)) setSent(null);
        },
      }
    );
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        icon={<Icons.User />}
        className="min-h-11 shrink-0 sm:min-h-0"
        aria-haspopup="dialog"
        onClick={() => openStep("password")}
      >
        Tài khoản
      </Button>
      {step && createPortal(
        <Modal
          isOpen
          title="Tài khoản"
          onClose={() => switchStep(null)}
          closeOnBackdropClick={!request.isPending}
          closeOnEscape={!request.isPending}
          showCloseButton={!request.isPending}
          className="max-h-[90dvh] overflow-y-auto"
        >
          <div role="group" aria-label="Thao tác tài khoản" className="mb-4 flex gap-2">
            <Button
              variant={step === "password" ? "primary" : "outline"}
              aria-pressed={step === "password"}
              disabled={request.isPending}
              className="min-h-11 flex-1"
              onClick={() => { if (step !== "password") switchStep("password"); }}
            >
              Đổi mật khẩu
            </Button>
            <Button
              variant={step !== "password" ? "primary" : "outline"}
              aria-pressed={step !== "password"}
              disabled={request.isPending}
              className="min-h-11 flex-1"
              onClick={() => { if (step === "password") openStep("email"); }}
            >
              Đổi email
            </Button>
          </div>
          <FormProvider {...form}>
            <form method="post" noValidate onSubmit={handleSubmit(submit)} className="space-y-4">
              <ApiErrorAlert error={request.error} />
              <fieldset key={step} disabled={request.isPending} className="min-w-0 space-y-4">
                {step === "confirm" ? (
                  <>
                    <p role="status" className="text-sm text-on-surface-variant wrap-anywhere">
                      Nhập hai mã riêng đã gửi tới email hiện tại và <strong>{sent?.email}</strong>.
                      Mỗi mã gồm 6 chữ số, có hiệu lực 10 phút và tối đa 5 lần thử.
                    </p>
                    <OtpField name="oldEmailOtp" label="Mã OTP ở email hiện tại" />
                    <OtpField name="newEmailOtp" label="Mã OTP ở email mới" />
                    <Button
                      variant="outline"
                      className="min-h-11 w-full"
                      onClick={() => switchStep("email", sent?.email)}
                      disabled={!!resend.seconds || !!retry.seconds}
                    >
                      {resend.seconds ? `Gửi lại sau ${resend.seconds}s` : "Nhập lại mật khẩu để gửi mã mới"}
                    </Button>
                  </>
                ) : (
                  <>
                    <Input
                      autoFocus
                      type="password"
                      autoComplete="current-password"
                      label="Mật khẩu hiện tại"
                      error={errors.currentPassword?.message}
                      {...register("currentPassword", { required: "Vui lòng nhập mật khẩu hiện tại." })}
                    />
                    {step === "password" ? <NewPasswordFields /> : (
                      <Input
                        type="email"
                        autoComplete="email"
                        label="Email mới"
                        helperText="Bạn cần nhận mã ở cả email hiện tại và email mới."
                        error={errors.newEmail?.message}
                        {...register("newEmail", emailRules)}
                      />
                    )}
                  </>
                )}

                <p className="text-xs text-on-surface-variant">
                  Sau khi thay đổi thành công, bạn cần đăng nhập lại trên mọi thiết bị.
                </p>
                <Button type="submit" className="min-h-11 w-full" isLoading={request.isPending} disabled={!!wait}>
                  {request.isPending ? "Đang xử lý..." : wait ? `Thử lại sau ${wait}s` : label}
                </Button>
              </fieldset>
            </form>
          </FormProvider>
        </Modal>,
        document.body
      )}
    </>
  );
}
