import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import StatCards from '@/components/app/StatCards';
import RecentJobs from '@/components/app/RecentJobs';
import ServerBadge from '@/components/app/ServerBadge';
import './page.css';

const STEPS = [
  { n: 1, t: 'Đăng nhập', d: 'Đăng nhập Douyin, Bilibili... một lần trong Cài đặt để lấy được video.', href: '/app/cai-dat', cta: 'Mở Cài đặt' },
  { n: 2, t: 'Xử lý', d: 'Lấy video theo link, từ khóa, kênh; chọn Tự động hoặc Bán tự động rồi bấm Bắt đầu.', href: '/app/jobs', cta: 'Mở Xử lý' },
  { n: 3, t: 'Thư viện', d: 'Mọi video đã lấy được lưu ở đây, có thể đưa sang Xử lý lại bất cứ lúc nào.', href: '/app/thu-vien', cta: 'Mở Thư viện' },
  { n: 4, t: 'Duyệt video', d: 'Xem lại thành phẩm, chỉnh sửa nếu cần, hài lòng thì bấm Tải về.', href: '/app/duyet-video', cta: 'Duyệt video' },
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

      <h2 className="rj">Job gần đây</h2>
      <RecentJobs limit={8} />
    </AppShell>
  );
}
