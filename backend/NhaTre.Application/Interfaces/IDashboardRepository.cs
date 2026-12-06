using NhaTre.Application.DTOs.Dashboard;

namespace NhaTre.Application.Interfaces;

// Dashboard không có bảng riêng: mọi method chỉ đọc và tính trên bảng của module khác
// (database-design.md §2)
public interface IDashboardRepository
{
    // Số trẻ của từng khối theo lớp hiện tại của trẻ, đủ 3 khối xếp theo sort_order: Mầm, Chồi, Lá
    Task<IReadOnlyList<GradeLevelChildCountResponse>> GetGradeLevelChildCountsAsync();

    // Số bản ghi điểm danh và số bản ghi Present của từng khối có attendance_date trong
    // [fromDate, toDateExclusive), khối lấy theo lớp hiện tại của trẻ; đủ 3 khối xếp theo sort_order
    Task<IReadOnlyList<GradeLevelAttendanceCount>> GetGradeLevelAttendanceCountsAsync(
        DateOnly fromDate, DateOnly toDateExclusive);
}
