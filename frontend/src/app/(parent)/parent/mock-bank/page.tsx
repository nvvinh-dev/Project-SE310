"use client";

import { Suspense } from "react";
import { EmptyState, LoadingSpinner } from "@/components";
import { MOCK_BANK_ENABLED } from "./_lib/mock-bank-api";
import { MockBankTransferForm } from "./_components/MockBankTransferForm";
import { MockEnvironmentNotice } from "./_components/MockEnvironmentNotice";

// SCR-PAR-10 — Ngân hàng giả lập (D57). Công cụ demo đóng vai app ngân hàng của phụ huynh, cố ý không có trên
// menu: mở từ hộp thoại chuyển khoản ở SCR-PAR-06. Tắt cờ thì không hiện form
export default function ParentMockBankPage() {
  return (
    <div className="py-8 space-y-6 min-w-0 max-w-3xl">
      <div className="space-y-1 min-w-0">
        <h1 className="text-2xl font-bold text-on-surface wrap-anywhere">Ngân hàng giả lập</h1>
        <p className="text-sm text-on-surface-variant wrap-anywhere">
          Chuyển khoản thử vào tài khoản của trường để hệ thống nhận giao dịch
        </p>
      </div>

      {/* Vùng 1: nhãn giả lập, luôn hiện (D57) */}
      <MockEnvironmentNotice message="NGÂN HÀNG GIẢ LẬP — Môi trường demo, không có giao dịch tiền thật." />

      {MOCK_BANK_ENABLED ? (
        // useSearchParams cần Suspense để phần còn lại của trang vẫn dựng sẵn được (Next 16)
        <Suspense fallback={<LoadingSpinner label="Đang tải form chuyển khoản..." />}>
          <MockBankTransferForm />
        </Suspense>
      ) : (
        <EmptyState
          title="Ngân hàng giả lập đang tắt."
          message="Công cụ này chỉ dùng khi chạy demo ở môi trường phát triển."
        />
      )}
    </div>
  );
}
