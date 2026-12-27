import os
import subprocess
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"))
import dich_agy as da


class DichAgy(unittest.TestCase):
    def dich(self, cau, *tra):
        with mock.patch.object(da, "_hoi", side_effect=tra) as h:
            return da.dich(cau, "Phim"), h

    def test_chia_nhom_va_gui_kem_cau_truoc(self):
        cau = ["c%d" % i for i in range(da.NHOM + 1)]
        ra, h = self.dich(cau, ["v%d" % i for i in range(da.NHOM)], ["cuối"])
        self.assertEqual((len(ra), ra[0], ra[-1]), (len(cau), "v0", "cuối"))
        self.assertIn("v%d" % (da.NHOM - 1), h.call_args_list[1][0][0])

    def test_lech_so_cau_thi_hoi_lai(self):
        self.assertEqual(self.dich(["a", "b"], ["x"], ["x", "y"])[0], ["x", "y"])

    def test_hong_thi_de_trong(self):
        self.assertEqual(self.dich(["a", "b"], RuntimeError("lỗi"), ["x"])[0], ["", ""])
        ra, h = self.dich(["a"], subprocess.TimeoutExpired("agy", 1))
        self.assertEqual((ra, h.call_count), ([""], 1))        # quá giờ thì không chờ thêm lượt nữa


if __name__ == "__main__":
    unittest.main()
