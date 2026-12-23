"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  BankTransactionResponse,
  BankTransactionStatus,
  DismissBankTransactionRequest,
  MatchBankTransactionRequest,
} from "@/types/bank-transaction";
import { INVOICES_QUERY_KEY, REVENUE_REPORTS_QUERY_KEY } from "../../tuition/_lib/tuition-api";

export const BANK_TRANSACTIONS_QUERY_KEY = ["bank-transactions"] as const;

export function bankTransactionsQueryKey(status: BankTransactionStatus | null) {
  return [...BANK_TRANSACTIONS_QUERY_KEY, { status }] as const;
}

// Thao tác ghi thành công luôn trả giao dịch sau khi xử lý; thiếu data thì coi như lỗi
function unwrap<T>(res: { data: ApiResponse<T> }): T {
  const data = res.data.data;
  if (data === null) throw new Error("Phản hồi không có dữ liệu.");
  return data;
}

// FR-TUITION-09: lọc ở server theo trạng thái; null là "Tất cả" nên bỏ tham số. Backend trả toàn bộ, mới nhất trước
export function useBankTransactions(status: BankTransactionStatus | null) {
  return useQuery({
    queryKey: bankTransactionsQueryKey(status),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<BankTransactionResponse[]>>("/api/bank-transactions", {
        params: { status: status ?? undefined },
      });
      return res.data.data ?? [];
    },
  });
}

// Gán hay đánh dấu đều làm mới danh sách giao dịch, kể cả khi lỗi: 404 hay 409 (giao dịch vừa được xử lý ở nơi khác)
// nghĩa là danh sách đang hiện đã cũ (SCR-ACC-08, Hành vi 2, 3; frontend-conventions.md §3.2). Chỉ gán mới đổi hóa
// đơn, nên chỉ gán làm mới thêm hóa đơn và báo cáo doanh thu
function useBankTransactionMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<BankTransactionResponse>,
  { changesInvoices }: { changesInvoices: boolean }
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BANK_TRANSACTIONS_QUERY_KEY });
      if (!changesInvoices) return;
      void queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: REVENUE_REPORTS_QUERY_KEY });
    },
  });
}

// Gán vào một hóa đơn chưa thanh toán cùng số tiền: hóa đơn chuyển "Đã thanh toán", không hoàn tác (BR-TUITION-16)
export function useMatchBankTransaction() {
  return useBankTransactionMutation(async ({ id, body }: { id: string; body: MatchBankTransactionRequest }) =>
    unwrap(await apiClient.post<ApiResponse<BankTransactionResponse>>(`/api/bank-transactions/${id}/match`, body)),
    { changesInvoices: true }
  );
}

// Đánh dấu đã xử lý ngoài hệ thống: không đổi hóa đơn nào; giao dịch không gán được nữa
export function useDismissBankTransaction() {
  return useBankTransactionMutation(async ({ id, body }: { id: string; body: DismissBankTransactionRequest }) =>
    unwrap(await apiClient.post<ApiResponse<BankTransactionResponse>>(`/api/bank-transactions/${id}/dismiss`, body)),
    { changesInvoices: false }
  );
}
