import { clamp, hexToRgb, mixRgb, type Rgb } from './math';

/** Màu cuối của các ký tự được đánh dấu nhấn mạnh (.hl). */
const HL_FINAL = hexToRgb('#5b7cf0');

const cache = new Map<string, Rgb>();
const rgb = (hex: string): Rgb => {
  let c = cache.get(hex);
  if (!c) {
    c = hexToRgb(hex);
    cache.set(hex, c);
  }
  return c;
};

const lastKey = new WeakMap<HTMLElement, string>();

export function getChars(root: HTMLElement | null): HTMLElement[] {
  return root ? Array.from(root.querySelectorAll<HTMLElement>('[data-c]')) : [];
}

/**
 * Hiện chữ từng ký tự theo tiến độ p (0..1):
 * vô hình (mờ) → trắng nhòe → xanh → màu cuối.
 */
export function paint(
  chars: HTMLElement[],
  p: number,
  spread: number,
  final: string,
  accent: string,
  ghost: string,
) {
  const n = chars.length;
  if (!n) return;
  const fin = rgb(final);
  const acc = rgb(accent);
  const gho = rgb(ghost);

  for (let i = 0; i < n; i++) {
    const el = chars[i];
    const t = clamp((p * (1 + spread) - i / n) / spread);
    let op = 0;
    let col: Rgb = gho;
    let blur = 8;

    if (t <= 0) {
      op = 0;
    } else if (t < 0.35) {
      const k = t / 0.35;
      op = k;
      blur = 8 - 6.5 * k;
    } else if (t < 0.7) {
      const k = (t - 0.35) / 0.35;
      op = 1;
      col = mixRgb(gho, acc, k);
      blur = 1.5 * (1 - k);
    } else {
      const k = (t - 0.7) / 0.3;
      op = 1;
      col = mixRgb(acc, el.dataset.hl ? HL_FINAL : fin, k);
      blur = 0;
    }

    const key = `${op.toFixed(3)}|${col[0] | 0},${col[1] | 0},${col[2] | 0}|${blur.toFixed(2)}`;
    if (lastKey.get(el) === key) continue;
    lastKey.set(el, key);
    el.style.opacity = String(op);
    el.style.color = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
    el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
  }
}
