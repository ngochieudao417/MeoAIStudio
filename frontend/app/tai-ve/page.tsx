import GlowBackground from '@/components/GlowBackground/GlowBackground';
import Navbar from '@/components/Navbar/Navbar';
import Icon from '@/components/Icon/Icon';
import CtaButton from '@/components/CtaButton/CtaButton';
import './page.css';

const REQS = [
  { icon: 'check', text: 'Windows x64' },
  { icon: 'cpu', text: 'Nên có card đồ họa để render nhanh hơn' },
  { icon: 'key', text: 'API key riêng cho tính năng AI (Gemini, Groq, DeepSeek…)' },
  { icon: 'alert', text: 'Chưa có bản macOS' },
] as const;

const STEPS = ['Cài đặt bộ cài', 'Nhập API key', 'Đăng nhập nền tảng (quét QR)', 'Dán link và chạy'];

export default function TaiVePage() {
  return (
    <>
      <GlowBackground scrolling={false} />
      <Navbar />
      <main className="dl">
        <section className="dl-hero">
          <span className="pill"><Icon name="shield" /> Chạy cục bộ trên Windows</span>
          <h1>Tải <em>ClipSyncAI</em><br />cho Windows</h1>
          <p>Cài một lần, nhập key AI của bạn, rồi dán link. Mọi video và tài khoản ở lại trên máy bạn.</p>
          <div className="dl-cta">
            <CtaButton href="#" large>Tải bộ cài (.exe)</CtaButton>
            <a className="dl-ghost glass" href="/#quy-trinh"><Icon name="filetext" /> Xem hướng dẫn</a>
          </div>
          <small>Phiên bản và dung lượng sẽ hiển thị tại đây khi có bản phát hành chính thức.</small>
        </section>

        <section className="dl-cards">
          <div className="glass dl-card">
            <b className="lb">YÊU CẦU</b>
            {REQS.map((r) => (
              <div key={r.text} className="req"><Icon name={r.icon} /> {r.text}</div>
            ))}
          </div>
          <div className="glass dl-card">
            <b className="lb">4 BƯỚC ĐẦU TIÊN</b>
            <ol>
              {STEPS.map((s, i) => (
                <li key={s}><span>{i + 1}</span>{s}</li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </>
  );
}
