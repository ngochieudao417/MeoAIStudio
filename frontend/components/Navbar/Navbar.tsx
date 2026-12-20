import { forwardRef } from 'react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle/ThemeToggle';
import CtaButton from '@/components/CtaButton/CtaButton';
import { NAV_LINKS } from '@/lib/content';
import './Navbar.css';

type Props = {
  /** true: nút CTA hiện sẵn (các trang không có cảnh cuộn). */
  ctaOn?: boolean;
  ctaHref?: string;
  ctaLabel?: string;
};

const Navbar = forwardRef<HTMLElement, Props>(function Navbar(
  { ctaOn = false, ctaHref = '/tai-ve', ctaLabel = 'Ứng dụng' },
  ref,
) {
  return (
    <header ref={ref} className={`nav glass-nav${ctaOn ? ' on' : ''}`} id="nav">
      <Link href="/" className="brand" aria-label="ClipSyncAI">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <linearGradient id="bg-mark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#5b7cf0" />
              <stop offset="1" stopColor="#2bc2fe" />
            </linearGradient>
          </defs>
          <rect width="24" height="24" rx="8" fill="url(#bg-mark)" />
          <path d="M9.5 7.5 17 12l-7.5 4.5z" fill="#fff" />
        </svg>
        <span>ClipSyncAI</span>
      </Link>

      <nav className="links" aria-label="Điều hướng chính">
        {NAV_LINKS.map((l) => (
          <Link key={l.href} href={l.href}>
            {l.label}
          </Link>
        ))}
      </nav>

      <div className="right">
        <ThemeToggle />
        <Link href="/dang-nhap" className="login">
          Đăng nhập
        </Link>
        <div className="navcta">
          <CtaButton href={ctaHref}>{ctaLabel}</CtaButton>
        </div>
      </div>
    </header>
  );
});

export default Navbar;
