'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon/Icon';
import PlatLogo from './PlatLogo';
import { api, crawlAndWait, nenTangTuLink, NEN_TANG } from '@/lib/api';
import { Honggo } from './Collect';

const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'detail', label: 'Theo link', icon: 'link' },
  { key: 'search', label: 'Theo từ khóa', icon: 'search' },
  { key: 'creator', label: 'Theo kênh', icon: 'user' },
  { key: 'honggo', label: 'Hồng Quả', icon: 'download' },
];

const MODES: { key: 'detail' | 'search' | 'creator'; label: string; icon: IconName; placeholder: string }[] = [
  { key: 'detail', label: 'Theo link', icon: 'link', placeholder: 'Dán link video, mỗi dòng một link…' },
  { key: 'search', label: 'Theo từ khóa', icon: 'search', placeholder: 'Nhập từ khóa cần tìm…' },
  { key: 'creator', label: 'Theo kênh', icon: 'user', placeholder: 'Dán link trang kênh, mỗi dòng một kênh…' },
];

type Phase = 'idle' | 'login' | 'crawl' | 'done' | 'error';

type Tab = 'detail' | 'search' | 'creator' | 'honggo';

export default function Collector({ onFetched }: { onFetched?: (paths: string[]) => void }) {
  const [tab, setTab] = useState<Tab>('detail');
  const mode = (tab === 'search' || tab === 'creator' ? tab : 'detail') as 'detail' | 'search' | 'creator';
  const [text, setText] = useState('');
  const [plat, setPlat] = useState('dy');
  const [count, setCount] = useState(5);
  const [phase, setPhase] = useState<Phase>('idle');
  const [got, setGot] = useState(0);
  const [msg, setMsg] = useState('');
  const [needLogin, setNeedLogin] = useState('');
  const cur = MODES.find((m) => m.key === mode)!;
  const busy = phase === 'login' || phase === 'crawl';

  async function run() {
    setNeedLogin('');
    const input = text.trim();
    if (!input) { setPhase('error'); setMsg('Hãy nhập nguồn trước khi chạy.'); return; }

    // nền tảng: tự nhận từ link, từ khóa/kênh thì dùng ô chọn
    let platform = plat;
    if (mode === 'detail') {
      const first = input.split(/[\s,]+/).filter(Boolean)[0] || '';
      platform = nenTangTuLink(first);
      if (!platform) { setPhase('error'); setMsg('Không nhận diện được nền tảng của link. Hỗ trợ: Douyin, Bilibili, YouTube, TikTok.'); return; }
    } else if (mode === 'creator') {
      platform = nenTangTuLink(input) || plat;
    }

    try {
      setPhase('login'); setMsg('Đang kiểm tra đăng nhập…');
      const lg = await api.login();
      if (lg.trang_thai?.[platform] === 'out' && ['dy', 'bili'].includes(platform)) {
        setPhase('error'); setNeedLogin(platform);
        setMsg(`Cần đăng nhập ${NEN_TANG.find((n) => n.ma === platform)?.ten || platform} trước khi cào.`);
        return;
      }

      setPhase('crawl'); setMsg('Đang lấy video…');
      const before = new Set(((await api.files()).files || []).map((f) => f.p));
      const body: Record<string, unknown> = { platform, type: mode, input, count: String(mode === 'detail' ? input.split(/[\s,]+/).filter(Boolean).length : count) };
      const r = await crawlAndWait(body, (l) => setMsg(l));
      if (!r.ok) { setPhase('error'); setMsg(r.msg || 'Không lấy được video.'); return; }

      const after = (await api.files()).files || [];
      const fresh = after.filter((f) => !before.has(f.p));
      setGot(fresh.length);
      if (fresh.length) onFetched?.(fresh.map((f) => f.p));
      setPhase('done');
      setMsg(fresh.length ? `Đã lấy ${fresh.length} video về Thư viện và chọn sẵn để xử lý bên dưới.` : 'Không có video mới (có thể đã tải trước đó). Dùng \"Chọn từ Thư viện\" để xử lý lại.');
    } catch {
      setPhase('error'); setMsg('Không kết nối được server. Hãy chạy CHAY-APP.bat rồi thử lại.');
    }
  }

  if (tab === 'honggo') {
    return (
      <>
        <div className="cj-modes" role="tablist" style={{ marginBottom: 14 }}>
          {TABS.map((m) => (
            <button key={m.key} role="tab" aria-selected={tab === m.key} className={tab === m.key ? 'on' : ''} onClick={() => setTab(m.key)}>
              <Icon name={m.icon} /> {m.label}
            </button>
          ))}
        </div>
        <Honggo />
      </>
    );
  }

  return (
    <div className="cj glass">
      <div className="cj-modes" role="tablist">
        {TABS.map((m) => (
          <button key={m.key} role="tab" aria-selected={tab === m.key} className={tab === m.key ? 'on' : ''} onClick={() => { setTab(m.key); setMsg(''); setPhase('idle'); }}>
            <Icon name={m.icon} /> {m.label}
          </button>
        ))}
      </div>
      <textarea className="cj-in" placeholder={cur.placeholder} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      {mode === 'detail' ? (
        <div className="pchips" aria-label="Nền tảng hỗ trợ">
          {NEN_TANG.map((n) => (
            <span key={n.ma} className="pchip auto"><PlatLogo ma={n.ma} size={22} /> {n.ten}</span>
          ))}
        </div>
      ) : (
        <div className="pchips" role="radiogroup" aria-label="Nền tảng">
          {NEN_TANG.map((n) => (
            <button key={n.ma} type="button" role="radio" aria-checked={plat === n.ma} className={`pchip${plat === n.ma ? ' on' : ''}`} onClick={() => setPlat(n.ma)}>
              <PlatLogo ma={n.ma} size={22} /> {n.ten}
            </button>
          ))}
        </div>
      )}
      {mode !== 'detail' && (
        <div className="row" style={{ marginBottom: 6 }}>
          <label className="note" style={{ margin: 0 }}>Số lượng video&nbsp;
            <input className="field" style={{ width: 90, minWidth: 0 }} type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.max(1, +e.target.value || 1))} />
          </label>
        </div>
      )}

      {msg && (
        <p className={`note ${phase === 'error' ? 'err' : phase === 'done' ? 'ok' : ''}`}>
          {busy && <Icon name="loader" className="spin" />} {msg}
          {needLogin && <> <button className="btn2" style={{ height: 32, marginLeft: 8 }} onClick={() => api.openLogin([needLogin])}>Đăng nhập trình duyệt</button></>}
          {phase === 'done' && !!got && <> <Link href="/app/thu-vien" style={{ textDecoration: 'underline' }}>Mở Thư viện</Link></>}
        </p>
      )}

      <div className="cj-foot">
        <span><Icon name="clock" /> Video lấy về được lưu vào Thư viện và chọn sẵn để xử lý ngay bên dưới.</span>
        <button type="button" className="cj-run" onClick={run} disabled={busy} style={{ opacity: busy ? 0.7 : 1 }}>
          <Icon name={busy ? 'loader' : 'download'} className={busy ? 'spin' : ''} /> {busy ? 'Đang lấy…' : 'Lấy video'}
        </button>
      </div>
    </div>
  );
}
