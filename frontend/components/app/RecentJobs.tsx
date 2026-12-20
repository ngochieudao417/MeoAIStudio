'use client';

import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import { api, groupJobs } from '@/lib/api';
import { usePoll } from '@/lib/hooks';
import { JOBS } from '@/lib/content';

const ICON = { done: 'check', running: 'loader', failed: 'alert', pending: 'circle' } as const;
const LABEL = { done: 'xong', running: 'đang chạy', failed: 'lỗi', pending: 'chờ' } as const;

export default function RecentJobs({ limit }: { limit?: number }) {
  const { data, error, loading } = usePoll(api.queue, 4000);
  const live = !error && !!data;
  const items = data?.items ? groupJobs(data.items) : [];
  const shown = limit ? items.slice(0, limit) : items;

  return (
    <div className="jt glass">
      <div className="jt-r head"><span>Tên / nguồn</span><span>Tiến độ</span><span>Mã</span><span>Trạng thái</span></div>
      {loading && <div className="empty"><Icon name="loader" className="spin" /> Đang tải…</div>}
      {live && !shown.length && !loading && <div className="empty">Hàng đợi đang trống. Lấy video ở Thu thập rồi bấm RENDER trong Thư viện.</div>}
      {live && shown.map((j) => (
        <Link key={j.id} href={`/app/jobs/${j.no}`} className="jt-r">
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.name}</span>
          <span>{j.status === 'running' ? `${Math.round(j.pct)}%` : j.status === 'done' ? '100%' : '—'}</span>
          <span>#{j.no}{j.tries > 1 ? ` · chạy lần ${j.tries}` : ''}</span>
          <span className={`badge ${j.status}`}><Icon name={ICON[j.status]} className={j.status === 'running' ? 'spin' : ''} /> {LABEL[j.status]}</span>
        </Link>
      ))}
      {!live && !loading && JOBS.map((j) => (
        <Link key={j.id} href={`/app/jobs/${j.id}`} className="jt-r">
          <span>{j.id} · {j.source}</span><span>{j.stage}</span><span>{j.time}</span>
          <span className={`badge ${j.status}`}><Icon name={ICON[j.status]} /> {j.status}</span>
        </Link>
      ))}
    </div>
  );
}
