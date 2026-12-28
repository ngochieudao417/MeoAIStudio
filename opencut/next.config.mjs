/** @type {import('next').NextConfig} */
const nextConfig = {
	reactStrictMode: true,
	// Trình dựng chạy hoàn toàn trong trình duyệt nên build ra file tĩnh, giao diện chính phục vụ ở /opencut.
	output: "export",
	basePath: "/opencut",
	images: { unoptimized: true },
	turbopack: { root: import.meta.dirname },
};

export default nextConfig;
