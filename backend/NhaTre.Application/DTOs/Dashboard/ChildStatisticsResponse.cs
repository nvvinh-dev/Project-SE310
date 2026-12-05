namespace NhaTre.Application.DTOs.Dashboard;

// FR-DASH-02: chỉ số liệu tổng hợp, không id hay tên trẻ (D45, BR-DASHBOARD-03, AC-DASH-06).
// TotalChildren là tổng số trẻ của 3 khối: trẻ chưa xếp lớp hay đã nghỉ học bị gỡ khỏi lớp (D39 mục 2)
// nên không tính
public record ChildStatisticsResponse(
    int TotalChildren,
    IReadOnlyList<GradeLevelChildCountResponse> GradeLevels);

// Trẻ tính vào khối của lớp hiện tại (D39 mục 12). Đủ 3 khối Mầm, Chồi, Lá; khối chưa có trẻ thì
// ChildCount = 0
public record GradeLevelChildCountResponse(string GradeLevelName, int ChildCount);
