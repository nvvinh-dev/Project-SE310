"use client";

import React from "react";
import { Button, ErrorAlert, Icons, LoadingSpinner } from "@/components";
import { formatVietnamTime } from "@/lib/datetime";
import type { HomeroomAllergyWarningResponse } from "@/types/allergy-warning";

export interface AllergyWarningRow {
  warning: HomeroomAllergyWarningResponse;
  allergenNames: string[];
}

interface TodayAllergyWarningsProps {
  rows: AllergyWarningRow[];
  // null khi chưa có dữ liệu cảnh báo
  displayDate: string | null;
  isLoading: boolean;
  // Chỉ truyền khi chưa có dữ liệu: lỗi lúc tải lại thì giữ danh sách cũ (ui-screens.md §4.2)
  errorMessage: string | null;
  onRetry: () => void;
  onAcknowledge: (row: AllergyWarningRow) => void;
  acknowledgingChildId: string | null;
}

// Phần "Cảnh báo dị ứng hôm nay" của SCR-TCH-05 (FR-HEALTH-09). Trẻ chưa xác nhận xếp trước, nền đỏ nhạt
export function TodayAllergyWarnings({
  rows,
  displayDate,
  isLoading,
  errorMessage,
  onRetry,
  onAcknowledge,
  acknowledgingChildId,
}: TodayAllergyWarningsProps) {
  // Cả lớp cùng một thực đơn của hôm nay nên lấy mô tả ở dòng đầu
  const menuDescription = rows[0]?.warning.menuDescription;

  return (
    <section
      aria-labelledby="today-allergy-warnings-title"
      className="rounded-2xl border border-slate-200/90 bg-surface-container-lowest p-4 sm:p-5 shadow-xs space-y-3"
    >
      <div className="space-y-1">
        <h2
          id="today-allergy-warnings-title"
          className="text-base font-bold text-on-surface flex flex-wrap items-center gap-x-2"
        >
          <span>Cảnh báo dị ứng hôm nay</span>
          {displayDate && (
            <span className="text-sm font-medium text-on-surface-variant">· {displayDate}</span>
          )}
        </h2>
        {menuDescription && (
          <p className="text-sm text-on-surface-variant whitespace-pre-wrap wrap-anywhere">
            <span className="font-semibold text-on-surface">Thực đơn:</span> {menuDescription}
          </p>
        )}
      </div>

      {isLoading ? (
        <LoadingSpinner label="Đang tải cảnh báo dị ứng hôm nay..." />
      ) : errorMessage ? (
        <ErrorAlert
          title="Không tải được cảnh báo dị ứng hôm nay"
          message={errorMessage}
          onRetry={onRetry}
        />
      ) : rows.length === 0 ? (
        <p className="rounded-xl bg-surface-container-low px-3.5 py-3 text-sm text-on-surface-variant">
          Hôm nay không có trẻ nào trùng dị nguyên với thực đơn.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <AllergyWarningItem
              key={row.warning.childId}
              row={row}
              onAcknowledge={onAcknowledge}
              isAcknowledging={acknowledgingChildId === row.warning.childId}
              disabled={acknowledgingChildId !== null}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface AllergyWarningItemProps {
  row: AllergyWarningRow;
  onAcknowledge: (row: AllergyWarningRow) => void;
  isAcknowledging: boolean;
  disabled: boolean;
}

function AllergyWarningItem({
  row,
  onAcknowledge,
  isAcknowledging,
  disabled,
}: AllergyWarningItemProps) {
  const { warning, allergenNames } = row;
  const latest = warning.latestAcknowledgement;

  return (
    <li
      className={`rounded-xl border p-3 sm:p-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between min-w-0 ${
        warning.isAcknowledged
          ? "border-slate-200/90 bg-surface-container-lowest"
          : "border-error/30 bg-error-container/40"
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span
          className={`mt-0.5 shrink-0 ${warning.isAcknowledged ? "text-primary" : "text-error"}`}
          aria-hidden="true"
        >
          {warning.isAcknowledged ? <Icons.Check /> : <Icons.Alert />}
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-on-surface wrap-anywhere">{warning.childFullName}</p>
          <p className="text-sm text-on-surface wrap-anywhere">
            <span className="text-on-surface-variant">Dị nguyên trùng:</span>{" "}
            <span className="font-semibold">{allergenNames.join(", ")}</span>
          </p>
          {warning.isAcknowledged && latest ? (
            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-primary-fixed/40 text-primary wrap-anywhere">
              Đã xác nhận · {latest.acknowledgedByTeacherName} · {formatVietnamTime(latest.acknowledgedAtUtc)}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-error-container text-on-error-container">
                Chưa xác nhận
              </span>
              {/* Đã xác nhận rồi mà thực đơn hay dị nguyên trùng đổi sau đó thì phải xác nhận lại (AC-HEALTH-22) */}
              {latest && (
                <span className="text-xs text-on-surface-variant">
                  Thực đơn đã đổi sau lần xác nhận lúc {formatVietnamTime(latest.acknowledgedAtUtc)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {!warning.isAcknowledged && (
        <Button
          size="sm"
          variant="primary"
          onClick={() => onAcknowledge(row)}
          disabled={disabled}
          isLoading={isAcknowledging}
          className="min-h-11 w-full sm:w-auto shrink-0"
        >
          Đã kiểm tra phần ăn
        </Button>
      )}
    </li>
  );
}
