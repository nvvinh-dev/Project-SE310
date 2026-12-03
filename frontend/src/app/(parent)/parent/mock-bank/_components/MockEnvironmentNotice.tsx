import { Icons } from "@/components";

// Nhãn bắt buộc ở mọi màn hình liên quan tới chuyển khoản giả lập (D57): mã QR là VietQR thật nên phải nhắc
// không quét bằng app ngân hàng thật. Dùng ở SCR-PAR-06 vùng 3 và SCR-PAR-10 vùng 1
export function MockEnvironmentNotice({ message }: { message: string }) {
  return (
    <div
      role="note"
      className="rounded-2xl border border-amber-600/30 bg-amber-100 p-3 sm:p-4 text-amber-800 flex items-start gap-3 min-w-0"
    >
      <span className="shrink-0 mt-0.5 text-amber-600" aria-hidden="true">
        <Icons.Alert />
      </span>
      <p className="text-sm font-semibold leading-relaxed wrap-anywhere">{message}</p>
    </div>
  );
}
