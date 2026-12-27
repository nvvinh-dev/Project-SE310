using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using FluentValidation;
using FluentValidation.Results;
using NhaTre.Application.Common;
using NhaTre.Application.DTOs.Auth;
using NhaTre.Application.Interfaces;
using NhaTre.Domain.Constants;
using System.IdentityModel.Tokens.Jwt;

namespace NhaTre.API.Controllers;

// Chủ tài khoản kích hoạt, khôi phục, đổi mật khẩu và đổi email (FR-AUTH-04). Không trả mã OTP hay JWT ở bất kỳ response nào
[ApiController]
[Route("api/auth")]
public class AccountController : ControllerBase
{
    private readonly IAccountSelfService _accountSelfService;
    private readonly IValidator<SetPasswordWithOtpRequest> _setPasswordValidator;
    private readonly IValidator<ForgotPasswordRequest> _forgotPasswordValidator;
    private readonly IValidator<ChangePasswordRequest> _changePasswordValidator;
    private readonly IValidator<EmailChangeRequest> _emailChangeValidator;
    private readonly IValidator<ConfirmEmailChangeRequest> _confirmEmailChangeValidator;

    public AccountController(
        IAccountSelfService accountSelfService,
        IValidator<SetPasswordWithOtpRequest> setPasswordValidator,
        IValidator<ForgotPasswordRequest> forgotPasswordValidator,
        IValidator<ChangePasswordRequest> changePasswordValidator,
        IValidator<EmailChangeRequest> emailChangeValidator,
        IValidator<ConfirmEmailChangeRequest> confirmEmailChangeValidator)
    {
        _accountSelfService = accountSelfService;
        _setPasswordValidator = setPasswordValidator;
        _forgotPasswordValidator = forgotPasswordValidator;
        _changePasswordValidator = changePasswordValidator;
        _emailChangeValidator = emailChangeValidator;
        _confirmEmailChangeValidator = confirmEmailChangeValidator;
    }

    [HttpPost("activate")]
    [EnableRateLimiting("OtpVerifyPolicy")] // D54: 30 lần / 1 phút / 1 IP — cấu hình ở Program.cs
    public async Task<ActionResult<ApiResponse<object?>>> Activate([FromBody] SetPasswordWithOtpRequest request)
    {
        var validationResult = await _setPasswordValidator.ValidateAsync(request);
        if (!validationResult.IsValid)
            return InvalidRequest(validationResult);

        return ToActionResult(
            await _accountSelfService.ActivateAsync(request),
            "Đã kích hoạt tài khoản. Vui lòng đăng nhập bằng mật khẩu vừa đặt.");
    }

    // Trả cùng một phản hồi cho mọi email hợp lệ, kể cả email không có tài khoản (D54)
    [HttpPost("forgot-password")]
    public async Task<ActionResult<ApiResponse<object?>>> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        var validationResult = await _forgotPasswordValidator.ValidateAsync(request);
        if (!validationResult.IsValid)
            return InvalidRequest(validationResult);

        return ToActionResult(
            _accountSelfService.RequestPasswordReset(request),
            "Nếu email thuộc một tài khoản khôi phục được, mã khôi phục sẽ được gửi tới email đó.",
            StatusCodes.Status202Accepted);
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting("OtpVerifyPolicy")]
    public async Task<ActionResult<ApiResponse<object?>>> ResetPassword([FromBody] SetPasswordWithOtpRequest request)
    {
        var validationResult = await _setPasswordValidator.ValidateAsync(request);
        if (!validationResult.IsValid)
            return InvalidRequest(validationResult);

        return ToActionResult(
            await _accountSelfService.ResetPasswordAsync(request),
            "Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.");
    }

    // Ba thao tác dưới mở cho cả năm vai trò: quyền tự quản đi theo tài khoản, Service kiểm và trả 403 khi không có (D20)
    [HttpPost("change-password")]
    [Authorize(Roles = Roles.All)]
    public async Task<ActionResult<ApiResponse<object?>>> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var validationResult = await _changePasswordValidator.ValidateAsync(request);
        if (!validationResult.IsValid)
            return InvalidRequest(validationResult);

        return ToActionResult(
            await _accountSelfService.ChangePasswordAsync(GetUserId(), request),
            "Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
    }

    [HttpPost("email-change/request")]
    [Authorize(Roles = Roles.All)]
    public async Task<ActionResult<ApiResponse<object?>>> RequestEmailChange([FromBody] EmailChangeRequest request)
    {
        var validationResult = await _emailChangeValidator.ValidateAsync(request);
        if (!validationResult.IsValid)
            return InvalidRequest(validationResult);

        return ToActionResult(
            await _accountSelfService.RequestEmailChangeAsync(GetUserId(), request),
            "Đã gửi hai mã riêng tới email đang dùng và email mới.",
            StatusCodes.Status202Accepted);
    }

    [HttpPost("email-change/confirm")]
    [Authorize(Roles = Roles.All)]
    [EnableRateLimiting("OtpVerifyPolicy")]
    public async Task<ActionResult<ApiResponse<object?>>> ConfirmEmailChange([FromBody] ConfirmEmailChangeRequest request)
    {
        var validationResult = await _confirmEmailChangeValidator.ValidateAsync(request);
        if (!validationResult.IsValid)
            return InvalidRequest(validationResult);

        return ToActionResult(
            await _accountSelfService.ConfirmEmailChangeAsync(GetUserId(), request),
            "Đã đổi email. Vui lòng đăng nhập lại bằng email mới.");
    }

    // Lấy từ token, không nhận từ client (D44). ActiveUserMiddleware đã kiểm claim sub là Guid hợp lệ
    private Guid GetUserId() => Guid.Parse(User.FindFirst(JwtRegisteredClaimNames.Sub)!.Value);

    private BadRequestObjectResult InvalidRequest(ValidationResult validationResult)
        => BadRequest(ApiResponse<object?>.Fail(validationResult.Errors.Select(e => e.ErrorMessage).ToList()));

    private ActionResult<ApiResponse<object?>> ToActionResult(
        SelfServiceOutcome outcome, string successMessage, int successStatus = StatusCodes.Status200OK)
    {
        return outcome switch
        {
            SelfServiceOutcome.Success => StatusCode(successStatus, ApiResponse<object?>.Ok(null, successMessage)),
            // Một câu chung cho mọi lý do, để người thử không biết email có tồn tại hay mã sai ở điểm nào
            SelfServiceOutcome.InvalidCode => BadRequest(ApiResponse<object?>.Fail("Mã không đúng hoặc đã hết hạn.")),
            SelfServiceOutcome.WrongPassword => BadRequest(ApiResponse<object?>.Fail("Mật khẩu hiện tại không đúng.")),
            SelfServiceOutcome.NotSelfManaged => StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object?>.Fail(
                "Email và mật khẩu của tài khoản này do Admin quản lý.")),
            SelfServiceOutcome.SameEmail => Conflict(ApiResponse<object?>.Fail("Email mới trùng với email đang dùng.")),
            SelfServiceOutcome.EmailTaken => Conflict(ApiResponse<object?>.Fail(
                "Email này đã được dùng cho một tài khoản khác.")),
            SelfServiceOutcome.AccountChanged => Conflict(ApiResponse<object?>.Fail(
                "Tài khoản vừa thay đổi. Vui lòng tải lại trang rồi thử lại.")),
            SelfServiceOutcome.SendLimitExceeded => StatusCode(StatusCodes.Status429TooManyRequests, ApiResponse<object?>.Fail(
                "Bạn đã yêu cầu gửi mã quá nhiều lần. Vui lòng đợi rồi thử lại.")),
            SelfServiceOutcome.EmailNotSent => StatusCode(StatusCodes.Status502BadGateway, ApiResponse<object?>.Fail(
                "Chưa gửi được thư. Vui lòng thử lại sau ít phút.")),
            _ => throw new InvalidOperationException($"Kết quả tự quản tài khoản không xử lý: {outcome}")
        };
    }
}
