import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import Library from '@/components/app/Library';
import '../page.css';

export default function LibraryPage() {
  return (
    <AppShell active="lib">
      <div className="app-h">
        <div><h1>Thư viện</h1><p>Video đã tải về — chọn để render, dò quảng cáo hoặc mở thư mục.</p></div>
        <ServerBadge />
      </div>
      <Library />
    </AppShell>
  );
}
