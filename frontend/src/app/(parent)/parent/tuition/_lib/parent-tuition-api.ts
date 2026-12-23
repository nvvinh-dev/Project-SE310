"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type { ChildInvoiceResponse, PaymentInstructionResponse } from "@/types/tuition";
import {
  MY_CHILDREN_QUERY_KEY,
  useMyChildren,
} from "../../attendance/_lib/parent-attendance-api";

// Tái sử dụng query danh sách con từ màn hình điểm danh (frontend-conventions.md §1)
export { MY_CHILDREN_QUERY_KEY, useMyChildren };

export const childInvoicesQueryKey = (childId: string) =>
  ["children", childId, "invoices"] as const;

// Danh sách hóa đơn học phí của con đã chọn (FR-TUITION-05, UC-TUITION-04, AC-TUITION-05)
// Mới lập trước, không phân trang (ui-screens.md SCR-PAR-06)
export function useChildInvoices(childId: string | null | undefined) {
  return useQuery({
    queryKey: childId ? childInvoicesQueryKey(childId) : ["children", "empty", "invoices"],
    queryFn: async () => {
      if (!childId) return [];
      const res = await apiClient.get<ApiResponse<ChildInvoiceResponse[]>>(
        `/api/children/${childId}/invoices`
      );
      return res.data.data ?? [];
    },
    enabled: Boolean(childId),
    retry: false, // 404 là kết quả tra cứu bình thường khi trẻ chưa liên kết hoặc bị gỡ (frontend-conventions.md §3.3)
  });
}

export const paymentInstructionQueryKey = (childId: string, invoiceId: string) =>
  ["children", childId, "invoices", invoiceId, "payment-instruction"] as const;

// Thông tin chuyển khoản của một hóa đơn chưa thanh toán (FR-TUITION-07, UC-TUITION-06, AC-TUITION-18, 19).
// Chỉ gọi khi hộp thoại mở. Không cache lâu: hóa đơn có thể vừa được thanh toán (409)
export function usePaymentInstruction(childId: string, invoiceId: string) {
  return useQuery({
    queryKey: paymentInstructionQueryKey(childId, invoiceId),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaymentInstructionResponse>>(
        `/api/children/${childId}/invoices/${invoiceId}/payment-instruction`
      );
      return res.data.data;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false, // 404, 409 là kết quả nghiệp vụ, không thử lại (frontend-conventions.md §3.3)
  });
}
