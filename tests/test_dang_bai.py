import hashlib
import json
import os
import sys
import tempfile
import time
import unittest
from unittest import mock
from urllib.parse import parse_qs, urlsplit

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(GOC, "src"), os.path.dirname(os.path.abspath(__file__))]
import dang_bai as db  # noqa: E402
from may_chu_gia import MayChuGia  # noqa: E402

HAN = time.time() + 9999
DU_LIEU = bytes(range(256)) * 400       # 102400 byte


def form(req):
    return {k: v[0] for k, v in parse_qs(req["body"].decode()).items()}


class CoSo(unittest.TestCase):
    def setUp(self):
        self.kho = db._kho_test = {}
        db._NGHI = 0
        fd, self.video = tempfile.mkstemp(suffix=".mp4")
        os.write(fd, DU_LIEU)
        os.close(fd)
        self.tien_do = []

    def tearDown(self):
        db._kho_test = None
        os.remove(self.video)

    def may(self, tra_loi):
        m = MayChuGia(tra_loi)
        self.addCleanup(m.dong)
        for ten in ("YT_API", "FB_GRAPH", "FB_GRAPH_VIDEO", "TT_API"):
            p = mock.patch.object(db, ten, m.goc)
            p.start()
            self.addCleanup(p.stop)
        p = mock.patch.object(db, "YT_TOKEN", m.goc + "/token")
        p.start()
        self.addCleanup(p.stop)
        return m

    def dang(self, nen, **tc):
        return db.dang(nen, self.video, "Tiêu <đề>", "Mô tả", tc, lambda p, m: self.tien_do.append(p))


class YouTube(CoSo):
    def setUp(self):
        super().setUp()
        self.kho["yt"] = {"client_id": "c", "client_secret": "s", "refresh_token": "r", "access_token": "A", "het_han": HAN}

    def test_dang_binh_thuong(self):
        def tl(r):
            if r["cach"] == "POST":
                return 200, {"Location": m.goc + "/phien"}, {}
            return 201, {}, {"id": "VID123"}
        m = self.may(tl)
        self.assertEqual(self.dang("yt", rieng_tu="unlisted")["url"], "https://youtu.be/VID123")
        meta = json.loads(m.nhat_ky[0]["body"])
        self.assertEqual(meta["snippet"]["title"], "Tiêu đề")            # YouTube cấm < và >
        self.assertEqual(meta["status"]["privacyStatus"], "unlisted")
        self.assertEqual(m.goi("/phien")[0]["body"], DU_LIEU)
        self.assertEqual(self.tien_do[-1], 100)

    def test_khong_chon_rieng_tu_thi_de_rieng_tu(self):
        m = self.may(lambda r: (200, {"Location": m.goc + "/phien"}, {"id": "V"}))
        self.dang("yt")
        self.assertEqual(json.loads(m.nhat_ky[0]["body"])["status"]["privacyStatus"], "private")

    def test_dut_giua_chung_thi_noi_tiep(self):
        def tl(r):
            if r["cach"] == "POST":
                return 200, {"Location": m.goc + "/phien"}, {}
            khoang = r["headers"].get("Content-Range")
            if khoang is None:
                return 503, {}, {}
            if khoang.startswith("bytes */"):
                return 308, {"Range": "bytes=0-49999"}, {}
            return 201, {}, {"id": "V"}
        m = self.may(tl)
        self.dang("yt")
        cuoi = m.goi("/phien")[-1]
        self.assertEqual(cuoi["headers"]["Content-Range"], "bytes 50000-102399/102400")
        self.assertEqual(cuoi["body"], DU_LIEU[50000:])

    def test_het_han_muc_bao_ro(self):
        self.may(lambda r: (403, {}, {"error": {"message": "x", "errors": [{"reason": "quotaExceeded"}]}}))
        with self.assertRaisesRegex(db.LoiDang, "hạn mức"):
            self.dang("yt")

    def test_token_het_han_thi_lam_moi(self):
        self.kho["yt"]["het_han"] = 0

        def tl(r):
            if r["duong"] == "/token":
                return 200, {}, {"access_token": "MOI", "expires_in": 3600}
            return 200, {"Location": m.goc + "/phien"}, {"id": "V"}
        m = self.may(tl)
        self.dang("yt")
        self.assertEqual(m.goi("/phien")[0]["headers"]["Authorization"], "Bearer MOI")
        self.assertEqual(self.kho["yt"]["refresh_token"], "r")          # Google không trả token mới thì giữ cũ


class TikTok(CoSo):
    def setUp(self):
        super().setUp()
        self.kho["tt"] = {"client_id": "c", "client_secret": "s", "refresh_token": "r", "access_token": "A",
                          "het_han": HAN, "dang_thang": True}

    def test_chia_khuc_dung_luat(self):
        self.assertEqual(db.chia_khuc_tiktok(4_000_000), (4_000_000, 1))
        self.assertEqual(db.chia_khuc_tiktok(64_000_000), (64_000_000, 1))
        for tong in (64_000_001, 100_000_123, 4_000_000_000, 30_000_000_001):
            khuc, so = db.chia_khuc_tiktok(tong)
            self.assertEqual(so, tong // khuc)
            self.assertTrue(1 < so <= 1000 and 5_000_000 <= khuc <= 64_000_000)
            self.assertLessEqual(tong - khuc * (so - 1), 128_000_000)

    def _tl(self, trang_thai, muc=("SELF_ONLY",)):
        def tl(r):
            if r["cach"] == "PUT":
                return 201, {}, b""
            if r["duong"].endswith("creator_info/query/"):
                return 200, {}, {"data": {"privacy_level_options": list(muc)}, "error": {"code": "ok"}}
            if r["duong"].endswith("status/fetch/"):
                return 200, {}, {"data": {"status": trang_thai}, "error": {"code": "ok"}}
            return 200, {}, {"data": {"publish_id": "p", "upload_url": self.m.goc + "/len?x=1"}, "error": {"code": "ok"}}
        self.m = self.may(tl)

    def test_mac_dinh_gui_hop_thu_nhap(self):
        with mock.patch.object(db, "chia_khuc_tiktok", lambda t: (30000, 3)):
            self._tl("SEND_TO_USER_INBOX")
            self.assertIn("hộp thư", self.dang("tt")["msg"])
        dau = self.m.nhat_ky[0]
        self.assertTrue(dau["duong"].endswith("/inbox/video/init/"))
        self.assertNotIn("post_info", json.loads(dau["body"]))
        put = self.m.goi("/len")
        self.assertEqual([p["headers"]["Content-Range"] for p in put],
                         ["bytes 0-29999/102400", "bytes 30000-59999/102400", "bytes 60000-102399/102400"])
        self.assertEqual(b"".join(p["body"] for p in put), DU_LIEU)

    def test_dang_thang_chan_muc_rieng_tu_khong_duoc_phep(self):
        self._tl("PUBLISH_COMPLETE")
        with self.assertRaisesRegex(db.LoiDang, "riêng tư"):
            self.dang("tt", cach="thang", rieng_tu="PUBLIC_TO_EVERYONE")
        self.assertFalse(self.m.goi("/len"))

    def test_chua_audit_bao_ro(self):
        self.may(lambda r: (403, {}, {"error": {"code": "unaudited_client_can_only_post_to_private_accounts"}}))
        with self.assertRaisesRegex(db.LoiDang, "audit"):
            self.dang("tt")

    def test_xoay_refresh_token(self):
        self.kho["tt"]["het_han"] = 0
        self.may(lambda r: (200, {}, {"access_token": "B", "refresh_token": "r2", "expires_in": 7200}))
        self.assertEqual(db._token("tt"), "B")
        self.assertEqual(self.kho["tt"]["refresh_token"], "r2")


class Facebook(CoSo):
    def setUp(self):
        super().setUp()
        self.kho["fb"] = {"app_id": "app", "page_id": "pg", "user_token": "U", "page_token": "P"}

        def tl(r):
            d = r["duong"]
            if d == "/pg/video_reels" and b"start" in r["body"]:
                return 200, {}, {"video_id": "9", "upload_url": self.m.goc + "/rupload"}
            if d in ("/rupload", "/pg/video_reels"):
                return 200, {}, {"success": True}
            if d == "/9":
                return 200, {}, {"status": {"video_status": self.tt, "processing_phase": {"error": {"message": "hỏng"}}}}
            return 200, {}, {"/app/uploads": {"id": "upload:1"}, "/upload:1": {"h": "TAY"}, "/pg/videos": {"id": "7"}}[d]
        self.tt = "ready"
        self.m = self.may(tl)

    def test_doc_ngan_thanh_reel(self):
        with mock.patch.object(db, "kich_thuoc", lambda v: (1080, 1920, 60)):
            self.assertIn("/reel/9", self.dang("fb")["url"])
        len_ = self.m.goi("/rupload")[0]
        self.assertEqual((len_["body"], len_["headers"]["offset"], len_["headers"]["Authorization"]), (DU_LIEU, "0", "OAuth P"))

    def test_ngang_hoac_dai_thanh_video_thuong(self):
        for kt in ((1920, 1080, 60), (1080, 1920, 300)):
            with mock.patch.object(db, "kich_thuoc", lambda v: kt):
                self.assertIn("/videos/7", self.dang("fb")["url"])
        self.assertEqual(form(self.m.goi("/pg/videos")[0])["fbuploader_video_file_chunk"], "TAY")
        self.assertFalse(self.m.goi("/pg/video_reels"))

    def test_facebook_xu_ly_hong_thi_khong_bao_thanh_cong(self):
        self.tt = "error"
        with mock.patch.object(db, "kich_thuoc", lambda v: (1080, 1920, 60)), self.assertRaisesRegex(db.LoiDang, "hỏng"):
            self.dang("fb")


class KetNoi(CoSo):
    def test_oauth_tiktok_dung_pkce_hex(self):
        db.luu_cau_hinh("tt", {"client_id": "ck", "client_secret": "cs"})
        q = {k: v[0] for k, v in parse_qs(urlsplit(db.url_ket_noi("tt", 8770)).query).items()}
        self.assertEqual(q["redirect_uri"], "http://127.0.0.1:8770/oauth/tiktok/")
        self.assertNotIn("video.publish", q["scope"])

        def tl(r):
            if r["duong"] == "/v2/oauth/token/":
                f = form(r)
                self.assertEqual(hashlib.sha256(f["code_verifier"].encode()).hexdigest(), q["code_challenge"])
                return 200, {}, {"access_token": "A", "refresh_token": "R", "expires_in": 7200}
            return 200, {}, {"data": {"user": {"display_name": "Kênh Mèo"}}}
        self.may(tl)
        self.assertEqual(db.nhan_callback({"state": q["state"], "code": "x"}), "TikTok")
        tk = db.tai_khoan(8770)["tt"]
        self.assertEqual((tk["ket_noi"], tk["tai_khoan"]), (True, "Kênh Mèo"))
        self.assertNotIn("cs", json.dumps(db.tai_khoan(8770)).replace("tiktok", ""))
        with self.assertRaises(db.LoiDang):                 # state chỉ dùng được một lần
            db.nhan_callback({"state": q["state"], "code": "x"})

    def test_state_la_bi_tu_choi(self):
        with self.assertRaises(db.LoiDang):
            db.nhan_callback({"state": "gia", "code": "x"})

    def test_facebook_doi_token_va_khong_luu_secret(self):
        def tl(r):
            if r["duong"] == "/oauth/access_token":
                return 200, {}, {"access_token": "DAI"}
            return 200, {}, {"name": "Page Mèo", "access_token": "PAGE"}
        self.may(tl)
        db.luu_cau_hinh("fb", {"app_id": "1", "app_secret": "BIMAT", "page_id": "2", "user_token": "NGAN"})
        self.assertEqual(self.kho["fb"]["page_token"], "PAGE")
        self.assertNotIn("BIMAT", json.dumps(self.kho))

    def test_loi_mang_khong_lo_token(self):
        self.kho["fb"] = {"app_id": "a", "page_id": "p", "user_token": "U", "page_token": "TOKEN_MAT"}
        with mock.patch.object(db, "FB_GRAPH", "http://127.0.0.1:9"), \
                mock.patch.object(db, "kich_thuoc", lambda v: (1080, 1920, 60)):
            with self.assertRaises(db.LoiDang) as e:
                self.dang("fb")
        self.assertNotIn("TOKEN_MAT", str(e.exception))


if __name__ == "__main__":
    unittest.main()
