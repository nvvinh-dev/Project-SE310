using NhaTre.Domain.Entities;

namespace NhaTre.Application.Interfaces;

public interface IAuthRepository
{
    Task<User?> FindByLoginIdentifierAsync(string normalizedEmail);
    Task<User?> FindByIdAsync(Guid userId);
    Task IncrementTokenVersionAsync(Guid userId);

    // Chủ tài khoản tự đổi (FR-AUTH-04). false khi hash trong database không còn là currentHash hoặc tài khoản không tự quản
    Task<bool> ChangePasswordAsync(Guid userId, string currentHash, string newHash);
}