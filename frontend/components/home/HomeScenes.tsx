'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import GlowBackground from '@/components/GlowBackground/GlowBackground';
import Navbar from '@/components/Navbar/Navbar';
import Link from 'next/link';
import HeroDemo from '@/components/home/HeroDemo';
import Showcase from '@/components/home/Showcase';
import RevealText from '@/components/RevealText/RevealText';
import Icon, { type IconName } from '@/components/Icon/Icon';
import { getChars, paint } from '@/lib/reveal';
import { clamp } from '@/lib/math';

const fu = (d: string) => ({ '--d': d }) as CSSProperties;

/** Ba cảnh xếp chồng: Hero → Statement (ghim, chữ hiện theo cuộn) → Dark split. */
export default function HomeScenes() {
  const navRef = useRef<HTMLElement>(null);
  const h1Ref = useRef<HTMLElement>(null);
  const h2Ref = useRef<HTMLElement>(null);
  const splitRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const visRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const h1 = getChars(h1Ref.current);
    const h2 = getChars(h2Ref.current);

    const heroPaint = (p: number) =>
      paint(h1, p, 0.35, document.documentElement.dataset.theme === 'dark' ? '#e8eefc' : '#0b1d3a', '#3f7cff', document.documentElement.dataset.theme === 'dark' ? '#0b1d3a' : '#ffffff');
    const darkPaint = (p: number) => paint(h2, p, 0.35, '#ffffff', '#cfe3ff', '#8d9bdc');

    heroPaint(reduce ? 1 : 0);
    darkPaint(0);

    const onScroll = () => {
      const vh = window.innerHeight;
      const q = window.scrollY / vh;

      // Nút CTA trên navbar hiện khi cuộn qua hero
      navRef.current?.classList.toggle('on', q > 0.9);

      // Dark split: tiêu đề hiện theo vị trí mép trên panel
      const top = splitRef.current ? splitRef.current.getBoundingClientRect().top : vh;
      const p2 = clamp((0.8 - top / vh) / 0.65);
      darkPaint(p2);
      rowRef.current?.classList.toggle('in', p2 > 0.92);

      // Khối hình bên phải thu nhỏ dần về 1 khi panel lên tới đỉnh
      if (visRef.current) {
        const sc = 1.08 - 0.08 * clamp(1 - top / vh);
        visRef.current.style.transform = `scale(${sc})`;
      }
    };

    let raf = 0;
    let started = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      if (!started) {
        started = true;
        document.body.classList.add('ready');
      }
      const p = reduce ? 1 : clamp((now - t0 - 350) / 1250);
      heroPaint(p);
      if (p < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    const mo = new MutationObserver(() => heroPaint(1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.body.classList.remove('ready');
    };
  }, []);

  return (
    <>
      <GlowBackground />
      <Navbar ref={navRef} />
      <main className="scenes">
        {/* ===== 1. HERO (bố cục Clipify: chữ trái, thẻ demo phải) ===== */}
        <section className="hero" id="hero">

          <div className="hero-badge fade-up" style={fu('.2s')}>
            <Icon name="sparkles" /> Dán một liên kết, xem thử ngay trên trang này
          </div>
          <RevealText
            as="h1"
            ref={h1Ref}
            className="hero-h1"
            lines={[[{ t: 'Biến video viral thành' }], [{ t: 'video của bạn', hl: true }]]}
          />
          <p className="hero-sub fade-up" style={fu('1.1s')}>
            Dán một liên kết, ClipSyncAI tự làm sạch, dịch, lồng tiếng và dựng thành video sẵn sàng đăng chỉ sau vài phút.
            Không cần dựng phim, không cần ghép tay.
          </p>
          <div className="hero-ctas fade-up" style={fu('1.25s')}>
            <Link href="/tai-ve" className="hb-main">
              Tạo video của tôi <Icon name="arrow" />
            </Link>
            <Link href="/#quy-trinh" className="hb-ghost">
              <Icon name="play" /> Xem cách hoạt động
            </Link>
          </div>
          <p className="hero-micro fade-up" style={fu('1.35s')}>
            Dùng key AI của chính bạn · Dữ liệu ở lại trên máy
            <br />
            Đã có tài khoản? <Link href="/dang-nhap">Đăng nhập</Link>
          </p>
          <div className="hero-strip fade-up" style={fu('1.45s')}>
            <span>Làm sạch + dịch + lồng tiếng</span>
            <span>Xong sau vài phút</span>
            <span>Không cần biết dựng phim</span>
          </div>

          <HeroDemo />
        </section>

        {/* ===== 2. SHOWCASE (kiểu Clipify) ===== */}
        <Showcase />

        {/* ===== 3. DARK SPLIT ===== */}
        {/* ===== 3. KHỐI GRADIENT: lợi ích + xem trước video ===== */}
        <section className="split" id="split" ref={splitRef}>
          <div className="sp-in">
            <div className="l">
              <span className="sp-badge glass-dark"><Icon name="zap" /> Dành cho người làm kênh</span>
              <RevealText
                as="h2"
                ref={h2Ref}
                className="split-h2"
                lines={[[{ t: 'Trợ lý dựng video' }], [{ t: 'làm việc như bạn làm' }]]}
              />
              <p className="sp-sub">
                Nhanh hơn. Sạch hơn. Không còn ghép tay. ClipSyncAI chạy thu thập, làm sạch, dịch, lồng tiếng và dựng - để bạn tập
                trung vào nội dung.
              </p>
              <div className="sp-list" ref={rowRef}>
                {[
                  { i: 'eraser', t: 'Làm sạch tự động', d: 'Cắt quảng cáo, xóa watermark và chữ cứng.' },
                  { i: 'languages', t: 'Dịch & lồng tiếng', d: 'Giọng đọc tự nhiên, phụ đề khớp thời gian.' },
                  { i: 'cpu', t: 'Render bằng GPU', d: 'Video dọc 9:16 · 1080p xuất rất nhanh.' },
                ].map((f, k) => (
                  <div className="sp-item glass-dark" key={f.t} style={fu(`${k * 0.12}s`)}>
                    <span className="sp-ic"><Icon name={f.i as IconName} /></span>
                    <div>
                      <h3>{f.t}</h3>
                      <p>{f.d}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Link href="/tai-ve" className="sp-cta">
                Tạo video của tôi <Icon name="arrow" />
              </Link>
            </div>

            <div className="r">
              <div className="vis" ref={visRef}>
                <div className="vis-card glass-dark">
                  <div className="phone">
                    <div className="scr">
                      <span className="wm"><Icon name="play" /> ClipSyncAI</span>
                      <svg viewBox="0 0 64 64" className="cat" aria-hidden="true">
                        <path d="M10 26 12 6l14 10a26 26 0 0 1 12 0L52 6l2 20c4 5 4 14-1 20-5 6-13 8-21 8s-16-2-21-8c-5-6-5-15-1-20Z" fill="#f6c27a" />
                        <circle cx="23" cy="32" r="5" fill="#fff" />
                        <circle cx="41" cy="32" r="5" fill="#fff" />
                        <circle cx="24" cy="33" r="3" fill="#2b2118" />
                        <circle cx="40" cy="33" r="3" fill="#2b2118" />
                        <path d="M29 41h6l-3 3z" fill="#e8808a" />
                        <path d="M32 44v3M26 48c2 2 4 2 6 0 2 2 4 2 6 0M8 38l10 2M8 44l10-2M56 38l-10 2M56 44l-10-2" stroke="#2b2118" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                      </svg>
                      <span className="sub">Xin chào, chào mừng<br />bạn đến với kênh!</span>
                      <span className="cap">Sẵn sàng đăng</span>
                    </div>
                  </div>
                  <div className="chip c1"><Icon name="check" /> S2 Làm sạch · xong</div>
                  <div className="chip c2">
                    <Icon name="languages" /> Dịch &amp; lồng tiếng · 40%
                    <span className="bar"><i /></span>
                  </div>
                  <div className="chip c3"><Icon name="cpu" /> 9:16 · 1080p · GPU</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
