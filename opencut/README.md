# Trình dựng phim (OpenCut)

Bản rút gọn của [opencut-classic](https://github.com/OpenCut-app/opencut-classic) (commit `cf5e79e`, giấy phép MIT, xem [LICENSE](LICENSE)), build thành trang tĩnh ở `/opencut` và nhúng bằng iframe trong trang **Dựng phim** (`/app/dung-phim`), giữ nguyên menu của ClipSyncAI.

Dùng bản classic vì repo chính [OpenCut](https://github.com/OpenCut-app/OpenCut) đang được viết lại từ đầu và chưa có trình dựng. Bản classic đã ngừng phát triển, nên lỗi phải tự sửa ở đây.

## Khác với bản gốc

- Bỏ trang giới thiệu, blog, đăng nhập, Postgres, Redis, analytics, góp ý và thư viện âm thanh Freesound (cần server và API key).
- Build bằng npm và `output: "export"`; dự án mở bằng `/opencut/editor?id=…` thay cho route động.
- Sửa lời gọi `IndexedDBAdapter` và `stickersRegistry.register` sai tham số. Lỗi đầu khiến danh sách dự án không đọc được.
- `stubs/` thay `onnxruntime-node` và `sharp`, hai gói nặng mà bản chạy trong trình duyệt không dùng.
- `src/clipsyncai/`, `src/app/nhap/` và nút **Lưu về ClipSyncAI để đăng** là phần nối với ứng dụng.

## Chạy và build

`CHAY-APP.bat` tự cài và build khi mã ở đây thay đổi. Làm tay:

```
cd opencut
npm ci
npm run build      # build rồi chép vào frontend/public/opencut
```

Sau đó khởi động lại giao diện chính, vì Next.js chỉ đọc danh sách file trong `public/` lúc khởi động.

## Nối với ClipSyncAI

| Chiều | Đường đi |
| --- | --- |
| Mở video | `/app/dung-phim?job=<số>` hoặc `?p=<đường dẫn>` → iframe `/opencut/nhap` tải video qua `/backend/video`, tạo dự án. Mở lại cùng job hoặc cùng file thì vào dự án cũ. |
| Lưu về | `POST /backend/api/luong/ban_dung`, gửi từng khúc 8 MB vì Next.js chỉ chuyển tiếp 10 MB đầu của mỗi request. Đủ khúc thì server ghép, đổi tiếng sang AAC và lưu vào `processed_videos/ban_dung/`. |

Dự án và media nằm trong bộ nhớ của trình duyệt (IndexedDB, OPFS), gắn với đúng địa chỉ `http://127.0.0.1:3000`. Đổi trình duyệt, đổi cổng hoặc xóa dữ liệu trang thì không thấy dự án nữa; video đã lưu về không bị ảnh hưởng.

Phần sau cần mạng khi dùng: phông Google, nhãn dán Iconify, logo ở khung hướng dẫn nền tảng (Brandfetch), mô hình phụ đề tự động (tải từ Hugging Face lần đầu). Video không bị gửi ra ngoài.
