using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;
using NhaTre.Domain.Entities;

namespace NhaTre.Application.Services;

public class OtpDeliveryService : IOtpDeliveryService
{
    private readonly IOtpService _otpService;
    private readonly IOtpChallengeRepository _otpChallengeRepository;
    private readonly IEmailSender _emailSender;

    public OtpDeliveryService(
        IOtpService otpService,
        IOtpChallengeRepository otpChallengeRepository,
        IEmailSender emailSender)
    {
        _otpService = otpService;
        _otpChallengeRepository = otpChallengeRepository;
        _emailSender = emailSender;
    }

    public async Task<OtpDeliveryResult> SendAsync(User user, string purpose, string? newEmail = null)
    {
        var otp = _otpService.Issue(purpose, user.Id, user.LoginIdentifier, newEmail);
        if (otp is null)
            return OtpDeliveryResult.NotSent;

        // Lưu trước rồi mới gửi: thư đã đi mà lưu lỗi thì người nhận cầm một mã không bao giờ dùng được
        if (!await _otpChallengeRepository.SaveAsync(user.Id, otp.Challenge))
            return OtpDeliveryResult.NotEligible;

        var deliveries = new List<Task<bool>>
        {
            SendCodeAsync(user.LoginIdentifier, Describe(purpose), otp.Code)
        };

        if (newEmail is not null)
            deliveries.Add(SendCodeAsync(newEmail, "xác minh email mới của tài khoản", otp.NewEmailCode!));

        var results = await Task.WhenAll(deliveries);
        return results.All(sent => sent) ? OtpDeliveryResult.Sent : OtpDeliveryResult.NotSent;
    }

    // Thư chỉ nêu mục đích, mã và thời hạn (architecture.md). Mã không nằm ở tiêu đề: tiêu đề hiện trên màn hình khóa
    private Task<bool> SendCodeAsync(string toEmail, string purposeText, string code)
        => _emailSender.SendAsync(
            toEmail,
            $"Nhà trẻ: mã {purposeText}",
            $"Mã {purposeText}: {code}\n\nMã có hiệu lực trong {OtpService.ValidMinutes} phút và chỉ dùng được một lần.\n");

    private static string Describe(string purpose) => purpose switch
    {
        OtpPurposes.Activation => "kích hoạt tài khoản",
        OtpPurposes.PasswordReset => "khôi phục mật khẩu",
        OtpPurposes.EmailChange => "xác nhận đổi email, gửi tới email đang dùng",
        _ => throw new InvalidOperationException($"Mục đích OTP không xử lý: {purpose}")
    };
}
