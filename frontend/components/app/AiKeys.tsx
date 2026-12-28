'use client';

import { useState } from 'react';
import Icon from '@/components/Icon/Icon';
import { api } from '@/lib/api';
import { usePoll } from '@/lib/hooks';

const TT: Record<string, { chu: string; lop: string }> = {
  ok: { chu: 'Dùng được', lop: 'done' }, sai: { chu: 'Key sai', lop: 'failed' }, het: { chu: 'Hết lượt', lop: 'you' },
};

export default function AiKeys() {
  const { data, reload } = usePoll(api.aiKeys, 15000);
  const [chu, setChu] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const keys = data?.keys || [];
  const hang = Object.entries(data?.providers || {}).filter(([, p]) => p.key_url);

  async function them() {
    setBusy(true); setMsg('');
    const r = await api.aiKeyAdd(chu).catch(() => null);
    const ok = !!r && r.ok !== false;
    setErr(!ok); setMsg(ok ? r.msg || 'Đã lưu key.' : r?.msg || 'Không lưu được key.');
    if (ok) setChu('');
    setBusy(false); reload();
  }

  return (
    <section className="glass panel2" id="ai-key">
      <h3><Icon name="key" /> AI key để dịch</h3>
      <p className="note">Không có key thì phụ đề chỉ được Google dịch tạm, câu chữ kém tự nhiên hơn. Key lưu trên máy này.</p>
      {keys.length > 0 && (
        <div className="vlist lg-keys">
          {keys.map((k) => (
            <div key={k.id} className="vrow">
              <span className="nm">{data?.providers?.[k.provider]?.ten || k.provider} <small>{k.key_che}</small></span>
              <span className={`badge ${TT[k.trang_thai]?.lop || 'pending'}`} title={k.msg}>{TT[k.trang_thai]?.chu || 'Chưa kiểm tra'}</span>
              <button type="button" className="btn2" onClick={() => api.aiKeyDel(k.id).then(reload, reload)}>Gỡ</button>
            </div>
          ))}
        </div>
      )}
      <div className="row">
        <input className="field" type="password" autoComplete="off" aria-label="AI key" placeholder="Dán key vào đây" value={chu} onChange={(e) => setChu(e.target.value)} />
        <button type="button" className="btn2 pri" disabled={busy || !chu.trim()} onClick={them}>{busy ? 'Đang kiểm tra…' : 'Lưu key'}</button>
      </div>
      {msg && <p className={`note ${err ? 'err' : 'ok'}`} role="status">{msg}</p>}
      {hang.length > 0 && (
        <p className="note">Lấy key ở: {hang.map(([k, p], i) => <span key={k}>{i > 0 && ', '}<a className="lg-text" href={p.key_url} target="_blank" rel="noreferrer">{p.ten}</a></span>)}</p>
      )}
    </section>
  );
}
