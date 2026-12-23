"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components";

type CopyState = "idle" | "copied" | "failed";

const LABELS: Record<CopyState, string> = {
  idle: "Sao chép",
  copied: "Đã chép",
  failed: "Không chép được",
};

// Nút sao chép bằng Clipboard API; chép xong đổi nhãn trong 2 giây (SCR-PAR-06 Hành vi 3)
export function CopyButton({ value, fieldLabel }: { value: string; fieldLabel: string }) {
  const [state, setState] = useState<CopyState>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const handleCopy = async () => {
    let next: CopyState;
    try {
      await navigator.clipboard.writeText(value);
      next = "copied";
    } catch {
      // Trình duyệt chặn quyền ghi clipboard: báo ngay trên nút, phụ huynh vẫn đọc được chữ bên cạnh
      next = "failed";
    }
    setState(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setState("idle"), 2000);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleCopy}
      aria-label={state === "idle" ? `Sao chép ${fieldLabel}` : `${LABELS[state]} ${fieldLabel}`}
      className="shrink-0 min-h-11 min-w-[7.5rem] sm:min-h-0"
    >
      <span aria-live="polite">{LABELS[state]}</span>
    </Button>
  );
}
