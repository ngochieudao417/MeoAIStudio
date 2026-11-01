# Kế hoạch gom Mèo AI Studio thành pipeline hoàn chỉnh

> Đội: **T** (owner, code chính) · **Linh** (AI engineer + web dev) · **Thắm** (BA + Frontend)
> Mục tiêu: biến các tính năng rời rạc theo tab thành **một dây chuyền duy nhất**: *nguồn → video thành phẩm → xuất/đăng*.

---

## 0. Phát hiện quan trọng từ repo (đọc trước khi chia việc)

| # | Phát hiện | Hệ quả |
|---|---|---|
| 1 | **95/100 file `.py` trong `src/` chỉ là "stub" nạp file `.pyc`** (dịch, TTS, ASR, OCR, render, theo dõi kênh, tạo video AI...). Chỉ 5 file có mã nguồn thật: `ads.py`, `ffmpeg_util.py`, `ne_ban_quuyen.py`, `progress.py`, `tao_short_social.py`. | **Linh và Thắm không thể đọc/sửa phần lớn logic.** Đây là blocker số 1. Cần T tìm lại mã nguồn gốc (hoặc decompile) *trước* Sprint 1. |
| 2 | `local_server.py` (776 dòng) là chuỗi `if/elif self.path == ...` trên `http.server`; `src/web/index.html` dài **~36.000 dòng** một file. | 3 người sửa cùng 2 file này sẽ xung đột liên tục. Phải tách trước. |
| 3 | Đường dẫn cứng theo máy cá nhân (`C:\Users\Ngoc Hieu\...`) trong `local_server.py`. | Máy người khác không chạy được. |
| 4 | Không có `requirements.txt`/lockfile ở gốc; `.venv` không nằm trong Git (README cũng thừa nhận). | Máy mới không chạy được; Linh/Thắm không setup được môi trường. |
| 5 | Không có test, không có CI. | Mỗi PR phải test tay; dễ vỡ pipeline. |
| 6 | Key API từng nằm trong lịch sử Git. | Phải đổi key trước khi thêm người. |

> Các mục map tính năng ở dưới được **suy ra từ tên module**; vì phần lớn chỉ còn `.pyc` nên cần T xác nhận lại.

---

## 1. Pipeline đích: 6 stage

```
 ┌────────┐   ┌─────────┐   ┌──────────┐   ┌─────────┐   ┌────────┐   ┌─────────┐
 │ S1     │ → │ S2      │ → │ S3       │ → │ S4      │ → │ S5     │ → │ S6      │
 │ Thu    │   │ Làm     │   │ Dịch &   │   │ Sáng    │   │ Render │   │ Xuất &  │
 │ thập   │   │ sạch    │   │ Lồng     │   │ tạo AI  │   │ ghép   │   │ Đăng    │
 │        │   │ video   │   │ tiếng    │   │ (meta)  │   │        │   │         │
 └────────┘   └─────────┘   └──────────┘   └─────────┘   └────────┘   └─────────┘
        └────────────── Job / Project (một thư mục + job.json) ──────────────┘
```

### Ý tưởng cốt lõi: **Job**
Mỗi video đi qua pipeline là một **Job** = 1 thư mục + 1 file `job.json`:

```
projects/<job_id>/
  job.json          # trạng thái từng stage, tham số, log, lỗi
  s1_source/        # video gốc, metadata nguồn
  s2_clean/         # video đã làm sạch, sub gốc
  s3_dub/           # sub đã dịch, audio lồng tiếng
  s4_meta/          # tiêu đề, caption, thumbnail, kịch bản
  s5_render/        # thành phẩm
  s6_export/        # gói xuất / bản ghi đăng
```

`job.json` (tối thiểu):
```json
{
  "id": "20261022-001",
  "source": {"platform": "douyin", "url": "..."},
  "stages": {
    "s1": {"status": "done",    "started": "...", "finished": "...", "error": null},
    "s2": {"status": "running", "progress": 0.4},
    "s3": {"status": "pending"}
  },
  "params": {"target_lang": "vi", "voice": "piper:...", "cut_ads": true}
}
```
Trạng thái: `pending | running | done | failed | skipped`. **Mỗi stage chạy lại độc lập được** (idempotent), đọc input từ thư mục stage trước, ghi output vào thư mục của mình.

---

## 2. Map tính năng hiện có → stage

| Stage | Tính năng hiện có (suy từ tên module) | Module chính |
|---|---|---|
| **S1 Thu thập** | Cào theo từ khóa/link/kênh (MediaCrawler), tải yt-dlp, theo dõi kênh, phát hiện video mới, gợi ý YouTube/Bilibili, bài hot Threads, đăng nhập nền tảng | `Meowcrawler/`, `tai_ytdlp`, `tai_honggo`, `tai_banmai`, `theo_doi`, `kenh_nguon`, `video_moi`, `gom_dang_bai`, `yt_goi_y`, `bili_goi_y`, `ne_ban_quuyen`, `mo_dang_nhap`, `kiem_tra_login`, `xhs_browser` |
| **S2 Làm sạch** | Cắt quảng cáo giữa video, xóa watermark, xóa text/phụ đề cứng (OCR), tách nhạc nền (demucs), cắt nhỏ, sửa video lỗi | `ads`, `dai_watermark`, `bam_watermark`, `_wm_worker`, `xoa_text`, `ocr_*`, `_demucs_worker`, `cat_nho`, `sua_video_mac`, `chua_video_mac` |
| **S3 Dịch & lồng tiếng** | ASR (Whisper/CapCut), tách người nói, dịch AI (Gemini/Groq/DeepSeek), Hán-Việt, TTS (Piper, CapCut, OmniVoice, Edge), clone giọng, nghe thử giọng, chuẩn hóa văn bản TTS | `dai_sub`, `capcut_asr`, `_whisper_worker`, `diarize_pitch`, `ai_dich`, `dich_gemini_web`, `localize`, `tts_chuan_hoa`, `giong_piper`, `capcut_tts`, `omnivoice_synth`, `cat_giong_clone`, `dub_preview`, `long_tieng/` |
| **S4 Sáng tạo AI** | Tạo video AI (4 bước), caption, tiêu đề, thumbnail, short từ comment/bài viết (Social Shorts), video từ ảnh | `tao_video_ai`, `tao_caption`, `in_tieu_de`, `thumb_tool`, `tao_short_social`, `lam_video_anh`, `tim_anh`, `chup_bai` |
| **S5 Render** | Dán sub, ghép intro/outro, watermark thương hiệu, encode (QSV/GPU), kiểm tra chất lượng | `render_worker`, `dan_sub`, `phu_de`, `ghep_dau_cuoi`, `ffmpeg_util`, `chat_luong`, `render_nen.bat` |
| **S6 Xuất & Đăng** | **Chưa có** (chỉ ghi file vào `processed_videos/`) | — |
| **Nền tảng (xuyên suốt)** | Server, tiến trình, cấu hình key, GPU, license/khách, đóng gói installer, i18n | `local_server.py`, `web_app`, `progress`, `tien_trinh`, `bao_mat_key`, `khach_db`, `cai_gpu`, `packaging/`, `ngon_ngu`, `lang_en.*` |

**Quy tắc đóng băng:** tính năng nào không map được vào S1–S6 (vd các script `thu_*`, `thu_503_ngang`, `va_app_dagiong`...) → chuyển vào `tools/experimental/`, không phát triển thêm cho đến khi có chỗ đứng trong pipeline.

---

## 3. Phân công theo vai trò

### 3.1 T: Owner / Core
**Sở hữu:** `core/` (Job, Stage runner, queue), `server/` (router API), `packaging/`, CI, release, review mọi PR.

Trách nhiệm cố định:
1. Quyết định kiến trúc và contract giữa các stage.
2. Phục hồi mã nguồn `.pyc` (blocker #1).
3. Xây Job orchestrator + API.
4. Review và merge PR; giữ `main` luôn chạy được.
5. Đóng gói installer.

### 3.2 Linh: AI engineer + Web dev
**Sở hữu:** `stages/s2_clean`, `stages/s3_dub`, `stages/s4_meta`, `ai/` (provider LLM/ASR/TTS), `requirements.txt`, API handler của các stage này.

Trách nhiệm cố định:
1. Gói mỗi module AI/xử lý thành một **Stage class** theo contract của T.
2. Provider abstraction (Gemini/Groq/DeepSeek/..., có fallback, retry, đếm token/chi phí).
3. Chất lượng đầu ra AI: dịch, lồng tiếng, caption (có bộ mẫu để so sánh).
4. Môi trường Python tái lập được (`requirements.txt`, script setup).

### 3.3 Thắm: BA + Frontend (+ QA)
**Sở hữu:** `web/` (toàn bộ giao diện), `docs/specs/`, test case, backlog.

Trách nhiệm cố định:
1. Viết user story + tiêu chí hoàn thành cho mỗi stage *trước khi* dev code.
2. Thiết kế màn hình **Project/Job** xuyên pipeline.
3. Tách `index.html` 36k dòng thành module.
4. QA thủ công mỗi release, báo bug bằng template.
5. Giữ backlog GitHub Project; mỗi issue gắn nhãn `stage:s1..s6`, `owner:*`.

### Bảng RACI tóm tắt
| Hạng mục | T | Linh | Thắm |
|---|---|---|---|
| Kiến trúc, contract Job/Stage | **A/R** | C | C |
| Phục hồi mã nguồn `.pyc` | **A/R** | C | — |
| Môi trường, requirements | A | **R** | — |
| Stage S1 (thu thập) | **R** | C | C |
| Stage S2/S3/S4 | A | **R** | C |
| Stage S5 (render) | **R** | C | C |
| Stage S6 (xuất/đăng) | A | **R** (backend) | **R** (UI) |
| Spec, user story, backlog | C | C | **A/R** |
| UI/UX, tách frontend | C | C | **A/R** |
| QA, test case | C | R (test tự động) | **A/R** (test tay) |
| Review PR, release | **A/R** | C | C |

*A = chịu trách nhiệm cuối · R = làm · C = góp ý*

---

## 4. Kế hoạch từng bước

> Mỗi task có ID để làm issue. **DoD** = Definition of Done.

### SPRINT 0: Dọn nền (1–1,5 tuần) ⚠ làm trước mọi thứ

| ID | Người | Việc | DoD |
|---|---|---|---|
| 0.1 | T | **Đổi toàn bộ API key** từng lọt vào Git; xác nhận `.gitignore` đủ | Key cũ vô hiệu, `config_keys.json` chỉ ở máy cá nhân |
| 0.2 | T | **Phục hồi mã nguồn `.py`** cho 95 module stub (tìm bản gốc ở máy cũ; nếu mất thì decompile `.pyc` Python 3.11 bằng `pycdc`/`decompyle3` rồi dọn tay các module ưu tiên: S3 → S5 → S1) | Danh sách module ưu tiên có `.py` thật trong Git; còn lại ghi rõ trong `docs/PYC-STATUS.md` |
| 0.3 | T | Bỏ đường dẫn cứng `C:\Users\Ngoc Hieu\...` trong `local_server.py`; đọc từ `config.json`/biến môi trường | Máy khác chạy được với cấu hình riêng |
| 0.4 | Linh | Tạo `requirements.txt` (hoặc `pyproject.toml` + `uv.lock`), script `setup.bat` dựng `.venv` Python 3.11 | Clone mới → chạy `setup.bat` → `CHAY-APP.bat` mở được web |
| 0.5 | Linh | Hướng dẫn tải FFmpeg/Node/Chromium trong `docs/SETUP.md` | Thắm tự setup được máy theo tài liệu, không cần hỏi |
| 0.6 | Thắm | Vẽ flow S1–S6 chi tiết (draw.io/Figma), liệt kê **mọi tab hiện có** và gán vào stage | `docs/specs/flow.md` + bảng map tính năng đã được T duyệt |
| 0.7 | Thắm | Tạo GitHub Project board, label `stage:*`, `owner:*`, template issue/PR | Board dùng được, 3 người đều có quyền |
| 0.8 | T | Quy ước nhánh: `main` (ổn định), `dev`, `feature/<stage>-<tên>`; bật branch protection (cần 1 review) | PR bắt buộc review |
| 0.9 | Cả 3 | Họp chốt: mục tiêu sản phẩm (dùng nội bộ hay phát hành), pipeline ưu tiên số 1 | Ghi vào `docs/DECISIONS.md` |

**Kết thúc Sprint 0:** ai cũng chạy được app trên máy mình; có bản đồ tính năng; có mã nguồn để sửa.

---

### SPRINT 1: Xương sống Job + MVP đường mỏng (2 tuần)

Mục tiêu: **1 video đi trọn S1 → S5 bằng 1 nút**, chưa cần đẹp.

**T**
| ID | Việc | DoD |
|---|---|---|
| 1.1 | Viết `core/job.py`: tạo/đọc/ghi `job.json`, cấu trúc thư mục `projects/<id>/` | Unit test tạo/đọc/ghi Job |
| 1.2 | Viết `core/stage.py`: lớp cơ sở `Stage` (`run(job)`, `can_run(job)`, báo `progress`, bắt lỗi → `failed`) | Một stage mẫu chạy, lỗi được ghi vào `job.json` |
| 1.3 | Viết `core/runner.py`: chạy tuần tự các stage, hàng đợi 1 worker (GPU chỉ 1 job/lần), chạy lại từ stage X | Giết app giữa chừng → mở lại tiếp tục được |
| 1.4 | Tách `local_server.py` thành `server/` (router + `routes/jobs.py`); giữ API cũ chạy song song | Tab cũ vẫn dùng được, không hồi quy |
| 1.5 | Chốt **API Job** (xem mục 5) và đăng lên `docs/API.md` | Thắm và Linh đọc là code được |
| 1.6 | Bọc **S1** (yt-dlp + crawler) thành `Stage` | `POST /api/jobs {url}` → có `s1_source/video.mp4` |
| 1.7 | Bọc **S5** (render + QSV + intro/outro) thành `Stage` | Từ `s3_dub` + video → file thành phẩm |

**Linh**
| ID | Việc | DoD |
|---|---|---|
| 1.8 | Bọc **S3** thành `Stage`: ASR → dịch → TTS → file sub + audio. Tham số: `target_lang`, `voice` | Chạy được trên 1 video mẫu 1–2 phút |
| 1.9 | Bọc **S2** tối thiểu: cắt quảng cáo (`ads.py`) + xóa watermark, đều có cờ bật/tắt | Cờ tắt → stage `skipped` |
| 1.10 | `ai/providers.py`: giao diện chung `chat()`/`translate()`; Gemini + 1 provider dự phòng | Đổi provider chỉ sửa cấu hình |
| 1.11 | Bộ **video mẫu** (3 clip ngắn, 3 nền tảng) + file kết quả mong đợi | Dùng chung cho cả test và QA |

**Thắm**
| ID | Việc | DoD |
|---|---|---|
| 1.12 | Spec "Màn hình Project": danh sách job, tạo job (dán link + chọn preset), chi tiết job với 6 bước | Wireframe + user story + tiêu chí duyệt |
| 1.13 | Tách `index.html`: tạo `web/js/` + `web/css/`, chuyển lần lượt từng tab ra file riêng (không đổi hành vi) | Mỗi PR chuyển 1–2 tab; app chạy y hệt |
| 1.14 | Dựng màn **Project list + Job detail** (thanh 6 bước, trạng thái, tiến trình, log, nút *Chạy lại từ bước này*) gọi API của T | Demo được MVP |
| 1.15 | Test case MVP (10–15 case) + checklist chạy với video mẫu | Chạy checklist ra báo cáo pass/fail |

**Demo cuối sprint:** dán link → tạo job → xem 5 bước chạy → tải file thành phẩm.

---

### SPRINT 2: Độ tin cậy + preset + hoàn thiện S2/S3/S4 (2 tuần)

**T**
- 2.1 Retry có giới hạn, timeout từng stage, dọn tiến trình treo (`DON-TREO.bat` → hàm trong core).
- 2.2 Log có cấu trúc theo job (`projects/<id>/job.log`), API `GET /api/jobs/{id}/log`.
- 2.3 Tách config: `config.json` (cổng, đường dẫn tool), `config_keys.json` (key); màn hình cấu hình thống nhất.
- 2.4 **S1 nâng cao:** theo dõi kênh → tự tạo Job khi có video mới (có thể bật/tắt, giới hạn số lượng/ngày).
- 2.5 CI (GitHub Actions): lint + unit test `core/` mỗi PR.

**Linh**
- 2.6 Hoàn thiện S2: xóa text/phụ đề cứng, tách nhạc nền, cho người dùng **xác nhận khoảng quảng cáo** trước khi cắt (đã có ý tưởng trong `ads.py`).
- 2.7 S3: chọn giọng theo ngôn ngữ/giới tính, nghe thử, kiểm tra độ lệch thời lượng sub ↔ audio (tự co giãn).
- 2.8 **S4 mới:** sinh tiêu đề, mô tả, hashtag, thumbnail từ nội dung đã dịch; kết quả lưu `s4_meta/meta.json`.
- 2.9 Đánh giá chất lượng dịch: bộ 20 câu mẫu so provider, ghi vào `docs/AI-EVAL.md`.
- 2.10 Theo dõi chi phí token từng job ghi vào `job.json`.

**Thắm**
- 2.11 **Preset:** UI tạo/lưu cấu hình (ngôn ngữ, giọng, có cắt QC không, intro/outro) cho từng loại kênh.
- 2.12 Màn hình lỗi: thông báo dễ hiểu (không đưa traceback), gợi ý cách xử lý, nút *Thử lại*.
- 2.13 Màn **duyệt giữa chừng** (review gate): sau S3 cho xem/sửa sub và nghe thử trước khi render.
- 2.14 Hoàn tất tách `index.html`; xóa code chết; chuẩn hóa i18n (`lang_en.json`).
- 2.15 Regression test thủ công cho mọi tab cũ → ghi bug.

---

### SPRINT 3: S6 Xuất/Đăng + batch (2 tuần)

**T**
- 3.1 Hàng đợi nhiều job, ưu tiên, giới hạn song song theo tài nguyên (GPU/CPU).
- 3.2 Hạ tầng đăng bài: interface `Publisher` (YouTube/TikTok/Facebook... mỗi nền tảng một adapter); bắt đầu **1 nền tảng**.
- 3.3 Thống kê: thời gian từng stage, tỉ lệ lỗi.

**Linh**
- 3.4 Adapter đăng cho nền tảng ưu tiên (OAuth/cookie tùy nền tảng), lịch đăng, retry.
- 3.5 Chuẩn hóa tên file, metadata, thư mục xuất từ `s4_meta` + `s5_render`.
- 3.6 Chống trùng: băm nội dung/URL nguồn để không xử lý lại video đã làm.

**Thắm**
- 3.7 UI thư viện video thành phẩm (tìm, lọc theo kênh/ngày/trạng thái đăng).
- 3.8 UI lịch đăng + trạng thái đăng.
- 3.9 UI batch: dán nhiều link/chọn nhiều video → tạo nhiều job.
- 3.10 Tài liệu hướng dẫn người dùng mới (thay `HD-SU-DUNG.md` cũ, có ảnh chụp).

---

### SPRINT 4: Đóng gói & phát hành (1,5 tuần)

- T: `packaging/build_installer.py` chạy được trên máy sạch, ký/đặt phiên bản, cơ chế cập nhật.
- Linh: kiểm tra GPU/CPU fallback, cài model offline, xử lý máy yếu.
- Thắm: kiểm thử cài đặt trên 2–3 máy khác nhau, viết release note, FAQ lỗi thường gặp.

---

## 5. Contract API Job (T chốt ở task 1.5, bản nháp)

| Method | Đường dẫn | Ý nghĩa |
|---|---|---|
| POST | `/api/jobs` | Tạo job `{source_url, preset, params}` |
| GET | `/api/jobs` | Danh sách job (lọc theo trạng thái) |
| GET | `/api/jobs/{id}` | Chi tiết + trạng thái từng stage |
| POST | `/api/jobs/{id}/run` | Chạy tiếp `{from_stage?}` |
| POST | `/api/jobs/{id}/stages/{sx}/retry` | Chạy lại một stage |
| POST | `/api/jobs/{id}/cancel` | Hủy |
| GET | `/api/jobs/{id}/log` | Log |
| GET | `/api/presets` · POST `/api/presets` | Quản lý preset |

Sự kiện tiến trình dùng SSE hoặc polling 1–2 giây (T chọn, Thắm theo).

**Quy tắc Stage:** input chỉ đọc từ thư mục stage trước; output chỉ ghi vào thư mục mình; không đọc/ghi trạng thái toàn cục; tham số lấy từ `job.params`; lỗi ném exception có `message` thân thiện.

---

## 6. Quy trình làm việc hằng ngày/tuần

- **Nhánh & PR:** `feature/s3-dub-stage` → PR vào `dev` → T review → `dev` gom thành release vào `main`. PR nhỏ (≤ ~400 dòng), mô tả theo template, đính kèm ảnh/GIF cho thay đổi UI.
- **Sở hữu thư mục:** mỗi người chỉ sửa thư mục của mình; cần sửa thư mục người khác → mở issue hoặc nhờ review kỹ.
- **Họp:** daily 10 phút (đã làm/sắp làm/bị chặn) · planning đầu sprint 45 phút · demo + retro cuối sprint 45 phút.
- **Thứ tự làm việc:** Thắm viết story → Linh/T nhận → code → Thắm QA → T merge.
- **Quy ước commit:** `feat(s3): ...`, `fix(core): ...`, `docs: ...`, `chore: ...`.
- **Bí mật:** không bao giờ commit key, cookie, `browser_data`, video. Chạy `git status` trước khi commit.
- **Bug:** template gồm bước tái hiện, kỳ vọng, thực tế, log, video mẫu, stage nào.

---

## 7. Rủi ro & cách giảm

| Rủi ro | Mức | Cách giảm |
|---|---|---|
| Mất mã nguồn `.pyc` | **Cao** | Task 0.2 làm đầu tiên; nếu không phục hồi được thì viết lại theo từng stage, ưu tiên stage cốt lõi |
| Nền tảng nguồn đổi giao diện, crawler hỏng | Cao | Tách adapter theo nền tảng, có test smoke hằng tuần |
| Chi phí/giới hạn quota API AI | TB | Provider fallback, cache kết quả dịch, theo dõi token |
| Vi phạm bản quyền/điều khoản nền tảng khi cào và đăng lại | **Cao** | Thống nhất chính sách sử dụng nội dung (Cả 3, ghi vào `DECISIONS.md`), đặc biệt nếu phát hành sản phẩm |
| Chạy chậm / hết GPU | TB | Hàng đợi 1 job GPU, hiển thị ước lượng thời gian, fallback CPU |
| Xung đột khi 3 người sửa chung file | TB | Sprint 0–1 tách `server/` và `web/`; sở hữu thư mục |
| Phụ thuộc đường dẫn/máy cá nhân | TB | Task 0.3, 0.4, CI trên máy sạch |

---

## 8. Checklist "pipeline hoàn chỉnh" (tiêu chí nghiệm thu cuối)

- [ ] Máy mới: clone → `setup.bat` → chạy app, không cần hỏi ai.
- [ ] Dán 1 link → nhận video thành phẩm có sub + lồng tiếng + tiêu đề/caption.
- [ ] Mỗi stage chạy lại được; app tắt đột ngột vẫn tiếp tục job.
- [ ] Lỗi hiển thị dễ hiểu; có log theo job.
- [ ] Preset lưu được; batch nhiều video.
- [ ] Ít nhất 1 nền tảng đăng được, có lịch đăng.
- [ ] CI xanh; có test cho `core/`; có bộ video mẫu.
- [ ] Mọi module có mã nguồn `.py` trong Git; không còn đường dẫn cứng.
- [ ] Installer dựng được trên máy sạch.

---

## 9. Việc cần T quyết ngay tuần này

1. **Còn bản mã nguồn gốc của các module `.pyc` không?** (quyết định Sprint 0 kéo dài bao lâu)
2. **Mục tiêu:** dùng nội bộ hay phát hành/bán? (quyết định mức đầu tư S6, installer, license)
3. **Pipeline ưu tiên số 1** là gì (cào → dịch/lồng tiếng → đăng, hay tạo video AI từ đầu)? Stage còn lại làm sau.
4. **Chọn kiểu server:** giữ `http.server` rồi tách router, hay chuyển sang FastAPI (đề xuất: FastAPI, Linh đã quen web dev, có sẵn docs/validation tự động)?
5. **Nền tảng đăng đầu tiên** cho S6.
