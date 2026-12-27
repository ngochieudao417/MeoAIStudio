'use client';

import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import { api } from '@/lib/api';
import { usePoll } from '@/lib/hooks';
import { loiCua, luong, NEN_DANG, videoSrc, type Job, type Nen, type TaiKhoan } from '@/lib/luong';

const RIENG_TU_YT = [['private', 'Riêng tư'], ['unlisted', 'Không công khai (ai có link)'], ['public', 'Công khai']] as const;
const RIENG_TU_TT = [
  ['SELF_ONLY', 'Chỉ mình tôi'], ['MUTUAL_FOLLOW_FRIENDS', 'Bạn bè'], ['FOLLOWER_OF_CREATOR', 'Người theo dõi'], ['PUBLIC_TO_EVERYONE', 'Mọi người'],
] as const;

/** Bước cuối: xem lại video, sửa tiêu đề và mô tả một lần, rồi đăng từng nền tảng. */
export default function PublishStep({ job, reload }: { job: Job; reload: () => void }) {
  // null = chưa sửa gì, đi theo gợi ý của server (tiêu đề dịch tự động tới sau vài giây).
  const [tieuDe, setTieuDe] = useState<string | null>(null);
  const [moTa, setMoTa] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const tk = usePoll(luong.taiKhoan, 8000);
  const td = tieuDe ?? job.tieu_de;
  const mt = moTa ?? job.mo_ta;

  async function luu() {
    if (td === job.tieu_de && mt === job.mo_ta) return;
    await luong.sua(job.id, { tieu_de: td, mo_ta: mt });
  }
  const luuNen = () => { luu().then(() => setMsg('')).catch((e) => setMsg(loiCua(e))); };
  const chon = job.dich_den;

  async function doiNen(ma: Nen) {
    try {
      await luong.sua(job.id, { dich_den: chon.includes(ma) ? chon.filter((x) => x !== ma) : [...chon, ma] });
      reload();
    } catch (e) { setMsg(loiCua(e)); }
  }

  return (
    <div className="lg-two">
      <div className="lg-stick">
        <video className="lg-video" controls playsInline preload="metadata" src={videoSrc(job.out)} />
        <div className="row lg-tools">
          <a className="btn2" href={videoSrc(job.out)} download={job.out.split(/[\\/]/).pop()}><Icon name="download" /> Tải về</a>
          <Link className="btn2" href={`/app/dung-phim?job=${job.id}`}><Icon name="scissors" /> Dựng phim</Link>
          <button type="button" className="btn2" onClick={() => api.revealFile(job.out).catch(() => null)}><Icon name="folder" /> Mở thư mục</button>
        </div>
      </div>
      <div>
        <section className="glass panel2 lg-meta">
          <h2 className="lg-h">Nội dung bài đăng</h2>
          <label className="lg-lab" htmlFor="td">Tiêu đề <small className={td.length > 100 ? 'lg-bad' : ''}>{td.length}/100</small></label>
          <input id="td" className="field" value={td} onChange={(e) => setTieuDe(e.target.value)} onBlur={luuNen} />
          {td.length > 100 && <p className="note err">YouTube chỉ nhận 100 ký tự, phần thừa sẽ bị cắt.</p>}
          <label className="lg-lab" htmlFor="mt">Mô tả và hashtag</label>
          <textarea id="mt" className="field" rows={4} value={mt} onChange={(e) => setMoTa(e.target.value)} onBlur={luuNen} />
          {msg && <p className="note err" role="alert">{msg}</p>}
        </section>

        <section className="glass panel2">
          <h2 className="lg-h">Đăng</h2>
          <div className="pchips">
            {NEN_DANG.map((n) => (
              <button key={n.ma} type="button" aria-pressed={chon.includes(n.ma)} className={`pchip${chon.includes(n.ma) ? ' on' : ''}`}
                disabled={!!job.dang[n.ma] && job.dang[n.ma]!.tt !== 'loi'} onClick={() => doiNen(n.ma)}>
                <PlatLogo ma={n.ma} size={22} /> {n.ten}
              </button>
            ))}
          </div>
          {!chon.length && <p className="note">Chọn nền tảng muốn đăng, hoặc tải video về máy.</p>}
          {NEN_DANG.filter((n) => chon.includes(n.ma)).map((n) => (
            <Platform key={n.ma} job={job} nen={n} tk={tk.data?.[n.ma]} tieuDe={td} moTa={mt} luu={luu} reload={reload} />
          ))}
        </section>
      </div>
    </div>
  );
}

function Platform({ job, nen, tk, tieuDe, moTa, luu, reload }: {
  job: Job; nen: (typeof NEN_DANG)[number]; tk?: TaiKhoan; tieuDe: string; moTa: string; luu: () => Promise<void>; reload: () => void;
}) {
  const lan = job.dang[nen.ma];
  const [riengTu, setRiengTu] = useState<string>(nen.ma === 'yt' ? 'private' : 'SELF_ONLY');
  const [treEm, setTreEm] = useState(false);
  const [thang, setThang] = useState(false);
  const [daMo, setDaMo] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const say = (m: string, bad = false) => { setMsg(m); setErr(bad); };

  async function lam(viec: () => Promise<unknown>) {
    setBusy(true); say('');
    try { await luu(); await viec(); reload(); } catch (e) { say(loiCua(e), true); }
    setBusy(false);
  }
  const dangApi = () => lam(() => luong.dang(job.id, nen.ma,
    nen.ma === 'yt' ? { rieng_tu: riengTu, cho_tre_em: treEm } : nen.ma === 'tt' ? { cach: thang ? 'thang' : 'nhap', rieng_tu: riengTu } : {}));
  async function moTrang() {
    const chu = nen.ma === 'yt' ? tieuDe : [tieuDe, moTa].filter((x) => x.trim()).join('\n\n');
    const daChep = await navigator.clipboard.writeText(chu).then(() => true, () => false);
    window.open(nen.trang, '_blank', 'noopener');
    setDaMo(true);
    const mo = await api.revealFile(job.out).then((r) => r.ok !== false, () => false);
    say([
      daChep ? `Đã chép ${nen.ma === 'yt' ? 'tiêu đề' : 'nội dung bài đăng'}.` : 'Trình duyệt không cho chép, hãy tự chép nội dung ở trên.',
      mo ? 'Thư mục chứa video đã mở, kéo file vào trang đăng.' : 'Không mở được thư mục, hãy bấm Tải về để lấy file.',
    ].join(' '), !daChep || !mo);
    luu().catch(() => null);
  }

  if (lan?.tt === 'xong') {
    return (
      <div className="lg-plat ok">
        <PlatLogo ma={nen.ma} size={30} />
        <div><b>{nen.ten}</b><p>{lan.msg}</p></div>
        {lan.url && <a className="btn2" href={lan.url} target="_blank" rel="noreferrer"><Icon name="link" /> Xem bài</a>}
      </div>
    );
  }
  if (lan?.tt === 'chay') {
    return (
      <div className="lg-plat">
        <PlatLogo ma={nen.ma} size={30} />
        <div><b>{nen.ten}</b><p>{lan.msg} {lan.pct ? `${lan.pct}%` : ''}</p>
          <span className="lg-bar"><i style={{ width: `${lan.pct || 2}%` }} /></span></div>
      </div>
    );
  }
  return (
    <div className="lg-plat col">
      <div className="lg-plat-h">
        <PlatLogo ma={nen.ma} size={30} />
        <div><b>{nen.ten}</b><p>{tk?.ket_noi ? `Đã kết nối${tk.tai_khoan ? `: ${tk.tai_khoan}` : ''}` : 'Chưa kết nối API, bạn tự đăng trên trang của nền tảng'}</p></div>
      </div>
      {lan?.tt === 'loi' && <p className="note err" role="alert">{lan.msg}</p>}

      {tk?.ket_noi && nen.ma === 'yt' && (
        <div className="lg-opts">
          <label>Ai xem được
            <select className="field" value={riengTu} onChange={(e) => setRiengTu(e.target.value)}>
              {RIENG_TU_YT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="lg-check"><input type="checkbox" checked={treEm} onChange={(e) => setTreEm(e.target.checked)} /> Video dành cho trẻ em</label>
        </div>
      )}
      {tk?.ket_noi && nen.ma === 'tt' && tk.dang_thang && (
        <div className="lg-opts">
          <label>Cách đăng
            <select className="field" value={thang ? '1' : ''} onChange={(e) => setThang(!!e.target.value)}>
              <option value="">Gửi vào hộp thư nháp</option><option value="1">Đăng thẳng</option>
            </select>
          </label>
          {thang && (
            <label>Ai xem được
              <select className="field" value={riengTu} onChange={(e) => setRiengTu(e.target.value)}>
                {RIENG_TU_TT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      {tk?.ket_noi && nen.ma === 'tt' && !thang && <p className="note">Video vào hộp thư của app TikTok. Bạn mở app để dán nội dung và bấm đăng.</p>}
      {tk?.ket_noi && nen.ma === 'fb' && <p className="note">Bài được đăng công khai lên Page ngay khi bấm.</p>}

      <div className="row">
        {tk?.ket_noi && (
          <button type="button" className="btn2 pri" disabled={busy || !tieuDe.trim()} onClick={dangApi}>
            <Icon name={busy ? 'loader' : 'send'} className={busy ? 'spin' : ''} /> {nen.ma === 'tt' && !thang ? 'Gửi vào TikTok' : `Đăng lên ${nen.ten}`}
          </button>
        )}
        <button type="button" className={`btn2${tk?.ket_noi ? '' : ' pri'}`} disabled={busy} onClick={moTrang}><Icon name="globe" /> Mở trang đăng</button>
        {tk && !tk.ket_noi && <Link className="lg-text" href="/app/cai-dat#dang-bai">Kết nối để đăng tự động</Link>}
      </div>
      {nen.ma === 'yt' && daMo && moTa.trim() && (
        <button type="button" className="lg-text" onClick={() => navigator.clipboard.writeText(moTa).then(() => say('Đã chép mô tả.'), () => say('Trình duyệt không cho chép.', true))}>Chép tiếp phần mô tả</button>
      )}
      {msg && <p className={`note ${err ? 'err' : 'ok'}`} role="status">{msg}</p>}
      {daMo && (
        <div className="row">
          <input className="field" type="url" aria-label="Link bài đăng" placeholder="Link bài đăng (không bắt buộc)" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button type="button" className="btn2" disabled={busy} onClick={() => lam(() => luong.daDang(job.id, nen.ma, url))}><Icon name="check" /> Tôi đã đăng xong</button>
        </div>
      )}
    </div>
  );
}
