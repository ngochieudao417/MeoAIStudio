import type { IconName } from '@/components/Icon/Icon';

export const NAV_LINKS = [
  { label: 'Trang chủ', href: '/' },
  { label: 'Tính năng', href: '/#tinh-nang' },
  { label: 'Quy trình', href: '/#quy-trinh' },
];

export const STAGES: { id: string; title: string; text: string; icon: IconName; soon?: boolean }[] = [
  { id: 'S1', title: 'Thu thập', text: 'Theo link, từ khóa hoặc cả kênh. Theo dõi kênh và tự tải video mới.', icon: 'download' },
  { id: 'S2', title: 'Làm sạch', text: 'Cắt quảng cáo giữa video, xóa watermark, xóa chữ cứng, tách nhạc nền.', icon: 'scissors' },
  { id: 'S3', title: 'Dịch & lồng tiếng', text: 'Nhận dạng lời nói, dịch bằng AI của bạn, giọng đọc nhiều ngôn ngữ.', icon: 'languages' },
  { id: 'S4', title: 'Sáng tạo AI', text: 'Tiêu đề, caption và thumbnail viết sẵn cho từng video.', icon: 'sparkles' },
  { id: 'S5', title: 'Dựng & xuất', text: 'Phụ đề, intro/outro, dấu thương hiệu, render bằng GPU.', icon: 'clapper' },
  { id: 'S6', title: 'Đăng bài', text: 'Tạo ở đây, đăng ở mọi nơi. Nhập email để được báo khi có.', icon: 'send', soon: true },
];

export const FEATURES: { icon: IconName; title: string; bullets: string[]; mock: 'collect' | 'clean' | 'dub' | 'ai' }[] = [
  { icon: 'download', title: 'Thu thập từ mọi nền tảng', bullets: ['Theo link, từ khóa hoặc cả kênh', 'Theo dõi kênh, tự tải video mới', 'Lọc video hot theo lượt like'], mock: 'collect' },
  { icon: 'scissors', title: 'Làm sạch bằng vài công tắc', bullets: ['Cắt quảng cáo chèn giữa video', 'Xóa watermark và chữ cứng', 'Tách nhạc nền khỏi giọng nói'], mock: 'clean' },
  { icon: 'languages', title: 'Dịch và lồng tiếng', bullets: ['Nhận dạng lời nói, dịch bằng AI của bạn', 'Nhiều giọng, nhiều ngôn ngữ, nghe thử', 'Phụ đề tự khớp thời gian'], mock: 'dub' },
  { icon: 'sparkles', title: 'Sáng tạo AI và dựng nhanh', bullets: ['Tiêu đề, caption, thumbnail viết sẵn', 'Ghép intro/outro, dấu thương hiệu', 'Render nhanh bằng GPU'], mock: 'ai' },
];

export const JOBS = [
  { id: '20261022-001', source: 'Douyin', stage: 'S5/S6', time: '09:12', status: 'done' as const },
  { id: '20261022-002', source: 'Bilibili', stage: 'S3 · 40%', time: '09:30', status: 'running' as const },
  { id: '20261021-007', source: 'Kênh Xiaohongshu', stage: 'S2', time: 'Hôm qua', status: 'failed' as const },
  { id: '20261021-005', source: 'YouTube', stage: 'S5/S6', time: 'Hôm qua', status: 'done' as const },
];

export type JobStatus = (typeof JOBS)[number]['status'];
