using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using NhaTre.Application.Common;
using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;
using NhaTre.Domain.Entities;

namespace NhaTre.Application.Services;

public class OtpService : IOtpService
{
    public const int ValidMinutes = 10; // D20
    private const int MaxAttempts = 5;  // D54

    private readonly OtpSettings _settings;
    private readonly TimeProvider _timeProvider;

    public OtpService(OtpSettings settings, TimeProvider timeProvider)
    {
        _settings = settings;
        _timeProvider = timeProvider;
    }

    public IssuedOtp? Issue(string purpose, Guid userId, string email, string? newEmail = null)
    {
        if (_settings.HmacKey is null)
            return null;

        var nonce = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));
        var code = GenerateCode();
        var newEmailCode = newEmail is null ? null : GenerateCode();

        return new IssuedOtp
        {
            Code = code,
            NewEmailCode = newEmailCode,
            Challenge = new OtpChallenge(
                purpose,
                nonce,
                email,
                ComputeHmac(_settings.HmacKey, purpose, userId, email, nonce, code),
                _timeProvider.GetUtcNow().UtcDateTime.AddMinutes(ValidMinutes),
                MaxAttempts,
                newEmail,
                newEmailCode is null ? null : ComputeHmac(_settings.HmacKey, purpose, userId, newEmail!, nonce, newEmailCode))
        };
    }

    public OtpCheck Check(User user, string purpose, string code, string? newEmailCode = null)
    {
        var challenge = user.OtpChallenge;

        if (_settings.HmacKey is null
            || challenge is null
            || challenge.Purpose != purpose
            || challenge.Email != user.LoginIdentifier
            || challenge.AttemptsLeft <= 0
            || _timeProvider.GetUtcNow().UtcDateTime >= challenge.ExpiresAtUtc)
            return OtpCheck.Rejected;

        var isValid = Matches(challenge.CodeHmac, purpose, user.Id, challenge.Email, challenge.Nonce, code);

        if (purpose == OtpPurposes.EmailChange)
        {
            if (challenge.NewEmail is null || challenge.NewEmailCodeHmac is null)
                return OtpCheck.Rejected;

            // Toán tử & luôn so cả hai mã: người thử mã không đo được thời gian để biết mã nào sai
            isValid &= Matches(
                challenge.NewEmailCodeHmac, purpose, user.Id, challenge.NewEmail, challenge.Nonce, newEmailCode ?? "");
        }

        return isValid ? OtpCheck.Valid : OtpCheck.WrongCode;
    }

    // Bộ sinh số an toàn, đủ 1.000.000 giá trị; "D6" giữ các số 0 đầu
    private static string GenerateCode()
        => RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", CultureInfo.InvariantCulture);

    private bool Matches(string expectedHmac, string purpose, Guid userId, string email, string nonce, string code)
        => CryptographicOperations.FixedTimeEquals(
            Encoding.ASCII.GetBytes(expectedHmac),
            Encoding.ASCII.GetBytes(ComputeHmac(_settings.HmacKey!, purpose, userId, email, nonce, code)));

    // Ký cả mục đích, tài khoản, địa chỉ và nonce: chép giá trị HMAC sang tài khoản hay mục đích khác thì không khớp.
    // HMAC có khóa chứ không hash thường: 6 chữ số chỉ có một triệu khả năng, lộ database là dò ra ngay
    private static string ComputeHmac(byte[] key, string purpose, Guid userId, string email, string nonce, string code)
        => Convert.ToHexStringLower(HMACSHA256.HashData(
            key, Encoding.UTF8.GetBytes($"{purpose}\n{userId:N}\n{email}\n{nonce}\n{code}")));
}
