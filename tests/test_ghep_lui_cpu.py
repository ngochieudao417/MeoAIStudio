"""Ghép bằng GPU hỏng thì phải tự ghép lại bằng CPU, đúng một lần."""
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"))
import localize
import xu_ly_video

VO = localize.burn_phude


class LuiCpu(unittest.TestCase):
    def ghep(self, kq, qsv=True, tat=""):
        self.co = []

        def goc(*a, **k):
            self.co.append(os.environ.get("VC_TAT_GPU", ""))
            return kq[len(self.co) - 1]
        with mock.patch.dict(os.environ), mock.patch.dict(VO.__globals__, {"_burn_goc": goc}), \
                mock.patch("shutil.which", return_value="ffmpeg"), \
                mock.patch.object(xu_ly_video, "co_nvenc", return_value=False), \
                mock.patch.object(xu_ly_video, "co_qsv", return_value=qsv):
            os.environ.pop("VC_TAT_GPU", None)
            if tat:
                os.environ["VC_TAT_GPU"] = tat
            ra = localize.burn_phude("v", "s", "o", log_fn=lambda *_: None)
            self.assertEqual(os.environ.get("VC_TAT_GPU", ""), tat)       # không để lại cờ cho video sau
        return ra

    def test_gpu_hong_thi_ghep_lai_bang_cpu(self):
        self.assertTrue(self.ghep([False, True]))
        self.assertEqual(self.co, ["", "1"])

    def test_gpu_tot_thi_khong_ghep_lai(self):
        self.assertTrue(self.ghep([True]))
        self.assertEqual(len(self.co), 1)

    def test_dang_dung_cpu_thi_khong_thu_lai(self):
        self.assertFalse(self.ghep([False], qsv=False))
        self.assertFalse(self.ghep([False], tat="1"))
        self.assertEqual(len(self.co), 1)


if __name__ == "__main__":
    unittest.main()
