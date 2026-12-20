import Icon from '@/components/Icon/Icon';
import { STAGES } from '@/lib/content';

export default function Process() {
  return (
    <section className="sec" id="quy-trinh">
      <div className="sec-h">
        <span className="pill"><Icon name="zap" /> Quy trình</span>
        <h2>Một dây chuyền, sáu bước,<br />không cần 7 phần mềm</h2>
        <p>Mỗi video là một Job đi qua các bước; bước nào lỗi chỉ cần chạy lại đúng bước đó.</p>
      </div>
      <div className="proc-grid">
        {STAGES.map((s, i) => (
          <article key={s.id} className={`proc glass${s.soon ? ' soon' : ''}`}>
            <span className="proc-ic"><Icon name={s.icon} /></span>
            <span className="proc-n">{`0${i + 1}`}</span>
            <h3>
              {s.title}
              {s.soon && <em className="pill mini">Sắp ra mắt</em>}
            </h3>
            <p>{s.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
