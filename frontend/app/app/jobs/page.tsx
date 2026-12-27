import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import Flow from '@/components/app/Flow';
import '../page.css';
import '../flow.css';

export default function JobsPage() {
  return (
    <AppShell active="jobs">
      <div className="app-h">
        <div><h1>Tạo video</h1><p>Dán link, xem lại bản dịch, rồi đăng lên các nền tảng.</p></div>
        <ServerBadge />
      </div>
      <Flow />
    </AppShell>
  );
}
