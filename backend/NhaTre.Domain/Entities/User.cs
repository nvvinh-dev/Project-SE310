namespace NhaTre.Domain.Entities;

public class User
{
    public Guid Id { get; set; }
    public short RoleId { get; set; }
    public string FullName { get; set; } = null!;
    public string LoginIdentifier { get; set; } = null!; // email, chuẩn hóa lowercase ở Application (D20)
    public string? CredentialReference { get; set; } // password hash — PasswordHasher<T> (D6); rỗng khi chờ kích hoạt (D20)
    public bool IsActive { get; set; } = true; // cờ cho phép của Admin, không có nghĩa là đã kích hoạt
    public bool SelfManaged { get; set; } // chủ tài khoản tự quản email và mật khẩu; bật rồi thì không tắt lại (D20)
    public DateTime? EmailVerifiedAt { get; set; }
    public OtpChallenge? OtpChallenge { get; set; } // yêu cầu OTP đang chờ — không đưa vào DTO (D20, D45)
    public int TokenVersion { get; set; } // tăng lên thì mọi token cũ hết hiệu lực — không đưa vào DTO (D48, D45)
    public DateTime CreatedAt { get; set; }

    // D20: ba trạng thái. IsActive = false → đã vô hiệu hóa (ưu tiên); chưa có hash → chờ kích hoạt;
    // còn lại → đang hoạt động. Thuộc tính tính toán, EF không ánh xạ: trong truy vấn phải so
    // CredentialReference với null
    public bool PendingActivation => CredentialReference is null;

    public Role Role { get; set; } = null!;
    public Teacher? Teacher { get; set; }
    public ICollection<ChildGuardian> ChildGuardians { get; set; } = new List<ChildGuardian>();
    public ICollection<GrowthMeasurement> GrowthMeasurements { get; set; } = new List<GrowthMeasurement>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
}