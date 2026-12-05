"use client";

import { useMemo, useState } from "react";
import { Button, EmptyState, ErrorAlert, Icons, LoadingSpinner } from "@/components";
import { toApiError } from "@/lib/axios";
import { useAllergens } from "@/lib/allergens-api";
import {
  addDaysToDateString,
  formatWeekRange,
  getMondayOfWeek,
  getTodayVietnamDateString,
} from "@/lib/datetime";
import { useAllergyWarnings } from "./_lib/allergy-warnings-api";
import { AllergyWarningDays } from "./_components/AllergyWarningDays";

// SCR-MED-05 — Cảnh báo dị ứng trong tuần (FR-HEALTH-09, UC-HEALTH-08). Y tế chỉ xem, không xác nhận thay giáo
// viên (BR-HEALTH-10)
export default function MedicalAllergyWarningsPage() {
  // Mặc định tuần hiện tại theo giờ Việt Nam
  const [weekStartDate, setWeekStartDate] = useState(() =>
    getMondayOfWeek(getTodayVietnamDateString())
  );
  const weekLabel = useMemo(() => `Tuần ${formatWeekRange(weekStartDate)}`, [weekStartDate]);

  const warningsQuery = useAllergyWarnings(weekStartDate);
  const allergensQuery = useAllergens();

  const days = warningsQuery.data;
  const errorMessage = warningsQuery.error ? toApiError(warningsQuery.error).message : null;
  const handleRetry = () => void warningsQuery.refetch();

  // Danh mục dị nguyên để đổi mã sang tên tiếng Việt. Đang tải thì chờ rồi mới hiện danh sách; lỗi thì có dải lỗi
  // kèm "Thử lại", danh sách vẫn hiện mã để không mất thông tin dị ứng (ui-screens.md §4.2)
  const allergensErrorMessage = allergensQuery.error
    ? toApiError(allergensQuery.error).message
    : null;

  return (
    <div className="py-8 space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">Cảnh báo dị ứng trong tuần</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Trẻ có dị nguyên trùng với thực đơn từng ngày và giáo viên đã xác nhận phần ăn hay chưa.
          </p>
        </div>

        {/* Vùng [1]: chọn tuần, luôn cộng trừ 7 ngày từ thứ Hai */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center xl:shrink-0">
          <span className="text-base font-bold text-on-surface whitespace-nowrap sm:mr-2">
            {weekLabel}
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setWeekStartDate((prev) => addDaysToDateString(prev, -7))}
              icon={<Icons.ChevronLeft />}
              aria-label="Xem tuần trước"
              className="min-h-11 flex-1 sm:min-h-0 sm:flex-none"
            >
              Tuần trước
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setWeekStartDate((prev) => addDaysToDateString(prev, 7))}
              aria-label="Xem tuần sau"
              className="min-h-11 flex-1 sm:min-h-0 sm:flex-none"
            >
              <span className="inline-flex items-center gap-1.5">
                <span>Tuần sau</span>
                <span className="shrink-0" aria-hidden="true">
                  <Icons.ChevronRight />
                </span>
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Đã có dữ liệu mà tải lại lỗi: giữ danh sách cũ, báo ở trên (ui-screens.md §4.2) */}
      {days !== undefined && errorMessage && (
        <ErrorAlert
          title="Không tải lại được cảnh báo dị ứng"
          message={errorMessage}
          onRetry={handleRetry}
        />
      )}

      {allergensErrorMessage && (
        <ErrorAlert
          title="Không tải được danh mục dị nguyên"
          message={allergensErrorMessage}
          onRetry={() => void allergensQuery.refetch()}
        />
      )}

      {/* Vùng [2]: cảnh báo theo ngày */}
      {warningsQuery.isPending || allergensQuery.isPending ? (
        <LoadingSpinner label="Đang tải cảnh báo dị ứng..." />
      ) : days === undefined ? (
        <ErrorAlert
          title="Không tải được cảnh báo dị ứng"
          message={errorMessage ?? ""}
          onRetry={handleRetry}
        />
      ) : days.length === 0 ? (
        <EmptyState title="Chưa có thực đơn" message="Tuần này chưa có thực đơn." />
      ) : (
        <AllergyWarningDays days={days} allergens={allergensQuery.data} />
      )}
    </div>
  );
}
