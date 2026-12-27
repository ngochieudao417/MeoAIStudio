import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock

import requests

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(GOC, "src"), os.path.dirname(os.path.abspath(__file__))]
import dang_bai  # noqa: E402
import luong_chinh as lc  # noqa: E402
from may_chu_gia import MayChuGia  # noqa: E402

LINK = "https://www.youtube.com/watch?v=jNQXAC9IVRw"
SRT_ZH = "1\n00:00:00,000 --> 00:00:02,000\n你好\n\n2\n00:00:02,000 --> 00:00:04,000\n再见\n"
SRT_VI = "1\n00:00:00,000 --> 00:00:02,000\nXin chào\n\n2\n00:00:02,000 --> 00:00:04,000\nTạm biệt\n"
SRT_VI_THIEU = "1\n00:00:00,000 --> 00:00:02,000\nXin chào\n\n2\n00:00:02,000 --> 00:00:04,000\n\n"


class Backend:
    """Bắt chước hợp đồng API thật của web_app (đã ghi lại từ lần chạy thật)."""

    def __init__(self, thu_muc):
        self.thu_muc = thu_muc
        self.files, self.queue = [], []
        self.seq, self.dang_nhap = 5, "ok"
        self.vi, self.loi_tai, self.luu, self.ghi_file = SRT_VI, "", [], True
        self.may = MayChuGia(self.tra_loi)

    def them_file(self, ten):
        p = os.path.join(self.thu_muc, ten)
        with open(p, "wb") as f:
            f.write(b"x")
        with open(os.path.splitext(p)[0] + "_vi.vi.srt", "w", encoding="utf-8") as f:
            f.write("")
        self.files.append({"name": ten, "p": p, "mb": 1})
        return p

    def tra_loi(self, r):
        b = json.loads(r["body"] or b"{}")
        return 200, {}, getattr(self, r["duong"].replace("/api/", "a_"))(r["q"], b)

    def a_login_trangthai(self, q, b): return {"trang_thai": {"dy": self.dang_nhap}}
    def a_files(self, q, b): return {"files": self.files}
    def a_data_dir(self, q, b): return {"data_dir": self.thu_muc}
    def a_crawl_kq(self, q, b): return {"seq": self.seq, "trang_thai": "loi" if self.loi_tai else "xong", "msg": self.loi_tai}
    def a_log(self, q, b): return {"lines": ["Đang tải 40%"]}
    def a_aikeys_get(self, q, b): return {"keys": [{"trang_thai": "ok"}]}
    def a_stop(self, q, b): return {"ok": True}
    def a_dich_tieu_de(self, q, b): return {"map": {t: "Tôi ở sở thú" for t in b["titles"]}}

    def a_crawl(self, q, b):
        self.seq += 1
        if not self.loi_tai:
            self.them_file("Me at the zoo [jNQXAC9IVRw].mp4")
        return {"ok": True}

    def a_xu_ly(self, q, b):
        self.opts = b["opts"]
        self.queue.append({"id": 100 + len(self.queue), "p": b["paths"][0], "pct": 0,
                           "trang_thai": "cho_srt" if b["opts"].get("dich_thu_cong") else "dang"})
        return {"ok": True, "so": 1}

    def a_queue_get(self, q, b): return {"items": self.queue}

    def a_queue_cancel(self, q, b):
        self.queue = [i for i in self.queue if i["id"] != b["id"]]
        return {"ok": True}

    def a_srt_export(self, q, b): return {"ok": True, "content": SRT_ZH if q["loai"] == "zh" else self.vi}

    def _xong(self, i):
        """Như backend thật: render lại thì ghi file "(n)" mới, nhưng `out` vẫn báo file đầu tiên."""
        m = next(x for x in self.queue if x["id"] == i)
        goc = os.path.join(self.thu_muc, os.path.splitext(os.path.basename(m["p"]))[0] + "_vi")
        dau = ra = goc + "_xuly.mp4"
        n = 1
        while os.path.exists(ra):
            n += 1
            ra = "%s (%d)_xuly.mp4" % (goc, n)
        if self.ghi_file:
            with open(ra, "wb") as f:
                f.write(b"v")
        m.update(trang_thai="xong", out=dau)
        return {"ok": True}

    def a_srt_duyet(self, q, b): return self._xong(b["id"])

    def a_srt_luu(self, q, b):
        self.luu.append(b["content"])
        return self._xong(b["id"])


class CoSo(unittest.TestCase):
    def setUp(self):
        self.tm = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tm, True)
        p = mock.patch.dict(os.environ, {"MC_DATA_DIR": self.tm, "VC_PROCESSED_DIR": self.tm, "CLIPSYNC_AGY": "0"})
        p.start()
        self.addCleanup(p.stop)
        self.be = Backend(self.tm)
        self.addCleanup(self.be.may.dong)
        dang_bai._kho_test = {}
        lc.GOC, lc.NHIP = self.be.may.goc, 0.01
        lc._kho.update(so_tiep=1, jobs=[])
        lc._dang_lam.clear()
        self.goc_dich = lc._dich_google
        g = mock.patch.object(lc, "_dich_google", lambda cau: ["tạm:" + c for c in cau])
        g.start()
        self.addCleanup(g.stop)

    def tao(self, link=LINK, **tc):
        return lc.tao({"links": link, "tuy_chon": tc, "dich_den": ["yt", "tt"]})[0]

    def cho(self, jid, *trang_thai):
        han = time.time() + 5
        while time.time() < han:
            lc.mot_vong()
            j = lc._lay(jid)
            if (j["buoc"], j["tt"]) == trang_thai and jid not in lc._dang_lam:
                return j
            time.sleep(0.01)
        self.fail("kẹt ở %s/%s: %s" % (j["buoc"], j["tt"], j["msg"]))


class Luong(CoSo):
    def test_tu_link_toi_cho_dang(self):
        jid = self.tao()
        j = self.cho(jid, "dich", "cho_ban")
        self.assertEqual(j["ten"], "Me at the zoo")
        self.assertEqual([c["goc"] for c in lc.lay_phu_de(jid)], ["你好", "再见"])
        lc.luu_phu_de(jid, ["Chào nhé", "Tạm biệt"], True)
        j = self.cho(jid, "dang", "cho_ban")
        self.assertIn("Chào nhé", self.be.luu[0])
        with open(os.path.splitext(j["nguon"])[0] + "_vi.vi.srt", encoding="utf-8") as f:
            self.assertIn("Chào nhé", f.read())            # né lỗi backend báo thất bại oan
        han = time.time() + 3
        while lc._lay(jid)["tieu_de"] != "Tôi ở sở thú" and time.time() < han:
            time.sleep(0.01)
        self.assertEqual(lc._lay(jid)["tieu_de"], "Tôi ở sở thú")

    def test_tat_duyet_thi_chay_thang(self):
        self.cho(self.tao(duyet=False), "dang", "cho_ban")
        self.assertTrue(self.be.may.goi("/api/srt_duyet"))

    def test_ban_dich_thieu_thi_luon_dung_lai(self):
        self.be.vi = SRT_VI_THIEU
        jid = self.tao(duyet=False)
        self.assertIn("1/2", self.cho(jid, "dich", "cho_ban")["msg"])
        cau = lc.lay_phu_de(jid)
        self.assertEqual([(c["dich"], c["tam"]) for c in cau], [("Xin chào", False), ("tạm:再见", True)])

    def dung_agy(self, dich, key=()):
        for p in (mock.patch.object(lc.dich_agy, "co", return_value=True), mock.patch.object(lc.dich_agy, "dich", dich),
                  mock.patch.object(self.be, "a_aikeys_get", lambda q, b: {"keys": list(key)})):
            p.start()
            self.addCleanup(p.stop)

    def test_agy_dich_du_thi_chay_thang(self):
        self.be.vi = ""
        self.dung_agy(lambda cau, ten, pc: ["agy:" + c for c in cau])
        self.cho(self.tao(duyet=False), "dang", "cho_ban")
        self.assertEqual(self.be.opts["pha_dung"], "asr")
        self.assertIn("agy:再见", self.be.luu[0])              # backend chưa có bản dịch nên phải gửi sang

    def test_agy_hong_thi_dien_google_va_dung_lai(self):
        self.be.vi = SRT_VI_THIEU
        self.dung_agy(lambda cau, ten, pc: [""] * len(cau), key=[{"trang_thai": "ok"}])
        jid = self.tao(duyet=False)
        self.assertIn("1/2", self.cho(jid, "dich", "cho_ban")["msg"])
        self.assertEqual(self.be.opts["pha_dung"], "dich")     # có AI key thì vẫn để backend dịch trước
        self.assertEqual([c["dich"] for c in lc.lay_phu_de(jid)], ["Xin chào", "tạm:再见"])

    def test_google_tra_lech_dong_thi_dich_le(self):
        with mock.patch.object(lc, "_google", lambda c: c.upper().replace("\n", " ")):
            self.assertEqual(self.goc_dich(["a", "b"]), ["A", "B"])

    def test_chon_may_doc_theo_giong(self):
        may = lambda giong: lc._giong({"long_tieng": True, "giong": giong})["vi"]["tts"]
        self.assertEqual((may("BV075_streaming"), may("vi-VN-NamMinhNeural")), ("capcut", "edge"))
        self.assertEqual(lc._giong({"long_tieng": False, "giong": "BV075_streaming"}), {})

    def test_khong_phu_de_khong_long_tieng(self):
        jid = self.tao(phu_de=False)
        self.cho(jid, "phude", "chay")
        self.assertNotIn("dich_thu_cong", self.be.opts)

    def test_khong_co_chu_de_xoa_thi_dung_video_goc(self):
        jid = self.tao(phu_de=False)
        self.cho(jid, "phude", "chay")
        self.be.queue[-1].update(trang_thai="loi", msg="Render thất bại", thieu="che chữ Trung")
        j = self.cho(jid, "dang", "cho_ban")
        self.assertEqual(j["out"], j["nguon"])
        self.assertIn("chưa xử lý", j["canh_bao"])

    def test_khong_chon_gi_thi_bo_qua_render(self):
        j = self.cho(self.tao(phu_de=False, che_chu=False), "dang", "cho_ban")
        self.assertEqual(j["out"], j["nguon"])
        self.assertFalse(self.be.may.goi("/api/xu_ly"))

    def test_da_tai_roi_thi_khong_tai_lai(self):
        self.be.them_file("Me at the zoo [jNQXAC9IVRw].mp4")
        self.cho(self.tao(), "dich", "cho_ban")
        self.assertFalse(self.be.may.goi("/api/crawl"))

    def test_chua_dang_nhap_douyin(self):
        self.be.dang_nhap = "out"
        j = self.cho(self.tao("https://www.douyin.com/video/7300000000000000000"), "tai", "loi")
        self.assertEqual(j["can_dang_nhap"], "dy")
        self.assertFalse(self.be.may.goi("/api/crawl"))

    def test_tai_loi_roi_chay_lai(self):
        self.be.loi_tai = "Video đã bị xóa"
        jid = self.tao()
        self.assertEqual(self.cho(jid, "tai", "loi")["msg"], "Video đã bị xóa")
        self.be.loi_tai = ""
        lc.chay_lai(jid)
        self.cho(jid, "dich", "cho_ban")

    def test_render_loi_chay_lai_giu_ban_da_sua(self):
        jid = self.tao()
        self.cho(jid, "dich", "cho_ban")
        with mock.patch.object(self.be, "_xong", lambda i: self.be.queue[-1].update(trang_thai="loi", msg="Hỏng — thử render lại. Nếu vẫn lỗi, sao chép log") or {"ok": True}):
            lc.luu_phu_de(jid, ["Bản của tôi", "Hai"], True)
            self.assertEqual(self.cho(jid, "phude", "loi")["msg"], "Hỏng.")
        lc.chay_lai(jid)
        self.cho(jid, "dang", "cho_ban")
        self.assertIn("Bản của tôi", self.be.luu[-1])

    def _render_cu(self):
        cu = os.path.join(self.tm, "Me at the zoo [jNQXAC9IVRw]_vi_xuly.mp4")
        with open(cu, "wb") as f:
            f.write(b"cu")
        os.utime(cu, (time.time() - 600,) * 2)

    def test_render_lai_lay_dung_file_moi(self):
        self._render_cu()
        j = self.cho(self.tao(duyet=False), "dang", "cho_ban")
        self.assertTrue(j["out"].endswith("_vi (2)_xuly.mp4"), j["out"])
        j = self.cho(self.tao(duyet=False), "dang", "cho_ban")
        self.assertTrue(j["out"].endswith("_vi (3)_xuly.mp4"), j["out"])

    def test_khong_co_file_moi_thi_bao_loi_chu_khong_lay_ban_cu(self):
        self._render_cu()
        self.be.ghi_file = False
        self.assertIn("không tìm thấy", self.cho(self.tao(duyet=False), "phude", "loi")["msg"])

    def tool_hong_qua(self, than):
        """Thay tai_honggo.py bằng script giả, vẫn chạy qua tiến trình con như thật."""
        p = os.path.join(self.tm, "tool.py")
        with open(p, "w", encoding="utf-8") as f:
            f.write("import json, os, sys, time\nlink = sys.argv[sys.argv.index('--input') + 1]\n"
                    "ra = os.path.join(os.environ['MC_DATA_DIR'], 'honggo', 'videos', '人前')\n"
                    "os.makedirs(ra, exist_ok=True)\n" + than)
        g = mock.patch.object(lc, "TOOL_HONG_QUA", p)
        g.start()
        self.addCleanup(g.stop)

    def test_hong_qua_tai_dung_tap(self):
        self.tool_hong_qua(
            "assert '--mot-tap' in sys.argv\nprint('LOG:đang tải')\n"
            "for t in (2, 12): open(os.path.join(ra, '人前 - Tap %02d.mp4' % t), 'wb').write(b'x')\n"
            "print(json.dumps({'ok': True, 'tai': 1, 'thu_muc': ra, 'ten': '人前'}, ensure_ascii=False))\n")
        j = self.cho(self.tao("https://www.hongguoapp.cn/vodplay/3490-1-2.html"), "dich", "cho_ban")
        self.assertEqual(os.path.basename(j["nguon"]), "人前 - Tap 02.mp4")
        self.assertEqual(j["ten"], "人前 - Tập 2")

    def test_hong_qua_tai_loi_thi_bao_ly_do(self):
        self.tool_hong_qua("print(json.dumps({'ok': False, 'msg': 'Bộ này không có tập 99'}))\n")
        jid = self.tao("https://www.hongguoapp.cn/vodplay/3490-1-99.html")
        self.assertIn("không có tập 99", self.cho(jid, "tai", "loi")["msg"])
        self.tool_hong_qua("raise SystemExit('hỏng')\n")
        lc.chay_lai(jid)
        self.assertIn("Không tải được", self.cho(jid, "tai", "loi")["msg"])

    def test_bo_job_hong_qua_thi_tat_trinh_tai(self):
        self.tool_hong_qua("open(os.path.join(ra, 'pid'), 'w').write(str(os.getpid()))\ntime.sleep(60)\n")
        jid = self.tao("https://www.hongguoapp.cn/vodplay/3490-1-1.html")
        pid = os.path.join(self.tm, "honggo", "videos", "人前", "pid")
        han = time.time() + 10
        while not (os.path.exists(pid) and os.path.getsize(pid)) and time.time() < han:
            lc.mot_vong()
            time.sleep(0.02)
        lc.xoa(jid)
        while jid in lc._dang_lam and time.time() < han:
            time.sleep(0.02)
        self.assertNotIn(jid, lc._dang_lam)
        if os.name != "nt":
            with open(pid) as f, self.assertRaises(ProcessLookupError):
                os.kill(int(f.read()), 0)

    def test_hong_qua_chi_nhan_link_tap(self):
        for link, chu in (("https://www.hongguoapp.cn/voddetail/3490.html", "Chọn tập"),
                          ("https://hongguoduanju.com/detail?series_id=7718655454674439230", "đã khóa")):
            with self.assertRaisesRegex(lc.LoiLuong, chu):
                self.tao(link)
        self.assertEqual(lc._kho["jobs"], [])

    def test_hong_qua_liet_ke_tap(self):
        gia = mock.Mock(tach_id=lambda s: "3490" if "3490" in s else "",
                        liet_ke_bo=lambda ma, delay: ("人前", "bia.jpg", [(1, 1, "u1"), (1, 2, "u2")]))
        with mock.patch.dict(sys.modules, {"tai_honggo": gia}):
            self.assertEqual(lc.phim_hong_qua("https://www.hongguoapp.cn/voddetail/3490.html"),
                             {"ten": "人前", "tap": [{"so": 1, "link": "u1"}, {"so": 2, "link": "u2"}]})
            gia.liet_ke_bo = mock.Mock(side_effect=OSError("HTTP Error 500"))
            with self.assertRaisesRegex(lc.LoiLuong, "Không mở được"):
                lc.phim_hong_qua("https://www.hongguoapp.cn/voddetail/3490.html")
        for link in (LINK, "https://hongguoduanju.com/player/7718655454674439230"):
            with self.assertRaises(lc.LoiLuong):
                lc.phim_hong_qua(link)

    def test_video_ngoai_thu_muc_du_lieu_duoc_dua_vao(self):
        ngoai = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, ngoai, True)
        p = os.path.join(ngoai, "phim.mp4")

        def chay(noi_dung, luc):
            if os.path.exists(p):
                os.remove(p)
            with open(p, "wb") as f:
                f.write(noi_dung)
            os.utime(p, (luc, luc))
            return self.cho(lc.tao({"paths": [p], "tuy_chon": {"cat_qc": False}, "dich_den": []})[0], "dich", "loi")["nguon"]
        with mock.patch.object(self.be, "a_xu_ly", lambda q, b: {"ok": False, "msg": "dừng ở đây"}):
            dau = chay(b"mot", 1000)
            self.assertTrue(dau.startswith(self.tm + os.sep))
            self.assertEqual(chay(b"mot", 1000), dau)                       # cùng file thì không chép thêm
            sau = chay(b"file khac", 2000)
        self.assertEqual(os.path.basename(sau), "phim (2).mp4")
        for f, nd in ((dau, b"mot"), (sau, b"file khac")):
            with open(f, "rb") as h:
                self.assertEqual(h.read(), nd)

    def test_link_la_bi_tu_choi(self):
        for x in ("https://vimeo.com/1", "https://youtube.com.evil.io/watch?v=jNQXAC9IVRw", "chữ thường"):
            with self.assertRaises(lc.LoiLuong):
                self.tao(x)

    def test_tach_link_tu_doan_chia_se(self):
        self.assertEqual(lc.tach_link("7.99 复制打开抖音 https://v.douyin.com/abc/ 看看, https://youtu.be/x。"),
                         ["https://v.douyin.com/abc/", "https://youtu.be/x"])

    def test_dong_trong_giua_cau_khong_lam_hong_srt(self):
        jid = self.tao()
        self.cho(jid, "dich", "cho_ban")
        lc.luu_phu_de(jid, ["a\n\nb", "c"], True)
        self.assertEqual([c["text"] for c in lc.doc_srt(self.be.luu[0])], ["a\nb", "c"])


class Dang(CoSo):
    def setUp(self):
        super().setUp()
        self.jid = self.tao(duyet=False)
        self.cho(self.jid, "dang", "cho_ban")

    def cho_dang(self, nen):
        han = time.time() + 5
        while lc._lay(self.jid)["dang"][nen]["tt"] == "chay" and time.time() < han:
            time.sleep(0.01)
        return lc._lay(self.jid)["dang"][nen]

    def test_dang_du_noi_moi_xong(self):
        with mock.patch.object(dang_bai, "dang", return_value={"url": "https://youtu.be/v", "msg": "ok"}) as m:
            lc.dang(self.jid, "yt", {"rieng_tu": "private"})
            self.assertEqual(self.cho_dang("yt")["tt"], "xong")
            with self.assertRaises(lc.LoiLuong):               # không đăng trùng
                lc.dang(self.jid, "yt", {})
        self.assertEqual(m.call_count, 1)
        self.assertEqual(lc._lay(self.jid)["tt"], "cho_ban")
        lc.da_dang_tay(self.jid, "tt", "")
        self.assertEqual(lc._lay(self.jid)["tt"], "xong")

    def test_bam_dup_chi_dang_mot_lan(self):
        mo = threading.Event()
        with mock.patch.object(dang_bai, "dang", side_effect=lambda *a: mo.wait(3) and {"url": "", "msg": "ok"}) as m:
            lc.dang(self.jid, "yt", {})
            with self.assertRaises(lc.LoiLuong):
                lc.dang(self.jid, "yt", {})
            with self.assertRaises(lc.LoiLuong):               # đang đăng thì không cho xóa job
                lc.xoa(self.jid)
            mo.set()
            self.cho_dang("yt")
        self.assertEqual(m.call_count, 1)

    def test_dang_loi_thi_bao_va_cho_thu_lai(self):
        with mock.patch.object(dang_bai, "dang", side_effect=dang_bai.LoiDang("hết hạn mức")):
            lc.dang(self.jid, "yt", {})
            self.assertEqual(self.cho_dang("yt")["msg"], "hết hạn mức")
        with mock.patch.object(dang_bai, "dang", return_value={"url": "", "msg": "ok"}):
            lc.dang(self.jid, "yt", {})
            self.assertEqual(self.cho_dang("yt")["tt"], "xong")

    def test_tat_app_khi_dang_thi_khong_tu_dang_lai(self):
        lc._sua_dang(self.jid, "yt", tt="chay")
        lc.nap()
        self.assertIn("Kiểm tra trên nền tảng", lc._lay(self.jid)["dang"]["yt"]["msg"])

    def test_link_bai_dang_phai_la_http(self):
        with self.assertRaises(lc.LoiLuong):
            lc.da_dang_tay(self.jid, "yt", "javascript:alert(1)")

    def test_xoa_job_khong_xoa_video(self):
        out = lc._lay(self.jid)["out"]
        lc.xoa(self.jid)
        self.assertTrue(os.path.isfile(out))
        self.assertIsNone(lc._tim(self.jid))


class Http(CoSo):
    def setUp(self):
        super().setUp()

        class H(BaseHTTPRequestHandler):
            def do_GET(self): lc.phuc_vu(self, "GET") or self.send_error(404)
            def do_POST(self): lc.phuc_vu(self, "POST") or self.send_error(404)
            def log_message(self, *a): pass
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.u = "http://127.0.0.1:%d" % self.srv.server_port

    def test_chan_trang_web_la(self):
        for h in ({}, {"X-ClipSync": "1", "Host": "evil.com"},
                  {"X-ClipSync": "1", "X-Forwarded-Host": "evil.com:3000"}):
            self.assertEqual(requests.post(self.u + "/api/luong/tao", json={"links": LINK}, headers=h).status_code, 403)
        self.assertEqual(lc._kho["jobs"], [])

    def test_tao_va_liet_ke(self):
        h = {"X-ClipSync": "1"}
        self.assertEqual(requests.post(self.u + "/api/luong/tao", json={"links": LINK}, headers=h).json(), {"ok": True, "ids": [1]})
        j = requests.get(self.u + "/api/luong/ds", headers=h).json()["jobs"][0]
        self.assertNotIn("srt_sua", j)
        self.assertFalse(requests.post(self.u + "/api/luong/tao", json={"links": "x"}, headers=h).json()["ok"])
        self.assertEqual(requests.post(self.u + "/api/luong/sua", json={}, headers=h).status_code, 400)
        self.assertEqual(requests.get(self.u + "/api/luong/khong_co", headers=h).status_code, 404)

    def video(self, *am_thanh):
        """MP4 thật dài nửa giây, như trình dựng phim gửi lên."""
        p = os.path.join(self.tm, "mau.mp4")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=s=64x64:d=0.5", "-f", "lavfi",
                        "-i", "sine=d=0.5", "-c:v", "mpeg4", *am_thanh, p], check=True)
        with open(p, "rb") as f:
            return f.read()

    def gui_ban_dung(self, du_lieu, khuc=1000, **q):
        ma = str(uuid.uuid4())
        for tu in range(0, len(du_lieu) or 1, khuc):
            r = requests.post(self.u + "/api/luong/ban_dung", data=du_lieu[tu:tu + khuc], headers={"X-ClipSync": "1"},
                              params={"ma": ma, "tu": tu, "tong": len(du_lieu), **q}).json()
            if not r["ok"] or r["id"]:
                break
        return r

    def rac(self):
        d = os.path.join(self.tm, "ban_dung")
        return [f for f in os.listdir(d) if ".part" in f] if os.path.isdir(d) else []

    def test_ban_dung_thay_video_cua_job_cho_dang(self):
        jid = self.tao(duyet=False)
        cu = self.cho(jid, "dang", "cho_ban")
        d = self.gui_ban_dung(self.video("-c:a", "libopus"), id=jid, ten='Phim: "a/b"')
        self.assertEqual(d, {"ok": True, "id": jid})
        j = lc._lay(jid)
        self.assertNotEqual(j["out"], cu["out"])
        self.assertTrue(os.path.isfile(cu["out"]))                 # bản render cũ vẫn còn
        self.assertEqual(os.path.basename(j["out"]), "Phim a b_bandung.mp4")
        self.assertRegex(j["out"], lc.LA_THANH_PHAM)               # không bị nhận nhầm là video vừa tải
        am = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name",
                             "-of", "csv=p=0", j["out"]], capture_output=True, text=True).stdout.strip()
        self.assertEqual(am, "aac")                                # Opus trong MP4 hay bị từ chối khi đăng
        self.gui_ban_dung(self.video("-an"), id=jid, ten='Phim: "a/b"')          # video câm, trùng tên: không đè file
        self.assertEqual(os.path.basename(lc._lay(jid)["out"]), "Phim a b (2)_bandung.mp4")
        self.assertEqual(self.rac(), [])

    def test_ban_dung_cua_job_da_dang_thanh_job_moi(self):
        jid = self.tao(duyet=False)
        cu = self.cho(jid, "dang", "cho_ban")
        lc.da_dang_tay(jid, "yt", "")
        moi = self.gui_ban_dung(self.video("-an"), id=jid, ten="Bản hai")["id"]
        self.assertNotEqual(moi, jid)
        self.assertEqual(lc._lay(jid)["out"], cu["out"])
        j = lc._lay(moi)
        self.assertEqual((j["buoc"], j["tt"], j["dang"], j["dich_den"]), ("dang", "cho_ban", {}, ["yt", "tt"]))

    def test_ban_dung_tu_thu_vien_thanh_job_moi(self):
        jid = self.gui_ban_dung(self.video("-an"), ten="Của tôi", nguon="/x/goc.mp4")["id"]
        j = lc._lay(jid)
        self.assertEqual((j["tieu_de"], j["nguon"], j["buoc"]), ("Của tôi", "/x/goc.mp4", "dang"))

    def test_ban_dung_hong_thi_bao_loi_va_khong_de_lai_rac(self):
        for du_lieu in (b"", b"khong phai video" * 100):
            self.assertFalse(self.gui_ban_dung(du_lieu, ten="x")["ok"])
        self.assertEqual(requests.post(self.u + "/api/luong/ban_dung", data=b"x").status_code, 403)
        gui = lambda **q: requests.post(self.u + "/api/luong/ban_dung", data=b"x", headers={"X-ClipSync": "1"}, params=q)
        ma = str(uuid.uuid4())
        self.assertEqual(gui(ma="../../x", tu=0, tong=5).status_code, 400)
        self.assertFalse(gui(ma=ma, tu=3, tong=5).json()["ok"])                 # thiếu khúc đầu
        self.assertEqual((lc._kho["jobs"], self.rac()), ([], []))

    def test_callback_khong_chen_duoc_html(self):
        r = requests.get(self.u + "/oauth/tiktok/", params={"state": "x", "error": "<script>"})
        self.assertNotIn("<script>", r.text)


if __name__ == "__main__":
    unittest.main()
