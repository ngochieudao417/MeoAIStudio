import { forwardRef, type ElementType } from 'react';
import './RevealText.css';

export type Seg = { t: string; hl?: boolean };

type Props = {
  as?: ElementType;
  lines: Seg[][];
  className?: string;
  id?: string;
};

/**
 * Render chữ thành từng ký tự (data-c) để hook `paint()` điều khiển
 * độ mờ / màu / blur theo thời gian hoặc theo cuộn trang.
 * Từ được bọc inline-block nowrap nên không bao giờ ngắt giữa từ.
 */
const RevealText = forwardRef<HTMLElement, Props>(function RevealText(
  { as: Tag = 'p', lines, className, id },
  ref,
) {
  const label = lines.map((l) => l.map((s) => s.t).join('')).join(' ');
  return (
    <Tag ref={ref} id={id} className={`rv ${className ?? ''}`} aria-label={label}>
      {lines.map((line, li) => (
        <span key={li} className="rv-line">
          {line.map((seg, si) =>
            seg.t.split(/(\s+)/).map((tok, ti) =>
              /^\s+$/.test(tok) ? (
                ' '
              ) : (
                <span key={`${si}-${ti}`} className="rv-w" aria-hidden="true">
                  {Array.from(tok).map((ch, ci) => (
                    <span key={ci} data-c="" data-hl={seg.hl ? '1' : undefined}>
                      {ch}
                    </span>
                  ))}
                </span>
              ),
            ),
          )}
          {li < lines.length - 1 && (
            <>
              {' '}
              <br className="rv-br" />{' '}
            </>
          )}
        </span>
      ))}
    </Tag>
  );
});

export default RevealText;
