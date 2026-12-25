'use client';

import Icon, { type IconName } from '@/components/Icon/Icon';
import { api } from '@/lib/api';
import { usePoll } from '@/lib/hooks';

export default function StatCards() {
  const st = usePoll(api.stats, 5000);
  const lg = usePoll(api.log, 5000);
  const s = st.data;
  const off = !!st.error || !s;
  const v = (n?: number | string) => (off ? '—' : String(n ?? 0));
  const d = s?.delta_hom_nay ?? 0;

  const cards: { icon: IconName; tone: string; label: string; val: string; sub: React.ReactNode; small?: boolean }[] = [
    { icon: 'video', tone: 'rose', label: 'Video hôm nay', val: v(s?.hom_nay),
      sub: off ? '—' : <span className={d >= 0 ? 'up' : 'dn'}>{d >= 0 ? `↑ +${d}` : `↓ ${d}`} so với hôm qua</span> },
    { icon: 'download', tone: 'sky', label: 'Đang tải', val: v(s?.dang_tai), sub: 'trong hàng đợi' },
    { icon: 'check', tone: 'green', label: 'Đã hoàn thành', val: v(s?.da_render), sub: 'đã xử lý xong' },
    { icon: 'alert', tone: 'amber', label: 'Lỗi', val: v(s?.loi), sub: 'hàng đợi render' },
    { icon: 'clock', tone: 'violet', label: 'Thời gian chạy', val: off ? '—' : s?.uptime || '—', small: true,
      sub: <span className={lg.data?.running ? 'run' : 'ready'}>● {off ? 'Chưa kết nối' : lg.data?.running ? 'Đang chạy…' : 'Sẵn sàng'}</span> },
  ];

  return (
    <div className="stats" aria-label="Thống kê nhanh">
      {cards.map((c) => (
        <div key={c.label} className="stat glass">
          <span className={`stat-ic ${c.tone}`}><Icon name={c.icon} /></span>
          <small>{c.label}</small>
          <b className={c.small ? 'sm' : ''}>{c.val}</b>
          <em>{c.sub}</em>
        </div>
      ))}
    </div>
  );
}
