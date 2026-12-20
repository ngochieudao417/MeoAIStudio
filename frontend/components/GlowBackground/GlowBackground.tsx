'use client';

import { useEffect, useRef } from 'react';
import { clamp, lerp, smooth, hexToRgb } from '@/lib/math';
import './GlowBackground.css';

const W = 96;
const H = 60;
const RND = 0.25;
const SEG = 48;

const CORE = hexToRgb('#8fd5f1');
const RIM = hexToRgb('#d2daff');

/** Bảng khóa theo q = scrollY / innerHeight (đã khớp từng khung với chuyển động mẫu). */
const KEYS = {
  q: [0, 0.03, 0.08, 0.18, 0.4, 0.66, 0.87, 1.15, 1.43, 1.8],
  tip: [0.3, 0.45, 0.65, 0.8, 0.95, 1.05, 1.05, 1.1, 1.3, 2.4],
  half: [0.34, 0.38, 0.38, 0.38, 0.38, 0.46, 0.66, 0.9, 1.6, 3.0],
  soft: [0.22, 0.26, 0.22, 0.22, 0.19, 0.16, 0.13, 0.1, 0.1, 0.1],
};

function sample(arr: number[], q: number) {
  const ks = KEYS.q;
  if (q <= ks[0]) return arr[0];
  if (q >= ks[ks.length - 1]) return arr[arr.length - 1];
  for (let i = 1; i < ks.length; i++) {
    if (q <= ks[i]) {
      const t = (q - ks[i - 1]) / (ks[i] - ks[i - 1]);
      return lerp(arr[i - 1], arr[i], t);
    }
  }
  return arr[arr.length - 1];
}

type Bowl = { tip: number; half: number; soft: number };

function draw(img: ImageData, b: Bowl, aspect: number) {
  const d = img.data;
  const { tip, half, soft } = b;

  // tip quá nhỏ: chưa có hình, trang trắng hoàn toàn
  if (tip < 0.02) {
    d.fill(255);
    return;
  }

  // Biên của "bát": 48 điểm, CX = half·aspect·(1 − yy/tip)^0.72
  const px: number[] = [];
  const py: number[] = [];
  for (let k = 0; k < SEG; k++) {
    const yy = -0.3 + ((tip + 0.3) * k) / (SEG - 1);
    px.push(half * aspect * Math.pow(Math.max(0, 1 - yy / tip), 0.72));
    py.push(yy);
  }

  let o = 0;
  for (let y = 0; y < H; y++) {
    const Y = (y + 0.5) / H;
    for (let x = 0; x < W; x++) {
      const X = Math.abs((x + 0.5) / W - 0.5) * aspect;

      // khoảng cách chính xác tới đoạn thẳng gần nhất của đường biên
      let best = Infinity;
      for (let k = 0; k < SEG - 1; k++) {
        const ax = px[k];
        const ay = py[k];
        const bx = px[k + 1] - ax;
        const by = py[k + 1] - ay;
        const l2 = bx * bx + by * by || 1e-9;
        const t = clamp(((X - ax) * bx + (Y - ay) * by) / l2);
        const dx = X - (ax + bx * t);
        const dy = Y - (ay + by * t);
        const dd = dx * dx + dy * dy;
        if (dd < best) best = dd;
      }
      let sd = Math.sqrt(best);
      const inside = Y < tip && X < half * aspect * Math.pow(Math.max(0, 1 - Y / tip), 0.72);
      if (inside) sd = -sd;
      sd -= RND;

      const g = 1 - smooth((sd + soft) / (2 * soft));
      let r: number, gg: number, bl: number;
      if (g < 0.38) {
        const e = smooth(g / 0.38);
        r = lerp(255, RIM[0], e);
        gg = lerp(255, RIM[1], e);
        bl = lerp(255, RIM[2], e);
      } else {
        const e = smooth((g - 0.38) / 0.62);
        r = lerp(RIM[0], CORE[0], e);
        gg = lerp(RIM[1], CORE[1], e);
        bl = lerp(RIM[2], CORE[2], e);
      }
      d[o++] = r;
      d[o++] = gg;
      d[o++] = bl;
      d[o++] = 255;
    }
  }
}

type Props = {
  /** true: ánh sáng đi theo cuộn trang (trang chủ). false: đứng yên ở trạng thái q = 0. */
  scrolling?: boolean;
};

/**
 * Nền "bát phát sáng": vẽ vào canvas 96×60 mỗi khung hình, CSS kéo giãn ra
 * toàn màn hình nên trình duyệt nội suy song tuyến tạo độ mềm như kính mờ.
 */
export default function GlowBackground({ scrolling = true }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;

    const img = ctx.createImageData(W, H);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cur: Bowl = { tip: -0.3, half: 0.3, soft: 0.1 };
    const t0 = performance.now();
    let raf = 0;

    const target = (): Bowl => {
      const q = scrolling ? window.scrollY / window.innerHeight : 0;
      return { tip: sample(KEYS.tip, q), half: sample(KEYS.half, q), soft: sample(KEYS.soft, q) };
    };

    const frame = (now: number) => {
      const tg = target();
      const intro = reduce ? 1 : clamp((now - t0 - 250) / 1050);

      if (intro < 1) {
        const e = smooth(intro);
        cur.tip = lerp(-0.3, tg.tip, e);
        cur.half = lerp(0.3, tg.half, e);
        cur.soft = lerp(0.1, tg.soft, e);
      } else {
        cur.tip += (tg.tip - cur.tip) * 0.12;
        cur.half += (tg.half - cur.half) * 0.12;
        cur.soft += (tg.soft - cur.soft) * 0.12;
      }

      // thở nhẹ khi đứng yên
      const idle = reduce ? 0 : 1;
      const view: Bowl = {
        tip: cur.tip + Math.sin(now * 0.00033 + 1.3) * 0.02 * idle,
        half: cur.half + Math.sin(now * 0.0005) * 0.015 * idle,
        soft: cur.soft,
      };

      draw(img, view, window.innerWidth / window.innerHeight);
      ctx.putImageData(img, 0, 0);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [scrolling]);

  return (
    <div className="atmo" aria-hidden="true">
      <canvas ref={ref} width={W} height={H} />
    </div>
  );
}
