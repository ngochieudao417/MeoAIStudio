'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import ConfirmDialog from './ConfirmDialog';
import ReviewEditor from './ReviewEditor';
import { api, groupJobs } from '@/lib/api';
import { usePoll } from '@/lib/hooks';
import { luong } from '@/lib/luong';

const KEY = 'clipsyncai_downloaded';
const baseName = (p: string) => p.split(/[\\/]/).pop() || p;
const loadSet = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } };

type Item = { dung: string; nhan: string; nguon: string; out: string; bo: () => Promise<unknown> };

export default function Review() {
  const q = usePoll(api.queue, 4000);
  const l = usePoll(luong.ds, 4000);
  const [tab, setTab] = useState<'wait' | 'done'>('wait');
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [del, setDel] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);

  useEffect(() => setSaved(loadSet()), []);
  useEffect(() => {
    if (!editing) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setEditing(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [editing]);
  const persist = (s: Set<string>) => { setSaved(s); try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* bỏ qua */ } };

  const items: Item[] = useMemo(() => {
    if (!q.data?.items || !l.data) return [];
    // Job của luồng mới biết đúng file vừa xuất; `out` của hàng đợi trỏ bản cũ khi render lại cùng video.
    const moi: Item[] = l.data.filter((j) => j.out && j.out !== j.nguon)
      .map((j) => ({ dung: `job=${j.id}`, nhan: j.ten, nguon: j.nguon, out: j.out, bo: () => luong.xoa(j.id) }));
    const cua = new Set(l.data.map((j) => j.queue_id));
    const daCo = new Set(moi.map((i) => i.out));
    const cu: Item[] = groupJobs(q.data.items)
      .filter((j) => j.status === 'done' && typeof j.raw.out === 'string' && j.raw.out && !cua.has(Number(j.raw.id)) && !daCo.has(j.raw.out as string))
      .map((j) => ({ dung: `p=${encodeURIComponent(j.raw.out as string)}`, nhan: `Job #${j.no}`, nguon: j.path, out: j.raw.out as string, bo: () => api.queueCancel(j.raw.id as string | number) }));
    return [...moi, ...cu];
  }, [q.data, l.data]);

  const wait = items.filter((i) => !saved.has(i.out));
  const done = items.filter((i) => saved.has(i.out));
  const shown = tab === 'wait' ? wait : done;
  const src = (o: string) => `/backend/video?p=${encodeURIComponent(o)}`;

  function download(it: Item) {
    const a = document.createElement('a');
    a.href = src(it.out);
    a.download = baseName(it.out);
    document.body.appendChild(a); a.click(); a.remove();
    persist(new Set([...saved, it.out]));
    setErr(false); setMsg(`Đã tải "${baseName(it.out)}" về máy. Bản tạm vẫn nằm trong thư mục thành phẩm — vào tab "Đã tải" để xóa cho đỡ tốn dung lượng.`);
  }

  async function remove() {
    if (!del) return;
    setBusy(true);
    try {
      const r = await api.fileDel(del.out);
      if (r.ok === false) { setErr(true); setMsg(r.msg || 'Không xóa được video.'); }
      else {
        await del.bo().catch(() => null);
        const s = new Set(saved); s.delete(del.out); persist(s);
        setErr(false); setMsg('Đã xóa video, dung lượng đã được giải phóng.');
      }
    } catch { setErr(true); setMsg('Không kết nối được server.'); }
    setBusy(false); setDel(null); q.reload(); l.reload();
  }

  return (
    <>
      <div className="cj-modes" role="tablist" style={{ marginBottom: 14 }}>
        <button role="tab" aria-selected={tab === 'wait'} className={tab === 'wait' ? 'on' : ''} onClick={() => setTab('wait')}>
          <Icon name="clock" /> Chờ duyệt ({wait.length})
        </button>
        <button role="tab" aria-selected={tab === 'done'} className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>
          <Icon name="check" /> Đã tải ({done.length})
        </button>
      </div>

      {msg && <p className={`note ${err ? 'err' : 'ok'}`} style={{ marginBottom: 12 }}>{msg}</p>}
      {q.loading && <div className="empty"><Icon name="loader" className="spin" /> Đang tải…</div>}
      {q.error && !q.loading && <div className="empty">Chưa kết nối server — bật CHAY-APP.bat để xem video chờ duyệt.</div>}
      {!q.error && !q.loading && !shown.length && (
        <div className="empty">{tab === 'wait' ? 'Chưa có video nào chờ duyệt. Khi job render xong, video sẽ hiện ở đây để bạn xem lại.' : 'Chưa có video nào đã tải.'}</div>
      )}

      <div className="rvgrid">
        {shown.map((it) => (
          <article key={it.out} className="rvcard glass">
            <video src={src(it.out)} controls preload="metadata" playsInline />
            <div className="rvmeta">
              <b title={baseName(it.out)}>{baseName(it.out).replace(/\.[^.]+$/, '')}</b>
              <small>{it.nhan}</small>
              <div className="rvact">
                {tab === 'wait' ? (
                  <>
                    <button type="button" className="btn2 pri" onClick={() => download(it)}><Icon name="download" /> Tải về</button>
                    <button type="button" className="btn2" onClick={() => setEditing(it)}><Icon name="eraser" /> Chỉnh sửa</button>
                    <Link className="btn2" href={`/app/dung-phim?${it.dung}`}><Icon name="scissors" /> Dựng phim</Link>
                    <button type="button" className="btn2 danger" onClick={() => setDel(it)}><Icon name="trash" /> Không đạt</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn2" onClick={() => download(it)}><Icon name="download" /> Tải lại</button>
                    <button type="button" className="btn2 danger" onClick={() => setDel(it)}><Icon name="trash" /> Xóa bản tạm</button>
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {editing && (
        <div className="cd-back" onMouseDown={() => setEditing(null)} role="presentation">
          <div className="cd-box glass rved-box" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
            <div className="rved-head">
              <h3>Chỉnh sửa video</h3>
              <button type="button" className="btn2" onClick={() => setEditing(null)} aria-label="Đóng"><Icon name="close" /></button>
            </div>
            <small className="rved-name">{baseName(editing.out)}</small>
            <ReviewEditor out={editing.out} source={editing.nguon} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!del}
        danger
        busy={busy}
        confirmText="Xóa"
        message={del && (tab === 'wait'
          ? <>Video này chưa đạt? Xóa <b>{baseName(del.out)}</b> khỏi máy để đỡ tốn dung lượng (không khôi phục được).</>
          : <>Xóa bản tạm <b>{baseName(del.out)}</b>? Bản bạn đã tải về vẫn còn, bản trong thư mục thành phẩm sẽ bị xóa.</>)}
        onConfirm={remove}
        onCancel={() => !busy && setDel(null)}
      />
    </>
  );
}
