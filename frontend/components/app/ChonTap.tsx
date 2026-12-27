'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import { loiCua, luong, type Phim } from '@/lib/luong';

/** Link cả bộ phim Hồng Quả: chọn từ tập mấy đến tập mấy. Báo lên link các tập đã chọn, rỗng khi chưa chọn được. */
export default function ChonTap({ link, onChon }: { link: string; onChon: (link: string, tap: string[]) => void }) {
  const [phim, setPhim] = useState<Phim | null>(null);
  const [tu, setTu] = useState('1');
  const [den, setDen] = useState('5');
  const [err, setErr] = useState('');
  const [lan, setLan] = useState(0);

  useEffect(() => {
    let bo = false;
    const t = setTimeout(async () => {      // chờ gõ xong link rồi mới hỏi
      try {
        const p = await luong.phim(link);
        if (bo) return;
        setPhim(p); setTu(String(p.tap[0].so)); setDen(String(p.tap[Math.min(4, p.tap.length - 1)].so));
      } catch (e) { if (!bo) setErr(loiCua(e)); }
    }, 500);
    return () => { bo = true; clearTimeout(t); };
  }, [link, lan]);

  const chon = phim ? phim.tap.filter((t) => t.so >= +tu && t.so <= +den).map((t) => t.link) : [];
  const khoa = chon.join('\n');
  useEffect(() => {
    onChon(link, khoa ? khoa.split('\n') : []);
    return () => onChon(link, []);
  }, [link, khoa, onChon]);

  if (err) return <p className="note err" role="alert">{err} {!link.includes('hongguoduanju.com') && <button type="button" className="lg-text" onClick={() => { setErr(''); setLan((n) => n + 1); }}>Thử lại</button>}</p>;
  if (!phim) return <p className="note" role="status"><Icon name="loader" className="spin" /> Đang lấy danh sách tập…</p>;
  const cuoi = phim.tap[phim.tap.length - 1].so;
  const o = (nhan: string, gt: string, dat: (v: string) => void) => (
    <label>{nhan} <input className="field" type="number" min={phim.tap[0].so} max={cuoi} value={gt} onChange={(e) => dat(e.target.value)} /></label>
  );
  return (
    <div className="lg-tap">
      <PlatLogo ma="hg" size={22} />
      <span className="lg-cut" title={phim.ten}><b>{phim.ten}</b> · {phim.tap.length} tập</span>
      {o('Từ tập', tu, setTu)} {o('đến', den, setDen)}
      <span className={chon.length ? '' : 'lg-bad'}>{chon.length ? `Chọn ${chon.length} tập` : 'Khoảng tập không hợp lệ'}</span>
    </div>
  );
}
