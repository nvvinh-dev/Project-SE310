using FluentValidation;
using NhaTre.Application.DTOs.Auth;
using NhaTre.Application.Validators.Users;

namespace NhaTre.Application.Validators.Auth;

public class SetPasswordWithOtpRequestValidator : AbstractValidator<SetPasswordWithOtpRequest>
{
    public SetPasswordWithOtpRequestValidator()
    {
        RuleFor(x => x.Email).UserEmail();
        RuleFor(x => x.Otp).OtpCode("Mã xác minh");
        RuleFor(x => x.NewPassword).UserPassword();
    }
}

public class ForgotPasswordRequestValidator : AbstractValidator<ForgotPasswordRequest>
{
    public ForgotPasswordRequestValidator()
    {
        RuleFor(x => x.Email).UserEmail();
    }
}

public class ChangePasswordRequestValidator : AbstractValidator<ChangePasswordRequest>
{
    public ChangePasswordRequestValidator()
    {
        // Mật khẩu hiện tại chỉ để so với hash, không kiểm độ dài, như đăng nhập (D20)
        RuleFor(x => x.CurrentPassword).NotEmpty().WithMessage("Mật khẩu hiện tại không được để trống.");
        RuleFor(x => x.NewPassword).UserPassword();
    }
}

public class EmailChangeRequestValidator : AbstractValidator<EmailChangeRequest>
{
    public EmailChangeRequestValidator()
    {
        RuleFor(x => x.CurrentPassword).NotEmpty().WithMessage("Mật khẩu hiện tại không được để trống.");
        RuleFor(x => x.NewEmail).UserEmail();
    }
}

public class ConfirmEmailChangeRequestValidator : AbstractValidator<ConfirmEmailChangeRequest>
{
    public ConfirmEmailChangeRequestValidator()
    {
        RuleFor(x => x.OldEmailOtp).OtpCode("Mã gửi tới email đang dùng");
        RuleFor(x => x.NewEmailOtp).OtpCode("Mã gửi tới email mới");
    }
}

internal static class OtpRuleExtensions
{
    // \z chứ không phải $: $ còn khớp khi sau 6 chữ số có thêm dấu xuống dòng
    public static IRuleBuilderOptions<T, string> OtpCode<T>(this IRuleBuilderInitial<T, string> rule, string fieldName)
        => rule.Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage($"{fieldName} không được để trống.")
            .Matches(@"^[0-9]{6}\z").WithMessage($"{fieldName} phải gồm đúng 6 chữ số.");
}
