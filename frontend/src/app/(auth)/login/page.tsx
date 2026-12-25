"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { useAuth } from "@/context/AuthContext";
import { usePrivateMutation } from "@/lib/usePrivateMutation";
import { ApiErrorAlert, Button, Icons, Input, NoticeBanner } from "@/components";
import { useCooldown } from "@/components/auth/useCooldown";

interface LoginFormValues {
  email: string;
  password: string;
}

export default function LoginPage() {
  const { login, loginNotice, dismissLoginNotice } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const cooldown = useCooldown();
  const signIn = usePrivateMutation(({ email, password }: LoginFormValues) => login(email, password));
  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormValues>({
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });

  function onSubmit(data: LoginFormValues) {
    if (isFormLocked) return;
    dismissLoginNotice();
    signIn.mutate(data, {
      onError: (error) => {
        if (error.status === 429) cooldown.start();
      },
    });
  }

  const isFormLocked = signIn.isPending || cooldown.seconds > 0;
  const activeError = signIn.error?.status === 429 && !cooldown.seconds ? null : signIn.error;

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-on-surface">Đăng nhập</h1>
        <p className="text-sm text-on-surface-variant">Dùng tài khoản nhà trường cấp</p>
      </div>
      {loginNotice && <NoticeBanner message={loginNotice} onClose={dismissLoginNotice} />}
      <ApiErrorAlert error={activeError} />

      <Input
        id="email"
        type="email"
        label="Email"
        autoComplete="email"
        disabled={isFormLocked}
        error={errors.email?.message}
        placeholder="nhanvien@truong.edu.vn"
        {...register("email", {
          setValueAs: (v: string) => (typeof v === "string" ? v.trim() : v),
          required: "Vui lòng nhập email",
          maxLength: {
            value: 254,
            message: "Email không được vượt quá 254 ký tự",
          },
          pattern: {
            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: "Email không đúng định dạng",
          },
        })}
      />

      <Input
        id="password"
        type={showPassword ? "text" : "password"}
        label="Mật khẩu"
        autoComplete="current-password"
        disabled={isFormLocked}
        error={errors.password?.message}
        placeholder="••••••••"
        suffixAction={
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={isFormLocked}
            aria-label="Hiện mật khẩu"
            aria-pressed={showPassword}
            aria-controls="password"
            className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {showPassword ? <Icons.EyeOff /> : <Icons.Eye />}
          </button>
        }
        {...register("password", {
          required: "Vui lòng nhập mật khẩu",
        })}
      />

      <Button
        type="submit"
        size="lg"
        disabled={cooldown.seconds > 0}
        isLoading={signIn.isPending}
        className="w-full"
      >
        {signIn.isPending
          ? "Đang đăng nhập..."
          : cooldown.seconds > 0
          ? `Thử lại sau (${cooldown.seconds}s)`
          : "Đăng nhập"}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm font-semibold text-primary">
        <Link className="inline-flex min-h-11 items-center hover:underline" href="/activate">
          Kích hoạt tài khoản
        </Link>
        <Link className="inline-flex min-h-11 items-center hover:underline" href="/forgot-password">
          Quên mật khẩu?
        </Link>
      </div>
    </form>
  );
}
