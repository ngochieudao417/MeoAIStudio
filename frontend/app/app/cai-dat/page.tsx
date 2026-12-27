import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import { SettingsInfo } from '@/components/app/Settings';
import { LoginCards } from '@/components/app/Collect';
import AiKeys from '@/components/app/AiKeys';
import PublishAccounts from '@/components/app/PublishAccounts';
import '../page.css';
import '../flow.css';

export default function SettingsPage() {
  return (
    <AppShell active="set">
      <div className="app-h">
        <div><h1>Cài đặt</h1><p>AI key, tài khoản nguồn, tài khoản đăng bài và nơi lưu dữ liệu.</p></div>
        <ServerBadge />
      </div>
      <AiKeys />
      <LoginCards />
      <PublishAccounts />
      <SettingsInfo />
    </AppShell>
  );
}
