"use client";

import { Icons } from "@/components";
import { getAllergenNames } from "@/lib/allergens-api";
import type { AllergenResponse } from "@/types/health";
import type { DailyMenuDisplayItem } from "../_lib/menu-helpers";

interface WeeklyMenuDisplayProps {
  items: DailyMenuDisplayItem[];
  // Danh mục dị nguyên để đổi mã sang tên
  allergens: AllergenResponse[] | undefined;
  // Họ tên con đang đối chiếu dị ứng; null khi không xem kèm con
  childFullName: string | null;
}

export const WeeklyMenuDisplay = ({ items, allergens, childFullName }: WeeklyMenuDisplayProps) => {
  return (
    <div className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest shadow-sm divide-y divide-slate-100 overflow-hidden">
      {items.map((item) => {
        // Ngày trùng dị nguyên của con: viền đỏ và dòng cảnh báo (SCR-PAR-07, FR-MENU-03)
        const matchedNames = getAllergenNames(item.matchedAllergenCodes, allergens);
        const isMatched = item.hasMenu && matchedNames.length > 0;
        const allergenNames = getAllergenNames(item.allergenCodes, allergens);

        return (
          <div
            key={item.dayOfWeek}
            className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 ${
              isMatched ? "ring-2 ring-inset ring-error bg-error-container/20" : ""
            }`}
          >
            {/* Cột Thứ */}
            <div className="sm:w-32 shrink-0">
              <span className="font-bold text-base text-on-surface">
                {item.dayLabel}
              </span>
            </div>

            {/* Cột mô tả món ăn */}
            <div className="flex-1 min-w-0 pt-0.5 space-y-1.5">
              {item.hasMenu && item.description ? (
                <>
                  <p className="text-sm text-on-surface whitespace-pre-wrap break-words leading-relaxed">
                    {item.description}
                  </p>
                  {/* Mỗi ngày luôn hiện tên dị nguyên của món */}
                  <p className="text-xs text-on-surface-variant wrap-anywhere">
                    <span className="font-semibold">Dị nguyên:</span>{" "}
                    {allergenNames.length > 0 ? allergenNames.join(", ") : "Không có"}
                  </p>
                  {isMatched && (
                    <p className="flex items-start gap-1.5 text-sm font-semibold text-on-error-container wrap-anywhere">
                      <span className="text-error shrink-0" aria-hidden="true">
                        <Icons.Alert />
                      </span>
                      <span>
                        Có {matchedNames.join(", ")}
                        {childFullName ? ` — con ${childFullName} dị ứng` : ""}
                      </span>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-on-surface-variant italic">
                  Chưa có thực đơn
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
