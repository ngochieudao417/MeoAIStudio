'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

/** Nhúng trình dựng (opencut/, app Next khác) vào khung trang. Có ?job= hoặc ?p= thì mở luôn video đó. */
export default function DungPhim() {
  const q = useSearchParams().toString();
  const [co, setCo] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/opencut/editor.html', { method: 'HEAD', cache: 'no-store' }).then((r) => setCo(r.ok), () => setCo(false));
  }, []);

  if (!co) {
    return (
      <div className="empty">
        {co === null ? 'Đang mở trình dựng phim…' : 'Trình dựng phim chưa được cài. Hãy tắt ứng dụng, kiểm tra mạng rồi chạy lại CHAY-APP.bat.'}
      </div>
    );
  }
  return <iframe title="Trình dựng phim" src={q ? `/opencut/nhap?${q}` : '/opencut/projects'} allow="fullscreen; clipboard-write" />;
}
