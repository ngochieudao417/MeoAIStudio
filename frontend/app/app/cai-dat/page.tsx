import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import { SettingsInfo } from '@/components/app/Settings';
import { LoginCards } from '@/components/app/Collect';
import '../page.css';

export default function SettingsPage() {
  return (
    <AppShell active="set">
      <div className="app-h">
        <div><h1>Cài đặt</h1><p>Server, thư mục dữ liệu, tài khoản và AI key.</p></div>
        <ServerBadge />
      </div>
      <SettingsInfo />
      <LoginCards />
    </AppShell>
  );
}
