# Báo cáo tiến độ frontend ClipSyncAI

Phạm vi: thư mục `frontend/` (Next.js 16, React 19, TypeScript). **Không sửa backend** (`local_server.py`, `src/`, `packaging/`). Frontend gọi backend Python (cổng 8770) qua rewrite `/backend/*` trong `next.config.mjs`.

Quy ước kiểm tra dùng trong báo cáo:

- **Đã kiểm tra**: đã chạy typecheck (`npx tsc --noEmit`) và chụp ảnh màn hình bằng trình duyệt.
- **Chưa kiểm tra thật**: code có và typecheck sạch, nhưng chưa chạy với backend thật hoặc chưa xem trên trình duyệt.

---

## 1. Đã làm

### 1.1 Trang giới thiệu (trang chủ)

- Giao diện kính mờ ("bóng kính") theo mẫu Clipify: hero, các khối tính năng, phần minh hoạ, hiệu ứng bát phát sáng ở nền, chữ hiện dần theo cuộn.
- Responsive (máy tính, tablet, điện thoại).
- Chế độ sáng / tối (nút chuyển ở thanh điều hướng, nhớ lựa chọn trong trình duyệt). Chế độ tối dùng nền kính trắng bạc.
- HTTPS khi chạy dev (chứng chỉ mkcert).
- Trang đăng nhập `/dang-nhap` và đăng ký `/dang-ky`. Nút trên thanh điều hướng trang chủ dẫn tới trang đăng nhập.
- 4 tài liệu PDF thiết kế trong thư mục `docs/`.

### 1.2 Khu vực làm việc `/app`

Bố cục toàn màn hình: sidebar thu gọn được, thanh trên có nút đổi sáng/tối và menu người dùng (tên + avatar → Cài đặt, Đăng xuất). Có menu trượt cho điện thoại.

| Trang | Đường dẫn | Nội dung |
|---|---|---|
| Tổng quan | `/app` | 5 thẻ thống kê (hôm nay, đang tải, đã render, lỗi, thời gian chạy), 4 thẻ hướng dẫn, job gần đây |
| Xử lý | `/app/jobs` | 1. Lấy video (theo link / từ khóa / kênh / Hồng Quả) → 2. Thiết lập & chạy → 3. Hàng đợi |
| Chi tiết job | `/app/jobs/[số]` | Các bước, log, dừng, chạy lại, mở thư mục, xem thành phẩm |
| Duyệt video | `/app/duyet-video` | Tab Chờ duyệt / Đã tải; xem video, Tải về, Không đạt, Chỉnh sửa |
| Thư viện | `/app/thu-vien` | Thẻ video có ảnh xem trước, chọn, xóa (có hộp xác nhận), mở thư mục, thêm từ máy, quét thư mục, dò quảng cáo, nút Xử lý |
| Giọng đọc | `/app/giong-doc` | Danh sách giọng |
| Cài đặt | `/app/cai-dat` | Thông tin server, thư mục dữ liệu, đăng nhập nền tảng |

`/app/thu-thap` tự chuyển sang `/app/jobs`.

### 1.3 Luồng người dùng đã chốt

```
Cài đặt (đăng nhập nền tảng, 1 lần)
   │
Xử lý:  Lấy video ──► video lưu vào Thư viện, tự chọn sẵn
                      └─► Thiết lập & chạy (Tự động | Bán tự động) ──► Hàng đợi
                                                                          │
Duyệt video:  xem ──► Chỉnh sửa (tuỳ chọn) ──► Tải về / Không đạt (xóa)
```

- Thư viện chỉ là kho lưu video; nút **Xử lý** ở đó chỉ chuyển video sang trang Xử lý chứ không chạy ngay.
- Video thành phẩm không coi là "đạt" cho tới khi bấm Tải về ở Duyệt video; video không đạt có thể xóa để đỡ tốn dung lượng.

### 1.4 Nguồn video hỗ trợ

Douyin, Bilibili, TikTok, YouTube, và Hồng Quả (Honggo). Có logo từng nền tảng.

### 1.5 Nối với backend (API đã dùng)

`/api/suc_khoe`, `/api/stats`, `/api/login_trangthai`, `/api/open_login`, `/api/crawl` + `/api/crawl_kq`, `/api/files`, `/api/xu_ly` (đưa vào hàng đợi, kèm tuỳ chọn và giọng), `/api/queue_get`, `/api/queue_cancel`, `/api/file_del`, `/api/reveal_file`, `/api/open_folder`, `/api/log`, `/api/giong_list`, `/api/data_dir`, `/api/honggo/list|download`, `/api/ads/detect|cut`, `/api/srt_export|srt_import`, `/video?p=` (phát video).

### 1.6 Tính năng chi tiết

- **Job**: video giống nhau gộp thành một job với số cố định ("#N · chạy lần K"); chạy lại job lỗi vẫn giữ nguyên số.
- **Thiết lập job**: Tự động / Bán tự động; cắt quảng cáo, xóa chữ cứng (OCR), tách nhạc nền; video không lời; lồng tiếng; phụ đề; cách lấy phụ đề (nghe tiếng nói / đọc chữ); giọng đọc (Nam Minh, Hoài My).
- **Bán tự động**: job dừng chờ bản dịch; trang Xử lý hiện khối "Chờ bạn dịch phụ đề" với Tải SRT gốc, Copy prompt, Nhập SRT đã dịch.
- **Chỉnh sửa trong Duyệt video** (dialog nổi, 3 tab):
  - Cắt quảng cáo: dò tự động (độ phân giải / màu sắc), sửa mốc giây, cắt, xem và tải bản đã cắt.
  - Phụ đề & giọng: cách lấy phụ đề, văn phong lời dịch (7 kiểu).
  - Sau khi xong: tự tạo ảnh bìa. Hai tab sau có nút "Áp dụng & render lại".
- Menu người dùng ở góc phải: tên + avatar, Cài đặt, Đăng xuất.

### 1.7 Môi trường backend (hỗ trợ người dùng chạy được)

Backend cần **Python 3.11** (`.pyc` không chạy với 3.13/3.14). Đã cài thêm các gói vào `.venv`: yt-dlp, requests, httpx, Pillow, numpy, opencv-python, deep-translator, edge-tts, zhconv, cryptography, playwright (+ Chromium), onnxruntime, faster-whisper, pydub. Backend cần `ffmpeg` có trong PATH của cửa sổ chạy server.

---

## 2. Đã kiểm tra

- `npx tsc --noEmit` sạch sau mỗi thay đổi.
- Ảnh chụp bằng trình duyệt: `/app` (sáng, tối, di động), danh sách và chi tiết job (có dữ liệu thật), Thư viện (ảnh xem trước tải qua proxy), Duyệt video (phát được video, hộp xác nhận xóa; bấm Huỷ không xóa gì), trang Xử lý, menu người dùng (mở, Đăng xuất về trang đăng nhập).
- Chạy thật với backend: một video TikTok render xong (job #7, 35,8 giây, ra file `_vi_xuly.mp4`).
- Luồng Thu thập → hàng đợi → trang job đã thử với backend giả lập.

## 3. Chưa kiểm tra thật

Các phần này đã có code nhưng **chưa chạy với backend thật** hoặc chưa xem trên trình duyệt:

- Trang Xử lý mới gộp: luồng lấy video → chọn sẵn → thiết lập → Bắt đầu; hiển thị dark mode và di động.
- **Bán tự động** từ đầu đến cuối (job dừng ở chờ SRT, nhập SRT, chạy tiếp).
- Dialog Chỉnh sửa: dò quảng cáo, cắt, render lại.
- Duyệt video: Tải về và Xóa với backend thật; dark mode / di động cho Duyệt video, thẻ thống kê, thẻ thư viện.
- Chế độ "Video không lời" với backend thật.
- Chiều cao thẻ bằng nhau ở Duyệt video và menu avatar ở dark mode (vừa sửa, chưa xem lại).

---

## 4. Chưa làm / hạn chế

### 4.1 Chưa làm

- **Thư mục lưu thành phẩm**: giao diện cũ bắt buộc chọn; frontend mới chưa có.
- **Giọng CapCut** (Thanh, Cô Gái…): frontend chỉ có 2 giọng Edge. Backend tự đổi sang giọng CapCut khi có thể.
- **Nhiều ngôn ngữ đích**: chỉ có Tiếng Việt.
- **Dùng giọng của tôi** (giọng tự thêm).
- **Style phụ đề và khoanh vùng che chữ bằng tay**.
- **Thương hiệu**: logo, watermark, intro/outro.
- **Màn sửa phụ đề trong app** (kiểu CapCut) cho Bán tự động; hiện chỉ tải/nhập file SRT.
- **Ghép thành tập dài**, phân trang và sắp xếp ở Thư viện.
- **Số video chờ duyệt** trên sidebar.
- **Sinh lời thuyết minh cho "Video không lời"**: chưa tìm thấy API backend cho việc này.
- **Dịch tiêu đề bằng AI**: backend báo thiếu API key AI nên bước này bị bỏ qua (không phải lỗi frontend).

### 4.2 Hạn chế đã biết

- **Đăng nhập chỉ là giả lập**: form không kiểm tra email/mật khẩu, chỉ lưu tên + email vào trình duyệt (`localStorage`, khoá `clipsyncai_user`); `/app` không chặn người chưa đăng nhập. Muốn đăng nhập thật phải có dịch vụ tài khoản (backend hiện không có).
- **"Không lưu cho tới khi duyệt"** chỉ là xấp xỉ: backend luôn ghi video thành phẩm vào `src/processed_videos`. Duyệt video chỉ cho phép xóa bản không đạt hoặc bản tạm sau khi tải. Muốn đúng nghĩa cần backend hỗ trợ.
- **"Tải về"** dùng tải của trình duyệt; bản gốc vẫn nằm trong thư mục thành phẩm cho tới khi bạn xóa ở tab "Đã tải".
- **Cắt quảng cáo ở Duyệt video** tạo file `.cut.mp4` riêng, không ghi đè thành phẩm.
- **Bán tự động** không có tác dụng với "Video không lời" hoặc khi tắt cả phụ đề lẫn lồng tiếng (job chạy như Tự động).
- Backend không có API chạy lại job lỗi; frontend tự tạo job mới rồi huỷ job lỗi cũ.
- Sửa `next.config.mjs` thì phải khởi động lại dev server.

### 4.3 Việc phụ ngoài phạm vi code

Trong lúc thử, mình đã gọi `/api/open_login` cho Douyin và TikTok (có thể đã mở cửa sổ trình duyệt đăng nhập), chạy render thật trên video của bạn, và huỷ các mục lỗi cũ #1–#4 để chạy lại. Không sửa mã nguồn backend.

---

## 5. Đề xuất làm tiếp (theo thứ tự)

1. Kiểm tra thật toàn bộ luồng Xử lý (lấy video → Bán tự động → Duyệt video → Tải về).
2. Thư mục lưu thành phẩm và giọng CapCut trong bước Thiết lập.
3. Số video chờ duyệt trên sidebar; chặn `/app` khi chưa đăng nhập (nếu giữ đăng nhập giả lập).
4. Màn sửa phụ đề trong app.
5. Style phụ đề, che chữ bằng tay, thương hiệu.
