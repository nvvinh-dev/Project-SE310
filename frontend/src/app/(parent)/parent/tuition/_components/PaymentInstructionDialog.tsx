"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button, ErrorAlert, Icons, LoadingSpinner, Modal } from "@/components";
import { toApiError } from "@/lib/axios";
import { formatMoney } from "@/lib/format";
import type { ChildInvoiceResponse } from "@/types/tuition";
import { MockEnvironmentNotice } from "../../mock-bank/_components/MockEnvironmentNotice";
import { buildMockBankHref, MOCK_BANK_ENABLED } from "../../mock-bank/_lib/mock-bank-api";
import { usePaymentInstruction } from "../_lib/parent-tuition-api";
import { CopyButton } from "./CopyButton";

interface PaymentInstructionDialogProps {
  childId: string;
  invoice: ChildInvoiceResponse;
  onClose: () => void;
  // "Đã chuyển — kiểm tra lại trạng thái": trang đóng hộp thoại và tải lại vùng 2 (SCR-PAR-06 Hành vi 5)
  onCheckStatus: () => void;
  // Lỗi tải thông tin: trang tải lại danh sách con và hóa đơn. Hóa đơn vừa được thanh toán (409) hay trẻ không
  // còn trong phạm vi (404) thì sau khi tải lại không còn hóa đơn chưa thanh toán này, trang tự đóng hộp thoại
  // và giữ message; lỗi khác thì hộp thoại ở lại với nút "Thử lại" (ui-screens.md §4.2, không rẽ nhánh theo mã)
  onLoadError: (message: string) => void;
  // Tải thông tin thành công (kể cả sau "Thử lại"): trang xóa message lỗi cũ để không hiện lại khi hộp thoại đóng
  onLoadSuccess: () => void;
}

// SCR-PAR-06 hộp thoại "Chuyển khoản học phí" (FR-TUITION-07, UC-TUITION-06, AC-TUITION-18, AC-TUITION-19)
export function PaymentInstructionDialog({
  childId,
  invoice,
  onClose,
  onCheckStatus,
  onLoadError,
  onLoadSuccess,
}: PaymentInstructionDialogProps) {
  const instructionQuery = usePaymentInstruction(childId, invoice.id);
  const instruction = instructionQuery.data;
  const [isQrBroken, setIsQrBroken] = useState(false);

  // Báo trang đúng một lần cho mỗi lần lỗi (errorUpdatedAt đổi mỗi lần query lỗi lại)
  const reportedErrorAtRef = useRef(0);
  const { isError, error, errorUpdatedAt } = instructionQuery;
  useEffect(() => {
    if (isError && errorUpdatedAt !== reportedErrorAtRef.current) {
      reportedErrorAtRef.current = errorUpdatedAt;
      onLoadError(toApiError(error).message);
    }
  }, [isError, error, errorUpdatedAt, onLoadError]);

  const { isSuccess, dataUpdatedAt } = instructionQuery;
  useEffect(() => {
    if (isSuccess) onLoadSuccess();
  }, [isSuccess, dataUpdatedAt, onLoadSuccess]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="xl"
      title="Chuyển khoản học phí"
      description={<span className="wrap-anywhere">{invoice.description}</span>}
    >
      <div className="space-y-4 min-w-0">
        {/* Vùng 3: nhãn giả lập, luôn hiện (D57) */}
        <MockEnvironmentNotice message="Môi trường giả lập — không có giao dịch tiền thật. Không quét mã bằng app ngân hàng thật." />

        {/* Đã có thông tin mà lần tải lại lỗi (ví dụ quay lại tab): giữ thông tin, chỉ cảnh báo phía trên
            (ui-screens.md §4.2, frontend-conventions.md §3.3) */}
        {instruction && instructionQuery.isError && (
          <ErrorAlert
            title="Không thể làm mới thông tin chuyển khoản"
            message={toApiError(instructionQuery.error).message}
            onRetry={() => void instructionQuery.refetch()}
          />
        )}

        {/* Vùng 4: thông tin chuyển khoản, có trạng thái đang tải và lỗi riêng (SCR-PAR-06 Trạng thái). Lỗi thay
            cả vùng chỉ khi chưa có dữ liệu */}
        {instructionQuery.isPending ? (
          <LoadingSpinner label="Đang tải thông tin chuyển khoản..." />
        ) : !instruction ? (
          <ErrorAlert
            title="Không thể tải thông tin chuyển khoản"
            message={toApiError(instructionQuery.error).message}
            onRetry={() => void instructionQuery.refetch()}
          />
        ) : (
          <div className="flex flex-col sm:flex-row gap-4 min-w-0">
            {/* Ảnh lỗi thì ẩn khung ảnh, giữ thông tin dạng chữ; không gọi lại API vì URL không hết hạn.
                unoptimized: trình duyệt tải thẳng từ img.vietqr.io theo URL backend dựng (D11, D17, D21 mục 1) */}
            {!isQrBroken && (
              <div className="shrink-0 self-center sm:self-start rounded-2xl border border-slate-200 bg-white p-2">
                <Image
                  src={instruction.qrImageUrl}
                  alt={`Mã QR chuyển khoản ${formatMoney(instruction.amount)} nội dung ${instruction.transferContent}`}
                  width={180}
                  height={213}
                  unoptimized
                  onError={() => setIsQrBroken(true)}
                  className="h-auto w-[180px]"
                />
              </div>
            )}

            <dl className="flex-1 min-w-0 divide-y divide-slate-100 text-sm">
              <InstructionRow label="Ngân hàng" value={instruction.bankName} />
              <InstructionRow
                label="Số tài khoản"
                value={instruction.accountNumber}
                mono
                action={<CopyButton value={instruction.accountNumber} fieldLabel="số tài khoản" />}
              />
              <InstructionRow label="Chủ tài khoản" value={instruction.accountName} />
              <InstructionRow
                label="Số tiền"
                value={formatMoney(instruction.amount)}
                // Chép số không dấu chấm để dán thẳng vào app ngân hàng (SCR-PAR-06 Hành vi 3)
                action={<CopyButton value={String(instruction.amount)} fieldLabel="số tiền" />}
              />
              <InstructionRow
                label="Nội dung"
                value={instruction.transferContent}
                mono
                action={<CopyButton value={instruction.transferContent} fieldLabel="nội dung chuyển khoản" />}
              />
            </dl>
          </div>
        )}

        {/* Vùng 5: hướng dẫn */}
        <p className="text-sm text-on-surface-variant leading-relaxed">
          Ghi đúng nội dung để hệ thống tự xác nhận. Sai nội dung hoặc sai số tiền thì văn phòng sẽ đối soát và
          liên hệ lại.
        </p>

        {/* Vùng 6: thao tác. Không có nút "Tôi đã thanh toán" (D21); không tự gọi lặp */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {MOCK_BANK_ENABLED && instruction ? (
            <a
              href={buildMockBankHref(instruction.amount, instruction.transferContent)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-surface-container-lowest px-4 py-2 min-h-11 sm:min-h-0 text-sm font-semibold text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Mở Ngân hàng giả lập
              <span className="sr-only"> (mở tab mới)</span>
            </a>
          ) : (
            <span aria-hidden="true" />
          )}
          <Button icon={<Icons.Refresh />} onClick={onCheckStatus} className="min-h-11 sm:min-h-0">
            Đã chuyển — kiểm tra lại trạng thái
          </Button>
        </div>

        {/* Vùng 7: tiền mặt */}
        <p className="text-xs text-on-surface-variant">Có thể nộp tiền mặt trực tiếp tại văn phòng nhà trường.</p>
      </div>
    </Modal>
  );
}

function InstructionRow({
  label,
  value,
  mono = false,
  action,
}: {
  label: string;
  value: string;
  mono?: boolean;
  action?: React.ReactNode;
}) {
  return (
    // Điện thoại: nhãn một dòng, giá trị và nút sao chép dòng dưới, để số tiền và mã không bị bóp gãy ở 375px
    <div className="flex flex-col gap-1 py-2 min-w-0 sm:flex-row sm:items-center sm:gap-3">
      <dt className="shrink-0 text-xs text-on-surface-variant sm:w-28 sm:text-sm">{label}</dt>
      {/* Nút sao chép nằm trong dd: con của nhóm div trong dl chỉ được là dt, dd */}
      <dd className="flex flex-1 min-w-0 items-center justify-between gap-3">
        <span className={`min-w-0 font-semibold text-on-surface wrap-anywhere ${mono ? "font-mono" : ""}`}>
          {value}
        </span>
        {action}
      </dd>
    </div>
  );
}
