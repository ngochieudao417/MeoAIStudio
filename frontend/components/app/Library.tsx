'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import ConfirmDialog from './ConfirmDialog';
import { api, type FileItem } from '@/lib/api';
import { guiSangLuong } from '@/lib/luong';
import { usePoll } from '@/lib/hooks';

type VFile = FileItem & { date?: string; mtime?: number };

const dmy = (iso?: string) => {
  const p = (iso || '').split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso || '';
};
const baseOf = (name: string) => name.replace(/\.[^.]+$/, '');
const isOutput = (n: string) => /_xuly\.|_phude\.|_longtieng\.|_bandung\./i.test(n);
const isClip = (n: string) => /_cảnh\d+\./i.test(n);

export default function Library() {
  const router = useRouter();
  const { data, error, loading, reload } = usePoll(api.files, 15000);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const [folder, setFolder] = useState('');
  const [playing, setPlaying] = useState<string | null>(null);
  const [del, setDel] = useState<VFile[] | null>(null);
  const [delBusy, setDelBusy] = useState(false);

  const all = (data?.files || []) as VFile[];
  const files = useMemo(() => all.filter((f) => !isOutput(f.name || '') && !isClip(f.name || '')), [all]);
  // video gốc đã có clip băm nhỏ <tên>_cảnhNN.* thì coi là "đã băm nhỏ"
  const clipBases = useMemo(() => new Set(all.filter((f) => isClip(f.name || '')).map((f) => baseOf(f.name).replace(/_cảnh\d+$/i, ''))), [all]);

  const say = (m: string, e = false) => { setMsg(m); setErr(e); };
  const toggle = (p: string) => setSel((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });
  const src = (f: VFile) => `/backend/video?p=${encodeURIComponent(f.p)}&v=${Math.round(f.mtime || 0)}`;

  function render(paths: string[]) {
    if (!paths.length) return say('Chọn ít nhất một video.', true);
    guiSangLuong(paths); setSel(new Set());
    router.push('/app/jobs');
  }
  async function doDelete() {
    if (!del) return;
    setDelBusy(true);
    let ok = 0;
    let lastMsg = '';
    for (const f of del) {
      try {
        const r = await api.fileDel(f.p);
        if (r.ok) ok++; else lastMsg = r.msg || '';
      } catch { lastMsg = 'Không kết nối được server.'; }
    }
    setDelBusy(false);
    const failed = del.length - ok;
    setSel((s) => { const n = new Set(s); del.forEach((f) => n.delete(f.p)); return n; });
    setDel(null);
    say(failed ? `Đã xóa ${ok}/${del.length} video. ${lastMsg || 'Một số video không xóa được.'}` : `Đã xóa ${ok} video.`, failed > 0);
    reload();
  }
  async function cutAds() {
    if (!sel.size) return say('Chọn video cần cắt quảng cáo.', true);
    say('Đang dò quảng cáo…');
    const r = await api.adsDetect({ paths: [...sel], path: [...sel][0] }).catch(() => null);
    say(r ? 'Đã dò xong — kết quả: ' + JSON.stringify(r).slice(0, 160) : 'Không dò được (kiểm tra server).', !r);
  }
  async function addLocal() {
    const r = await api.addLocal().catch(() => null);
    say(r?.videos?.length ? `Đã chọn ${r.videos.length} video từ máy.` : r?.msg || 'Không chọn video nào.', !r?.videos?.length);
    if (r?.videos?.length) setSel((s) => new Set([...s, ...r.videos!.map((v) => v.p)]));
  }
  async function scan() {
    if (!folder.trim()) return say('Nhập đường dẫn thư mục.', true);
    const r = await api.scanFolder(folder.trim()).catch(() => null);
    say(r?.videos ? `Tìm thấy ${r.videos.length} video.` : 'Không quét được thư mục.', !r?.videos);
    if (r?.videos?.length) setSel((s) => new Set([...s, ...r.videos!.map((v) => v.p)]));
  }

  return (
    <>
      <div className="glass panel2">
        <div className="row">
          <button className="btn2" onClick={addLocal}><Icon name="film" /> Thêm video từ máy</button>
          <input className="field" placeholder="Hoặc quét một thư mục: D:\Videos" value={folder} onChange={(e) => setFolder(e.target.value)} />
          <button className="btn2" onClick={scan}><Icon name="search" /> Quét</button>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn2 pri" onClick={() => render([...sel])} disabled={!sel.size}><Icon name="play" /> Xử lý {sel.size ? `(${sel.size})` : 'đã chọn'}</button>
          <button className="btn2 danger" onClick={() => setDel(files.filter((f) => sel.has(f.p)))} disabled={!sel.size}><Icon name="trash" /> Xóa đã chọn</button>
          <button className="btn2" onClick={cutAds} disabled={!sel.size}><Icon name="scissors" /> Dò quảng cáo</button>
          <button className="btn2" onClick={reload}><Icon name="redo" /> Làm mới</button>
        </div>
        {msg && <p className={`note ${err ? 'err' : 'ok'}`}>{msg}</p>}
      </div>

      {loading && <div className="empty"><Icon name="loader" className="spin" /> Đang tải…</div>}
      {error && !loading && <div className="empty">Chưa kết nối server — bật CHAY-APP.bat để xem video đã tải.</div>}
      {!error && !loading && !files.length && <div className="empty">Chưa có video. Hãy thu thập ở trang Tổng quan.</div>}
      {files.length > 0 && <p className="lib-count">Hiển thị 1–{files.length} trong {files.length} video</p>}

      <div className="vgrid">
        {files.map((f) => {
          const bam = clipBases.has(baseOf(f.name));
          const on = sel.has(f.p);
          return (
            <article key={f.p} className={`vcard glass${on ? ' picked' : ''}`}>
              <div className="vthumb">
                <video
                  src={`${src(f)}#t=0.1`}
                  preload="metadata"
                  muted
                  playsInline
                  controls={playing === f.p}
                  onClick={(e) => {
                    const v = e.currentTarget;
                    if (playing !== f.p) { setPlaying(f.p); v.play().catch(() => {}); }
                  }}
                  onEnded={() => setPlaying(null)}
                />
                <label className="vsel" onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" checked={on} onChange={() => toggle(f.p)} aria-label="Chọn video" />
                  <span />
                </label>
                <button type="button" className="vdel" title="Xóa video này" aria-label="Xóa video" onClick={(e) => { e.stopPropagation(); setDel([f]); }}><Icon name="trash" /></button>
                {playing !== f.p && <span className="vplay"><Icon name="play" /></span>}
              </div>
              <div className="vmeta">
                <div className="vtitle">
                  <b title={f.name}>{baseOf(f.name)}</b>
                  <Link className="vfolder" title="Mở trong trình dựng phim" aria-label="Dựng phim" href={`/app/dung-phim?p=${encodeURIComponent(f.p)}`}><Icon name="scissors" /></Link>
                  <button type="button" className="vfolder" title="Mở thư mục chứa video" onClick={() => api.openFolder(f.p)}><Icon name="folder" /></button>
                </div>
                <small>{f.mb} MB · {dmy(f.date)}</small>
                {(f.nen_tang || f.nen_tang_ma) && (
                  <span className="vtag"><PlatLogo ma={f.nen_tang_ma || ''} size={16} /> {f.nen_tang}</span>
                )}
                <div className="vfoot">
                  <span className={`vstate${bam ? ' ok' : ''}`}><i /> {bam ? 'Đã băm nhỏ' : 'Chưa băm nhỏ'}</span>
                  <button type="button" className="vrender" onClick={() => render([f.p])}><Icon name="play" /> Xử lý</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <ConfirmDialog
        open={!!del}
        danger
        busy={delBusy}
        confirmText="Xóa"
        message={del && del.length === 1
          ? <>Xóa video này? <b>{baseOf(del[0].name)}</b> (xóa hẳn khỏi ổ, không khôi phục được)</>
          : <>Xóa {del?.length} video đã chọn? (xóa hẳn khỏi ổ, không khôi phục được)</>}
        onConfirm={doDelete}
        onCancel={() => !delBusy && setDel(null)}
      />
    </>
  );
}
