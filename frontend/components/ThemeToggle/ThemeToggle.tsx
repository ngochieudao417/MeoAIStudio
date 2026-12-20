'use client';

import { useEffect, useState } from 'react';
import './ThemeToggle.css';

type Theme = 'light' | 'dark';
const KEY = 'clipsyncai_theme';

function apply(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {}
}

/** Nút sáng/tối kiểu MediCheck: công tắc bầu trời, mặt trời ↔ mặt trăng, mây ↔ sao. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    const cur = document.documentElement.dataset.theme;
    setTheme(cur === 'dark' ? 'dark' : 'light');
  }, []);

  const toggle = () => {
    const next: Theme = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    apply(next);
  };

  return (
    <button
      type="button"
      className={`theme-toggle theme-toggle--${theme}`}
      onClick={toggle}
      aria-label={theme === 'light' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
      title={theme === 'light' ? 'Giao diện tối' : 'Giao diện sáng'}
    >
      <svg className="tt-day" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <rect width="100" height="50" fill="#6689b3" />
        <circle cx="-8" cy="27" r="82" fill="#6c8fb7" />
        <circle cx="-8" cy="27" r="64" fill="#7395bb" />
        <circle cx="-8" cy="27" r="47" fill="#7b9cc0" />
        <circle cx="-8" cy="27" r="31" fill="#82a2c3" />
        <circle cx="94" cy="8" r="20" fill="#c1d2e1" />
        <circle cx="107" cy="21" r="20" fill="#f8fbfd" />
        <circle cx="58" cy="52" r="17" fill="#c1d2e1" />
        <circle cx="69" cy="57" r="19" fill="#f8fbfd" />
        <circle cx="84" cy="49" r="18" fill="#d7e3ed" />
        <circle cx="98" cy="56" r="20" fill="#f8fbfd" />
      </svg>
      <span className="tt-stars" aria-hidden="true"><i /><i /><i /></span>
      <span className="tt-thumb" aria-hidden="true" />
    </button>
  );
}
