'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon/Icon';
import ConfirmDialog from './ConfirmDialog';
import SubtitleStep from './SubtitleStep';
import PublishStep from './PublishStep';
import { api, NEN_TANG } from '@/lib/api';
import { usePoll } from '@/lib/hooks';
import { CAC_BUOC, loiCua, luong, trangThaiBuoc, type Job } from '@/lib/luong';

const ICON = { xong: 'check', chay: 'loader', cho_ban: 'user', loi: 'alert', chua: 'circle' } as const;
const DOC = { xong: 'đã xong', chay: 'đang chạy', cho_ban: 'cần bạn', loi: 'bị lỗi', chua: 'chưa tới' } as const;

export default function JobDetail({ id }: { id: number }) {
  const router = useRouter();
  const { data, error, loading, reload } = usePoll(luong.ds, 2000);
  const [msg, setMsg] = useState('');
  const [hoi, setHoi] = useState(false);
  const job = data?.find((j) => j.id === id);

  if (!job) {
    return (
      <div className="glass panel2"><div className="empty">
        {loading ? 'Đang tải…' : error ? 'Chưa kết nối server. Chạy CHAY-APP.bat rồi mở lại trang này.'
          : <>Không tìm thấy video này. <Link href="/app/jobs" className="lg-text">Về danh sách</Link></>}
      </div></div>
    );
  }
  const lam = (viec: Promise<unknown>) => viec.then(() => { setMsg(''); reload(); }).catch((e) => setMsg(loiCua(e)));
  const chay = job.tt === 'cho' || job.tt === 'chay';

  return (
    <>
      <div className="app-h">
        <div className="lg-title">
          <Link href="/app/jobs" className="lg-text"><Icon name="chevleft" /> Tất cả video</Link>
          <h1>{job.ten}</h1>
        </div>
        <button type="button" className="btn2 danger" onClick={() => setHoi(true)}><Icon name={chay ? 'stop' : 'trash'} /> {chay ? 'Dừng và bỏ job' : 'Bỏ job'}</button>
      </div>

      <ol className="glass lg-steps" aria-label="Tiến độ">
        {trangThaiBuoc(job).map((t, i) => (
          <li key={CAC_BUOC[i].ma} className={t} aria-current={CAC_BUOC[i].ma === job.buoc ? 'step' : undefined}>
            <span><Icon name={ICON[t]} className={t === 'chay' ? 'spin' : ''} /></span>
            <b>{CAC_BUOC[i].ten}</b><em className="lg-sr">{DOC[t]}</em>
          </li>
        ))}
      </ol>

      {msg && <p className="note err" role="alert">{msg}</p>}
      {job.canh_bao && <p className="hint">{job.canh_bao}</p>}
      {chay && <DangChay job={job} />}
      {job.tt === 'loi' && (
        <div className="jb-err">
          <div><b><Icon name="alert" /> {CAC_BUOC.find((b) => b.ma === job.buoc)?.ten} bị lỗi</b><p>{job.msg}</p></div>
          <div className="row">
            {job.can_dang_nhap && (
              <button type="button" className="btn2" onClick={() => lam(api.openLogin([job.can_dang_nhap]))}>
                <Icon name="user" /> Đăng nhập {NEN_TANG.find((n) => n.ma === job.can_dang_nhap)?.ten}
              </button>
            )}
            <button type="button" className="btn2 pri" onClick={() => lam(luong.chayLai(id))}><Icon name="redo" /> Chạy lại</button>
          </div>
        </div>
      )}
      {job.tt === 'loi' && <div className="note"><NhatKy /></div>}
      {job.buoc === 'dich' && job.tt === 'cho_ban' && (
        <>
          {/AI/.test(job.msg) && (
            <p className="hint">{job.msg} {/Chưa có AI key/.test(job.msg) && <Link href="/app/cai-dat#ai-key" className="lg-text">Thêm AI key</Link>}</p>
          )}
          <SubtitleStep job={job} onDone={reload} />
        </>
      )}
      {job.buoc === 'dang' && <PublishStep job={job} reload={reload} />}

      <ConfirmDialog open={hoi} danger confirmText="Bỏ job" title="Bỏ job này?"
        message={<>Job <b>{job.ten}</b> sẽ {chay ? 'dừng lại và ' : ''}biến khỏi danh sách. File video đã tải và đã xuất vẫn còn trong thư mục.</>}
        onCancel={() => setHoi(false)}
        onConfirm={() => luong.xoa(id).then(() => router.push('/app/jobs')).catch((e) => { setHoi(false); setMsg(loiCua(e)); })} />
    </>
  );
}

function NhatKy() {
  const lg = usePoll(api.log, 3000);
  const [mo, setMo] = useState(false);
  return (
    <>
      <button type="button" className="lg-text" aria-expanded={mo} onClick={() => setMo((v) => !v)}>{mo ? 'Ẩn nhật ký' : 'Xem nhật ký'}</button>
      {mo && <div className="logbox glass">{lg.data?.lines?.slice(-40).join('\n') || 'Chưa có nhật ký.'}</div>}
    </>
  );
}

function DangChay({ job }: { job: Job }) {
  return (
    <section className="glass panel2">
      <div className="lg-run"><b>{job.msg}</b><span>{job.pct > 0 ? `${job.pct}%` : ''}</span></div>
      <span className="lg-bar"><i style={{ width: `${Math.max(job.pct, 2)}%` }} /></span>
      <p className="note">Bạn có thể đóng trang này, job vẫn chạy tiếp.</p>
      <NhatKy />
    </section>
  );
}
