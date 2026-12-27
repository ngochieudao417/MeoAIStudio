import { Suspense } from 'react';
import AppShell from '@/components/app/AppShell';
import MoDungPhim from '@/components/app/MoDungPhim';
import '../page.css';

export default function DungPhimPage() {
  return (
    <AppShell active="edit">
      <div className="app-h"><div><h1>Dựng phim</h1><p>Cắt ghép, thêm chữ, nhạc và hiệu ứng ngay trong trình duyệt.</p></div></div>
      <Suspense><MoDungPhim /></Suspense>
    </AppShell>
  );
}
