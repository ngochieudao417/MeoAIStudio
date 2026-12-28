import json
import os
import shutil
import sys
import tarfile
import tempfile
import unittest
from unittest import mock

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(GOC, "src"))
import colab_may as cm  # noqa: E402
import colab_tho as ct  # noqa: E402

# Lệnh colab giả: /content là một thư mục tạm, "exec colab_tho.py" thì ghi kết quả như worker thật.
GIA = r'''#!%s
import json, os, shutil, subprocess, sys
goc = os.environ["GIA_GOC"]; a = sys.argv[1:]
with open(goc + "/lenh.txt", "a") as f: f.write(" ".join(a) + "\n")
if a[0] == os.environ.get("GIA_HONG") or os.path.basename(a[-1]) == os.environ.get("GIA_HONG"): sys.exit(1)
xa = lambda p: p.replace("/content", goc + "/content", 1)
if a[0] == "sessions": print("" if os.environ.get("GIA_HONG") == "new" else "[clipsync] T4")
if a[0] == "upload": shutil.copy(a[3], xa(a[4]))
if a[0] == "download": shutil.copy(xa(a[3]), a[4])
if a[0] == "exec" and a[4].endswith("chuan_bi.py"):
    subprocess.run([sys.executable, "-c", open(a[4]).read().replace("/content", goc + "/content")], check=True)
elif a[0] == "exec" and a[4].endswith("xem_drive.py"):
    lan = open(goc + "/lenh.txt").read().count("drivemount")
    if lan >= int(os.environ.get("GIA_DRIVE_LAN", 1)): os.makedirs(goc + "/content/drive/MyDrive", exist_ok=True)
    sys.exit(subprocess.run([sys.executable, "-c", open(a[4]).read().replace("/content", goc + "/content")]).returncode)
elif a[0] == "exec":
    v = goc + "/content/clipsync/viec/"; hong = 0
    for t in os.listdir(v):
        mo_ta = json.load(open(v + t + "/viec.json")); ok = t != "hong"; hong += not ok
        json.dump({"ok": True, "giay": {}, "ten_ra": mo_ta["ten_ra"]} if ok else {"ok": False, "msg": "video hỏng"}, open(v + t + "/ket_qua.json", "w"))
        if ok: shutil.copy(v + t + "/" + mo_ta["video"], v + t + "/ra.mp4")
    sys.exit(1 if hong else 0)
''' % sys.executable


@unittest.skipIf(os.name == "nt", "Colab CLI không hỗ trợ Windows")
class ColabMay(unittest.TestCase):
    def setUp(self):
        self.tm = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tm, True)
        p = os.path.join(self.tm, "colab")
        with open(p, "w", encoding="utf-8") as f:
            f.write(GIA)
        os.chmod(p, 0o755)
        self.video = os.path.join(self.tm, "phim.mp4")
        with open(self.video, "wb") as f:
            f.write(b"video")
        self.colab_that = cm.colab
        for g in (mock.patch.dict(os.environ, {"GIA_GOC": self.tm}), mock.patch.object(cm.time, "sleep"), mock.patch.object(cm.signal, "signal"),
                  mock.patch.object(cm.shutil, "which", return_value=p), mock.patch.object(cm, "noi"),
                  mock.patch.object(cm, "dong_goi", lambda ra: open(ra, "wb").close())):
            g.start()
            self.addCleanup(g.stop)

    def lenh(self):
        with open(os.path.join(self.tm, "lenh.txt"), encoding="utf-8") as f:
            return [d.split()[0] for d in f]

    def viec(self, *ten):
        return {t: (self.video, {"loi_thoai": "doc"}, "Phim.mp4") for t in ten}

    def test_chay_xong_lay_ket_qua_va_tat_may(self):
        kq = cm.chay(self.viec("a"))
        with open(kq["a"]["file"], "rb") as f:
            self.assertEqual(f.read(), b"video")
        self.assertEqual(self.lenh()[:2], ["usage", "new"])
        self.assertEqual(self.lenh()[-1], "stop")

    def test_mot_video_hong_van_lay_duoc_video_khac(self):
        kq = cm.chay(self.viec("a", "hong"))
        self.assertTrue(os.path.isfile(kq["a"]["file"]))
        self.assertEqual(kq["hong"], {"ok": False, "msg": "video hỏng"})
        self.assertEqual(self.lenh()[-1], "stop")

    def test_gan_drive_hong_thi_thu_lai_roi_bao_ro(self):
        # drivemount thật trả mã 0 cả khi "ValueError: mount failed"
        for can, so_lan, bao in ((1, 1, "Đã gắn Drive"), (2, 2, "Đã gắn Drive"), (9, 2, "KHÔNG có trên Drive")):
            with self.subTest(can), mock.patch.dict(os.environ, {"GIA_DRIVE_LAN": str(can)}):
                shutil.rmtree(os.path.join(self.tm, "content"), True)
                open(os.path.join(self.tm, "lenh.txt"), "w").close()
                cm.noi.reset_mock()
                kq = cm.chay(self.viec("a"), drive=True)
                self.assertTrue(kq["a"]["ok"])
                self.assertEqual(self.lenh().count("drivemount"), so_lan)
                self.assertTrue(any(bao in str(c) for c in cm.noi.call_args_list))

    def test_loi_o_dau_cung_tat_may(self):
        for hong in ("drivemount", "chuan_bi.py", "upload"):
            with self.subTest(hong), mock.patch.dict(os.environ, {"GIA_HONG": hong}), self.assertRaises(cm.LoiColab):
                cm.chay(self.viec("a"), drive=True)
            self.assertEqual(self.lenh()[-1], "stop")

    def test_khong_mo_duoc_may_thi_khong_bao_dong_nham(self):
        with mock.patch.dict(os.environ, {"GIA_HONG": "new"}), self.assertRaises(cm.LoiColab), \
                mock.patch.object(cm, "colab", side_effect=lambda *a, **k: self.colab_that(*a, **k) if a[0] != "stop" else self.hong()):
            cm.chay(self.viec("a"))
        self.assertFalse(any("CHƯA TẮT ĐƯỢC" in str(c) for c in cm.noi.call_args_list))

    def hong(self):
        raise cm.LoiColab("stop")

    def test_chua_dang_nhap_thi_khong_mo_may(self):
        with mock.patch.dict(os.environ, {"GIA_HONG": "usage"}), self.assertRaises(cm.LoiColab):
            cm.chay(self.viec("a"))
        self.assertEqual(self.lenh(), ["usage"])

    def test_khong_tat_duoc_thi_bao_to(self):
        with mock.patch.dict(os.environ, {"GIA_HONG": "stop"}):
            cm.chay(self.viec("a"))
        self.assertEqual(self.lenh()[-6:], ["stop", "sessions"] * 3)
        self.assertTrue(any("CHƯA TẮT ĐƯỢC" in str(c) for c in cm.noi.call_args_list))


class ColabTho(unittest.TestCase):
    def thu(self, *ma):
        """ma = mã thoát của từng lần thử CUDA. Trả (kết quả, các gói đã cài)."""
        lan = [mock.Mock(returncode=m, stdout="", stderr="CUDA failure") for m in ma]
        with mock.patch.object(ct, "co_gpu", return_value=True), mock.patch.object(ct, "thu_cuda", side_effect=lan), \
                mock.patch.object(ct.shutil, "which", return_value="uv"), mock.patch.object(ct.subprocess, "run") as chay, \
                mock.patch.object(ct, "noi"):
            return ct.chuan_bi_gpu(), [c.args[0][-1] for c in chay.call_args_list if "install" in c.args[0]]

    def test_chon_goi_gpu_theo_ket_qua_chay_that(self):
        self.assertEqual(self.thu(0), (True, []))
        self.assertEqual(self.thu(1, 0), (True, list(ct.GOI_GPU[:1])))
        self.assertEqual(self.thu(1, 1, 0), (True, list(ct.GOI_GPU)))
        self.assertEqual(self.thu(1, 1, 1), (False, list(ct.GOI_GPU)))


@unittest.skipUnless(os.path.isdir(os.path.join(GOC, ".git")), "cần repo git")
class DongGoi(unittest.TestCase):
    def test_khong_gui_key_cookie_hay_video(self):
        bi_mat = [os.path.join(GOC, "src", x) for x in ("key_store.dat", "app_settings.json")]
        tao = [p for p in bi_mat if not os.path.exists(p)]
        self.addCleanup(lambda: [os.remove(p) for p in tao])
        for p in tao:
            open(p, "w").close()
        with tempfile.TemporaryDirectory() as d:
            cm.dong_goi(d + "/goi.tar.gz")
            with tarfile.open(d + "/goi.tar.gz") as t:
                ten = t.getnames()
        for can in ("local_server.py", "src/web_app.pyc", "src/luong_chinh.py", "src/goi_python.txt"):
            self.assertIn(can, ten)
        cam = ("key_store", "app_settings", "app_config", "config_keys", "browser_data", ".db", ".mp4", "/data/", "processed_videos")
        self.assertEqual([x for x in ten if any(c in x for c in cam) or x.endswith("/.env")], [])


if __name__ == "__main__":
    unittest.main()
