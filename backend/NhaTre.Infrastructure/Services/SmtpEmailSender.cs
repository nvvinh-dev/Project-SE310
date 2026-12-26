using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Logging;
using NhaTre.Application.Interfaces;

namespace NhaTre.Infrastructure.Services;

// Gửi thư qua Gmail SMTP (D20). SmtpClient của .NET hỗ trợ STARTTLS cổng 587 mà Gmail dùng, nên không cần thêm package
public class SmtpEmailSender : IEmailSender
{
    // SendMailAsync không áp SmtpClient.Timeout nên phải tự giới hạn, không thì request treo theo máy chủ thư
    private static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(15);

    private readonly SmtpSettings _settings;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(SmtpSettings settings, ILogger<SmtpEmailSender> logger)
    {
        _settings = settings;
        _logger = logger;
    }

    public async Task<bool> SendAsync(string toEmail, string subject, string body)
    {
        if (!_settings.IsConfigured)
        {
            _logger.LogWarning("Không gửi được thư: máy này chưa đặt Smtp:Username và Smtp:Password");
            return false;
        }

        try
        {
            using var message = new MailMessage(
                new MailAddress(_settings.Username!, _settings.FromName, Encoding.UTF8), new MailAddress(toEmail))
            {
                Subject = subject,
                SubjectEncoding = Encoding.UTF8,
                Body = body,
                BodyEncoding = Encoding.UTF8
            };

            // EnableSsl: máy chủ không hỗ trợ STARTTLS thì ném lỗi, không gửi mật khẩu và mã ở dạng thường
            using var client = new SmtpClient(_settings.Host, _settings.Port)
            {
                EnableSsl = true,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential(_settings.Username, _settings.Password)
            };

            using var timeout = new CancellationTokenSource(SendTimeout);
            await client.SendMailAsync(message, timeout.Token);
            return true;
        }
        catch (SmtpException exception)
        {
            // Chỉ ghi loại lỗi. Không ghi exception: nội dung lỗi của máy chủ thư có thể kèm địa chỉ người nhận (D20).
            // Sai mật khẩu ứng dụng của Gmail hiện ra là MustIssueStartTlsFirst (mã 530), không phải lỗi TLS
            _logger.LogWarning("Không gửi được thư: {Error} ({StatusCode})", exception.GetType().Name, exception.StatusCode);
            return false;
        }
        catch (Exception exception) when (exception is OperationCanceledException or FormatException or IOException)
        {
            _logger.LogWarning("Không gửi được thư: {Error}", exception.GetType().Name);
            return false;
        }
    }
}

// Host, Port, FromName ở appsettings.json; Username và Password (mật khẩu ứng dụng của Gmail) ở user-secrets.
// Là class chứ không phải record để ToString() không in ra mật khẩu
public sealed class SmtpSettings
{
    public string Host { get; init; } = "smtp.gmail.com";
    public int Port { get; init; } = 587;
    public string FromName { get; init; } = "Nhà trẻ";
    public string? Username { get; init; }
    public string? Password { get; init; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Username) && !string.IsNullOrWhiteSpace(Password);
}
