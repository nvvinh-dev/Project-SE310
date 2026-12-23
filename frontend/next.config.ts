import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Ngoại lệ duy nhất của D11, D17: ảnh mã QR chuyển khoản tải từ img.vietqr.io theo qrImageUrl do
    // backend dựng (D21 mục 1, SCR-PAR-06). Chỉ cho đúng host và đường dẫn ảnh, không mở host khác
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.vietqr.io",
        port: "",
        pathname: "/image/**",
      },
    ],
  },
};

export default nextConfig;
