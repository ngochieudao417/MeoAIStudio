'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon/Icon';
import { api, LOI_THOAI, speechOpts, getSilent } from '@/lib/api';

const PHONG_CACH = [
  ['hai_huoc', 'Hài hước'], ['viral', 'Viral'], ['kich_tinh', 'Kịch tính'], ['cam_xuc', 'Cảm xúc'],
  ['doi_thuong', 'Đời thường'], ['van_hoc', 'Văn học'], ['ngan_gon', 'Ngắn gọn'],
] as const;

type Tab = 'ads' | 'sub' | 'after';
type Range = [number, number];
const src = (o: string) => `/backend/video?p=${encodeURIComponent(o)}`;
const baseName = (p: string) => p.split(/[\\/]/).pop() || p;

export default function ReviewEditor({ out, source }: { out: string; source: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('ads');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);

  // Cắt quảng cáo
  const [method, setMethod] = useState<'resolution' | 'color'>('resolution');
  const [ranges, setRanges] = useState<Range[]>([]);
  const [cutOut, setCutOut] = useState('');

  // Phụ đề & giọng
  const [loi, setLoi] = useState<string>('ocr');
  const [pc, setPc] = useState<string[]>([]);

  // Sau khi xong
  const [thumb, setThumb] = useState(false);

  const say = (m: string, bad = false) => { setMsg(m); setErr(bad); };

  async function detect() {
    setBusy('detect'); say('');
    try {
      const r = await api.adsDetect({ video: out, method });
      const list = ((r.ranges as number[][]) || []).map((x) => [Number(x[0]), Number(x[1])] as Range);
      if (r.ok === false) say(String(r.msg || 'Không dò được quảng cáo.'), true);
      else if (!list.length) { setRanges([]); say('Không thấy đoạn quảng cáo nào. Bạn có thể tự thêm đoạn bằng tay.'); }
      else { setRanges(list); say(`Phát hiện ${list.length} đoạn quảng cáo. Kiểm tra lại mốc giây rồi bấm "Cắt".`); }
    } catch (e) { say(e instanceof Error ? e.message : 'Không kết nối được server.', true); }
    setBusy('');
  }

  async function cut() {
    const valid = ranges.filter(([a, b]) => b > a);
    if (!valid.length) return say('Chưa có đoạn quảng cáo hợp lệ để cắt.', true);
    setBusy('cut'); say('Đang cắt video…');
    try {
      const r = await api.adsCut({ video: out, ranges: valid, quality: 23 });
      if (r.ok === false) say(String(r.msg || 'Cắt thất bại.'), true);
      else { setCutOut(String(r.output || '')); say('Đã cắt xong — xem bản đã cắt bên dưới.'); }
    } catch (e) { say(e instanceof Error ? e.message : 'Cắt thất bại.', true); }
    setBusy('');
  }

  async function rerender() {
    if (!source) return say('Không tìm thấy video gốc của job này.', true);
    setBusy('render'); say('');
    const base = getSilent() ? speechOpts() : { ...speechOpts(), loi_thoai: loi };
    const opts: Record<string, unknown> = { ...base, tao_thumb: thumb };
    if (pc.length && !getSilent()) opts.phong_cach = pc;
    try {
      const r = await api.queueAdd([source], opts);
      if (r.ok === false) { say(r.msg || 'Không thêm được vào hàng đợi.', true); setBusy(''); return; }
      router.push('/app/jobs');
    } catch (e) { say(e instanceof Error ? e.message : 'Không kết nối được server.', true); setBusy(''); }
  }

  const setR = (i: number, k: 0 | 1, v: string) =>
    setRanges((rs) => rs.map((r, j) => (j === i ? (k ? [r[0], Number(v)] : [Number(v), r[1]]) as Range : r)));

  return (
    <div className="rved">
      <div className="rved-tabs" role="tablist">
        {([['ads', 'Cắt quảng cáo'], ['sub', 'Phụ đề & giọng'], ['after', 'Sau khi xong']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'ads' && (
        <div className="rved-pane">
          <p className="note">Dò đoạn quảng cáo chèn trong video thành phẩm rồi cắt bỏ (phụ đề tự dời mốc theo).</p>
          <div className="rved-row">
            <select className="field" value={method} onChange={(e) => setMethod(e.target.value as 'resolution' | 'color')}>
              <option value="resolution">Dò theo độ phân giải</option>
              <option value="color">Dò theo màu sắc</option>
            </select>
            <button type="button" className="btn2" disabled={!!busy} onClick={detect}>
              <Icon name={busy === 'detect' ? 'loader' : 'search'} className={busy === 'detect' ? 'spin' : ''} /> Dò tự động
            </button>
            <button type="button" className="btn2" onClick={() => setRanges((r) => [...r, [0, 0]])}>+ Thêm đoạn</button>
          </div>
          {ranges.map((r, i) => (
            <div key={i} className="rved-row">
              <span>Từ</span>
              <input className="field rved-num" type="number" min={0} step={0.1} value={r[0]} onChange={(e) => setR(i, 0, e.target.value)} />
              <span>đến</span>
              <input className="field rved-num" type="number" min={0} step={0.1} value={r[1]} onChange={(e) => setR(i, 1, e.target.value)} />
              <span>giây</span>
              <button type="button" className="btn2 danger" onClick={() => setRanges((rs) => rs.filter((_, j) => j !== i))} aria-label="Bỏ đoạn"><Icon name="close" /></button>
            </div>
          ))}
          {ranges.length > 0 && (
            <button type="button" className="btn2 pri" disabled={!!busy} onClick={cut}>
              <Icon name={busy === 'cut' ? 'loader' : 'check'} className={busy === 'cut' ? 'spin' : ''} /> Cắt {ranges.length} đoạn
            </button>
          )}
          {cutOut && (
            <div className="rved-res">
              <video src={src(cutOut)} controls preload="metadata" playsInline />
              <a className="btn2" href={src(cutOut)} download={baseName(cutOut)}><Icon name="download" /> Tải bản đã cắt</a>
            </div>
          )}
        </div>
      )}

      {tab === 'sub' && (
        <div className="rved-pane">
          {getSilent() && <p className="note">Đang bật "Video không lời" nên phụ đề và lồng tiếng bị tắt. Tắt ở trang Tạo Job để dùng mục này.</p>}
          <label className="rved-lab">Cách lấy phụ đề
            <select className="field" value={loi} onChange={(e) => setLoi(e.target.value)}>
              {LOI_THOAI.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
          </label>
          <div className="rved-lab">Đổi văn phong lời dịch <small>(không chọn = dịch bình thường)</small></div>
          <div className="pchips">
            {PHONG_CACH.map(([k, l]) => (
              <button key={k} type="button" className={`pchip${pc.includes(k) ? ' on' : ''}`}
                onClick={() => setPc((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))}>{l}</button>
            ))}
          </div>
          <p className="note">Giọng đọc chọn ở trang Tạo Job. Đổi các mục này cần render lại từ video gốc.</p>
        </div>
      )}

      {tab === 'after' && (
        <div className="rved-pane">
          <label className="rved-check">
            <input type="checkbox" checked={thumb} onChange={(e) => setThumb(e.target.checked)} />
            Tự tạo ảnh bìa khi render xong
          </label>
          <p className="note">Áp dụng khi bấm "Render lại" bên dưới.</p>
        </div>
      )}

      {msg && <p className={`note ${err ? 'err' : 'ok'}`}>{msg}</p>}
      {tab !== 'ads' && (
        <button type="button" className="btn2 pri" disabled={!!busy} onClick={rerender}>
          <Icon name={busy === 'render' ? 'loader' : 'play'} className={busy === 'render' ? 'spin' : ''} /> Áp dụng & render lại
        </button>
      )}
    </div>
  );
}
