import { Suspense } from 'react';
import AppShell from '@/components/app/AppShell';
import DungPhim from '@/components/app/DungPhim';
import '../page.css';

export default function DungPhimPage() {
  return (
    <AppShell active="edit" full>
      <Suspense><DungPhim /></Suspense>
    </AppShell>
  );
}
