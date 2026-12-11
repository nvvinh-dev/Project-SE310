"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, ErrorAlert, IncidentPhotoGallery, LoadingSpinner, Modal } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMeasurementDateTime } from "@/lib/datetime";
import { healthHistoryQueryKey, useIncident } from "../_lib/history-api";

interface IncidentPhotosModalProps {
  isOpen: boolean;
  onClose: () => void;
  incidentId: string | null;
  childId: string | null;
}

// SCR-MED-02 Vùng 4: Ảnh của sự cố (ui-screens.md Vùng 4 & Hành vi, AC-HEALTH-18, D53)
// Y tế mở sự cố để xem ảnh đã đính kèm; phần hiển thị ảnh và xử lý URL hết hạn nằm ở IncidentPhotoGallery.
export function IncidentPhotosModal({
  isOpen,
  onClose,
  incidentId,
  childId,
}: IncidentPhotosModalProps) {
  const queryClient = useQueryClient();
  const { data: incident, isLoading, isError, error, refetch } = useIncident(incidentId);

  // Khi mở sự cố bị lỗi (đặc biệt là 404 sự cố không tồn tại):
  // làm mới dòng thời gian của trẻ theo ui-screens.md §4.2 và frontend-conventions.md §5
  useEffect(() => {
    if (isError && childId) {
      void queryClient.invalidateQueries({
        queryKey: healthHistoryQueryKey(childId),
        exact: true,
      });
    }
  }, [isError, childId, queryClient]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Ảnh của sự cố"
      description={
        incident
          ? `Xảy ra lúc ${formatMeasurementDateTime(incident.occurredAtUtc)}`
          : undefined
      }
    >
      <div className="space-y-4">
        {/* Đang tải thông tin sự cố và ảnh */}
        {isLoading && (
          <div className="py-8">
            <LoadingSpinner label="Đang tải ảnh sự cố..." />
          </div>
        )}

        {/* Lỗi tải sự cố */}
        {isError && (
          <ErrorAlert
            title="Không thể tải ảnh sự cố"
            message={toApiError(error).message}
            onRetry={refetch}
          />
        )}

        {/* Đã nạp dữ liệu */}
        {incident && (
          <>
            {/* Mô tả sự cố */}
            <div className="rounded-2xl border border-slate-200/90 bg-surface-container-low p-3.5 text-sm text-on-surface">
              <p className="font-semibold text-xs text-on-surface-variant uppercase tracking-wider mb-1">
                Mô tả sự cố
              </p>
              <p className="whitespace-pre-wrap break-words">{incident.description}</p>
            </div>

            {/* Danh sách ảnh */}
            <div className="space-y-2">
              {incident.photos.length > 0 && (
                <p className="text-xs font-semibold text-on-surface-variant">
                  Ảnh đính kèm ({incident.photos.length} ảnh):
                </p>
              )}
              <IncidentPhotoGallery photos={incident.photos} onRefreshUrls={refetch} />
            </div>
          </>
        )}

        <div className="pt-2 flex justify-end">
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
