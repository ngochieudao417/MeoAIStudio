'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon/Icon';
import { docSrt, giay, loiCua, luong, videoSrc, xuatSrt, type Cau, type Job } from '@/lib/luong';

const LOI_NHAC = 'Dịch file phụ đề .srt sau sang tiếng Việt tự nhiên, đời thường. GIỮ NGUYÊN số thứ tự và dòng thời gian, CHỈ dịch phần chữ. Trả về ĐÚNG định dạng .srt:\n\n';

/** Duyệt bản dịch: bấm mốc giờ để nghe lại câu đó, sửa ngay bên cạnh, xong thì xuất video. */
export default function SubtitleStep({ job, onDone }: { job: Job; onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [cau, setCau] = useState<Cau[] | null>(null);
  const [dang, setDang] = useState(-1);
  const [busy, setBusy] = useState<'' | 'luu' | 'xuat'>('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const say = (m: string, bad = false) => { setMsg(m); setErr(bad); };

  useEffect(() => {
    luong.phuDe(job.id).then(setCau).catch((e) => say(loiCua(e), true));
  }, [job.id]);

  if (!cau) return <div className="glass panel2"><div className="empty">{msg || 'Đang tải phụ đề…'}</div></div>;
  const trong = cau.filter((c) => !c.dich.trim()).length;
  const tam = cau.filter((c) => c.tam).length;
  const sua = (i: number, dich: string) => setCau((cs) => cs!.map((c, k) => (k === i ? { ...c, dich, tam: false } : c)));

  function nghe(i: number) {
    const v = video.current;
    if (!v) return;
    v.currentTime = giay(cau![i].st);
    v.play().catch(() => {});
  }
  function theoVideo() {
    const t = video.current?.currentTime ?? 0;
    setDang(cau!.findIndex((c) => t >= giay(c.st) && t < giay(c.en)));
  }
  async function gui(xuat: boolean) {
    setBusy(xuat ? 'xuat' : 'luu'); say('');
    try {
      await luong.luuPhuDe(job.id, cau!.map((c) => c.dich), xuat);
      if (xuat) onDone(); else say('Đã lưu bản nháp.');
    } catch (e) { say(loiCua(e), true); }
    setBusy('');
  }
  async function chep() {
    try {
      await navigator.clipboard.writeText(LOI_NHAC + xuatSrt(cau!, 'goc'));
      say('Đã chép lời nhắc và phụ đề gốc. Dán vào ChatGPT hoặc Gemini, lưu kết quả thành file .srt rồi bấm Nhập file .srt.');
    } catch { say('Trình duyệt không cho chép. Hãy bấm lại hoặc cấp quyền clipboard.', true); }
  }
  async function nhap(f?: File) {
    if (!f) return;
    const moi = docSrt(await f.text());
    if (moi.length !== cau!.length) {
      say(`File có ${moi.length} câu, video có ${cau!.length} câu. Hãy dùng đúng file đã dịch từ phụ đề gốc này.`, true);
      return;
    }
    setCau((cs) => cs!.map((c, i) => ({ ...c, dich: moi[i], tam: false })));
    say('Đã nhập bản dịch. Kiểm tra lại rồi bấm Xuất video.');
  }

  return (
    <div className="lg-two">
      <div className="lg-stick">
        <video ref={video} className="lg-video" controls playsInline preload="metadata" src={videoSrc(job.nguon)} onTimeUpdate={theoVideo} />
        <div className="row lg-tools">
          <button type="button" className="btn2" onClick={chep}><Icon name="filetext" /> Chép để dịch bằng AI khác</button>
          <button type="button" className="btn2" onClick={() => file.current?.click()}><Icon name="download" /> Nhập file .srt</button>
          <input ref={file} type="file" accept=".srt,.txt" hidden onChange={(e) => { nhap(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </div>
      <section className="glass panel2 lg-subs" aria-label="Phụ đề">
        <h2 className="lg-h">Duyệt bản dịch</h2>
        <p className={`note${trong ? ' err' : ''}`}>
          {trong ? `Còn ${trong}/${cau.length} câu trống. Câu trống sẽ không có phụ đề.`
            : tam ? `${tam}/${cau.length} câu do Google dịch tạm, nên soát lại. Sửa câu nào thì nhãn "dịch tạm" của câu đó mất.`
              : `${cau.length} câu. Bấm mốc giờ để nghe lại câu đó.`}
        </p>
        <ol className="lg-cues">
          {cau.map((c, i) => (
            <li key={i} className={i === dang ? 'on' : ''}>
              <button type="button" className="lg-time" onClick={() => nghe(i)} aria-label={`Nghe câu ${i + 1}`}>{c.st.slice(3, 8)}</button>
              <div>
                <label htmlFor={`cau-${i}`}>{c.goc || '(không có lời gốc)'}{c.tam && <em>dịch tạm</em>}</label>
                <textarea id={`cau-${i}`} className="field" rows={Math.max(1, Math.ceil(c.dich.length / 52))} value={c.dich}
                  placeholder="Nhập bản dịch" onChange={(e) => sua(i, e.target.value)} onFocus={() => setDang(i)} />
              </div>
            </li>
          ))}
        </ol>
        {msg && <p className={`note ${err ? 'err' : 'ok'}`} role="status">{msg}</p>}
        <div className="lg-act">
          <button type="button" className="btn2" disabled={!!busy} onClick={() => gui(false)}>{busy === 'luu' ? 'Đang lưu…' : 'Lưu nháp'}</button>
          <button type="button" className="btn2 pri" disabled={!!busy || trong === cau.length} onClick={() => gui(true)}>
            <Icon name={busy === 'xuat' ? 'loader' : 'check'} className={busy === 'xuat' ? 'spin' : ''} /> Xuất video
          </button>
        </div>
      </section>
    </div>
  );
}
