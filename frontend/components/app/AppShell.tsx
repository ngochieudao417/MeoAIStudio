'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon/Icon';
import UserMenu from './UserMenu';
import ThemeToggle from '@/components/ThemeToggle/ThemeToggle';
import { api } from '@/lib/api';
import { usePoll } from '@/lib/hooks';
import './AppShell.css';

const MENU: { label: string; href: string; icon: IconName; key: string }[] = [
  { label: 'Tổng quan', href: '/app', icon: 'home', key: 'home' },
  { label: 'Tạo video', href: '/app/jobs', icon: 'layers', key: 'jobs' },
  { label: 'Duyệt video', href: '/app/duyet-video', icon: 'check', key: 'review' },
  { label: 'Thư viện', href: '/app/thu-vien', icon: 'film', key: 'lib' },
  { label: 'Dựng phim', href: '/app/dung-phim', icon: 'scissors', key: 'edit' },
  { label: 'Giọng đọc', href: '/app/giong-doc', icon: 'mic', key: 'voice' },
  { label: 'Cài đặt', href: '/app/cai-dat', icon: 'sliders', key: 'set' },
];

export default function AppShell({ active, full = false, children }: { active: string; full?: boolean; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const keys = usePoll(api.aiKeys, 30000);
  const soKey = keys.data?.keys?.filter((k) => k.trang_thai === 'ok').length ?? 0;

  useEffect(() => {
    setCollapsed(localStorage.getItem('clipsyncai_side') === '1');
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem('clipsyncai_side', c ? '0' : '1');
      return !c;
    });
  };

  return (
    <div className={`shell${collapsed ? ' is-collapsed' : ''}${open ? ' is-open' : ''}`}>
      {open && <button className="shell-backdrop" aria-label="Đóng menu" onClick={() => setOpen(false)} />}
      <aside className="shell-side">
        <div className="shell-brandrow">
          <Link href="/" className="shell-brand" title="Về trang chủ">
            <span className="shell-logo"><Icon name="play" /></span>
            <span className="lbl">ClipSyncAI</span>
          </Link>
          <button className="shell-collapse" onClick={toggle} aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}>
            <Icon name={collapsed ? 'chevright' : 'chevleft'} />
          </button>
        </div>
        <nav>
          {MENU.map((m) => (
            <Link key={m.key} href={m.href} className={m.key === active ? 'a' : ''} title={m.label} onClick={() => setOpen(false)}>
              <Icon name={m.icon} /> <span className="lbl">{m.label}</span>
            </Link>
          ))}
        </nav>
        <Link href="/app/cai-dat#ai-key" className={`keybox${soKey ? '' : ' none'}`} title="AI key">
          <b><Icon name="key" /> <span className="lbl">AI key</span></b>
          <small className="lbl">{!keys.data ? 'Chưa rõ' : soKey ? `${soKey} key dùng được` : 'Chưa có key'}</small>
        </Link>
      </aside>
      <div className="shell-col">
        <header className="shell-top">
          <button className="shell-burger" onClick={() => setOpen(true)} aria-label="Mở menu"><Icon name="menu" /></button>
          <span className="shell-crumb">Bảng điều khiển</span>
          <div className="shell-top-r">
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <div className={`shell-main${full ? ' is-full' : ''}`}>{children}</div>
      </div>
    </div>
  );
}
