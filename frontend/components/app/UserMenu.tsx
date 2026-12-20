'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon/Icon';
import { clearUser, getUser, initials, type User } from '@/lib/user';

const GUEST: User = { name: 'Khách', email: 'Chưa đăng nhập' };

/** Tên + avatar ở góc phải thanh trên; bấm mở menu Cài đặt / Đăng xuất (theo mẫu MediCheck). */
export default function UserMenu() {
  const router = useRouter();
  const [user, setUser] = useState<User>(GUEST);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { setUser(getUser() || GUEST); }, []);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', click); window.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', click); window.removeEventListener('keydown', key); };
  }, [open]);

  function logout() { clearUser(); router.push('/dang-nhap'); }

  return (
    <div className="um" ref={box}>
      <button type="button" className="um-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="um-name">{user.name}</span>
        <span className="um-av">{initials(user.name)}</span>
      </button>
      {open && (
        <div className="um-menu glass" role="menu">
          <div className="um-who"><b>{user.name}</b><small>{user.email}</small></div>
          <Link href="/app/cai-dat" role="menuitem" onClick={() => setOpen(false)}><Icon name="sliders" /> Cài đặt</Link>
          <button type="button" role="menuitem" className="out" onClick={logout}><Icon name="arrow" /> Đăng xuất</button>
        </div>
      )}
    </div>
  );
}
