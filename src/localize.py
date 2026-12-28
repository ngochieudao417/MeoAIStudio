import os, sys, importlib.util as U, importlib.machinery as M
__vc_f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "localize.pyc")
__vc_s = U.spec_from_file_location(__name__, __vc_f, loader=M.SourcelessFileLoader(__name__, __vc_f))
__vc_m = U.module_from_spec(__vc_s)
__vc_m.__file__ = __vc_f
sys.modules[__name__] = __vc_m
__vc_s.loader.exec_module(__vc_m)

_burn_goc = __vc_m.burn_phude


def _burn_lui_cpu(*a, **k):
    """Bản gốc chỉ tự về CPU khi nhận ra thông báo lỗi GPU; lỗi lạ thì trả False và video mất phụ đề."""
    import shutil
    import xu_ly_video
    ok = _burn_goc(*a, **k)
    ff = shutil.which("ffmpeg")
    if ok or not ff or os.environ.get("VC_TAT_GPU") or not (xu_ly_video.co_nvenc(ff, "auto") or xu_ly_video.co_qsv(ff, "auto")):
        return ok
    (k.get("log_fn") or (a[5] if len(a) > 5 else print))("🛟 Ghép bằng GPU không ra video → ghép lại bằng CPU.")
    os.environ["VC_TAT_GPU"] = "1"
    try:
        return _burn_goc(*a, **k)
    finally:
        os.environ.pop("VC_TAT_GPU", None)


__vc_m.burn_phude = _burn_lui_cpu
if __name__ != "__main__":
    globals().update(__vc_m.__dict__)
