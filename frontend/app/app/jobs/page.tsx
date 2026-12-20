import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import Process from '@/components/app/Process';
import '../page.css';

export default function JobsPage() {
  return (
    <AppShell active="jobs">
      <div className="app-h">
        <div><h1>Xử lý</h1><p>Lấy video, chọn chế độ rồi chạy; theo dõi hàng đợi ngay bên dưới.</p></div>
        <ServerBadge />
      </div>
      <Process />
    </AppShell>
  );
}
