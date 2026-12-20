'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon/Icon';
import './HeroDemo.css';

const LINK = 'v.douyin.com/aBc123';
const STEPS = [
  'Đang thu thập video…',
  'Đang làm sạch…',
  'Đang dịch & lồng tiếng…',
  'Đang viết tiêu đề, caption…',
  'Đang dựng & xuất…',
];

type Phase = 'typing' | 'running' | 'done';

/**
 * Thẻ demo ở hero: tự gõ liên kết → chạy các bước → phone từ mờ sang rõ → lặp lại.
 * Chỉ là minh họa giao diện, không gọi API.
 */
export default function HeroDemo() {
  const [phase, setPhase] = useState<Phase>('typing');
  const [text, setText] = useState('');
  const [p, setP] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setText(LINK);
      setPhase('done');
      setP(1);
      return;
    }

    let alive = true;
    let raf = 0;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(() => alive && fn(), ms));
    };

    const startRun = () => {
      setPhase('running');
      const t0 = performance.now();
      const dur = 5200;
      const tick = () => {
        if (!alive) return;
        const x = Math.min(1, (performance.now() - t0) / dur);
        setP(x);
        if (x < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          setPhase('done');
          later(cycle, 4200);
        }
      };
      raf = requestAnimationFrame(tick);
    };

    const cycle = () => {
      setPhase('typing');
      setText('');
      setP(0);
      let i = 0;
      const type = () => {
        i += 1;
        setText(LINK.slice(0, i));
        if (i < LINK.length) later(type, 65 + Math.random() * 55);
        else later(startRun, 650);
      };
      later(type, 1100);
    };

    cycle();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const step = Math.min(STEPS.length - 1, Math.floor(p * STEPS.length));
  const label = phase === 'typing' ? 'Chạy thử' : phase === 'running' ? 'Đang chạy' : 'Xong';
  const status =
    phase === 'typing' ? 'Đang chờ liên kết của bạn' : phase === 'running' ? STEPS[step] : 'Video sẵn sàng · 1:30';
  const blur = 16 * (1 - p);

  return (
    <div className="hd">

      <div className="hd-card">
        <div className="hd-head">
          <i /><i /><i />
          <span className="hd-ttl">ClipSyncAI · job mới</span>
          <span className="live"><u />live</span>
        </div>

        <div className="hd-idea">
          <small>LIÊN KẾT NGUỒN</small>
          <p>
            {text}
            <span className="caret" />
          </p>
          <span className="chip">Dịch: Tiếng Việt · Giọng: Nam B</span>
        </div>

        <div className="hd-run">
          <span className={`hd-btn ${phase}`}>
            <Icon name={phase === 'done' ? 'check' : 'loader'} className={phase === 'running' ? 'spin' : ''} />
            {label}
          </span>
          <div className="hd-prog">
            <div className="bar"><i style={{ width: `${p * 100}%` }} /></div>
            <small>{status}</small>
          </div>
        </div>

        <div className="hd-stage">
          <div className="hd-phone">
            <div className="scr">
              <div className="scene" style={{ filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none' }}>
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M10 26 12 6l14 10a26 26 0 0 1 12 0L52 6l2 20c4 5 4 14-1 20-5 6-13 8-21 8s-16-2-21-8c-5-6-5-15-1-20Z" fill="#f6c27a" />
                  <circle cx="23" cy="32" r="5" fill="#fff" /><circle cx="41" cy="32" r="5" fill="#fff" />
                  <circle cx="24" cy="33" r="3" fill="#2b2118" /><circle cx="40" cy="33" r="3" fill="#2b2118" />
                  <path d="M29 41h6l-3 3z" fill="#e8808a" />
                  <path d="M32 44v3M26 48c2 2 4 2 6 0 2 2 4 2 6 0M8 38l10 2M8 44l10-2M56 38l-10 2M56 44l-10-2" stroke="#2b2118" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                </svg>
              </div>
              <span className="wm"><Icon name="play" /> ClipSyncAI</span>
              <span className="cap">{phase === 'done' ? 'Sẵn sàng đăng' : 'ClipSyncAI đang dựng video của bạn'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
