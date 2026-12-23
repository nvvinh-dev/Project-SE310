"use client";

import React, { useState } from "react";
import { ApiErrorAlert, Button, Icons, Modal } from "@/components";
import type { AttendanceStatus, HomeroomChildResponse } from "@/types/attendance";
import { ATTENDANCE_STATUS_LABELS } from "@/types/attendance";

const STATUSES: AttendanceStatus[] = ["Present", "AbsentExcused", "AbsentUnexcused"];

interface ClassCheckInModalProps {
  isOpen: boolean;
  // Trẻ chưa điểm danh lúc mở hộp thoại; giữ nguyên trong lúc giáo viên chọn dù danh sách tải lại
  childrenToCheckIn: HomeroomChildResponse[];
  // Tóm tắt các lô trước đã lưu (khi lớp > 50 trẻ mà lô sau lỗi) để không hiểu nhầm là chưa lưu bản nào
  partialSuccessMessage?: string | null;
  isSubmitting: boolean;
  error: unknown;
  onSubmit: (items: { childId: string; status: AttendanceStatus }[]) => void;
  onClose: () => void;
}

// Điểm danh cả lớp (SCR-TCH-01, D39 mục 21): mọi trẻ mặc định "Có mặt", giáo viên chỉ đổi trẻ vắng
// rồi lưu một lần. Nút lưu là bước xác nhận cho cả lô nên hiện sẵn số trẻ vắng và hậu quả
export function ClassCheckInModal({
  isOpen,
  childrenToCheckIn,
  partialSuccessMessage,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: ClassCheckInModalProps) {
  // Chỉ lưu trẻ đã đổi khỏi "Có mặt"
  const [changed, setChanged] = useState<Record<string, AttendanceStatus>>({});

  const statusOf = (childId: string): AttendanceStatus => changed[childId] ?? "Present";

  const counts = childrenToCheckIn.reduce(
    (acc, child) => {
      acc[statusOf(child.id)]++;
      return acc;
    },
    { Present: 0, AbsentExcused: 0, AbsentUnexcused: 0 } as Record<AttendanceStatus, number>
  );
  const absentCount = counts.AbsentExcused + counts.AbsentUnexcused;

  const handleSubmit = () => {
    onSubmit(childrenToCheckIn.map((c) => ({ childId: c.id, status: statusOf(c.id) })));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      closeOnBackdropClick={!isSubmitting}
      size="xl"
      title="Điểm danh cả lớp"
      description="Mọi trẻ chưa điểm danh đang để Có mặt. Chỉ đổi những trẻ vắng rồi bấm Lưu điểm danh."
    >
      <div className="space-y-4">
        {childrenToCheckIn.length === 0 ? (
          <p className="rounded-2xl bg-surface-container-low p-4 text-sm text-on-surface-variant">
            Không còn trẻ nào chưa điểm danh trong danh sách này.
          </p>
        ) : (
          <>
            <ul className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {childrenToCheckIn.map((child) => (
                <li
                  key={child.id}
                  className="rounded-2xl border border-slate-200/90 p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="font-semibold text-on-surface break-words min-w-0">
                    {child.fullName}
                  </p>
                  <div
                    role="radiogroup"
                    aria-label={`Trạng thái điểm danh của ${child.fullName}`}
                    className="grid grid-cols-3 gap-1.5 sm:w-[24rem] sm:shrink-0"
                  >
                    {STATUSES.map((status) => {
                      const selected = statusOf(child.id) === status;
                      return (
                        <Button
                          key={status}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          size="sm"
                          variant={selected ? "primary" : "outline"}
                          disabled={isSubmitting}
                          onClick={() =>
                            setChanged((prev) => {
                              const next = { ...prev };
                              if (status === "Present") delete next[child.id];
                              else next[child.id] = status;
                              return next;
                            })
                          }
                          className="min-h-11 w-full text-center leading-tight"
                        >
                          {ATTENDANCE_STATUS_LABELS[status]}
                        </Button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>

            <div className="rounded-2xl bg-surface-container-low p-3 text-xs text-on-surface-variant space-y-1">
              <p className="font-semibold text-on-surface">
                Sẽ ghi {counts.Present} có mặt, {counts.AbsentExcused} vắng có phép,{" "}
                {counts.AbsentUnexcused} vắng không phép.
              </p>
              <p>
                Bản ghi điểm danh không sửa được sau khi lưu.
                {absentCount > 0 && " Trẻ vắng không có nút giao trẻ ở mục Đón về."}
              </p>
            </div>
          </>
        )}

        {partialSuccessMessage && (
          <div
            role="status"
            className="rounded-2xl border border-primary/20 bg-primary-fixed/30 p-3 flex items-start gap-2.5 text-sm text-on-surface"
          >
            <span className="text-primary mt-0.5 shrink-0">
              <Icons.Check />
            </span>
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold wrap-anywhere">{partialSuccessMessage}</p>
              <p className="text-xs text-on-surface-variant">
                Các trẻ đã lưu đã được bỏ khỏi danh sách.
                {Boolean(error) &&
                  childrenToCheckIn.length > 0 &&
                  ` Lượt gửi cho ${childrenToCheckIn.length} trẻ còn lại gặp lỗi bên dưới:`}
              </p>
            </div>
          </div>
        )}

        {Boolean(error) && <ApiErrorAlert error={error} />}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting} className="min-h-11">
            {childrenToCheckIn.length === 0 ? "Đóng" : "Hủy"}
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            disabled={childrenToCheckIn.length === 0}
            className="min-h-11"
          >
            Lưu điểm danh
          </Button>
        </div>
      </div>
    </Modal>
  );
}
