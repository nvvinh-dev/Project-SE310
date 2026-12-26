using FluentValidation;
using NhaTre.Application.DTOs.Users;
using NhaTre.Domain.Constants;

namespace NhaTre.Application.Validators.Users;

public class CreateUserRequestValidator : AbstractValidator<CreateUserRequest>
{
    public CreateUserRequestValidator()
    {
        RuleFor(x => x.FullName).UserFullName();
        RuleFor(x => x.Email).UserEmail();
        RuleFor(x => x.Role).UserRole();

        // D20: chỉ chủ tài khoản đặt được mật khẩu của Phụ huynh. Gửi kèm mật khẩu, kể cả chuỗi rỗng, thì từ
        // chối chứ không lặng lẽ bỏ qua, để Admin không tưởng là đã đặt được
        When(x => x.Role == Roles.Parent, () =>
                RuleFor(x => x.Password)
                    .Null().WithMessage("Không đặt mật khẩu cho Phụ huynh. Phụ huynh tự đặt mật khẩu khi kích hoạt tài khoản."))
            .Otherwise(() => RuleFor(x => x.Password!).UserPassword());
    }
}
