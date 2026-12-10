"use client";

import { useRef, useState } from "react";
import type { IncidentPhotoResponse } from "@/types/incident";
import { Button } from "./Button";
import { Icons } from "./Icons";

interface IncidentPhotoGalleryProps {
  photos: IncidentPhotoResponse[];
  // Gọi lại API của màn hình đang xem để nhận URL ký mới (D53). Mỗi màn hình giữ hook của mình.
  onRefreshUrls: () => Promise<unknown>;
}

// Phần hiển thị ảnh sự cố dùng chung cho Y tế (SCR-MED-02, AC-HEALTH-18) và Phụ huynh
// (SCR-PAR-03, AC-INCIDENT-07). Ảnh có URL ký hạn 60 phút (ui-screens.md "Ảnh", D53).
// Trạng thái hỏng lưu theo URL: API cấp URL mới (dù do nút nào gọi lại) thì ảnh tự hiện lại.
// Ảnh lỗi lần đầu thì tự gọi lại API một lần, trong lúc chờ hiện "Đang tải lại ảnh..."; vẫn lỗi
// thì hiện nút Thử lại cho riêng ảnh đó.
export function IncidentPhotoGallery({ photos, onRefreshUrls }: IncidentPhotoGalleryProps) {
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [isAutoRefreshing, setIsAutoRefreshing] = useState(false);
  const [retryingPhotoId, setRetryingPhotoId] = useState<string | null>(null);
  const autoRetriedIdsRef = useRef<Set<string>>(new Set());
  const isAutoRefreshingRef = useRef(false);

  // Nhiều ảnh cùng hết hạn thì chỉ gọi lại API một lần
  const autoRefresh = async () => {
    if (isAutoRefreshingRef.current) return;
    isAutoRefreshingRef.current = true;
    setIsAutoRefreshing(true);
    try {
      await onRefreshUrls();
    } finally {
      isAutoRefreshingRef.current = false;
      setIsAutoRefreshing(false);
    }
  };

  const handleImageError = (photo: IncidentPhotoResponse) => {
    setBrokenUrls((prev) => ({ ...prev, [photo.url]: true }));
    if (!autoRetriedIdsRef.current.has(photo.id)) {
      autoRetriedIdsRef.current.add(photo.id);
      void autoRefresh();
    }
  };

  const handleRetryPhoto = async (photo: IncidentPhotoResponse) => {
    setRetryingPhotoId(photo.id);
    try {
      await onRefreshUrls();
    } finally {
      setRetryingPhotoId(null);
      // API trả lại đúng URL cũ thì vẫn cho ảnh tải lại một lần nữa
      setBrokenUrls((prev) => {
        const next = { ...prev };
        delete next[photo.url];
        return next;
      });
    }
  };

  if (photos.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-outline">Sự cố này chưa có ảnh đính kèm.</p>
    );
  }

  return (
    <div className="grid max-h-[60vh] grid-cols-1 gap-3 overflow-y-auto p-1 sm:grid-cols-2">
      {photos.map((photo, index) => {
        const isBroken = Boolean(brokenUrls[photo.url]);
        const isReloading = isBroken && isAutoRefreshing;

        return (
          <div
            key={photo.id}
            className="relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
          >
            {isReloading ? (
              <div className="flex flex-col items-center justify-center gap-2 p-4 text-center" role="status">
                <span
                  className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium text-on-surface-variant">Đang tải lại ảnh...</p>
              </div>
            ) : isBroken ? (
              <div className="flex flex-col items-center justify-center space-y-2 p-4 text-center">
                <span className="rounded-full bg-slate-200 p-2.5 text-slate-500" aria-hidden="true">
                  <Icons.Alert />
                </span>
                <p className="text-xs font-medium text-error">
                  Không tải được ảnh (ảnh có thể đã hết hạn hiển thị).
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  isLoading={retryingPhotoId === photo.id}
                  icon={<Icons.Refresh />}
                  onClick={() => void handleRetryPhoto(photo)}
                >
                  {retryingPhotoId === photo.id ? "Đang tải lại..." : "Thử lại"}
                </Button>
              </div>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                key={photo.url}
                src={photo.url}
                alt={`Ảnh sự cố ${index + 1}`}
                onError={() => handleImageError(photo)}
                className="h-full w-full object-contain"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
