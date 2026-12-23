using Microsoft.EntityFrameworkCore;
using NhaTre.Application.DTOs.Dashboard;
using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;

namespace NhaTre.Infrastructure.Persistence.Repositories;

public class DashboardRepository : IDashboardRepository
{
    private readonly AppDbContext _dbContext;

    public DashboardRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    // Đi từ grade_levels để khối chưa có trẻ vẫn có mặt. Trẻ chưa xếp lớp (class_id rỗng) không thuộc
    // khối nào nên không tính. Đếm ngay trong database, không tải hồ sơ trẻ về
    public async Task<IReadOnlyList<GradeLevelChildCountResponse>> GetGradeLevelChildCountsAsync()
    {
        return await _dbContext.GradeLevels
            .AsNoTracking()
            .OrderBy(g => g.SortOrder)
            .Select(g => new GradeLevelChildCountResponse(
                g.Name,
                _dbContext.Children.Count(child => child.Class != null && child.Class.GradeLevelId == g.Id)))
            .ToListAsync();
    }

    // Khối lấy theo children.class_id hiện tại (D39 mục 12): attendances không lưu lớp lúc điểm danh, nên
    // trẻ chuyển lớp khác khối được tính cho khối mới, trẻ đã gỡ khỏi lớp không tính. Đếm ngay trong database
    public async Task<IReadOnlyList<GradeLevelAttendanceCount>> GetGradeLevelAttendanceCountsAsync(
        DateOnly fromDate, DateOnly toDateExclusive)
    {
        return await _dbContext.GradeLevels
            .AsNoTracking()
            .OrderBy(g => g.SortOrder)
            .Select(g => new GradeLevelAttendanceCount(
                g.Name,
                _dbContext.Attendances.Count(a =>
                    a.Child.Class != null
                    && a.Child.Class.GradeLevelId == g.Id
                    && a.AttendanceDate >= fromDate
                    && a.AttendanceDate < toDateExclusive
                    && a.Status == AttendanceStatuses.Present),
                _dbContext.Attendances.Count(a =>
                    a.Child.Class != null
                    && a.Child.Class.GradeLevelId == g.Id
                    && a.AttendanceDate >= fromDate
                    && a.AttendanceDate < toDateExclusive)))
            .ToListAsync();
    }
}
