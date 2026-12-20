import Icon from '@/components/Icon/Icon';
import { FEATURES } from '@/lib/content';

function Mock({ kind }: { kind: 'collect' | 'clean' | 'dub' | 'ai' }) {
  if (kind === 'collect')
    return (
      <div className="mock">
        <div className="inp"><Icon name="link" /> Dán link video, mỗi dòng một link</div>
        <div className="chips">
          <span className="chp on"><Icon name="link" /> Link</span>
          <span className="chp"><Icon name="search" /> Từ khóa</span>
          <span className="chp"><Icon name="user" /> Kênh</span>
          <span className="chp"><Icon name="eye" /> Theo dõi</span>
        </div>
      </div>
    );
  if (kind === 'clean')
    return (
      <div className="mock">
        <div className="cmp"><span className="a">Trước · có logo</span><span className="b">Sau · sạch</span><i><Icon name="arrow" /></i></div>
        <div className="chips">
          <span className="tg"><u className="t" />Cắt QC</span>
          <span className="tg"><u className="t" />Watermark</span>
          <span className="tg"><u className="t off" />Chữ cứng</span>
        </div>
      </div>
    );
  if (kind === 'dub')
    return (
      <div className="mock">
        <div className="chips">
          <span className="chp on"><Icon name="languages" /> Trung → Việt</span>
          <span className="chp">Gemini</span><span className="chp">Groq</span>
        </div>
        <div className="inp">“你好，欢迎来到…” → “Xin chào, chào mừng bạn…”</div>
        <div className="chips">
          <span className="chp"><Icon name="play" /> Giọng nữ A</span>
          <span className="chp on"><Icon name="mic" /> Giọng nam B</span>
          <span className="wave"><u /><u /><u /><u /><u /><u /></span>
        </div>
      </div>
    );
  return (
    <div className="mock">
      <div className="inp"><Icon name="sparkles" style={{ color: '#3f7cff' }} /> Mèo thông minh nhất mạng</div>
      <div className="inp"><Icon name="sparkles" style={{ color: '#3f7cff' }} /> Chú mèo biết nói tiếng Việt</div>
      <div className="chips">
        <span className="chp">9:16</span><span className="chp">1080p</span>
        <span className="chp"><Icon name="cpu" /> GPU</span>
      </div>
    </div>
  );
}

export default function Features() {
  return (
    <section className="sec" id="tinh-nang">
      <div className="sec-h">
        <span className="pill"><Icon name="sparkles" /> Tính năng</span>
        <h2>Mọi công đoạn làm video,<br /><em>trong một nơi</em></h2>
      </div>
      <div className="feat-grid">
        {FEATURES.map((f) => (
          <article key={f.title} className="feat glass">
            <header><span className="proc-ic"><Icon name={f.icon} /></span><h3>{f.title}</h3></header>
            <ul>
              {f.bullets.map((b) => (
                <li key={b}><Icon name="check" /> {b}</li>
              ))}
            </ul>
            <Mock kind={f.mock} />
          </article>
        ))}
      </div>
      <div className="soon-banner glass">
        <div>
          <span className="pill"><Icon name="send" /> Sắp ra mắt · Đăng bài</span>
          <h3>Tạo ở đây. <em>Đăng ở mọi nơi.</em></h3>
          <p>Đăng lên nhiều nền tảng, hẹn giờ và theo dõi kết quả ngay trong ClipSyncAI.</p>
        </div>
        <form className="notify" action="#" onSubmit={undefined}>
          <input type="email" placeholder="email@ban.com" aria-label="Email nhận thông báo" />
          <button type="button"><Icon name="bell" /> Báo tôi khi có</button>
        </form>
      </div>
    </section>
  );
}
