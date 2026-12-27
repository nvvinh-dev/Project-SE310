namespace NhaTre.Application.DTOs.Auth;

public record EmailChangeRequest(string CurrentPassword, string NewEmail);
