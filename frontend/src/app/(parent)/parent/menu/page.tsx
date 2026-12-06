"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorAlert, Icons, LoadingSpinner, Select } from "@/components";
import { toApiError } from "@/lib/axios";
import {
  addDaysToDateString,
  getMondayOfWeek,
  getTodayVietnamDateString,
} from "@/lib/datetime";
import { useAllergens } from "@/lib/allergens-api";
import { useMyChildren } from "../attendance/_lib/parent-attendance-api";
import { useWeeklyMenu } from "./_lib/parent-menu-api";
import { buildWeeklySchedule } from "./_lib/menu-helpers";
import { WeeklyMenuHeader } from "./_components/WeeklyMenuHeader";
import { WeeklyMenuDisplay } from "./_components/WeeklyMenuDisplay";

export default function ParentWeeklyMenuPage() {
  // Tuần hiện tại: lấy ngày thứ Hai theo giờ Việt Nam (ui-screens.md §4.4)
  const currentWeekMonday = useMemo(() => {
    return getMondayOfWeek(getTodayVietnamDateString());
  }, []);

  const [weekStartDate, setWeekStartDate] = useState<string>(currentWeekMonday);

  // Điều hướng tuần: luôn cộng/trừ 7 ngày từ thứ Hai (SCR-PAR-07)
  const handlePreviousWeek = () => {
    setWeekStartDate((prev) => addDaysToDateString(prev, -7));
  };

  const handleNextWeek = () => {
    setWeekStartDate((prev) => addDaysToDateString(prev, 7));
  };

  // Con để đối chiếu ngày trùng dị ứng (FR-MENU-03). Một con thì chọn sẵn; nhiều con thì có ô chọn
  const childrenQuery = useMyChildren();
  const childrenList = useMemo(() => childrenQuery.data ?? [], [childrenQuery.data]);
  const [selectedChildId, setSelectedChildId] = useState("");
  const activeChild =
    childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const activeChildId = activeChild?.id ?? null;

  // Tải thực đơn tuần từ API: GET /api/weekly-menus?weekStartDate=&childId=. Chờ biết danh sách con để không
  // tải hai lần; danh sách con lỗi thì vẫn tải thực đơn không kèm con vì thực đơn là của toàn trường
  const menuQuery = useWeeklyMenu(weekStartDate, activeChildId, {
    enabled: !childrenQuery.isPending,
  });
  const menuData = menuQuery.data;
  // Danh mục dị nguyên để đổi mã sang tên tiếng Việt. Đang tải thì chờ rồi mới hiện thực đơn; lỗi thì có dải lỗi
  // kèm "Thử lại", thực đơn vẫn hiện mã để không mất thông tin dị ứng (ui-screens.md §4.2)
  const allergensQuery = useAllergens();
  const allergensErrorMessage = allergensQuery.error
    ? toApiError(allergensQuery.error).message
    : null;

  // Thực đơn rỗng hay lỗi khi xem kèm con có thể do con vừa bị gỡ liên kết (404 ngoài phạm vi): tải lại danh
  // sách con một lần cho mỗi tuần và con, không rẽ nhánh theo mã lỗi (ui-screens.md §4.2, §10)
  const syncedKeyRef = useRef<string | null>(null);
  const { refetch: refetchChildren } = childrenQuery;
  useEffect(() => {
    if (!activeChildId || menuQuery.isFetching) return;
    if (menuData !== null && !menuQuery.isError) return;
    const key = `${weekStartDate}|${activeChildId}`;
    if (syncedKeyRef.current === key) return;
    syncedKeyRef.current = key;
    void refetchChildren();
  }, [activeChildId, weekStartDate, menuData, menuQuery.isError, menuQuery.isFetching, refetchChildren]);

  // Lắp ghép thực đơn 7 ngày trong tuần từ entries nhận được
  const scheduleItems = useMemo(() => {
    return buildWeeklySchedule(menuData?.entries ?? []);
  }, [menuData]);

  // Đọc lỗi thống nhất từ backend qua toApiError (ui-screens.md §4.2, frontend-conventions.md §5)
  const errorMessage = useMemo(() => {
    if (!menuQuery.error) return null;
    const apiError = toApiError(menuQuery.error);
    if (apiError.errors && apiError.errors.length > 0) {
      return apiError.errors.join("\n");
    }
    return apiError.message;
  }, [menuQuery.error]);

  // Trạng thái theo frontend-conventions.md §3.3 và ui-screens.md §4.2:
  // - isInitialLoading: chưa có dữ liệu và đang tải lần đầu
  // - isInitialError: chưa có dữ liệu nào trong cache (undefined) và gặp lỗi
  // - hasStaleData: đã có dữ liệu trong cache (kể cả tuần rỗng null), khi tải lại lỗi thì giữ nguyên và cảnh báo phía trên
  const isInitialLoading = menuQuery.isPending || childrenQuery.isPending || allergensQuery.isPending;
  const isInitialError = menuQuery.isError && menuData === undefined;
  const hasStaleData = menuData !== undefined;

  return (
    <div className="py-8 space-y-6">
      {/* Vùng [1]: Tiêu đề trang & Thanh chọn tuần */}
      <WeeklyMenuHeader
        weekStartDate={weekStartDate}
        onPreviousWeek={handlePreviousWeek}
        onNextWeek={handleNextWeek}
      />

      {/* Chọn con để đối chiếu dị ứng (SCR-PAR-07, FR-MENU-03) */}
      {childrenList.length > 1 && (
        <div className="w-full sm:w-64 min-w-0">
          <Select
            label="Chọn con"
            value={activeChildId ?? ""}
            onChange={(e) => setSelectedChildId(e.target.value)}
            options={childrenList.map((c) => ({ value: c.id, label: c.fullName }))}
            className="min-h-11"
          />
        </div>
      )}
      {childrenList.length === 1 && activeChild && (
        <p className="text-sm text-on-surface-variant min-w-0">
          Đối chiếu dị ứng của con:{" "}
          <span className="font-semibold text-primary wrap-anywhere">{activeChild.fullName}</span>
        </p>
      )}

      {/* Danh sách con lỗi: vẫn hiện thực đơn, chỉ không đối chiếu được dị ứng. Đã có danh sách mà tải lại lỗi
          thì giữ danh sách cũ, tiêu đề ghi "làm mới" (ui-screens.md §4.2) */}
      {childrenQuery.isError && (
        <ErrorAlert
          title={
            childrenQuery.data === undefined
              ? "Không tải được danh sách con"
              : "Không thể làm mới danh sách con"
          }
          message={toApiError(childrenQuery.error).message}
          onRetry={() => void childrenQuery.refetch()}
        />
      )}

      {allergensErrorMessage && (
        <ErrorAlert
          title="Không tải được danh mục dị nguyên"
          message={allergensErrorMessage}
          onRetry={() => void allergensQuery.refetch()}
        />
      )}

      {/* Cảnh báo lỗi làm mới khi đã có dữ liệu cũ trong cache (ui-screens.md §4.2) */}
      {hasStaleData && menuQuery.isError && errorMessage && (
        <ErrorAlert
          title="Không thể làm mới thực đơn"
          message={errorMessage}
          onRetry={() => menuQuery.refetch()}
        />
      )}

      {/* Vùng [2]: Nội dung thực đơn theo các trạng thái */}
      {isInitialLoading ? (
        <LoadingSpinner label="Đang tải thực đơn tuần..." />
      ) : isInitialError ? (
        <ErrorAlert
          title="Không thể tải thực đơn"
          message={errorMessage ?? ""}
          onRetry={() => menuQuery.refetch()}
        />
      ) : menuData === null ? (
        /* Trạng thái rỗng: backend trả 404 "Chưa có thực đơn cho tuần này." (SCR-PAR-07) */
        <EmptyState
          title="Chưa có thực đơn"
          message="Nhà trường chưa đăng thực đơn cho tuần này."
          icon={<Icons.Empty />}
        />
      ) : (
        /* Đã có thực đơn tuần: hiển thị 7 ngày */
        <WeeklyMenuDisplay
          items={scheduleItems}
          allergens={allergensQuery.data}
          childFullName={activeChild?.fullName ?? null}
        />
      )}
    </div>
  );
}
