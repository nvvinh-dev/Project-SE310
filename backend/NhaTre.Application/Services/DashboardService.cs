using NhaTre.Application.Common;
using NhaTre.Application.DTOs.Dashboard;
using NhaTre.Application.DTOs.Tuition;
using NhaTre.Application.Interfaces;

namespace NhaTre.Application.Services;

// FR-DASH: Admin xem số liệu tổng hợp toàn trường (BR-DASHBOARD-01/02/03). Chỉ đọc, không ghi
// security_events (D50)
public class DashboardService : IDashboardService
{
    private readonly IDashboardRepository _dashboardRepository;
    private readonly ITuitionService _tuitionService;

    public DashboardService(IDashboardRepository dashboardRepository, ITuitionService tuitionService)
    {
        _dashboardRepository = dashboardRepository;
        _tuitionService = tuitionService;
    }

    // FR-DASH-02, D39 mục 12: số trẻ là số hiện tại, không có lịch sử phân lớp để tính theo tháng. Tổng lấy
    // bằng cách cộng 3 khối, để luôn khớp với các số tách theo khối
    public async Task<ChildStatisticsResponse> GetChildStatisticsAsync()
    {
        var gradeLevels = await _dashboardRepository.GetGradeLevelChildCountsAsync();
        return new ChildStatisticsResponse(gradeLevels.Sum(g => g.ChildCount), gradeLevels);
    }

    // FR-DASH-03, D39 mục 12: tháng hiện tại theo giờ Việt Nam, cùng cách attendance_date được đặt (D23).
    // Chỉ bản ghi Present là có mặt (AC-DASH-03); số toàn trường cộng từ 3 khối như FR-DASH-02
    public async Task<AttendanceStatisticsResponse> GetAttendanceStatisticsAsync()
    {
        var today = VietnamTime.DateOf(DateTime.UtcNow);
        var monthStart = new DateOnly(today.Year, today.Month, 1);

        var counts = await _dashboardRepository.GetGradeLevelAttendanceCountsAsync(
            monthStart, monthStart.AddMonths(1));
        var gradeLevels = counts
            .Select(g => new GradeLevelAttendanceStatisticsResponse(
                g.GradeLevelName, g.PresentCount, g.RecordCount, PresentRate(g.PresentCount, g.RecordCount)))
            .ToList();

        var presentCount = gradeLevels.Sum(g => g.PresentCount);
        var recordCount = gradeLevels.Sum(g => g.RecordCount);
        return new AttendanceStatisticsResponse(monthStart.Year, monthStart.Month, presentCount, recordCount,
            PresentRate(presentCount, recordCount), gradeLevels);
    }

    // FR-DASH-04, D39 mục 12: lấy đúng báo cáo doanh thu của Kế toán (FR-TUITION-03), không tự tính lại,
    // để số trên dashboard luôn khớp với GET /api/revenue-reports/current (BR-TUITION-08)
    public Task<RevenueReportResponse> GetRevenueStatisticsAsync()
        => _tuitionService.GetRevenueReportAsync();

    // Chưa có bản ghi thì không có tỷ lệ, để giao diện hiện "—" thay vì 0% (ui-screens.md SCR-ADM-01)
    private static double? PresentRate(int presentCount, int recordCount)
        => recordCount == 0 ? null : (double)presentCount / recordCount;
}
