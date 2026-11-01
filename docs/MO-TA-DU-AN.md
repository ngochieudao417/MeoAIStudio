# Mèo AI Studio: mô tả dự án (bản dễ hiểu)

## 1. Nó là gì, nói trong 30 giây

**Mèo AI Studio** là một ứng dụng chạy trên máy tính Windows (không cần server, không cần đưa dữ liệu lên mạng). Bạn mở nó lên bằng trình duyệt tại `http://127.0.0.1:8770/`, và nó giúp bạn **biến video/bài đăng từ các mạng xã hội thành video mới của mình**: lấy nội dung về, làm sạch, dịch, lồng tiếng, thêm phụ đề, rồi xuất ra video hoàn chỉnh.

Hình dung như một **"xưởng làm video mini" ngay trên máy**: bỏ nguyên liệu vào một đầu, lấy thành phẩm ở đầu kia.

---

## 2. Dùng để làm gì (ví dụ thực tế)

> Bạn thấy một video hay trên Douyin/TikTok/Bilibili (tiếng Trung, tiếng Anh...).
> Bạn muốn có bản **tiếng Việt**, có **phụ đề**, có **giọng đọc**, đã **bỏ logo/quảng cáo**, để đăng lên kênh của mình.

Thay vì dùng 6–7 phần mềm khác nhau, Mèo AI Studio làm các việc đó trong một chỗ.

Nó cũng có thể tạo video **từ bài đăng/bình luận** (ví dụ Threads) và tạo video bằng AI.

---

## 3. Các việc nó làm được (chia theo công đoạn)

| Công đoạn | Việc làm | Giải thích đơn giản |
|---|---|---|
| **1. Lấy nội dung** | Cào theo từ khóa/link/kênh, tải video, theo dõi kênh, tìm bài hot | "Đi nhặt nguyên liệu" từ Douyin, TikTok, YouTube, Bilibili, Xiaohongshu, Threads, v.v. |
| **2. Làm sạch** | Cắt quảng cáo chèn giữa video, xóa watermark, xóa chữ cứng trên hình, tách nhạc nền | "Rửa" nguyên liệu cho sạch |
| **3. Dịch & lồng tiếng** | Nhận dạng lời nói, dịch bằng AI, đọc lại bằng giọng nói tổng hợp (nhiều giọng, nhiều ngôn ngữ) | "Nấu": biến lời gốc thành tiếng Việt |
| **4. Sáng tạo bằng AI** | Tạo tiêu đề, caption, thumbnail, video AI | "Trang trí" |
| **5. Dựng & xuất** | Gắn phụ đề, ghép intro/outro, đóng dấu thương hiệu, render (có hỗ trợ card đồ họa để nhanh hơn) | "Ra lò" thành phẩm |

Thành phẩm được lưu trong thư mục `processed_videos/` trên máy.

---

## 4. Ứng dụng được tạo nên như thế nào (không cần biết lập trình)

```
 Bạn (trình duyệt)
        │  bấm nút trên giao diện web
        ▼
 Giao diện web  ── src/web/index.html
        │  gửi yêu cầu
        ▼
 Máy chủ nhỏ trên máy bạn  ── local_server.py
        │  gọi từng "công cụ" tương ứng
        ▼
 Các module xử lý  ── thư mục src/   (dịch, giọng nói, phụ đề, render...)
        │  dùng công cụ bên ngoài
        ▼
 FFmpeg (xử lý video) · yt-dlp (tải video) · Meowcrawler (cào dữ liệu)
 · các dịch vụ AI do bạn nhập key (Gemini, Groq, DeepSeek...)
```

- **Giao diện:** một trang web duy nhất, mỗi tính năng là một tab.
- **Bộ não:** chương trình Python chạy ngầm trên máy bạn.
- **AI:** dùng khóa (API key) **của riêng bạn**, nhập qua giao diện. Không có khóa thì các tính năng AI không chạy.
- **Dữ liệu:** video đã tải, đăng nhập tài khoản, cấu hình đều nằm trên máy bạn, không đưa lên Git.

---

## 5. Các thư mục chính

| Đường dẫn | Chứa gì |
|---|---|
| `CHAY-APP.bat` | Bấm đúp để chạy ứng dụng |
| `local_server.py` | Máy chủ nhỏ nối giao diện với các module |
| `src/` | Toàn bộ module xử lý (dịch, giọng, phụ đề, render, tải video...) |
| `src/web/` | Giao diện web (trang `index.html`, logo, giọng đọc thử, ngôn ngữ) |
| `src/Meowcrawler/` | Bộ cào nội dung mạng xã hội (dựa trên MediaCrawler) |
| `packaging/` | Công cụ tạo bộ cài đặt Windows để gửi cho người khác |
| `README.md`, `HD-SU-DUNG.md` | Tài liệu hiện có |
| `docs/` | Tài liệu của nhóm: mô tả này và kế hoạch pipeline |

---

## 6. Tình trạng hiện tại (nói thẳng)

**Điểm mạnh**
- Có rất nhiều tính năng thực dụng: cào, tải, dịch, lồng tiếng, xóa watermark, cắt quảng cáo, dựng video.
- Chạy cục bộ, ít phụ thuộc dịch vụ ngoài.
- Có sẵn cách đóng gói thành bộ cài Windows.

**Điểm yếu cần xử lý**
1. **Các tính năng còn rời rạc:** mỗi tab làm một việc riêng, chưa có một dây chuyền nối từ đầu đến cuối.
2. **Phần lớn mã nguồn chỉ còn ở dạng đã biên dịch (`.pyc`):** khoảng 95/100 file Python chỉ là vỏ nạp file biên dịch, nên người mới khó đọc và sửa.
3. **Khó cài trên máy mới:** chưa có danh sách thư viện cần cài; một số đường dẫn còn gắn với máy của chủ dự án.
4. **Giao diện và máy chủ quá to và dồn vào ít file**, nên khi nhiều người cùng sửa sẽ dễ vướng nhau.
5. **Khóa bí mật từng lọt vào lịch sử Git:** cần đổi khóa cũ.
6. **Chưa có test tự động.**

---

## 7. Hướng đi sắp tới

Gom mọi tính năng thành **một dây chuyền duy nhất**:

```
Lấy nội dung → Làm sạch → Dịch & lồng tiếng → Sáng tạo AI → Dựng video → Xuất/Đăng
```

Mỗi video là một **"công việc" (Job)** đi qua các bước này; bước nào lỗi thì chạy lại riêng bước đó. Người dùng chỉ cần dán link, chọn kiểu xử lý, bấm chạy, rồi nhận video.

Chi tiết kế hoạch và phân công cho T, Linh, Thắm nằm trong [`KE-HOACH-PIPELINE.md`](KE-HOACH-PIPELINE.md).

---

## 8. Ai làm gì trong nhóm

| Người | Vai trò | Phụ trách |
|---|---|---|
| **T** | Chủ dự án, code chính | Kiến trúc, lõi dây chuyền, duyệt code, đóng gói |
| **Linh** | AI engineer + web dev | Các công đoạn dùng AI (dịch, giọng, caption), môi trường chạy |
| **Thắm** | BA + Frontend | Đặc tả yêu cầu, giao diện, kiểm thử |

---

## 9. Thuật ngữ nhanh

| Từ | Nghĩa |
|---|---|
| **Pipeline** | Dây chuyền nhiều bước nối nhau |
| **Stage** | Một bước trong dây chuyền |
| **Job** | Một video đang đi qua dây chuyền |
| **API key** | "Chìa khóa" để dùng dịch vụ AI, mỗi người tự có |
| **TTS** | Chuyển chữ thành giọng nói |
| **ASR** | Nhận dạng giọng nói thành chữ |
| **Render** | Dựng và xuất file video cuối cùng |
| **Watermark** | Logo/dấu chìm trên video |
| **`.pyc`** | File Python đã biên dịch, máy chạy được nhưng người khó đọc |
