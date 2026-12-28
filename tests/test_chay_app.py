import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import chay_app as ca  # noqa: E402


class ChayApp(unittest.TestCase):
    def setUp(self):
        self.fe = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.fe, True)
        self.ghi("app/page.tsx", 100)
        self.ghi("app/cu.tsx", 100)
        self.ghi("package-lock.json", 100)
        self.dat_gio("app", 100)

    def dat_gio(self, ten, gio):
        os.utime(os.path.join(self.fe, ten), (gio, gio))

    def ghi(self, ten, gio):
        p = os.path.join(self.fe, ten)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w"):
            pass
        self.dat_gio(ten, gio)

    def test_chi_cai_goi_khi_thieu_hoac_lockfile_moi_hon(self):
        self.assertTrue(ca.can_cai_goi(self.fe))
        self.ghi("node_modules/.package-lock.json", 200)
        self.assertFalse(ca.can_cai_goi(self.fe))
        self.dat_gio("package-lock.json", 300)
        self.assertTrue(ca.can_cai_goi(self.fe))

    def test_chi_build_khi_ma_nguon_doi(self):
        self.assertTrue(ca.can_build(self.fe))
        self.ghi(".next/BUILD_ID", 200)
        self.assertFalse(ca.can_build(self.fe))
        self.dat_gio("app/page.tsx", 300)
        self.assertTrue(ca.can_build(self.fe))
        self.dat_gio("app/page.tsx", 100)
        os.remove(os.path.join(self.fe, "app/cu.tsx"))          # xóa file cũng phải build lại
        self.assertTrue(ca.can_build(self.fe))

    def test_dung_phim_chi_build_khi_can_va_hong_thi_van_chay_tiep(self):
        oc = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, oc, True)
        os.makedirs(os.path.join(oc, "src"))
        for ten in ("package-lock.json", "src/a.ts"):
            open(os.path.join(oc, ten), "w").close()
            os.utime(os.path.join(oc, ten), (100, 100))
        os.utime(os.path.join(oc, "src"), (100, 100))
        with mock.patch.multiple(ca, OC=oc, FE=self.fe), \
                mock.patch.object(ca.subprocess, "run", return_value=mock.Mock(returncode=1)) as r:
            ca.chuan_bi_dung_phim("npm", {})                      # cài gói lỗi: bỏ qua, không ném lỗi
            self.assertEqual([c.args[0][1] for c in r.call_args_list], ["ci"])
            r.return_value.returncode = 0
            ca.chuan_bi_dung_phim("npm", {})
            self.assertEqual([c.args[0][1] for c in r.call_args_list], ["ci", "ci", "run"])
            self.ghi("public/opencut/editor.html", 200)
            ca.chuan_bi_dung_phim("npm", {})
            self.assertEqual(r.call_count, 3)
            os.utime(os.path.join(oc, "src/a.ts"), (300, 300))
            self.assertTrue(ca.can_build_dung_phim(oc, self.fe))

    def test_node_thieu_hoac_cu_thi_bao_ro(self):
        with mock.patch.object(ca.shutil, "which", return_value=None), self.assertRaisesRegex(ca.Loi, "Chưa cài"):
            ca.tim_node()
        for ban, on in (("v18.20.0", False), ("v20.8.1", False), ("v20.9.0", True), ("v26.7.0", True)):
            with mock.patch.object(ca.shutil, "which", return_value="x"), \
                    mock.patch.object(ca.subprocess, "run", return_value=mock.Mock(stdout=ban + "\n")):
                if on:
                    ca.tim_node()
                else:
                    with self.assertRaisesRegex(ca.Loi, "quá cũ"):
                        ca.tim_node()

    def test_cong_8770_bi_chiem_thi_khong_bat_them_server(self):
        with mock.patch.object(ca, "server_san_sang", return_value=False), mock.patch.object(ca, "cong_ban", return_value=True), \
                mock.patch.object(ca.subprocess, "Popen") as p, self.assertRaisesRegex(ca.Loi, "8770"):
            ca.bat_server()
        p.assert_not_called()


if __name__ == "__main__":
    unittest.main()
