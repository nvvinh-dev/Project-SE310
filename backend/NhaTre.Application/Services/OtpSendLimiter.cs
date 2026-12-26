using NhaTre.Application.Interfaces;

namespace NhaTre.Application.Services;

// Đếm trong bộ nhớ của tiến trình như LoginPolicy và WebhookPolicy: khởi động lại thì đếm lại từ đầu.
// Lưu mốc thời gian từng lần gửi thay vì dùng FixedWindowRateLimiter có sẵn: cửa sổ cố định cho gửi ở cuối cửa sổ này
// rồi đầu cửa sổ sau, tức hai thư cách nhau vài giây dù hạn mức là một thư mỗi phút. Đăng ký Singleton
public class OtpSendLimiter : IOtpSendLimiter
{
    private const int MaxPerEmailPerHour = 5;
    private const int MaxPerIpPerHour = 20;
    private static readonly TimeSpan EmailInterval = TimeSpan.FromMinutes(1);
    private static readonly TimeSpan Window = TimeSpan.FromHours(1);

    private readonly TimeProvider _timeProvider;
    private readonly Lock _lock = new();
    private readonly Dictionary<string, List<DateTimeOffset>> _sentByIp = [];
    private readonly Dictionary<string, List<DateTimeOffset>> _sentByEmail = [];
    private DateTimeOffset _nextCleanup;

    public OtpSendLimiter(TimeProvider timeProvider)
    {
        _timeProvider = timeProvider;
        _nextCleanup = timeProvider.GetUtcNow() + Window;
    }

    public OtpSendDecision TryAcquire(string? ipAddress, params string[] normalizedEmails)
    {
        lock (_lock)
        {
            var now = _timeProvider.GetUtcNow();
            RemoveExpiredKeys(now);

            var sentByIp = GetRecent(_sentByIp, ipAddress ?? "unknown", now);
            if (sentByIp.Count >= MaxPerIpPerHour)
                return OtpSendDecision.IpLimitExceeded;

            // Đếm vào IP kể cả khi email hết lượt. Nếu không, gửi liên tục cho một email rồi xem lúc nào gặp 429
            // sẽ biết email đó vừa được gửi thư hay chưa
            sentByIp.Add(now);

            var sentByEmail = normalizedEmails.Distinct()
                .Select(email => GetRecent(_sentByEmail, email, now))
                .ToList();

            // Xét hết các địa chỉ rồi mới đếm, để địa chỉ này hết lượt không làm mất lượt của địa chỉ kia
            if (sentByEmail.Any(sent => sent.Count >= MaxPerEmailPerHour
                || (sent.Count > 0 && now - sent[^1] < EmailInterval)))
                return OtpSendDecision.EmailLimitExceeded;

            sentByEmail.ForEach(sent => sent.Add(now));
            return OtpSendDecision.Allowed;
        }
    }

    private static List<DateTimeOffset> GetRecent(
        Dictionary<string, List<DateTimeOffset>> sentByKey, string key, DateTimeOffset now)
    {
        if (!sentByKey.TryGetValue(key, out var sent))
            sentByKey[key] = sent = [];

        sent.RemoveAll(sentAt => now - sentAt >= Window);
        return sent;
    }

    // Mỗi giờ bỏ các khóa đã hết hạn một lần, để bộ nhớ không tăng mãi theo số email và IP từng gọi
    private void RemoveExpiredKeys(DateTimeOffset now)
    {
        if (now < _nextCleanup)
            return;

        _nextCleanup = now + Window;
        foreach (var sentByKey in new[] { _sentByIp, _sentByEmail })
            foreach (var key in sentByKey.Where(entry => entry.Value.All(sentAt => now - sentAt >= Window))
                         .Select(entry => entry.Key).ToList())
                sentByKey.Remove(key);
    }
}
