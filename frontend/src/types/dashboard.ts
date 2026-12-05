// Phản chiếu DTO của dashboard Admin (NhaTre.Application/DTOs/Dashboard). Chỉ có số liệu tổng hợp,
// không id hay tên trẻ (D45, AC-DASH-06)

// Ba khối luôn có mặt, xếp Mầm, Chồi, Lá; trẻ tính vào khối của lớp hiện tại (D39 mục 12).
// Khối chưa có trẻ thì childCount = 0
export interface GradeLevelChildCountResponse {
  gradeLevelName: string;
  childCount: number;
}

// totalChildren là tổng số trẻ của ba khối; trẻ chưa xếp lớp hay đã nghỉ học không tính (D39 mục 2)
export interface ChildStatisticsResponse {
  totalChildren: number;
  gradeLevels: GradeLevelChildCountResponse[];
}

// presentRate = presentCount / recordCount, từ 0 tới 1; null khi khối chưa có bản ghi điểm danh nào trong tháng
export interface GradeLevelAttendanceStatisticsResponse {
  gradeLevelName: string;
  presentCount: number;
  recordCount: number;
  presentRate: number | null;
}

// Tháng hiện tại theo giờ Việt Nam (year/month). Số toàn trường cộng từ ba khối; chỉ bản ghi Present là có
// mặt (D23). Bản ghi tính vào khối của lớp hiện tại của trẻ (D39 mục 12)
export interface AttendanceStatisticsResponse {
  year: number;
  month: number;
  presentCount: number;
  recordCount: number;
  presentRate: number | null;
  gradeLevels: GradeLevelAttendanceStatisticsResponse[];
}

// Cùng số liệu với báo cáo doanh thu của Kế toán (RevenueReportResponse ở backend). Kỳ là tháng hiện tại
// theo giờ Việt Nam (year/month); periodEndUtc là 00:00 ngày 01 tháng sau, không dùng làm "đến ngày".
// unpaidInvoiceCount đếm mọi hóa đơn còn chưa thanh toán, không lọc theo tháng (D39 mục 12)
export interface RevenueStatisticsResponse {
  year: number;
  month: number;
  periodStartUtc: string;
  periodEndUtc: string;
  generatedAtUtc: string;
  totalCollected: number;
  unpaidInvoiceCount: number;
}
