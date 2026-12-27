# ClipSyncAI – Frontend (Next.js)

Giao diện web của ClipSyncAI. Chỉ chứa phần giao diện, không gọi và không sửa backend (`local_server.py`).

```bash
npm install
npm run dev      # https://localhost:3000 (HTTPS, chứng chỉ mkcert trong certificates/)
npm run dev:http # bản HTTP thường, nếu cần
npm run build && npm start
```

Chạy cả ứng dụng (server và giao diện) thì dùng `CHAY-APP.bat` ở gốc repo.

## HTTPS khi truy cập qua IP mạng LAN

Các lệnh `npm run` chỉ nghe ở `127.0.0.1`, vì giao diện có thể đăng bài bằng tài khoản đã kết nối. Muốn xem trên điện thoại thì tự chạy `npx next dev` không có `-H 127.0.0.1`; khi đó trang Tạo video vẫn từ chối yêu cầu từ máy khác.

`certificates/` (đã gitignore) chứa chứng chỉ tạo bằng mkcert cho `localhost`, `127.0.0.1`, `::1` và `192.168.1.84`.
Nếu IP máy đổi, tạo lại (mkcert do Next tải về tại `%LOCALAPPDATA%\mkcert`):

```bash
mkcert -cert-file certificates/localhost.pem -key-file certificates/localhost-key.pem localhost 127.0.0.1 ::1 <IP-moi>
```

Máy này đã tin cậy CA mkcert. Thiết bị khác (điện thoại, máy khác) cần cài `%LOCALAPPDATA%\mkcert\rootCA.pem` thì mới hết cảnh báo.

## Cấu trúc

| Đường dẫn | Vai trò |
| --- | --- |
| `app/page.tsx` + `page.css` | Trang chủ: Hero → Statement (ghim, chữ hiện theo cuộn) → Dark split → Quy trình, Tính năng, Giá, FAQ |
| `app/tai-ve/`, `app/dang-nhap/` | Trang tải về, đăng nhập (mỗi trang một `page.tsx` + `page.css`) |
| `app/app/`, `app/app/jobs/[id]/` | Giao diện ứng dụng: Tạo Job, Chi tiết Job |
| `components/GlowBackground` | Nền "bát phát sáng": canvas 96×60 vẽ mỗi khung hình, CSS kéo giãn tạo độ mềm |
| `components/RevealText` + `lib/reveal.ts` | Chữ hiện từng ký tự (mờ → blur trắng → xanh → màu cuối) |
| `components/Navbar`, `CtaButton`, `Icon` | Nav viên thuốc kính, nút chấm→mũi tên, bộ icon kiểu Lucide |
| `lib/content.ts` | Toàn bộ nội dung và dữ liệu mẫu (giá, FAQ, Job) |
| `app/globals.css` | Token màu, `.glass` / `.glass-dark` (bóng kính) dùng chung |
