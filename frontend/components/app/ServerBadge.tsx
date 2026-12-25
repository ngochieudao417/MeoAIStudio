'use client';

import Icon from '@/components/Icon/Icon';
import { useOnline } from '@/lib/hooks';

export default function ServerBadge() {
  const s = useOnline();
  if (s === 'checking') return <span className="ok-pill chk"><Icon name="loader" className="spin" /> Đang kiểm tra server…</span>;
  if (s === 'offline')
    return <span className="ok-pill off" title="Chạy CHAY-APP.bat để bật server Mèo AI Studio (cổng 8770)"><Icon name="alert" /> Chưa kết nối server · đang xem dữ liệu minh hoạ</span>;
  return <span className="ok-pill"><Icon name="cpu" /> Server sẵn sàng</span>;
}
