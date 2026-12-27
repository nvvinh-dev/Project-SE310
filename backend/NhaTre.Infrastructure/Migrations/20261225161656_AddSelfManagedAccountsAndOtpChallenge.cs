using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NhaTre.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSelfManagedAccountsAndOtpChallenge : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_SecurityEvent_EventType",
                table: "security_events");

            migrationBuilder.AlterColumn<string>(
                name: "credential_reference",
                table: "users",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddColumn<DateTime>(
                name: "email_verified_at",
                table: "users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "otp_challenge",
                table: "users",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "self_managed",
                table: "users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // D20: Phụ huynh có sẵn chuyển sang tự quản, phải chạy trước khi thêm hai CHECK của users. Giữ nguyên
            // id, is_active và mọi liên kết trẻ (child_guardians không bị đụng tới).
            //
            // Ngoại lệ: tài khoản Phụ huynh trong danh sách demo đã duyệt không có hộp thư thật nên không nhận được mã
            // kích hoạt: giữ mật khẩu đang dùng, coi như đã xác minh, không thu hồi phiên. Ghi rõ từng email, không
            // lọc theo tên miền, để tài khoản ngoài danh sách không được bỏ qua bước xác minh
            migrationBuilder.Sql("""
                UPDATE users
                SET self_managed = TRUE, email_verified_at = now()
                WHERE role_id = 5 AND login_identifier IN ('thu.ph@demo.nhatre.local');
                """);

            // Phụ huynh còn lại, kể cả tài khoản kiểm thử ngoài danh sách trên: hủy mật khẩu do Admin đặt và thu hồi
            // phiên (D48), chờ chủ tài khoản kích hoạt
            migrationBuilder.Sql("""
                UPDATE users
                SET self_managed = TRUE, credential_reference = NULL, token_version = token_version + 1
                WHERE role_id = 5 AND NOT self_managed;
                """);

            migrationBuilder.AddCheckConstraint(
                name: "CK_User_Credential",
                table: "users",
                sql: "CASE WHEN self_managed THEN (credential_reference IS NULL) = (email_verified_at IS NULL) ELSE credential_reference IS NOT NULL END");

            migrationBuilder.AddCheckConstraint(
                name: "CK_User_ParentSelfManaged",
                table: "users",
                sql: "role_id <> 5 OR self_managed");

            migrationBuilder.AddCheckConstraint(
                name: "CK_SecurityEvent_EventType",
                table: "security_events",
                sql: "event_type IN ('login_succeeded', 'login_failed', 'logout', 'role_changed', 'account_activation_changed', 'password_reset_by_admin', 'self_service_completed', 'invoice_marked_paid', 'guardian_link_changed')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Không khôi phục được mật khẩu đã hủy ở Up: tài khoản đang chờ kích hoạt nhận hash rỗng, không đăng nhập
            // được tới khi Admin đặt lại mật khẩu. Lệnh dừng lại nếu security_events đã có self_service_completed
            migrationBuilder.DropCheckConstraint(
                name: "CK_User_Credential",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "CK_User_ParentSelfManaged",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "CK_SecurityEvent_EventType",
                table: "security_events");

            migrationBuilder.DropColumn(
                name: "email_verified_at",
                table: "users");

            migrationBuilder.DropColumn(
                name: "otp_challenge",
                table: "users");

            migrationBuilder.DropColumn(
                name: "self_managed",
                table: "users");

            migrationBuilder.AlterColumn<string>(
                name: "credential_reference",
                table: "users",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_SecurityEvent_EventType",
                table: "security_events",
                sql: "event_type IN ('login_succeeded', 'login_failed', 'logout', 'role_changed', 'account_activation_changed', 'password_reset_by_admin', 'invoice_marked_paid', 'guardian_link_changed')");
        }
    }
}
