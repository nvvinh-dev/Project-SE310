"use client";

import { useEffect, useState } from "react";
import { ApiErrorAlert, Button, ConfirmDialog, ErrorAlert, Icons, LoadingSpinner, NoticeBanner } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatWeekRange, getMondayOfWeek, getTodayVietnamDateString } from "@/lib/datetime";
import type { MenuEntryRequest } from "@/types/menu";
import { useAllergens } from "./_lib/allergens-api";
import { useCreateWeeklyMenu, useUpdateWeeklyMenu, useWeeklyMenu } from "./_lib/weekly-menus-api";
import { WeekPicker } from "./_components/WeekPicker";
import { WeeklyMenuForm } from "./_components/WeeklyMenuForm";

const FORM_ID = "weekly-menu-form";

// SCR-ACC-06: chỉ Kế toán tạo và sửa thực đơn tuần, không xóa (BR-MENU-01, D40 mục 1)
export default function WeeklyMenuPage() {
  // Mặc định tuần hiện tại theo giờ Việt Nam (frontend-conventions.md §6)
  const [weekStartDate, setWeekStartDate] = useState(() => getMondayOfWeek(getTodayVietnamDateString()));
  const [pendingWeekStartDate, setPendingWeekStartDate] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const menuQuery = useWeeklyMenu(weekStartDate);
  const allergensQuery = useAllergens();
  const createMenu = useCreateWeeklyMenu();
  const updateMenu = useUpdateWeeklyMenu();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // null là tuần chưa có thực đơn; undefined là chưa tải được lần nào
  const menu = menuQuery.data;
  // Form cần cả danh mục dị nguyên: thiếu danh mục mà vẫn cho Lưu thì PUT gửi rỗng và xóa dị nguyên đã lưu
  // (FR-MENU-03), nên chưa tải được danh mục thì chưa hiện form
  const allergens = allergensQuery.data;
  const isFormReady = menu !== undefined && allergens !== undefined;
  const isSaving = createMenu.isPending || updateMenu.isPending;
  const saveError = createMenu.error ?? updateMenu.error;

  // Lỗi khi chưa có dữ liệu thì thay cả form; lỗi lúc tải lại thì giữ form và báo ở trên
  const loadError = menuQuery.isError ? toApiError(menuQuery.error).message : null;
  const showFullError = loadError !== null && menu === undefined;
  const retryMenu = () => void menuQuery.refetch();
  const allergensError = allergensQuery.isError ? toApiError(allergensQuery.error).message : null;
  const retryAllergens = () => void allergensQuery.refetch();

  const changeWeek = (nextWeekStartDate: string) => {
    setWeekStartDate(nextWeekStartDate);
    setPendingWeekStartDate(null);
    setIsDirty(false);
    // Dải thông báo lưu thành công hay thất bại thuộc tuần vừa rời, không còn đúng với tuần mới (Hành vi 6)
    setNotice(null);
    createMenu.reset();
    updateMenu.reset();
  };

  // SCR-ACC-06, Hành vi 6: còn thay đổi chưa lưu thì hỏi trước khi bỏ
  const requestWeek = (nextWeekStartDate: string) => {
    if (nextWeekStartDate === weekStartDate) return;
    if (isDirty) {
      setPendingWeekStartDate(nextWeekStartDate);
      return;
    }
    changeWeek(nextWeekStartDate);
  };

  // Tuần chưa có thực đơn thì tạo (Hành vi 2), đã có thì sửa (Hành vi 3). Lỗi ném lại để form không reset; 409
  // thì trang tải lại thực đơn đã có, form điền các ô chưa sửa theo thực đơn đó và giữ phần đang gõ, Lưu lần sau
  // gửi PUT
  const saveMenu = async (entries: MenuEntryRequest[]) => {
    setNotice(null);
    createMenu.reset();
    updateMenu.reset();

    const saved = menu
      ? await updateMenu.mutateAsync({ id: menu.id, body: { entries } })
      : await createMenu.mutateAsync({ weekStartDate, entries });

    setNotice(
      `${menu ? "Đã lưu" : "Đã tạo"} thực đơn tuần ${formatWeekRange(saved.weekStartDate)}.`
    );
    return saved;
  };

  return (
    <div className="py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-on-surface">Thực đơn tuần</h1>
        <p className="text-sm text-on-surface-variant">
          Nhập món ăn từng ngày trong tuần. Phụ huynh xem được thực đơn đã lưu.
        </p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <WeekPicker weekStartDate={weekStartDate} onChange={requestWeek} disabled={isSaving} />
        {isFormReady && (
          <Button
            type="submit"
            form={FORM_ID}
            isLoading={isSaving}
            disabled={!isDirty}
            icon={<Icons.Check />}
            className="self-stretch sm:self-auto shrink-0 min-h-11 sm:min-h-0"
          >
            Lưu
          </Button>
        )}
      </div>

      {notice && <NoticeBanner message={notice} onClose={() => setNotice(null)} />}

      {loadError && menu !== undefined && (
        <ErrorAlert title="Không tải lại được thực đơn tuần" message={loadError} onRetry={retryMenu} />
      )}

      {menuQuery.isPending ? (
        <LoadingSpinner label="Đang tải thực đơn tuần..." />
      ) : showFullError ? (
        <ErrorAlert message={loadError} onRetry={retryMenu} />
      ) : allergensQuery.isPending || (allergensError !== null && allergensQuery.isFetching) ? (
        // Bấm "Thử lại" thì query vẫn ở trạng thái lỗi trong lúc tải lại: hiện đang tải thay cho khung lỗi
        <LoadingSpinner label="Đang tải danh mục dị nguyên..." />
      ) : allergensError !== null ? (
        <ErrorAlert
          title="Không tải được danh mục dị nguyên"
          message={allergensError}
          onRetry={retryAllergens}
        />
      ) : isFormReady ? (
        <div className="rounded-3xl border border-slate-200/90 bg-surface-container-lowest p-4 sm:p-6 shadow-sm space-y-4">
          <p className="text-sm text-on-surface-variant">
            {menu
              ? "Ô để trống là ngày không có thực đơn: lưu lại sẽ gỡ ngày đó khỏi thực đơn tuần. Ngày đã chọn dị nguyên thì xóa món và bỏ chọn hết dị nguyên mới gỡ được."
              : "Tuần này chưa có thực đơn. Nhập món cho những ngày có thực đơn rồi bấm Lưu để tạo."}
          </p>
          <p className="text-sm font-medium text-on-surface">
            Chọn đủ dị nguyên có trong món. Trẻ dị ứng sẽ được cảnh báo và phụ huynh được báo khi lưu.
          </p>

          <ApiErrorAlert error={saveError} />

          {/* Chỉ đổi tuần mới nạp lại form từ đầu. Tải lại được bản mới của tuần đang xem, kể cả thực đơn Kế toán
              khác vừa tạo cho tuần đang trống (sau 409 hay khi quay về tab), thì form tự điền theo và giữ phần đang
              gõ (WeeklyMenuForm, Hành vi 7) */}
          <WeeklyMenuForm
            key={weekStartDate}
            formId={FORM_ID}
            weekStartDate={weekStartDate}
            menu={menu}
            allergens={allergens}
            isSaving={isSaving}
            onSave={saveMenu}
            onDirtyChange={setIsDirty}
          />
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={pendingWeekStartDate !== null}
        onClose={() => setPendingWeekStartDate(null)}
        onConfirm={() => {
          if (pendingWeekStartDate) changeWeek(pendingWeekStartDate);
        }}
        variant="warning"
        title={`Bỏ thay đổi chưa lưu của tuần ${formatWeekRange(weekStartDate)}?`}
        message="Thực đơn tuần này có thay đổi chưa lưu. Chuyển sang tuần khác sẽ bỏ các thay đổi đó."
        confirmText="Bỏ thay đổi"
      />
    </div>
  );
}
