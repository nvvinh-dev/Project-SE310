namespace NhaTre.Application.Interfaces;

// Khôi phục mật khẩu tra tài khoản và gửi thư ngoài đường trả phản hồi, để thời gian trả lời không cho biết email có tồn
// tại hay không (D54)
public interface IPasswordResetQueue
{
    // false khi hàng đợi đầy
    bool TryEnqueue(string normalizedEmail);
}
