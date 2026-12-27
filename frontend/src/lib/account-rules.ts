// Chỉ cắt khoảng trắng ở email. Khoảng trắng trong mật khẩu là một phần của mật khẩu.
export const emailRules = {
  validate: {
    notEmpty: (value: string) => value.trim().length > 0 || "Email không được để trống.",
    format: (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || "Email không đúng định dạng.",
    maxLength: (value: string) => value.trim().length <= 254 || "Email không được dài quá 254 ký tự.",
  },
};

export const passwordRules = {
  validate: {
    notEmpty: (value: string) => value.length > 0 || "Mật khẩu không được để trống.",
    length: (value: string) => (value.length >= 8 && value.length <= 128) || "Mật khẩu phải từ 8 đến 128 ký tự.",
  },
};

export const otpRules = {
  validate: (value: string) => /^[0-9]{6}$/.test(value) || "Mã OTP phải gồm 6 chữ số.",
};
