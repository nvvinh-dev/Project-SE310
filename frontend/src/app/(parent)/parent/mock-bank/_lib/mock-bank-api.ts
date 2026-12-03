"use client";

import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type { MockBankReceipt, MockBankTransferRequest } from "@/types/tuition";

// Lối vào Ngân hàng giả lập chỉ hiện khi bật cờ (D57, SCR-PAR-06 vùng 6, SCR-PAR-10)
export const MOCK_BANK_ENABLED = process.env.NEXT_PUBLIC_MOCK_BANK_ENABLED === "true";

export const MOCK_BANK_PATH = "/parent/mock-bank";

// Đường dẫn mở SCR-PAR-10 từ SCR-PAR-06: chỉ số tiền và nội dung, không đưa id hóa đơn, id hay tên trẻ
// vào URL (SCR-PAR-06 Hành vi 4)
export function buildMockBankHref(amount: number, content: string): string {
  const params = new URLSearchParams({ amount: String(amount), content });
  return `${MOCK_BANK_PATH}?${params.toString()}`;
}

// POST /api/mock-bank/transfers (D57). Không làm mới query nào: ngân hàng không biết hóa đơn, phụ huynh tự
// quay lại SCR-PAR-06 bấm kiểm tra lại trạng thái
export function useMockBankTransfer() {
  return useMutation({
    mutationFn: async (body: MockBankTransferRequest) => {
      const res = await apiClient.post<ApiResponse<MockBankReceipt>>("/api/mock-bank/transfers", body);
      return res.data.data;
    },
  });
}
