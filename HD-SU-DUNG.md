# Local Studio App — Hướng Dẫn Sử Dụng

## Khởi Chạy Nhanh
- Nhấp đúp file **`CHAY-APP.bat`** tại thư mục `C:\Users\Ngoc Hieu\Desktop\YT stuff\local_tool\`.
- Lần đầu cần cài Node.js bản LTS (https://nodejs.org) và có mạng để ứng dụng tự cài phần giao diện.
- Ứng dụng tự bật mọi thứ rồi mở giao diện mới tại `http://127.0.0.1:3000/app/jobs`.
- Giữ cửa sổ lệnh mở khi dùng. Đóng cửa sổ đó là tắt ứng dụng.
- Giao diện cũ vẫn còn ở `http://127.0.0.1:8770/`.

## Cấu Hình API Key Cá Nhân
1. Mở file **`config_keys.json`** trong thư mục `local_tool`.
2. Dán API Key cá nhân của bạn (Gemini, Groq, DeepSeek...) vào mục `"key"`.
3. Hoặc nhập/quản lý trực tiếp trên giao diện Dashboard mục **Cấu hình AI Key**.

## Từ Link Đến Bài Đăng (giao diện mới)
1. Mở **Tạo video**, dán link Douyin, Bilibili, TikTok, YouTube hoặc Hồng Quả rồi bấm **Chạy**. Đóng tab thì job vẫn chạy tiếp.
   - Hồng Quả: dùng link `hongguoapp.cn`. Link cả bộ (`/voddetail/…`) thì chọn từ tập mấy đến tập mấy, tối đa 50 tập mỗi lần; link một tập (`/vodplay/…`) thì chạy luôn.
   - Tập nào có phụ đề Trung in sẵn suốt phim thì vào **Tùy chọn dịch**, đổi **Lấy lời thoại bằng** thành **Đọc chữ trên video** để bản dịch đúng hơn. Tập ít chữ trên hình thì để **Nghe tiếng nói**, vì chế độ đọc chữ sẽ báo lỗi. Đổi trước khi chạy, vì video đã xử lý sẽ dùng lại lời thoại cũ.
   - Trang `hongguoduanju.com` đã khóa việc tải video nên app không tải được từ đó.
2. Khi job báo **Cần bạn**, mở ra để duyệt bản dịch. Bấm mốc giờ để nghe lại câu đó, sửa xong bấm **Xuất video**.
3. Xem lại video, sửa tiêu đề và mô tả, rồi đăng từng nền tảng theo một trong hai cách:
   - **Mở trang đăng**: app mở trang đăng của nền tảng, mở thư mục chứa video và chép sẵn nội dung. Bạn tự bấm đăng rồi quay lại bấm **Tôi đã đăng xong**.
   - **Đăng qua API**: cần kết nối trước ở **Cài đặt → Tài khoản đăng bài**. Các bước tạo app nằm ngay trong đó.

Chưa có AI key mà máy đã cài và đăng nhập Antigravity CLI (`agy`) thì app dịch bằng `agy`, tính vào hạn mức của tài khoản đó; tắt bằng biến môi trường `CLIPSYNC_AGY=0`. Không có cả hai thì app điền tạm bằng Google và luôn dừng lại chờ bạn duyệt.

## Dựng Phim
1. Bấm **Dựng phim** ở job đã xuất video, ở **Duyệt video**, hoặc biểu tượng kéo trong **Thư viện**. Mục **Dựng phim** trên menu mở danh sách dự án.
2. Chỉnh sửa xong bấm **Export → Lưu về ClipSyncAI để đăng**. Bản dựng thay video của job đó (file cũ vẫn còn trong thư mục); mở từ Thư viện hoặc job đã đăng thì tạo job mới.
3. Muốn giữ file riêng thì chọn **Tải về máy**.

Dùng Chrome hoặc Edge. Dự án lưu trong trình duyệt, nên xóa dữ liệu duyệt web là mất dự án; video đã lưu về thì không mất. Xóa dự án cũ nếu trình duyệt báo hết chỗ.

## Tốc Độ Ghép Video

App tự dùng card NVIDIA hoặc GPU tích hợp Intel để ghép video; máy không có, máy dùng card AMD hoặc GPU bị lỗi thì tự ghép bằng CPU. Nếu GPU làm video lỗi hình, đặt biến môi trường `CLIPSYNC_GPU=0` rồi mở lại app để luôn dùng CPU.

## Các Thư Mục Lưu Trữ
- Mã nguồn ứng dụng: `local_tool/src/`
- Môi trường Python: `local_tool/.venv/`
- Video đã cào & dữ liệu: `Meowcrawler/data/`
- Video đã render thành phẩm: `processed_videos/`
