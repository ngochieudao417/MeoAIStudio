import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import StatCards from '@/components/app/StatCards';
import JobList from '@/components/app/JobList';
import ServerBadge from '@/components/app/ServerBadge';
import './page.css';
import './flow.css';

const STEPS = [
  { n: 1, t: 'Kết nối', d: 'Đăng nhập Douyin, Bilibili để tải được video, thêm AI key để bản dịch tự nhiên hơn.', href: '/app/cai-dat', cta: 'Mở Cài đặt' },
  { n: 2, t: 'Dán link', d: 'Mỗi link là một video. App tự tải về, nghe lời thoại và dịch sang tiếng Việt.', href: '/app/jobs', cta: 'Dán link' },
  { n: 3, t: 'Duyệt phụ đề', d: 'Nghe lại từng câu, sửa chỗ chưa ổn rồi xuất video.', href: '/app/jobs', cta: 'Xem video đang làm' },
  { n: 4, t: 'Đăng', d: 'Sửa tiêu đề một lần, đăng lên YouTube, Facebook Page và TikTok.', href: '/app/jobs', cta: 'Chọn video để đăng' },
];

export default function AppHome() {
  return (
    <AppShell active="home">
      <div className="app-h">
        <div><h1>Tổng quan</h1><p>Tình hình hôm nay và hướng dẫn nhanh.</p></div>
        <ServerBadge />
      </div>
      <StatCards />

      <h2 className="rj">Cách làm</h2>
      <div className="guide">
        {STEPS.map((s) => (
          <Link key={s.n} href={s.href} className="guide-step glass">
            <span className="guide-n">{s.n}</span>
            <b>{s.t}</b>
            <p>{s.d}</p>
            <small>{s.cta} →</small>
          </Link>
        ))}
      </div>

      <h2 className="rj">Video gần đây</h2>
      <JobList limit={8} trong="Chưa có video nào. Vào Tạo video để dán link đầu tiên." />
    </AppShell>
  );
}
