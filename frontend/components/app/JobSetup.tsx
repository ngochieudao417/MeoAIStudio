'use client';

import { useEffect, useState } from 'react';
import Icon, { type IconName } from '@/components/Icon/Icon';
import { api, groupJobs, VOICES, LOI_THOAI, getLoiThoai, setLoiThoai, getSilent, setSilent } from '@/lib/api';
import { usePoll } from '@/lib/hooks';

export const PENDING_KEY = 'clipsyncai_pending_render';
export function setPendingRender(paths: string[]) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(paths)); } catch { /* bỏ qua */ }
}
const baseName = (p: string) => p.split(/[\\/]/).pop() || p;

const CLEAN: { key: string; label: string; icon: IconName }[] = [
  { key: 'cut_ads', label: 'Cắt quảng cáo giữa video', icon: 'scissors' },
  { key: 'che_chu', label: 'Xóa chữ cứng (OCR)', icon: 'eraser' },
  { key: 'tach_nhac', label: 'Tách nhạc nền', icon: 'music' },
];

/** Bước thiết lập trước khi chạy: Library bấm RENDER → sang tab Job → chọn chế độ + tuỳ chọn → Bắt đầu. */
export function JobSetup({ paths, onClear, onStarted }: { paths: string[]; onClear: () => void; onStarted: () => void }) {
  const [auto, setAuto] = useState(true);
  const [on, setOn] = useState<Record<string, boolean>>({ cut_ads: true, che_chu: false, tach_nhac: true, phude: true, long_tieng: true });
  const [voice, setVoice] = useState<string>(VOICES[0].id);
  const [lt, setLt] = useState('ocr');
  const [silent, setSilentState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setLt(getLoiThoai()); setSilentState(getSilent());
  }, []);

  if (!paths.length) return null;
  const toggle = (k: string) => setOn((s) => ({ ...s, [k]: !s[k] }));
  const speech = !silent && (on.phude || on.long_tieng);

  async function start() {
    setBusy(true); setMsg('');
    const opts: Record<string, unknown> = {
      cut_ads: !!on.cut_ads, xoa_nhac: false, tach_nhac: !!on.tach_nhac, che_chu: !!on.che_chu,
      phude: !silent && !!on.phude, long_tieng: !silent && !!on.long_tieng,
      engine: speech ? 'gemini' : '', loi_thoai: lt,
    };
    if (!auto && speech) { opts.dich_thu_cong = true; opts.pha_dung = 'dich'; }
    try {
      const r = await api.queueAdd(paths, opts, voice);
      if (r.ok === false) { setMsg(r.msg || 'Không thêm được vào hàng đợi.'); setBusy(false); return; }
      onStarted();
    } catch { setMsg('Không kết nối được server.'); }
    setBusy(false);
  }

  return (
    <div className="cj glass jsu">
      <div className="jsu-h">
        <h3><Icon name="play" /> Thiết lập & chạy · {paths.length} video</h3>
        <button type="button" className="btn2" onClick={onClear}>Bỏ chọn</button>
      </div>
      <p className="note jsu-files">{paths.slice(0, 3).map(baseName).join(' · ')}{paths.length > 3 ? ` · +${paths.length - 3} video` : ''}</p>

      <div className="cj-modes" role="tablist">
        <button role="tab" aria-selected={auto} className={auto ? 'on' : ''} onClick={() => setAuto(true)}><Icon name="zap" /> Tự động</button>
        <button role="tab" aria-selected={!auto} className={!auto ? 'on' : ''} onClick={() => setAuto(false)}><Icon name="eraser" /> Bán tự động</button>
      </div>
      <p className="note">{auto
        ? 'Chạy một mạch: nghe → dịch → lồng tiếng → xuất, không dừng lại hỏi.'
        : 'Dừng sau khi nghe xong để bạn tải phụ đề gốc, dịch hoặc sửa rồi nhập lại, sau đó mới lồng tiếng và xuất.'}</p>

      <div className="cj-cols">
        <div>
          <b className="lb">XỬ LÝ</b>
          {CLEAN.map((c) => (
            <button key={c.key} className="tw" role="switch" aria-checked={!!on[c.key]} onClick={() => toggle(c.key)}>
              <u className={`t${on[c.key] ? '' : ' off'}`} /> <Icon name={c.icon} /> {c.label}
            </button>
          ))}
        </div>
        <div>
          <b className="lb">DỊCH &amp; LỒNG TIẾNG</b>
          <button className="tw" role="switch" aria-checked={silent} onClick={() => { const v = !silent; setSilentState(v); setSilent(v); }}>
            <u className={`t${silent ? '' : ' off'}`} /> <Icon name="video" /> Video không lời (không tiếng, không chữ)
          </button>
          {!silent && (<>
            <button className="tw" role="switch" aria-checked={!!on.long_tieng} onClick={() => toggle('long_tieng')}>
              <u className={`t${on.long_tieng ? '' : ' off'}`} /> <Icon name="mic" /> Lồng tiếng
            </button>
            <button className="tw" role="switch" aria-checked={!!on.phude} onClick={() => toggle('phude')}>
              <u className={`t${on.phude ? '' : ' off'}`} /> <Icon name="filetext" /> Phụ đề · dịch bằng Gemini
            </button>
            <label className="sel"><Icon name="filetext" /> Lấy phụ đề bằng
              <select className="vsel2" value={lt} onChange={(e) => { setLt(e.target.value); setLoiThoai(e.target.value); }}>
                {LOI_THOAI.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
            <label className="sel"><Icon name="mic" /> Giọng đọc
              <select className="vsel2" value={voice} onChange={(e) => setVoice(e.target.value)}>
                {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </label>
          </>)}
        </div>
      </div>

      {msg && <p className="note err">{msg}</p>}
      <div className="cj-foot">
        <span><Icon name="clock" /> {auto ? 'Chế độ Tự động' : 'Chế độ Bán tự động'}</span>
        <button type="button" className="cj-run" onClick={start} disabled={busy} style={{ opacity: busy ? 0.7 : 1 }}>
          <Icon name={busy ? 'loader' : 'play'} className={busy ? 'spin' : ''} /> {busy ? 'Đang thêm…' : 'Bắt đầu'}
        </button>
      </div>
    </div>
  );
}

/** Job bán tự động đang chờ bản dịch: tải SRT gốc, copy prompt dịch, nhập lại SRT đã dịch. */
export function WaitSrt() {
  const q = usePoll(api.queue, 4000);
  const [msg, setMsg] = useState('');
  const waiting = (q.data?.items ? groupJobs(q.data.items) : []).filter((j) => j.raw.trang_thai === 'cho_srt');
  if (!waiting.length) return null;

  async function getSrt(id: unknown) {
    const r = await fetch(`/backend/api/srt_export?id=${id}`).then((x) => x.json()).catch(() => null);
    if (!r?.ok) { setMsg(r?.error || 'Chưa có SRT gốc.'); return null; }
    return r as { content: string; ten?: string };
  }
  async function download(id: unknown) {
    const r = await getSrt(id); if (!r) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([r.content], { type: 'text/plain;charset=utf-8' }));
    a.download = r.ten || 'phude.srt'; document.body.appendChild(a); a.click(); a.remove();
  }
  async function copy(id: unknown) {
    const r = await getSrt(id); if (!r) return;
    await navigator.clipboard.writeText('Dịch file phụ đề .srt sau sang tiếng Việt tự nhiên, đời thường. GIỮ NGUYÊN số thứ tự và dòng thời gian, CHỈ dịch phần chữ. Trả về ĐÚNG định dạng .srt:\n\n' + r.content);
    setMsg('Đã copy lời nhắc + SRT. Dán vào ChatGPT/Gemini để dịch, rồi bấm "Nhập SRT đã dịch".');
  }
  function upload(id: unknown) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.srt,.txt,text/plain';
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      const r = await fetch('/backend/api/srt_import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, content: await f.text() }) }).then((x) => x.json()).catch(() => null);
      setMsg(r?.ok ? 'Đã nhận phụ đề — video sẽ lồng tiếng và xuất khi tới lượt.' : r?.error || 'Lỗi nhập SRT.');
      q.reload();
    };
    inp.click();
  }

  return (
    <div className="glass panel2" style={{ marginBottom: 14 }}>
      <h3><Icon name="clock" /> Chờ bạn dịch phụ đề ({waiting.length})</h3>
      {waiting.map((j) => (
        <div key={j.id} className="row" style={{ marginTop: 8 }}>
          <span style={{ flex: 1, minWidth: 160 }}>#{j.no} · {j.name}</span>
          <button className="btn2" onClick={() => download(j.raw.id)}><Icon name="download" /> Tải SRT gốc</button>
          <button className="btn2" onClick={() => copy(j.raw.id)}><Icon name="filetext" /> Copy prompt</button>
          <button className="btn2 pri" onClick={() => upload(j.raw.id)}><Icon name="check" /> Nhập SRT đã dịch</button>
        </div>
      ))}
      {msg && <p className="note">{msg}</p>}
    </div>
  );
}
