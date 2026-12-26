namespace NhaTre.Application.Interfaces;

public interface IEmailSender
{
    // false khi chưa cấu hình SMTP hoặc gửi lỗi. Không ném lỗi SMTP ra ngoài và không ghi nội dung thư vào log
    Task<bool> SendAsync(string toEmail, string subject, string body);
}
