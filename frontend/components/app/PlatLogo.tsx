/* Logo nền tảng (ảnh lấy từ bộ logo của Mèo AI Studio). */
const NAMES: Record<string, string> = { dy: 'Douyin', bili: 'Bilibili', tt: 'TikTok', yt: 'YouTube', honggo: 'Hồng Quả', hg: 'Hồng Quả', fb: 'Facebook', file: 'Video có sẵn' };
const FILE: Record<string, string> = { dy: 'dy', bili: 'bili', tt: 'tt', yt: 'yt', honggo: 'hg', hg: 'hg' };

export default function PlatLogo({ ma, size = 28 }: { ma: string; size?: number }) {
  const key = (ma || '').toLowerCase();
  const f = FILE[key];
  if (!f) return <span className={`plat-logo plat-fb ${key}`} title={NAMES[key]} style={{ width: size, height: size }}>{(NAMES[key] || key || '?')[0]}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="plat-logo" src={`/platforms/${f}.png`} alt={NAMES[key] || key} width={size} height={size} style={{ width: size, height: size }} />;
}
