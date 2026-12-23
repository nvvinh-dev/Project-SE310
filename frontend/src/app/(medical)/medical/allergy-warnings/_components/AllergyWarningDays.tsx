"use client";

import { formatVietnamDisplayDate } from "@/lib/datetime";
import { getAllergenNames } from "@/lib/allergens-api";
import type { AllergyWarningDayResponse } from "@/types/allergy-warning";
import type { AllergenResponse } from "@/types/health";

interface AllergyWarningDaysProps {
  days: AllergyWarningDayResponse[];
  allergens: AllergenResponse[] | undefined;
}

// Vùng [2] SCR-MED-05: mỗi ngày có thực đơn một khối, giữ thứ tự backend trả về. Chỉ xem; không có lớp, không
// có người xác nhận (D40 mục 3, D45)
export function AllergyWarningDays({ days, allergens }: AllergyWarningDaysProps) {
  return (
    <ul className="space-y-3">
      {days.map((day) => (
        <li
          key={day.date}
          className="rounded-2xl border border-slate-200/90 bg-surface-container-lowest p-4 shadow-xs space-y-3"
        >
          <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold text-on-surface">
            <span>{formatVietnamDisplayDate(day.date)}</span>
            <span className="text-sm font-medium text-on-surface-variant">
              ·{" "}
              {day.children.length === 0
                ? "Không có cảnh báo"
                : `${day.children.length} trẻ`}
            </span>
          </h2>

          {day.children.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {day.children.map((child) => (
                <li
                  key={child.childId}
                  className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4"
                >
                  <span className="font-semibold text-on-surface wrap-anywhere sm:w-1/3 sm:shrink-0">
                    {child.childFullName}
                  </span>
                  <span className="text-sm text-on-surface wrap-anywhere sm:flex-1">
                    {getAllergenNames(child.matchedAllergenCodes, allergens).join(", ")}
                  </span>
                  <span
                    className={`inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                      child.isAcknowledged
                        ? "bg-primary-fixed/40 text-primary"
                        : "bg-slate-100 text-outline"
                    }`}
                  >
                    {child.isAcknowledged ? "Đã xác nhận" : "Chưa xác nhận"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
