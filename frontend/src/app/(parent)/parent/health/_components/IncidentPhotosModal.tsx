"use client";

import { Button, ErrorAlert, IncidentPhotoGallery, LoadingSpinner, Modal } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMeasurementDateTime } from "@/lib/datetime";
import { useChildIncidentDetail } from "../_lib/parent-health-api";

interface IncidentPhotosModalProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  incidentId: string | null;
  occurredAtUtc?: string;
  description?: string;
}

// SCR-PAR-03: Hộp thoại xem ảnh chi tiết sự cố của con (AC-INCIDENT-07, D39 mục 10, D53).
// Phần hiển thị ảnh và xử lý URL hết hạn nằm ở IncidentPhotoGallery.
export function IncidentPhotosModal({
  isOpen,
  onClose,
  childId,
  incidentId,
  occurredAtUtc,
  description,
}: IncidentPhotosModalProps) {
  const detailQuery = useChildIncidentDetail(childId, incidentId);
  const detail = detailQuery.data;
  const photos = detail?.photos ?? [];

  if (!incidentId) return null;

  const errorMessage = detailQuery.error
    ? toApiError(detailQuery.error).message
    : null;

  const isInitialLoading = detailQuery.isPending && photos.length === 0;
  const isInitialError = detailQuery.isError && photos.length === 0;
  const isStaleError = detailQuery.isError && photos.length > 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Ảnh sự cố"
      description={
        occurredAtUtc
          ? `Xảy ra lúc ${formatMeasurementDateTime(occurredAtUtc)}`
          : undefined
      }
    >
      <div className="space-y-4">
        {description && (
          <p className="text-sm text-on-surface whitespace-pre-wrap wrap-anywhere min-w-0">
            {description}
          </p>
        )}

        {/* Quy ước TanStack Query v5 & ui-screens.md §4.2: isPending cho lần nạp đầu, giữ ảnh cũ khi lỗi tải lại */}
        {isInitialLoading ? (
          <div className="py-8">
            <LoadingSpinner label="Đang tải ảnh sự cố..." />
          </div>
        ) : isInitialError ? (
          <ErrorAlert
            title="Không thể tải ảnh sự cố"
            message={errorMessage ?? ""}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            {isStaleError && (
              <ErrorAlert
                title="Không thể làm mới ảnh sự cố"
                message={errorMessage ?? ""}
                onRetry={() => void detailQuery.refetch()}
              />
            )}
            <IncidentPhotoGallery photos={photos} onRefreshUrls={detailQuery.refetch} />
          </>
        )}

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={onClose}
          >
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
