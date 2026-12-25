import AppShell from '@/components/app/AppShell';
import JobDetail from '@/components/app/JobDetail';
import './page.css';

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell active="jobs">
      <JobDetail id={decodeURIComponent(id)} />
    </AppShell>
  );
}
