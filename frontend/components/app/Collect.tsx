'use client';

import { useState } from 'react';
import Icon from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import { api, NEN_TANG, type LoginState } from '@/lib/api';
import { usePoll } from '@/lib/hooks';

const ST: Record<string, string> = { in: 'Đã đăng nhập', out: 'Chưa đăng nhập', na: 'Không cần đăng nhập', unknown: 'Chưa rõ' };

export function LoginCards() {
  const { data, error, loading, reload } = usePoll(api.login, 6000);
  const [msg, setMsg] = useState('');
  const SUP = ['dy', 'bili', 'tt', 'yt', 'honggo'];
  const fromSrv = (data?.plats || []).filter((p) => SUP.includes(p.ma));
  const plats = fromSrv.length ? fromSrv : NEN_TANG;
  async function open(ma: string) {
    const r = await api.openLogin([ma]).catch(() => null);
    setMsg(r?.ok === false || !r ? (r?.msg || 'Không mở được cửa sổ đăng nhập.') : 'Đã mở cửa sổ đăng nhập — đăng nhập xong hãy đóng cửa sổ đó.');
    setTimeout(reload, 4000);
  }
  return (
    <div className="glass panel2">
      <h3><Icon name="lock" /> Đăng nhập để tải video</h3>
      {error && !loading && <p className="note err">Chưa kết nối server — bật CHAY-APP.bat để xem trạng thái thật.</p>}
      <div className="lgrid">
        {plats.map((p) => {
          const st = ((data?.trang_thai || {})[p.ma] || 'unknown') as LoginState;
          return (
            <div key={p.ma} className="lcard2">
              <div className="lh"><PlatLogo ma={p.ma} size={34} /><b>{p.ten}</b></div>
              <span className={`badge ${st === 'in' ? 'done' : st === 'out' ? 'failed' : 'pending'}`}>{ST[st]}</span>
              {(st !== 'na' || (p as { login_tuychon?: boolean }).login_tuychon) && (
                <button className="btn2" onClick={() => open(p.ma)} disabled={!!error}><Icon name="user" /> {st === 'in' ? 'Đăng nhập lại' : 'Đăng nhập'}</button>
              )}
            </div>
          );
        })}
      </div>
      {msg && <p className="note">{msg}</p>}
    </div>
  );
}

export function Honggo() {
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState<'all' | 'count' | 'range'>('all');
  const [count, setCount] = useState(5);
  const [tap, setTap] = useState('1-10');
  const [list, setList] = useState<{ title?: string; tong?: number; items: { id: string; title: string }[] } | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!url.trim()) { setErr(true); setMsg('Nhập link hoặc ID phim Hồng Quả.'); return; }
    setBusy(true); setErr(false); setMsg('Đang lấy danh sách tập…');
    try {
      const r = await api.honggoList(url.trim());
      if (!r.ok) { setErr(true); setMsg(r.msg || 'Không lấy được danh sách.'); setList(null); }
      else { setList({ title: r.title, tong: r.tong, items: r.items || [] }); setMsg(''); }
    } catch { setErr(true); setMsg('Không kết nối được server.'); }
    setBusy(false);
  }
  async function download() {
    setBusy(true); setErr(false);
    try {
      const r = await api.honggoDownload({ url: url.trim(), mode, count: mode === 'count' ? count : undefined, tap: mode === 'range' ? tap : undefined, delay: 1.5 });
      setErr(!r.ok); setMsg(r.msg || (r.ok ? 'Đã bắt đầu tải.' : 'Không tải được.'));
    } catch { setErr(true); setMsg('Không kết nối được server.'); }
    setBusy(false);
  }
  return (
    <div className="glass panel2">
      <h3><PlatLogo ma="honggo" size={26} /> Tải phim ngắn Hồng Quả</h3>
      <div className="row">
        <input className="field" placeholder="Link hoặc ID phim…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn2" onClick={load} disabled={busy}><Icon name="search" /> Lấy danh sách tập</button>
      </div>
      {list && (
        <>
          <p className="note"><b>{list.title}</b> · {list.tong ?? list.items.length} tập</p>
          <div className="row" style={{ marginTop: 8 }}>
            <select className="field" style={{ maxWidth: 200 }} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option value="all">Tải tất cả</option><option value="count">Tải N tập đầu</option><option value="range">Chọn khoảng tập</option>
            </select>
            {mode === 'count' && <input className="field" style={{ maxWidth: 110, minWidth: 0 }} type="number" min={1} value={count} onChange={(e) => setCount(+e.target.value || 1)} />}
            {mode === 'range' && <input className="field" style={{ maxWidth: 160, minWidth: 0 }} value={tap} onChange={(e) => setTap(e.target.value)} placeholder="vd 1-10" />}
            <button className="btn2 pri" onClick={download} disabled={busy}><Icon name="download" /> Tải về</button>
          </div>
          <div className="vlist" style={{ marginTop: 12, maxHeight: 280, overflow: 'auto' }}>
            {list.items.slice(0, 80).map((it) => <div key={it.id} className="vrow"><span className="nm">{it.title}</span></div>)}
          </div>
        </>
      )}
      {msg && <p className={`note ${err ? 'err' : 'ok'}`}>{msg}</p>}
    </div>
  );
}
