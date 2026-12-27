namespace NhaTre.Application.DTOs.Auth;

public record LoginResponse(
    string Token,
    DateTime ExpiresAtUtc,
    Guid UserId,
    string FullName,
    string Role,
    bool SelfManaged); // giao diện chỉ hiện đổi mật khẩu, đổi email khi true (D20)