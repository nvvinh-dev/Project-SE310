"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ConfirmDialog, ErrorAlert, NoticeBanner } from "@/components";
import { toApiError } from "@/lib/axios";
import { getAllergenNames, useAllergens, useChildrenAllergens } from "@/lib/allergens-api";
import { formatVietnamDisplayDate, getTodayVietnamDateString } from "@/lib/datetime";
import { useHomeroomChildren } from "../attendance/_lib/attendance-api";
import { ClassHealthNotesList, type ChildAllergenInfo } from "./_components/ClassHealthNotesList";
import {
  TodayAllergyWarnings,
  type AllergyWarningRow,
} from "./_components/TodayAllergyWarnings";
import {
  useAcknowledgeAllergyMutation,
  useHomeroomAllergyWarnings,
} from "./_lib/allergy-warnings-api";

// SCR-TCH-05: cùng dữ liệu và cùng query với phần đánh dấu ở SCR-TCH-01 (FR-HEALTH-07), thêm cảnh báo dị ứng
// hôm nay (FR-HEALTH-09) và dị nguyên của từng trẻ (FR-HEALTH-08)
export default function TeacherClassHealthNotesPage() {
  const childrenQuery = useHomeroomChildren();
  const childrenList = useMemo(() => childrenQuery.data ?? [], [childrenQuery.data]);
  const hasData = childrenQuery.data !== undefined;

  const errorMessage = childrenQuery.error ? toApiError(childrenQuery.error).message : null;

  const handleRetry = () => {
    void childrenQuery.refetch();
  };

  // Danh mục dị nguyên để đổi mã sang tên
  const allergensQuery = useAllergens();

  // Dị nguyên của từng trẻ trong lớp, hiện cạnh lưu ý văn bản
  const childIds = useMemo(() => childrenList.map((c) => c.id), [childrenList]);
  const childAllergenQueries = useChildrenAllergens(childIds);
  const allergensByChild = useMemo(() => {
    const map = new Map<string, ChildAllergenInfo>();
    childIds.forEach((childId, index) => {
      const query = childAllergenQueries[index];
      map.set(childId, {
        names: query?.data
          ? getAllergenNames(
              query.data.map((a) => a.code),
              allergensQuery.data
            )
          : null,
        // Đã có dữ liệu mà tải lại lỗi thì vẫn hiện dị nguyên cũ, không báo lỗi
        isError: Boolean(query?.isError && query.data === undefined),
      });
    });
    return map;
  }, [childIds, childAllergenQueries, allergensQuery.data]);

  // Cảnh báo dị ứng hôm nay
  const [todayStr] = useState(() => getTodayVietnamDateString());
  const displayDate = useMemo(() => formatVietnamDisplayDate(todayStr), [todayStr]);
  const warningsQuery = useHomeroomAllergyWarnings();
  const hasWarnings = warningsQuery.data !== undefined;
  const warningsErrorMessage = warningsQuery.error
    ? toApiError(warningsQuery.error).message
    : null;

  // Trẻ chưa xác nhận xếp trước, giữ thứ tự backend trong từng nhóm
  const warningRows = useMemo<AllergyWarningRow[]>(() => {
    const rows = (warningsQuery.data ?? []).map((warning) => ({
      warning,
      allergenNames: getAllergenNames(warning.matchedAllergenCodes, allergensQuery.data),
    }));
    return [
      ...rows.filter((r) => !r.warning.isAcknowledged),
      ...rows.filter((r) => r.warning.isAcknowledged),
    ];
  }, [warningsQuery.data, allergensQuery.data]);

  const acknowledgeMutation = useAcknowledgeAllergyMutation();
  const [pendingAck, setPendingAck] = useState<AllergyWarningRow | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  // Lỗi ghi không tự ẩn (ui-screens.md §4.2)
  const [writeError, setWriteError] = useState<string | null>(null);

  useEffect(() => {
    if (!successNotice) return;
    const timer = setTimeout(() => setSuccessNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [successNotice]);

  const handleOpenAcknowledge = (row: AllergyWarningRow) => {
    setWriteError(null);
    setSuccessNotice(null);
    setPendingAck(row);
  };

  const handleConfirmAcknowledge = async () => {
    if (!pendingAck) return;
    const { warning } = pendingAck;
    try {
      await acknowledgeMutation.mutateAsync({ childId: warning.childId });
      setSuccessNotice(`Đã xác nhận kiểm tra phần ăn của ${warning.childFullName}.`);
    } catch (err) {
      // 409 (thực đơn vừa đổi) hay 404: hiện message của backend; danh sách đã được làm mới trong mutation
      setWriteError(toApiError(err).message);
    } finally {
      setPendingAck(null);
    }
  };

  return (
    <div className="py-8 space-y-4 sm:space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            Lưu ý sức khỏe của lớp
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Dị ứng và bệnh nền của trẻ trong lớp, để đọc trước giờ ăn và giờ hoạt động.
          </p>
        </div>
      </div>

      {successNotice && (
        <NoticeBanner message={successNotice} onClose={() => setSuccessNotice(null)} />
      )}
      {writeError && (
        <NoticeBanner role="alert" message={writeError} onClose={() => setWriteError(null)} />
      )}

      {/* Cảnh báo đã có mà tải lại lỗi: giữ danh sách cũ, báo ở trên (ui-screens.md §4.2) */}
      {hasWarnings && warningsErrorMessage && (
        <ErrorAlert
          title="Không tải lại được cảnh báo dị ứng"
          message={warningsErrorMessage}
          onRetry={() => void warningsQuery.refetch()}
        />
      )}

      <TodayAllergyWarnings
        rows={warningRows}
        displayDate={displayDate}
        isLoading={warningsQuery.isPending && !warningsQuery.isError}
        errorMessage={hasWarnings ? null : warningsErrorMessage}
        onRetry={() => void warningsQuery.refetch()}
        onAcknowledge={handleOpenAcknowledge}
        acknowledgingChildId={
          acknowledgeMutation.isPending ? (pendingAck?.warning.childId ?? null) : null
        }
      />

      {/* Đã có dữ liệu mà tải lại lỗi: giữ danh sách cũ, báo ở trên (ui-screens.md §4.2) */}
      {hasData && errorMessage && (
        <ErrorAlert
          title="Không tải lại được danh sách"
          message={errorMessage}
          onRetry={handleRetry}
        />
      )}

      <ClassHealthNotesList
        childrenList={childrenList}
        allergensByChild={allergensByChild}
        isLoading={childrenQuery.isPending}
        errorMessage={hasData ? null : errorMessage}
        onRetry={handleRetry}
      />

      <ConfirmDialog
        isOpen={pendingAck !== null}
        onClose={() => setPendingAck(null)}
        onConfirm={handleConfirmAcknowledge}
        title="Xác nhận đã kiểm tra phần ăn"
        message={
          pendingAck
            ? `Bạn xác nhận đã kiểm tra phần ăn của ${pendingAck.warning.childFullName}, không có ${pendingAck.allergenNames.join(", ")}?`
            : ""
        }
        confirmText="Xác nhận"
        isLoading={acknowledgeMutation.isPending}
      />
    </div>
  );
}
