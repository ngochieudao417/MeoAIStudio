/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Next 16 chặn tài nguyên dev (JS/HMR) khi mở trang bằng origin khác "localhost",
  // khiến trang không hydrate: canvas đứng yên, chữ cuộn không hiện. Cho phép các origin phổ biến.
  // Chuyển tiếp /backend/* tới server Mèo AI Studio (local_server.py) để tránh CORS / mixed-content khi trang chạy https.
  async rewrites() {
    const target = process.env.BACKEND_URL || 'http://127.0.0.1:8770';
    return [
      { source: '/backend/:path*', destination: `${target}/:path*` },
      // Trình dựng phim (opencut/) là bản build tĩnh nằm trong public/opencut.
      { source: '/opencut/:trang(projects|editor|nhap)', destination: '/opencut/:trang.html' },
    ];
  },
  // Mặc định Next cắt sau 30 giây; ghép bản dựng lớn hoặc cắt quảng cáo có thể lâu hơn.
  experimental: { proxyTimeout: 600_000 },
  allowedDevOrigins: ['127.0.0.1', '[::1]', '192.168.*.*', '10.*.*.*'],
};

export default nextConfig;
