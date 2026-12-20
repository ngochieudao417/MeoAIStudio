import Link from 'next/link';
import './SiteFooter.css';

export default function SiteFooter() {
  return (
    <footer className="ftr">
      <div className="ftr-grid">
        <div>
          <Link href="/" className="ftr-brand">ClipSyncAI</Link>
          <p>Từ một đường link đến video hoàn chỉnh, ngay trên máy của bạn.</p>
        </div>
        <div>
          <b>Sản phẩm</b>
          <Link href="/#tinh-nang">Tính năng</Link>
          <Link href="/#quy-trinh">Quy trình</Link>
          <span>Đăng bài <u>sắp ra mắt</u></span>
        </div>
        <div>
          <b>Hỗ trợ</b>
          <Link href="/tai-ve">Tải bộ cài</Link>
        </div>
        <div>
          <b>Pháp lý</b>
          <span>Điều khoản dịch vụ</span>
          <span>Chính sách riêng tư</span>
          <span>Hoàn tiền</span>
          <span>Bản quyền &amp; nội dung nguồn</span>
        </div>
      </div>
      <div className="ftr-cp">© 2026 ClipSyncAI. Bảo lưu mọi quyền.</div>
    </footer>
  );
}
