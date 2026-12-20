'use client';

import Icon from '@/components/Icon/Icon';
import { api } from '@/lib/api';
import { usePoll } from '@/lib/hooks';

export function Voices() {
  const { data, error, loading } = usePoll(api.giongList, 30000);
  const items = data?.items || [];
  return (
    <div className="glass panel2">
      <h3><Icon name="mic" /> Giọng đọc clone</h3>
      {loading && <div className="empty"><Icon name="loader" className="spin" /> Đang tải…</div>}
      {error && !loading && <div className="empty">Chưa kết nối server — bật CHAY-APP.bat để xem danh sách giọng.</div>}
      {!error && !loading && !items.length && <div className="empty">Chưa có giọng clone nào. Giọng mặc định sẽ được dùng khi lồng tiếng.</div>}
      <div className="vlist">{items.map((g) => <div key={g.path} className="vrow"><Icon name="mic" /><span className="nm">{g.ten}</span></div>)}</div>
    </div>
  );
}

export function SettingsInfo() {
  const dir = usePoll(api.dataDir, 30000);
  const hs = usePoll(api.health, 10000);
  const d = dir.data;
  return (
    <>
      <div className="glass panel2">
        <h3><Icon name="cpu" /> Server &amp; lưu trữ</h3>
        <p className="note" style={{ marginTop: 0 }}>Trạng thái: {hs.error ? <b style={{ color: '#c0392b' }}>chưa kết nối</b> : hs.data ? <b style={{ color: '#1d8a5c' }}>đang chạy</b> : '…'}</p>
        <p className="note">Thư mục dữ liệu: <b>{d?.root || d?.data_dir || '—'}</b>{d?.free_gb != null ? ` · còn trống ${d.free_gb} GB` : ''}</p>
      </div>
      <div className="glass panel2">
        <h3><Icon name="key" /> Cấu hình AI Key</h3>
        <p className="note" style={{ marginTop: 0 }}>Nhập key (Gemini, Groq, DeepSeek…) trong giao diện gốc của Mèo AI Studio hoặc file <code>config_keys.json</code> ở thư mục gốc. Key chỉ lưu trên máy của bạn.</p>
        <div className="row" style={{ marginTop: 10 }}>
          <a className="btn2" href="http://127.0.0.1:8770/" target="_blank" rel="noreferrer"><Icon name="link" /> Mở giao diện gốc để nhập key</a>
        </div>
      </div>
    </>
  );
}
