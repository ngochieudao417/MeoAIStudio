"""Đẩy việc nặng sang máy Colab bằng Colab CLI (chạy ở máy của bạn; chỉ hỗ trợ Linux và macOS).

  python3 src/colab_may.py thu VIDEO [VIDEO ...] [--gpu T4] [--nghe] [--drive]

Một lượt: đóng gói app, mở máy, gửi video, xử lý, tải kết quả về, rồi luôn tắt máy để không tốn unit.
Chạy trong terminal thật: lần đầu CLI hỏi đăng nhập Google, còn --drive thì hỏi quyền gắn Drive.
"""
import argparse
import json
import os
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
import time

SRC = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(SRC)
PHIEN = "clipsync"
XA = "/content/clipsync"
IM_LANG = 2000          # giây không có dòng nào in ra; lớn hơn CHO_IM_LANG của colab_tho.py
# Không cần cho khâu xử lý video, bỏ ra cho gói nhẹ.
BO_QUA = ("src/piper_vn/", "src/Meowcrawler/docs/", "src/Meowcrawler/media_platform/", "src/giong_mau/", "src/giong_11labs/")


# Lệnh drivemount trả mã 0 kể cả khi gắn hỏng nên phải tự nhìn thư mục; hỏng thì in nhật ký Drive để biết vì sao.
XEM_DRIVE = """import glob, os, re, sys
if not os.path.isdir('/content/drive/MyDrive'):
    for f in glob.glob('/root/.config/Google/DriveFS/Logs/drive_fs.txt'):
        d = [x.strip()[:240] for x in open(f, errors='replace') if re.search('error|fail|denied|scope|auth|quota', x, re.I)]
        print(chr(10).join(d[-12:]))
    sys.exit(1)
"""


class LoiColab(Exception):
    pass


def noi(chu):
    print("[ClipSyncAI] " + chu, flush=True)


def colab(*doi_so, lay=False):
    exe = shutil.which("colab")
    if not exe:
        raise LoiColab("Chưa cài Colab CLI. Cài bằng: uv tool install google-colab-cli")
    r = subprocess.run([exe, *doi_so], stdout=subprocess.PIPE if lay else None, text=True)
    if r.returncode:
        raise LoiColab("Lệnh colab %s bị lỗi (mã %d)." % (doi_so[0], r.returncode))
    return r.stdout or ""


def dong_goi(ra):
    """Chỉ lấy file git không bỏ qua: key, cookie, cấu hình riêng và video đều nằm trong .gitignore."""
    ds = subprocess.run(["git", "-C", REPO, "ls-files", "-z", "--cached", "--others", "--exclude-standard",
                         "src", "local_server.py"], capture_output=True, check=True).stdout.decode("utf-8").split("\0")
    with tarfile.open(ra, "w:gz") as t:
        for f in ds:
            if f and not f.startswith(BO_QUA) and os.path.isfile(os.path.join(REPO, f)):
                t.add(os.path.join(REPO, f), f)


def tat_may():
    for s in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(s, signal.SIG_IGN)            # bấm Ctrl+C lần nữa cũng không được cắt ngang việc tắt máy
    for _ in range(3):
        try:
            colab("stop", "-s", PHIEN)
            return
        except LoiColab:
            try:
                if PHIEN not in colab("sessions", lay=True):
                    return                          # máy chưa từng mở được, không có gì để tắt
            except LoiColab:
                pass
            time.sleep(3)
    noi("!!! CHƯA TẮT ĐƯỢC MÁY COLAB, máy vẫn đang tốn unit. Chạy ngay: colab stop -s " + PHIEN)


def gan_drive(tam):
    xem = os.path.join(tam, "xem_drive.py")
    with open(xem, "w", encoding="utf-8") as f:
        f.write(XEM_DRIVE)
    for lan in (1, 2):
        noi("Gắn Drive (lần %d/2): chọn đúng tài khoản Colab và TÍCH HẾT các ô quyền rồi mới bấm Tiếp tục." % lan)
        colab("drivemount", "-s", PHIEN)
        try:
            colab("exec", "-s", PHIEN, "-f", xem)
            noi("Đã gắn Drive.")
            return
        except LoiColab:
            noi("Chưa gắn được Drive.")
    noi("Bỏ qua Drive: video xong chỉ tải về máy này, KHÔNG có trên Drive.")


def chay(viec, gpu="T4", drive=False):
    """viec = {tên: (đường dẫn video, tùy chọn, tên file ra)}. Trả {tên: kết quả}; ra.mp4 đã tải về cạnh đó."""
    tam = tempfile.mkdtemp(prefix="clipsync_colab_")
    goi = os.path.join(tam, "goi.tar.gz")
    dong_goi(goi)
    noi("Gói app: %.0f MB" % (os.path.getsize(goi) / 1e6))
    colab("usage")                                  # chưa đăng nhập thì hỏi ngay ở đây, trước khi mở máy
    kq = {}
    noi("Mở máy Colab (%s)..." % (gpu or "CPU"))
    t = time.time()
    try:                                            # `new` hỏng giữa chừng vẫn có thể để lại máy đang chạy
        colab("new", "-s", PHIEN, *(["--gpu", gpu] if gpu else []))
        if drive:
            gan_drive(tam)
        chuan_bi = os.path.join(tam, "chuan_bi.py")
        with open(chuan_bi, "w", encoding="utf-8") as f:
            f.write("import os\nfor t in %r: os.makedirs(%r + '/viec/' + t, exist_ok=True)\n" % (list(viec), XA))
        colab("exec", "-s", PHIEN, "-f", chuan_bi)
        noi("Gửi app và %d video..." % len(viec))
        colab("upload", "-s", PHIEN, goi, XA + "/goi.tar.gz")
        os.remove(goi)                              # /tmp hay nằm trong RAM
        for ten, (video, tuy_chon, ten_ra) in viec.items():
            mo_ta = os.path.join(tam, "viec.json")
            with open(mo_ta, "w", encoding="utf-8") as f:
                json.dump({"video": "v.mp4", "tuy_chon": tuy_chon, "ten_ra": ten_ra}, f, ensure_ascii=False)
            colab("upload", "-s", PHIEN, video, "%s/viec/%s/v.mp4" % (XA, ten))
            colab("upload", "-s", PHIEN, mo_ta, "%s/viec/%s/viec.json" % (XA, ten))
        noi("Gửi xong sau %d giây. Bắt đầu xử lý." % (time.time() - t))
        try:
            colab("exec", "-s", PHIEN, "-f", os.path.join(SRC, "colab_tho.py"), "--timeout", str(IM_LANG))
        except LoiColab as e:                       # một video hỏng cũng trả mã lỗi; vẫn lấy các video đã xong
            noi(str(e))
        for ten in viec:
            d = os.path.join(tam, ten)
            os.makedirs(d)
            try:
                colab("download", "-s", PHIEN, "%s/viec/%s/ket_qua.json" % (XA, ten), os.path.join(d, "ket_qua.json"))
                with open(os.path.join(d, "ket_qua.json"), encoding="utf-8") as f:
                    kq[ten] = json.load(f)
                if kq[ten].get("ok"):
                    kq[ten]["file"] = os.path.join(d, "ra.mp4")
                    colab("download", "-s", PHIEN, "%s/viec/%s/ra.mp4" % (XA, ten), kq[ten]["file"])
            except (LoiColab, OSError, ValueError) as e:
                kq[ten] = {"ok": False, "msg": "Không lấy được kết quả: %s" % e}
        colab("usage")
    finally:
        tat_may()
        noi("Máy Colab mở tổng cộng %d giây." % (time.time() - t))
    return kq


def main():
    p = argparse.ArgumentParser(description="Chạy việc nặng trên Colab")
    p.add_argument("lenh", choices=["thu"])
    p.add_argument("video", nargs="+")
    p.add_argument("--gpu", default="T4", help="T4, L4, A100...; để trống là máy CPU")
    p.add_argument("--nghe", action="store_true", help="nghe tiếng nói thay vì đọc chữ trên hình")
    p.add_argument("--drive", action="store_true", help="lưu video xong vào Drive/ClipSyncAI")
    a = p.parse_args()
    for s in (signal.SIGTERM, signal.SIGHUP):       # đóng cửa sổ terminal cũng phải tắt máy Colab
        signal.signal(s, lambda *_: sys.exit(1))
    thieu = [v for v in a.video if not os.path.isfile(v)]
    if thieu:
        raise SystemExit("Không thấy file: %s" % thieu[0])
    viec = {"v%02d" % i: (v, {"loi_thoai": "ocr" if a.nghe else "doc"}, os.path.basename(v)) for i, v in enumerate(a.video, 1)}
    try:
        kq = chay(viec, a.gpu, a.drive)
    except LoiColab as e:
        raise SystemExit("LỖI: %s" % e)
    for ten, k in kq.items():
        noi("%s: %s" % (os.path.basename(viec[ten][0]), json.dumps({x: k[x] for x in ("ok", "msg", "gpu", "giay", "drive", "file") if x in k}, ensure_ascii=False)))
    return 0 if kq and all(k.get("ok") for k in kq.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
