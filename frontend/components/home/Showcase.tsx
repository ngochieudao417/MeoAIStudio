'use client';

import { useEffect, useRef } from 'react';
import Icon from '@/components/Icon/Icon';
import './Showcase.css';

const SOURCES = ['Douyin', 'TikTok', 'YouTube', 'Tải lên'];
const STEPS = ['Thu thập', 'Làm sạch', 'Dịch', 'Lồng tiếng', 'Dựng'];
const OUTPUTS = [
  { title: 'Bản đã làm sạch', cap: 'BẢN GỐC, KHÔNG LOGO', dur: '1:30', tag: 'S2', hl: 'KHÔNG LOGO' },
  { title: 'Dịch & lồng tiếng Việt ✨', cap: 'XIN CHÀO, CHÀO MỪNG BẠN', dur: '1:30', tag: 'S4', hl: 'CHÀO MỪNG' },
  { title: 'Bản hoàn chỉnh, sẵn sàng đăng', cap: 'SẴN SÀNG ĐĂNG', dur: '1:30', tag: 'S6', hl: 'SẴN SÀNG' },
];

/** Khối giới thiệu kiểu Clipify: tiêu đề + thẻ Studio bên trái, 3 clip dọc bên phải. */
export default function Showcase({ onVisible }: { onVisible?: (v: boolean) => void }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && el.classList.add('in'),
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="sc" id="studio" ref={ref}>
      <div className="sc-head">
        <span className="sc-badge"><Icon name="scissors" /> Mới · Dựng video bằng AI</span>
        <h2>
          Từ một liên kết đến <em>video sẵn sàng đăng</em>
        </h2>
        <p>
          Dán liên kết video viral. ClipSyncAI thu thập, làm sạch, dịch, lồng tiếng, viết tiêu đề rồi dựng thành video dọc có
          phụ đề, sẵn sàng đăng chỉ sau vài phút.
        </p>
      </div>

      <div className="sc-body">
        <div className="sc-card">
          <div className="sc-bar">
            <i /><i /><i />
            <span>ClipSyncAI · Studio</span>
            <b>5 bước xong</b>
          </div>
          <div className="sc-link">
            <small>DÁN LIÊN KẾT</small>
            <div><Icon name="link" /> https://v.douyin.com/<span>••••••</span></div>
          </div>
          <div className="sc-chips">{SOURCES.map((s) => <span key={s}>{s}</span>)}</div>
          <div className="sc-video">
            <div className="sc-glow" />
            <span className="sc-play"><Icon name="play" /></span>
            <span className="sc-dur">1:30</span>
          </div>
          <div className="sc-track">
            {STEPS.map((s, i) => (
              <span key={s}><em>S{i + 1}</em>{s}</span>
            ))}
          </div>
          <small className="sc-foot">5 bước đã hoàn tất · minh hoạ</small>
        </div>

        <div className="sc-clips">
          {OUTPUTS.map((o, i) => (
            <figure key={o.title} className={`sc-clip c${i + 1}`}>
              <figcaption>{o.title}</figcaption>
              <div className="sc-phone">
                <span className="sc-score"><Icon name="check" /> {o.tag}</span>
                <span className="sc-t">{o.dur}</span>
                <span className="sc-sub">
                  {o.cap.split(o.hl)[0]}<mark>{o.hl}</mark>{o.cap.split(o.hl)[1]}
                </span>
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
