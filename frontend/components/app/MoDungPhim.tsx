'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

/** Chuyển sang trình dựng (opencut/, app Next khác nên phải tải lại trang). Có ?job= hoặc ?p= thì mở luôn video đó. */
export default function MoDungPhim() {
  const q = useSearchParams().toString();
  const [thieu, setThieu] = useState(false);

  useEffect(() => {
    fetch('/opencut/editor.html', { method: 'HEAD', cache: 'no-store' })
      .then((r) => { if (r.ok) window.location.replace(q ? `/opencut/nhap?${q}` : '/opencut/projects'); else setThieu(true); })
      .catch(() => setThieu(true));
  }, [q]);

  return (
    <div className="glass panel2"><div className="empty">
      {thieu ? 'Trình dựng phim chưa được cài. Hãy tắt ứng dụng, kiểm tra mạng rồi chạy lại CHAY-APP.bat.' : 'Đang mở trình dựng phim…'}
    </div></div>
  );
}
