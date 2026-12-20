'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon/Icon';
import Collector from './Collector';
import RecentJobs from './RecentJobs';
import { JobSetup, WaitSrt, PENDING_KEY } from './JobSetup';

/** Trang Xử lý: lấy video → thiết lập & chạy → hàng đợi (gộp Thu thập + Job). */
export default function Process() {
  const [paths, setPaths] = useState<string[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    try {
      const p = JSON.parse(sessionStorage.getItem(PENDING_KEY) || '[]');
      if (p.length) setPaths(p);
      sessionStorage.removeItem(PENDING_KEY);
    } catch { /* bỏ qua */ }
  }, []);

  const add = (more: string[]) => setPaths((s) => [...new Set([...s, ...more])]);

  return (
    <>
      <h2 className="rj" style={{ marginTop: 0 }}>1. Lấy video</h2>
      <Collector onFetched={add} />
      <p className="note" style={{ marginTop: 8 }}>
        Muốn xử lý video đã có? <Link href="/app/thu-vien" style={{ textDecoration: 'underline' }}>Chọn từ Thư viện</Link>.
      </p>

      {paths.length > 0 && (
        <>
          <h2 className="rj">2. Thiết lập &amp; chạy</h2>
          <JobSetup paths={paths} onClear={() => setPaths([])} onStarted={() => { setPaths([]); setTick((t) => t + 1); }} />
        </>
      )}

      <h2 className="rj"><Icon name="layers" /> {paths.length ? '3. ' : '2. '}Hàng đợi</h2>
      <WaitSrt key={`w${tick}`} />
      <RecentJobs key={`r${tick}`} />
    </>
  );
}
