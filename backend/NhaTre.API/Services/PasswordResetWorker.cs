using System.Threading.Channels;
using NhaTre.Application.Interfaces;

namespace NhaTre.API.Services;

// Hàng đợi trong bộ nhớ: khởi động lại thì mất yêu cầu đang chờ, người dùng bấm gửi lại. Có giới hạn để dội request không
// làm đầy bộ nhớ
public class PasswordResetQueue : IPasswordResetQueue
{
    private readonly Channel<string> _channel = Channel.CreateBounded<string>(100);
    private readonly ILogger<PasswordResetQueue> _logger;

    public PasswordResetQueue(ILogger<PasswordResetQueue> logger)
    {
        _logger = logger;
    }

    public ChannelReader<string> Reader => _channel.Reader;

    public bool TryEnqueue(string normalizedEmail)
    {
        if (_channel.Writer.TryWrite(normalizedEmail))
            return true;

        _logger.LogWarning("Hàng đợi khôi phục mật khẩu đã đầy, bỏ qua một yêu cầu");
        return false;
    }
}

public class PasswordResetWorker : BackgroundService
{
    private readonly PasswordResetQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<PasswordResetWorker> _logger;

    public PasswordResetWorker(
        PasswordResetQueue queue, IServiceScopeFactory scopeFactory, ILogger<PasswordResetWorker> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var email in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            // Bắt mọi lỗi của từng yêu cầu: để lỗi thoát ra thì BackgroundService dừng cả ứng dụng
            try
            {
                // DbContext là Scoped, mỗi yêu cầu một scope như mỗi HTTP request
                await using var scope = _scopeFactory.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<IAccountSelfService>().SendPasswordResetCodeAsync(email);
            }
            catch (Exception exception)
            {
                _logger.LogError(exception, "Lỗi khi xử lý một yêu cầu khôi phục mật khẩu");
            }
        }
    }
}
