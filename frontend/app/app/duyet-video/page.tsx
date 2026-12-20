import AppShell from '@/components/app/AppShell';
import ServerBadge from '@/components/app/ServerBadge';
import Review from '@/components/app/Review';
import '../page.css';

export default function ReviewPage() {
  return (
    <AppShell active="review">
      <div className="app-h">
        <div><h1>Duyệt video</h1><p>Xem lại video thành phẩm. Đạt thì tải về, chưa đạt thì xóa để đỡ tốn dung lượng.</p></div>
        <ServerBadge />
      </div>
      <Review />
    </AppShell>
  );
}
