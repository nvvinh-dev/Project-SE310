"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { ApiErrorAlert, Button, Icons, Input } from "@/components";
import { NewPasswordFields, OtpField, type NewPasswordValues } from "@/components/auth/CredentialFields";
import { useAccountRequest } from "@/components/auth/account-api";
import { useCooldown } from "@/components/auth/useCooldown";
import { useAuth } from "@/context/AuthContext";
import { emailRules } from "@/lib/account-rules";

interface RecoveryValues extends NewPasswordValues {
  email: string;
  otp: string;
}

export function AccountRecoveryForm({ mode }: { mode: "activate" | "forgot-password" }) {
  const isActivation = mode === "activate";
  const [requestedEmail, setRequestedEmail] = useState("");
  const confirming = isActivation || !!requestedEmail;
  const router = useRouter();
  const { clearSession } = useAuth();
  const request = useAccountRequest();
  const resend = useCooldown();
  const retry = useCooldown();
  const form = useForm<RecoveryValues>({
    defaultValues: { email: "", otp: "", newPassword: "", confirmPassword: "" },
    mode: "onTouched",
    shouldUnregister: true,
  });
  const { register, handleSubmit, reset, resetField, formState: { errors } } = form;

  function sendCode(email: string) {
    if (request.isPending || resend.seconds || retry.seconds) return;
    request.mutate({ path: "forgot-password", body: { email } }, {
      onSuccess: () => {
        setRequestedEmail(email);
        resetField("otp");
        resend.start();
      },
      onError: (error) => {
        if (error.status === 429) resend.start();
      },
    });
  }

  function submit({ email, otp, newPassword }: RecoveryValues) {
    if (!confirming) return sendCode(email.trim());
    if (request.isPending || retry.seconds) return;
    request.mutate({
      path: isActivation ? "activate" : "reset-password",
      body: { email: requestedEmail || email.trim(), otp, newPassword },
    }, {
      onSuccess: () => {
        reset();
        clearSession(isActivation
          ? "Đã kích hoạt tài khoản. Vui lòng đăng nhập."
          : "Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.");
        router.replace("/login");
      },
      onError: (error) => {
        if (error.status === 429) retry.start();
      },
    });
  }

  const wait = confirming ? retry.seconds : resend.seconds;
  const title = isActivation ? "Kích hoạt tài khoản" : "Quên mật khẩu";
  const action = isActivation ? title : confirming ? "Đặt lại mật khẩu" : "Gửi mã";

  return (
    <FormProvider {...form}>
      <form method="post" noValidate onSubmit={handleSubmit(submit)} className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-on-surface">{title}</h1>
          <p className="text-sm text-on-surface-variant" role="status">
            {isActivation
              ? "Nhập email và mã OTP trong thư mời của nhà trường để tạo mật khẩu."
              : requestedEmail
                ? "Nếu tài khoản đủ điều kiện, bạn sẽ nhận được mã qua email."
                : "Nhập email đã xác minh để nhận mã đặt lại mật khẩu."}
          </p>
        </div>

        <ApiErrorAlert error={request.error} />
        <fieldset disabled={request.isPending} className="min-w-0 space-y-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            readOnly={!!requestedEmail}
            error={errors.email?.message}
            {...register("email", emailRules)}
          />

          {confirming && (
            <>
              <div className="space-y-2">
                <OtpField name="otp" label="Mã OTP gồm 6 chữ số" />
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  Mã có hiệu lực 10 phút và tối đa 5 lần thử. Chỉ dùng mã mới nhất.
                </p>
                {requestedEmail && (
                  <div className="flex flex-wrap items-center justify-between gap-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-11"
                      disabled={!!resend.seconds || !!retry.seconds}
                      onClick={() => sendCode(requestedEmail)}
                    >
                      {resend.seconds ? `Gửi lại sau ${resend.seconds}s` : "Gửi lại mã"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => {
                        reset();
                        request.reset();
                        setRequestedEmail("");
                      }}
                    >
                      Nhập email khác
                    </Button>
                  </div>
                )}
              </div>
              <NewPasswordFields />
            </>
          )}

          <Button type="submit" size="lg" className="min-h-11 w-full" disabled={!!wait} isLoading={request.isPending}>
            {request.isPending ? "Đang xử lý..." : wait ? `Thử lại sau ${wait}s` : action}
          </Button>
        </fieldset>

        <p className="text-xs leading-relaxed text-on-surface-variant">
          {isActivation
            ? "Chưa nhận được thư? Kiểm tra thư rác hoặc liên hệ nhà trường để gửi lại lời mời."
            : "Nếu chưa nhận được mã, hãy kiểm tra thư rác. Nhân sự có mật khẩu do nhà trường cấp vui lòng liên hệ quản trị viên."}
        </p>
        <Link
          href="/login"
          className="flex min-h-11 items-center justify-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <Icons.ChevronLeft /> Về trang đăng nhập
        </Link>
      </form>
    </FormProvider>
  );
}
