using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NhaTre.Domain.Entities;

namespace NhaTre.Infrastructure.Persistence.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.HasIndex(u => u.LoginIdentifier).IsUnique();

        builder.Property(u => u.TokenVersion).HasDefaultValue(0);
        builder.Property(u => u.SelfManaged).HasDefaultValue(false);

        builder.Property(u => u.OtpChallenge)
            .HasColumnType("jsonb")
            .HasConversion(
                challenge => JsonSerializer.Serialize(challenge, JsonOptions),
                json => JsonSerializer.Deserialize<OtpChallenge>(json, JsonOptions)!);

        builder.ToTable(t =>
        {
            // D20: Phụ huynh (role_id = 5) luôn tự quản
            t.HasCheckConstraint("CK_User_ParentSelfManaged", "role_id <> 5 OR self_managed");

            // D20: tài khoản tự quản có cả hash và thời điểm xác minh email, hoặc thiếu cả hai (chờ kích
            // hoạt). Nhân sự do Admin quản lý mật khẩu thì luôn có hash
            t.HasCheckConstraint(
                "CK_User_Credential",
                "CASE WHEN self_managed THEN (credential_reference IS NULL) = (email_verified_at IS NULL) " +
                "ELSE credential_reference IS NOT NULL END");
        });

        builder.HasOne(u => u.Role)
            .WithMany(r => r.Users)
            .HasForeignKey(u => u.RoleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
