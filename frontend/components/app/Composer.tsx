'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon, { type IconName } from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import Collector from './Collector';
import ChonTap from './ChonTap';
import { LOI_THOAI, NGUON_LINK, VOICES, nenTangTuLink } from '@/lib/api';
import { laBoPhim, loiCua, luong, nhanTuThuVien, NEN_DANG, PHONG_CACH, TUY_CHON_GOC, type Nen, type TuyChon } from '@/lib/luong';

const NHO = 'clipsyncai_luong';
const TOI_DA = 50;      // giới hạn của server cho một lần chạy
const tenFile = (p: string) => p.split(/[\\/]/).pop() || p;
type Bat = 'phu_de' | 'duyet' | 'long_tieng' | 'che_chu' | 'cat_qc' | 'tao_thumb';

/** Bước 1 của luồng: dán link, chọn cách xử lý và nơi đăng, rồi bấm chạy. */
export default function Composer({ onStarted }: { onStarted: (ids: number[]) => void }) {
  const [chu, setChu] = useState('');
  const [paths, setPaths] = useState<string[]>([]);
  const [tapChon, setTapChon] = useState<Record<string, string[]>>({});
  const [tc, setTc] = useState<TuyChon>(TUY_CHON_GOC);
  const [den, setDen] = useState<Nen[]>(['yt', 'fb', 'tt']);
  const [them, setThem] = useState(false);
  const [timKiem, setTimKiem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setPaths(nhanTuThuVien());
    try {
      const n = JSON.parse(localStorage.getItem(NHO) || 'null');
      if (n) { setTc({ ...TUY_CHON_GOC, ...n.tc }); setDen(n.den || []); }
    } catch { /* bỏ qua */ }
  }, []);

  const links = useMemo(() => [...new Set(chu.match(/https?:\/\/[^\s<>"'，。、]+/g) || [])], [chu]);
  const nen = [...new Set(links.map(nenTangTuLink).filter(Boolean))];
  const la = links.filter((l) => !nenTangTuLink(l)).length;
  const boPhim = links.filter(laBoPhim);
  const chuaChon = boPhim.some((l) => !tapChon[l]?.length);
  const linkChay = [...new Set(links.flatMap((l) => (laBoPhim(l) ? tapChon[l] || [] : [l])))];
  const tong = linkChay.length + paths.length;
  useEffect(() => { setErr(''); }, [tong]);
  const chonTap = useCallback((l: string, tap: string[]) => setTapChon((s) => ({ ...s, [l]: tap })), []);

  const doi = (moi: Partial<TuyChon>) => setTc((t) => ({ ...t, ...moi }));
  const coLoi = tc.phu_de || tc.long_tieng;

  async function chay() {
    if (!tong) { setErr('Hãy dán ít nhất một link video.'); return; }
    if (tong > TOI_DA) { setErr(`Mỗi lần chạy tối đa ${TOI_DA} video. Hãy chọn ít tập hơn.`); return; }
    setBusy(true); setErr('');
    try {
      const ids = await luong.tao({ links: linkChay.join('\n'), paths, tuy_chon: tc, dich_den: den });
      try { localStorage.setItem(NHO, JSON.stringify({ tc, den })); } catch { /* bỏ qua */ }
      setChu(''); setPaths([]);
      onStarted(ids);
    } catch (e) { setErr(loiCua(e)); }
    setBusy(false);
  }

  const cong = (k: Bat, nhan: string, icon: IconName) => (
    <button type="button" className="tw" role="switch" aria-checked={tc[k]} onClick={() => doi({ [k]: !tc[k] })}>
      <u className={`t${tc[k] ? '' : ' off'}`} /> <Icon name={icon} /> {nhan}
    </button>
  );

  return (
    <section className="cj glass">
      <label className="lg-lab" htmlFor="lg-link">Link video</label>
      <textarea id="lg-link" className="cj-in lg-link" rows={3} value={chu} onChange={(e) => setChu(e.target.value)}
        placeholder="Dán link Douyin, Bilibili, TikTok, YouTube hoặc phim Hồng Quả (hongguoapp.cn). Mỗi dòng một link." />
      <div className="lg-under">
        {NGUON_LINK.map((n) => (
          <span key={n.ma} className={`lg-src${nen.includes(n.ma) ? ' on' : ''}`} title={n.ten}><PlatLogo ma={n.ma} size={22} /></span>
        ))}
        <span className={la ? 'lg-bad' : ''}>
          {la ? `${la} link chưa hỗ trợ` : links.length ? `Nhận được ${links.length} link` : ''}
        </span>
        <button type="button" className="lg-text" aria-expanded={timKiem} onClick={() => setTimKiem((v) => !v)}>
          {timKiem ? 'Ẩn phần tìm video' : 'Không có link? Tìm theo từ khóa hoặc kênh'}
        </button>
      </div>

      {boPhim.map((l) => <ChonTap key={l} link={l} onChon={chonTap} />)}

      {timKiem && <div className="lg-find"><Collector onFetched={(p) => setPaths((s) => [...new Set([...s, ...p])])} /></div>}

      {paths.length > 0 && (
        <div className="pchips lg-files" aria-label="Video đã chọn">
          {paths.map((p) => (
            <span key={p} className="pchip auto"><Icon name="film" /> <span className="lg-cut">{tenFile(p)}</span>
              <button type="button" aria-label={`Bỏ ${tenFile(p)}`} onClick={() => setPaths((s) => s.filter((x) => x !== p))}><Icon name="close" /></button>
            </span>
          ))}
        </div>
      )}

      <div className="cj-cols">
        <div>
          <h3 className="lg-lab">Xử lý</h3>
          {cong('phu_de', 'Phụ đề tiếng Việt', 'filetext')}
          {cong('long_tieng', 'Lồng tiếng Việt', 'mic')}
          {tc.long_tieng && (
            <label className="sel lg-sub">Giọng đọc
              <select className="vsel2" value={tc.giong} onChange={(e) => doi({ giong: e.target.value })}>
                {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </label>
          )}
          {cong('che_chu', 'Xóa chữ cứng trên video', 'eraser')}
          {cong('cat_qc', 'Cắt quảng cáo chèn giữa', 'scissors')}
          {coLoi && cong('duyet', 'Dừng lại để tôi duyệt bản dịch', 'eye')}
        </div>
        <div>
          <h3 className="lg-lab">Đăng lên</h3>
          <div className="pchips">
            {NEN_DANG.map((n) => (
              <button key={n.ma} type="button" aria-pressed={den.includes(n.ma)} className={`pchip${den.includes(n.ma) ? ' on' : ''}`}
                onClick={() => setDen((d) => (d.includes(n.ma) ? d.filter((x) => x !== n.ma) : [...d, n.ma]))}>
                <PlatLogo ma={n.ma} size={22} /> {n.ten}
              </button>
            ))}
          </div>
          <p className="note">Video không tự đăng. Bạn xem lại video, tiêu đề và mô tả rồi mới bấm đăng.</p>
          {coLoi && (
            <button type="button" className="lg-text lg-more" aria-expanded={them} onClick={() => setThem((v) => !v)}>
              <Icon name="sliders" /> {them ? 'Ẩn tùy chọn dịch' : 'Tùy chọn dịch'}
            </button>
          )}
          {them && coLoi && (
            <div className="lg-adv">
              <label className="sel">Lấy lời thoại bằng
                <select className="vsel2" value={tc.loi_thoai} onChange={(e) => doi({ loi_thoai: e.target.value as TuyChon['loi_thoai'] })}>
                  {LOI_THOAI.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
              <p className="note">Văn phong (không chọn là dịch bình thường)</p>
              <div className="pchips">
                {PHONG_CACH.map(([k, l]) => {
                  const on = tc.phong_cach.includes(k);
                  return (
                    <button key={k} type="button" aria-pressed={on} className={`pchip lg-plain${on ? ' on' : ''}`}
                      onClick={() => doi({ phong_cach: on ? tc.phong_cach.filter((x) => x !== k) : [...tc.phong_cach, k] })}>{l}</button>
                  );
                })}
              </div>
              {cong('tao_thumb', 'Tạo ảnh bìa', 'image')}
            </div>
          )}
        </div>
      </div>

      {err && <p className="note err" role="alert">{err}</p>}
      <div className="cj-foot">
        <span>{tong ? `${tong} video sẽ chạy lần lượt. Đóng tab này thì job vẫn chạy tiếp.` : ''}</span>
        <button type="button" className="cj-run" onClick={chay} disabled={busy || !tong || chuaChon}>
          <Icon name={busy ? 'loader' : 'play'} className={busy ? 'spin' : ''} /> {busy ? 'Đang tạo…' : tong > 1 ? `Chạy ${tong} video` : 'Chạy'}
        </button>
      </div>
    </section>
  );
}
