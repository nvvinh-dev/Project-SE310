"use client";

import { ErrorAlert, LoadingSpinner } from "@/components";
import type { AllergenResponse } from "@/types/health";

interface ChildAllergensCardProps {
  allergens: AllergenResponse[] | undefined;
  isLoading: boolean;
  // Chỉ truyền khi chưa có dữ liệu: lỗi lúc tải lại thì giữ danh sách cũ (ui-screens.md §4.2)
  errorMessage: string | null;
  onRetry: () => void;
}

// SCR-PAR-03 — Dị nguyên của con (FR-HEALTH-08): danh sách dị nguyên Y tế đã ghi, dưới lưu ý sức khỏe. Chỉ xem
export function ChildAllergensCard({
  allergens,
  isLoading,
  errorMessage,
  onRetry,
}: ChildAllergensCardProps) {
  if (isLoading) {
    return <LoadingSpinner label="Đang tải dị nguyên của con..." />;
  }

  if (errorMessage) {
    return (
      <ErrorAlert title="Không thể tải dị nguyên của con" message={errorMessage} onRetry={onRetry} />
    );
  }

  const list = allergens ?? [];

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-xs space-y-2">
      <p className="text-sm font-semibold text-on-surface">Dị nguyên</p>
      {list.length === 0 ? (
        <p className="text-sm text-on-surface-variant">Chưa có dị nguyên nào được ghi.</p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label="Dị nguyên của con">
          {list.map((allergen) => (
            <li
              key={allergen.code}
              className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800"
            >
              {allergen.name}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-on-surface-variant">
        Thông tin chưa đúng? Báo Y tế của trường để sửa.
      </p>
    </div>
  );
}
