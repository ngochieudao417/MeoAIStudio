'use client';

import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import ServerBadge from './ServerBadge';
import { api, groupJobs, retryJob } from '@/lib/api';
import { usePoll } from '@/lib/hooks';

const STAGES = [
  { id: 'S1', name: 'Thu thập' }, { id: 'S2', name: 'Làm sạch' }, { id: 'S3', name: 'Dịch & lồng tiếng' },
  { id: 'S4', name: 'Sáng tạo AI' }, { id: 'S5', name: 'Dựng & xuất' },
];
const ICON = { done: 'check', running: 'loader', pending: 'circle', failed: 'alert' } as const;

export default function JobDetail({ id }: { id: string }) {
  const q = usePoll(api.queue, 3000);
  const lg = usePoll(api.log, 3000);
  const [note, setNote] = useState('');
  const live = !q.error && !!q.data;
  const job = q.data?.items ? groupJobs(q.data.items).find((j) => String(j.no) === id) : undefined;

  // S1 xong ngay khi video đã có trong hàng đợi; các bước sau suy ra từ trạng thái + % tiến độ.
  const doneUpTo = job ? (job.status === 'done' ? STAGES.length : Math.floor((job.pct / 100) * (STAGES.length - 1)) + 1) : 0;
  const stageState = (i: number): 'done' | 'running' | 'pending' | 'failed' => {
    if (job?.status === 'failed') { const at = Math.min(doneUpTo, STAGES.length - 1); return i < at ? 'done' : i === at ? 'failed' : 'pending'; }
    return i < doneUpTo ? 'done' : i === doneUpTo && job?.status === 'running' ? 'running' : 'pending';
  };

  async function cancel() {
    if (!job) return;
    const r = await api.queueCancel(job.raw.id ?? job.id).catch(() => null);
    setNote(r?.ok === false ? r.msg || 'Không dừng được job.' : 'Đã gửi lệnh dừng.');
    q.reload();
  }
  const out = typeof job?.raw.out === 'string' ? (job.raw.out as string) : '';
  async function reveal(p: string, ok: string) {
    if (!p) return setNote('Chưa có đường dẫn file.');
    const r = await api.revealFile(p).catch(() => null);
    setNote(r?.ok === false || !r ? r?.msg || 'Không mở được thư mục.' : ok);
  }
  const openOut = () => reveal(out, 'Đã mở thư mục chứa video thành phẩm.');
  const openSrc = () => reveal(job?.path || '', 'Đã mở thư mục chứa video gốc.');
  async function rerun() {
    if (!job?.path) return;
    const r = await retryJob(job).catch(() => null);
    setNote(r?.ok ? 'Đã chạy lại job này.' : r?.msg || 'Không chạy lại được.');
    q.reload();
  }

  return (
    <>
      <div className="app-h">
        <div>
          <h1>Job #{id}{job && job.tries > 1 ? <small className="jb-try"> · chạy lần {job.tries}</small> : null}</h1>
          <p><Icon name="video" /> {job ? job.name : live ? 'Không tìm thấy job này trong hàng đợi' : 'Dữ liệu minh hoạ'}</p>
        </div>
        <div className="jb-act">
          <ServerBadge />
          <button className="gbtn glass" onClick={cancel} disabled={!job || job.status !== 'running'}><Icon name="stop" /> Dừng</button>
          {out ? <Link className="gbtn glass" href="/app/duyet-video"><Icon name="check" /> Duyệt video</Link> : <button className="gbtn glass" onClick={openSrc} disabled={!job}><Icon name="folder" /> Mở thư mục</button>}
        </div>
      </div>
      {note && <p className="note" style={{ marginBottom: 10 }}>{note}</p>}

      <div className="jb-top">
        <div className="glass jb-stages">
          {STAGES.map((s, i) => {
            const st: 'done' | 'running' | 'pending' | 'failed' = job ? stageState(i) : (['done', 'done', 'running', 'pending', 'pending'] as const)[i];
            return (
              <div key={s.id} className={`stg ${st}`}>
                <Icon name={ICON[st]} className={st === 'running' ? 'spin' : ''} />
                <b>{s.id} {s.name}</b>
                <em>{st === 'running' && job ? `${Math.round(job.pct)}%` : st}</em>
                {st === 'running' && <span className="bar"><i style={job ? { width: `${job.pct}%` } : undefined} /></span>}
              </div>
            );
          })}
        </div>

        <div className="glass jb-prev edit">
          <b><Icon name="scissors" /> Chỉnh sửa video đã lấy</b>
          <p className="note" style={{ margin: '4px 0 12px' }}>Video đã có sẵn ngay sau bước S1 — bạn chỉnh được khi các bước sau vẫn đang chạy.</p>
          <div className="row">
            <button className="btn2" onClick={openSrc} disabled={!job}><Icon name="folder" /> Mở file gốc</button>
            <button className="btn2" onClick={rerun} disabled={!job}><Icon name="redo" /> Chạy lại từ đầu</button>
            <Link className="btn2" href="/app/thu-vien"><Icon name="film" /> Thư viện &amp; cắt quảng cáo</Link>
          </div>
        </div>
      </div>

      {job?.status === 'done' && out && (
        <div className="glass panel2 jb-result">
          <h3><Icon name="check" /> Video thành phẩm</h3>
          <video controls preload="metadata" src={`/backend/video?p=${encodeURIComponent(out)}`} />
          <div className="row" style={{ marginTop: 10 }}>
            <Link className="btn2 pri" href="/app/duyet-video"><Icon name="check" /> Duyệt &amp; tải về</Link>
            <small className="note" style={{ margin: 0 }}>{out.split(/[\\/]/).pop()}</small>
          </div>
        </div>
      )}

      <div className="glass logbox">
        {lg.data?.lines?.length ? lg.data.lines.slice(-14).join('\n') : lg.error ? 'Chưa kết nối server — chạy CHAY-APP.bat để xem nhật ký thật.' : 'Chưa có nhật ký.'}
      </div>

      {job?.status === 'failed' && (
        <div className="jb-err">
          <div><b><Icon name="alert" /> Job bị lỗi</b><p>Đầu ra các bước trước vẫn được giữ. Bạn có thể chạy lại.</p></div>
          <button type="button" onClick={rerun}><Icon name="redo" /> Chạy lại</button>
        </div>
      )}
    </>
  );
}
