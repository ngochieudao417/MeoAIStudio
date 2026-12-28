'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Composer from './Composer';
import JobList from './JobList';

/** Trang Tạo video: dán link ở trên, danh sách job ở dưới. */
export default function Flow() {
  const router = useRouter();
  const [lan, setLan] = useState(0);
  return (
    <>
      <Composer onStarted={(ids) => (ids.length === 1 ? router.push(`/app/jobs/${ids[0]}`) : setLan((n) => n + 1))} />
      <h2 className="rj">Video của bạn</h2>
      <JobList key={lan} trong="Chưa có video nào. Dán link ở trên để bắt đầu." />
    </>
  );
}
