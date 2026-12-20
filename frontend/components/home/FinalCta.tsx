import CtaButton from '@/components/CtaButton/CtaButton';

export default function FinalCta() {
  return (
    <section className="final">
      <div className="final-card">
        <div>
          <h2>Sẵn sàng tạo video đầu tiên?</h2>
          <p>Tải bộ cài, dán link và nhận video trong vài phút.</p>
        </div>
        <CtaButton href="/tai-ve" large>Bắt đầu miễn phí</CtaButton>
      </div>
    </section>
  );
}
