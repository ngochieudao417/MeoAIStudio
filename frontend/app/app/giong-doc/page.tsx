import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import { Voices } from '@/components/app/Settings';
import '../page.css';

export default function VoicePage() {
  return (
    <AppShell active="voice">
      <div className="app-h">
        <div><h1>Giọng đọc</h1><p>Các giọng clone có sẵn để lồng tiếng.</p></div>
        <ServerBadge />
      </div>
      <Voices />
    </AppShell>
  );
}
