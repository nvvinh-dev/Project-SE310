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
// (SCR-PAR-03, AC-INCIDENT-07). Ảnh có URL ký hạn 60 phút; ảnh tải lỗi lần đầu thì tự gọi lại API để
// nhận URL mới (ui-screens.md "Ảnh", D53), vẫn lỗi thì hiện nút Thử lại cho riêng ảnh đó.
export function IncidentPhotoGallery({ photos, onRefreshUrls }: IncidentPhotoGalleryProps) {
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Record<string, boolean>>({});
  const [retryingPhotoId, setRetryingPhotoId] = useState<string | null>(null);
  const autoRetriedIdsRef = useRef<Set<string>>(new Set());
  const isRefreshingRef = useRef(false);

  // Nhiều ảnh cùng hết hạn thì chỉ gọi lại API một lần
  const refreshOnce = async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    try {
      await onRefreshUrls();
    } finally {
      isRefreshingRef.current = false;
    }
  };

  const handleImageError = (photoId: string) => {
    if (!autoRetriedIdsRef.current.has(photoId)) {
      autoRetriedIdsRef.current.add(photoId);
      void refreshOnce();
      return;
    }
    setBrokenPhotoIds((prev) => ({ ...prev, [photoId]: true }));
  };

  const handleRetryPhoto = async (photoId: string) => {
    setRetryingPhotoId(photoId);
    try {
      await onRefreshUrls();
    } finally {
      setRetryingPhotoId(null);
      setBrokenPhotoIds((prev) => {
        const next = { ...prev };
        delete next[photoId];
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
      {photos.map((photo, index) => (
        <div
          key={photo.id}
          className="relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
        >
          {brokenPhotoIds[photo.id] ? (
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
                onClick={() => void handleRetryPhoto(photo.id)}
              >
                {retryingPhotoId === photo.id ? "Đang tải lại..." : "Thử lại"}
              </Button>
            </div>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photo.url}
              alt={`Ảnh sự cố ${index + 1}`}
              onError={() => handleImageError(photo.id)}
              className="h-full w-full object-contain"
            />
          )}
        </div>
      ))}
    </div>
  );
}
