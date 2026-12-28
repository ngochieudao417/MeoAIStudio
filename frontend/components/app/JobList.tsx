'use client';

import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import { usePoll } from '@/lib/hooks';
import { CAC_BUOC, luong, NEN_DANG, NHAN, trangThaiBuoc, type Job } from '@/lib/luong';

/** Thanh tiến độ thu nhỏ: 5 vạch ứng với 5 bước. */
function NamVach({ job }: { job: Job }) {
  const tt = trangThaiBuoc(job);
  return (
    <span className="lg-mini" aria-hidden="true">
      {tt.map((t, i) => <i key={CAC_BUOC[i].ma} className={t} />)}
    </span>
  );
}

export default function JobList({ limit, trong }: { limit?: number; trong: string }) {
  const { data, error, loading } = usePoll(luong.ds, 3000);
  if (loading) return <div className="jt glass"><div className="empty"><Icon name="loader" className="spin" /> Đang tải…</div></div>;
  if (error || !data) return <div className="jt glass"><div className="empty">Chưa kết nối server. Chạy CHAY-APP.bat rồi mở lại trang này.</div></div>;
  // Job đang chờ người dùng lên đầu, còn lại giữ thứ tự mới nhất trước.
  const xep = [...data].sort((a, b) => Number(b.tt === 'cho_ban') - Number(a.tt === 'cho_ban')).slice(0, limit);
  if (!xep.length) return <div className="jt glass"><div className="empty">{trong}</div></div>;
  return (
    <div className="jt glass">
      {xep.map((j) => (
        <Link key={j.id} href={`/app/jobs/${j.id}`} className="lg-row">
          <PlatLogo ma={j.nen || 'file'} size={32} />
          <span className="lg-name"><b>{j.ten}</b><small className={j.tt === 'loi' ? 'lg-bad' : ''}>{j.msg}</small></span>
          <span className="lg-prog"><NamVach job={j} />
            <small>{CAC_BUOC.find((b) => b.ma === j.buoc)?.ten}{j.tt === 'chay' && j.pct > 0 ? ` ${j.pct}%` : ''}</small></span>
          <span className="lg-dest">
            {NEN_DANG.filter((n) => j.dich_den.includes(n.ma)).map((n) => (
              <span key={n.ma} className={j.dang[n.ma]?.tt === 'xong' ? 'on' : ''} title={`${n.ten}: ${j.dang[n.ma]?.tt === 'xong' ? 'đã đăng' : 'chưa đăng'}`}>
                <PlatLogo ma={n.ma} size={20} />
              </span>
            ))}
          </span>
          <span className={`badge ${NHAN[j.tt].lop}`}>{NHAN[j.tt].chu}</span>
        </Link>
      ))}
    </div>
  );
}
