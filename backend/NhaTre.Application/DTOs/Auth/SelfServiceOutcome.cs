namespace NhaTre.Application.DTOs.Auth;

// Kết quả các thao tác tự quản tài khoản (FR-AUTH-04), Controller dịch sang status code và message
public enum SelfServiceOutcome
{
    Success,
    InvalidCode,       // sai, hết hạn, đã dùng, bị thay, sai mục đích hoặc tài khoản không đủ điều kiện: không phân biệt
    WrongPassword,
    NotSelfManaged,
    SameEmail,
    EmailTaken,
    SendLimitExceeded, // D54
    AccountChanged,    // tài khoản vừa đổi trạng thái giữa lúc kiểm và lúc lưu mã
    EmailNotSent
}
