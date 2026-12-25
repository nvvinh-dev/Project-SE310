using Microsoft.EntityFrameworkCore;
using Npgsql;
using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;
using NhaTre.Domain.Entities;

namespace NhaTre.Infrastructure.Persistence.Repositories;

public class OtpChallengeRepository : IOtpChallengeRepository
{
    private readonly AppDbContext _dbContext;
    private readonly IOtpService _otpService;

    public OtpChallengeRepository(AppDbContext dbContext, IOtpService otpService)
    {
        _dbContext = dbContext;
        _otpService = otpService;
    }

    public async Task<bool> SaveAsync(Guid userId, OtpChallenge challenge)
    {
        // Kích hoạt chỉ cho tài khoản chưa có mật khẩu; khôi phục và đổi email chỉ cho tài khoản đã kích hoạt
        var pendingActivation = challenge.Purpose == OtpPurposes.Activation;

        var updatedRows = await _dbContext.Users
            .Where(u => u.Id == userId
                && u.IsActive
                && u.SelfManaged
                && u.LoginIdentifier == challenge.Email
                && (u.CredentialReference == null) == pendingActivation)
            .ExecuteUpdateAsync(setters => setters.SetProperty(u => u.OtpChallenge, challenge));

        return updatedRows == 1;
    }

    public async Task<Guid?> SetPasswordAsync(string normalizedEmail, string purpose, string code, string passwordHash)
    {
        await using var transaction = await _dbContext.Database.BeginTransactionAsync();

        // FOR UPDATE: hai request cùng một mã thì request sau chờ request trước commit rồi mới đọc, lúc đó mã đã bị
        // tiêu thụ. Cũng nhờ khóa này mà gửi đồng thời nhiều mã sai không vượt quá 5 lần thử
        var lockedIds = await _dbContext.Database
            .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM users WHERE login_identifier = {normalizedEmail} FOR UPDATE")
            .ToListAsync();

        if (lockedIds.Count == 0)
            return null;

        var user = await ReadLockedUserAsync(lockedIds[0]);

        if (!user.IsActive || !user.SelfManaged || user.PendingActivation != (purpose == OtpPurposes.Activation))
            return null;

        if (!await ConsumeAsync(user, purpose, code))
        {
            await transaction.CommitAsync();
            return null;
        }

        // Khôi phục giữ nguyên thời điểm xác minh cũ. D48: tăng token_version để mọi phiên cũ hết hiệu lực
        var emailVerifiedAt = user.EmailVerifiedAt ?? DateTime.UtcNow;
        await _dbContext.Users
            .Where(u => u.Id == user.Id)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(u => u.CredentialReference, passwordHash)
                .SetProperty(u => u.EmailVerifiedAt, emailVerifiedAt)
                .SetProperty(u => u.OtpChallenge, (OtpChallenge?)null)
                .SetProperty(u => u.TokenVersion, u => u.TokenVersion + 1));

        await transaction.CommitAsync();
        return user.Id;
    }

    public async Task<EmailChangeResult> ChangeEmailAsync(Guid userId, string oldEmailCode, string newEmailCode)
    {
        await using var transaction = await _dbContext.Database.BeginTransactionAsync();

        await _dbContext.Database
            .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM users WHERE id = {userId} FOR UPDATE")
            .ToListAsync();

        var user = await ReadLockedUserAsync(userId);

        if (!user.IsActive || !user.SelfManaged || user.PendingActivation)
            return EmailChangeResult.InvalidCode;

        if (!await ConsumeAsync(user, OtpPurposes.EmailChange, oldEmailCode, newEmailCode))
        {
            await transaction.CommitAsync();
            return EmailChangeResult.InvalidCode;
        }

        try
        {
            var newEmail = user.OtpChallenge!.NewEmail!;
            await _dbContext.Users
                .Where(u => u.Id == userId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(u => u.LoginIdentifier, newEmail)
                    .SetProperty(u => u.EmailVerifiedAt, DateTime.UtcNow)
                    .SetProperty(u => u.OtpChallenge, (OtpChallenge?)null)
                    .SetProperty(u => u.TokenVersion, u => u.TokenVersion + 1));
        }
        catch (PostgresException exception) when (exception.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            // Không kiểm trước bằng SELECT: hai tài khoản cùng đổi tới một địa chỉ sẽ cùng thấy còn trống. Unique index
            // là chỗ chặn thật; transaction tự rollback nên tài khoản giữ nguyên
            return EmailChangeResult.EmailTaken;
        }

        await transaction.CommitAsync();
        return EmailChangeResult.Success;
    }

    // true khi mã đúng; caller xóa yêu cầu trong cùng câu UPDATE đổi tài khoản. Sai mã thì trừ một lần thử, hết 5 lần
    // thì hủy yêu cầu nhưng không khóa tài khoản (D54). Caller phải commit cả khi trả false để lần thử được lưu
    private async Task<bool> ConsumeAsync(User lockedUser, string purpose, string code, string? newEmailCode = null)
    {
        var check = _otpService.Check(lockedUser, purpose, code, newEmailCode);

        if (check == OtpCheck.WrongCode)
        {
            var challenge = lockedUser.OtpChallenge!;
            var remaining = challenge.AttemptsLeft > 1
                ? challenge with { AttemptsLeft = challenge.AttemptsLeft - 1 }
                : null;

            await _dbContext.Users
                .Where(u => u.Id == lockedUser.Id)
                .ExecuteUpdateAsync(setters => setters.SetProperty(u => u.OtpChallenge, remaining));
        }

        return check == OtpCheck.Valid;
    }

    // Phải là câu SELECT riêng, chạy sau câu FOR UPDATE: ở mức READ COMMITTED câu này mới thấy dữ liệu request trước vừa
    // commit
    private Task<User> ReadLockedUserAsync(Guid userId)
        => _dbContext.Users.AsNoTracking().FirstAsync(u => u.Id == userId);
}
