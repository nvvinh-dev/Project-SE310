"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Icons, LoadingSpinner } from "@/components";

const HIGHLIGHTS = [
  { icon: <Icons.Heart />, text: "Theo dõi sức khỏe và sự cố của trẻ" },
  { icon: <Icons.Clock />, text: "Điểm danh, đón trả đúng người" },
  { icon: <Icons.FileText />, text: "Học phí và thông báo cho phụ huynh" },
];

// Logo và tên hệ thống (SCR-AUTH-01 vùng 5); light = đặt trên nền primary của cột trái
function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG tĩnh trong public/, không cần tối ưu ảnh */}
      <img
        src="/logo.svg"
        alt=""
        width={48}
        height={48}
        className={`h-12 w-12 shrink-0 rounded-2xl ${light ? "ring-2 ring-on-primary/20" : ""}`}
      />
      <div className="flex flex-col">
        <span
          className={`text-lg font-bold leading-tight ${light ? "text-on-primary" : "text-primary"}`}
        >
          Hệ thống Quản lý Nhà trẻ
        </span>
        <span
          className={`text-balance text-sm font-medium ${light ? "text-primary-fixed" : "text-on-surface-variant"}`}
        >
          Chăm sóc, đón trả và học phí trên một nơi
        </span>
      </div>
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) router.replace("/");
  }, [user, isLoading, router]);

  if (isLoading || user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface p-4">
        <LoadingSpinner label="Đang kiểm tra phiên đăng nhập..." />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen bg-surface md:grid md:grid-cols-2">
      {/* Cột trái: logo, tên hệ thống và hình minh họa nhẹ; dưới md thì ẩn, logo chuyển lên trên form */}
      <section
        className="relative hidden overflow-hidden bg-primary md:flex md:flex-col md:justify-between md:p-10 lg:p-14"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-container/40" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-primary-fixed/15" />
        <div className="pointer-events-none absolute bottom-24 right-12 h-24 w-24 rounded-full bg-primary-fixed/25" />

        <div className="relative">
          <Brand light />
        </div>

        <ul className="relative space-y-4">
          {HIGHLIGHTS.map((item) => (
            <li key={item.text} className="flex items-center gap-3 text-on-primary">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-on-primary/15 text-primary-fixed">
                {item.icon}
              </span>
              <span className="text-sm font-medium">{item.text}</span>
            </li>
          ))}
        </ul>

        <p className="relative text-xs text-primary-fixed">
          Dành cho Ban giám hiệu, giáo viên, kế toán, y tế và phụ huynh
        </p>
      </section>

      {/* Cột phải: biểu mẫu xác thực */}
      <section className="flex w-full flex-1 flex-col items-center justify-center min-w-0 px-4 py-6 sm:py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="md:hidden">
            <Brand />
          </div>

          <div className="space-y-5 rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-6 shadow-sm sm:p-8">
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
