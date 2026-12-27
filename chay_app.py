"""Chạy cả ứng dụng bằng một lệnh: server xử lý video + giao diện mới, rồi mở trình duyệt.

Windows: nhấp đúp CHAY-APP.bat. Hệ khác: python3 chay_app.py. Thêm --noopen để không mở trình duyệt.
Lần đầu, hoặc khi mã giao diện thay đổi, script tự cài gói npm và build lại.
Cả hai server chỉ nghe ở 127.0.0.1. Đóng cửa sổ hoặc bấm Ctrl+C là tắt hết.
"""
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser

GOC = os.path.dirname(os.path.abspath(__file__))
FE = os.path.join(GOC, "frontend")
OC = os.path.join(GOC, "opencut")            # trình dựng phim, build ra file tĩnh trong frontend/public/opencut
WIN = os.name == "nt"
CONG = 8770                    # bản build giao diện chuyển tiếp /backend/* tới đúng cổng này
CONG_FE = range(3000, 3010)
NODE_TOI_THIEU = (20, 9)       # theo "engines" của Next.js
CHO_TOI_DA = 180


class Loi(Exception):
    """Lỗi có hướng xử lý để in ra cho người dùng."""


def noi(chu):
    print("[ClipSyncAI] " + chu, flush=True)


def tai(url, **headers):
    """Nội dung trang, hoặc None nếu không có gì trả lời hay trả mã lỗi."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=5) as r:
            return r.read().decode("utf-8", "replace")
    except (OSError, urllib.error.URLError, ValueError):
        return None


def cong_ban(cong):
    with socket.socket() as s:
        s.settimeout(0.5)      # Windows không từ chối ngay cổng trống mà chờ hết giờ
        return s.connect_ex(("127.0.0.1", cong)) == 0


# ---------- server xử lý video ----------

def server_san_sang():
    return tai("http://127.0.0.1:%d/api/dang/tai_khoan" % CONG, **{"X-ClipSync": "1"}) is not None


def bat_server():
    """Bật local_server.py. Trả None nếu đã có sẵn một server đúng phiên bản đang chạy."""
    if server_san_sang():
        noi("Server đã chạy sẵn, dùng lại.")
        return None
    if cong_ban(CONG):
        raise Loi("Cổng %d đang bị chiếm, thường là do bản cũ của ứng dụng chưa tắt.\n"
                  "Tắt nó (Windows: Task Manager, kết thúc python.exe) rồi chạy lại." % CONG)
    py = os.path.join(GOC, ".venv", *(("Scripts", "python.exe") if WIN else ("bin", "python")))
    if not os.path.isfile(py):
        raise Loi("Không tìm thấy %s.\nXem mục \"Thiết lập trên máy mới\" trong README.md." % py)
    noi("Đang bật server xử lý video...")
    # --noopen: không để server tự mở giao diện cũ.
    return subprocess.Popen([py, "local_server.py", "--noopen"], cwd=GOC, env={**os.environ, "VC_PORT": str(CONG)})


# ---------- giao diện ----------

def moi_nhat(*duong):
    """Thời điểm sửa gần nhất trong các file/thư mục. Tính cả thư mục để thấy được file bị xóa."""
    moc = 0.0
    for d in duong:
        if os.path.exists(d):
            moc = max(moc, os.path.getmtime(d))
        for goc, thu_muc, tep in os.walk(d):
            moc = max([moc] + [os.path.getmtime(os.path.join(goc, x)) for x in thu_muc + tep])
    return moc


def can_cai_goi(fe):
    return moi_nhat(os.path.join(fe, "package-lock.json")) > moi_nhat(os.path.join(fe, "node_modules", ".package-lock.json"))


def can_build(fe):
    nguon = [os.path.join(fe, x) for x in ("app", "components", "lib", "public", "package.json",
                                           "package-lock.json", "next.config.mjs", "tsconfig.json")]
    return moi_nhat(*nguon) > moi_nhat(os.path.join(fe, ".next", "BUILD_ID"))


def can_build_dung_phim(oc, fe):
    nguon = [os.path.join(oc, x) for x in ("src", "public", "scripts", "stubs", "package.json", "package-lock.json",
                                           "next.config.mjs", "postcss.config.mjs", "tsconfig.json")]
    ra = os.path.join(fe, "public", "opencut", "editor.html")
    return not os.path.exists(ra) or moi_nhat(*nguon) > os.path.getmtime(ra)


def chuan_bi_dung_phim(npm, env):
    """Build trình dựng phim nếu cần. Hỏng thì chỉ thiếu mục Dựng phim, phần còn lại vẫn chạy."""
    if not os.path.isdir(OC) or not can_build_dung_phim(OC, FE):
        return
    noi("Đang chuẩn bị trình dựng phim (chỉ lần đầu hoặc khi có cập nhật)...")
    if can_cai_goi(OC) and subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=OC, env=env).returncode:
        noi("Cài gói cho trình dựng phim bị lỗi, tạm thời chưa dùng được mục Dựng phim. Kiểm tra mạng rồi chạy lại.")
    elif subprocess.run([npm, "run", "build"], cwd=OC, env=env).returncode:
        noi("Build trình dựng phim bị lỗi, tạm thời chưa dùng được mục Dựng phim. Xem chi tiết ở trên.")


def tim_node():
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        raise Loi("Chưa cài Node.js. Tải bản LTS ở https://nodejs.org, cài xong chạy lại.")
    ban = subprocess.run([node, "-v"], capture_output=True, text=True).stdout.strip()
    try:
        so = tuple(int(x) for x in ban.lstrip("v").split(".")[:2])
    except ValueError:
        so = (0,)
    if so < NODE_TOI_THIEU:
        raise Loi("Node.js %s quá cũ, cần từ %d.%d trở lên. Tải bản LTS ở https://nodejs.org." % ((ban or "?",) + NODE_TOI_THIEU))
    return node, npm


def bat_giao_dien():
    """Bật giao diện mới, cài gói và build nếu cần. Trả (tiến trình hoặc None, địa chỉ)."""
    cong = None
    for c in CONG_FE:
        if not cong_ban(c):
            cong = c
            break
        if "ClipSyncAI" in (tai("http://127.0.0.1:%d/app/jobs" % c) or ""):
            noi("Giao diện đã chạy sẵn, dùng lại.")
            return None, "http://127.0.0.1:%d" % c
    if not cong:
        raise Loi("Các cổng %d-%d đều bận." % (CONG_FE[0], CONG_FE[-1]))
    node, npm = tim_node()
    env = {**os.environ, "NEXT_TELEMETRY_DISABLED": "1"}
    next_js = [node, os.path.join("node_modules", "next", "dist", "bin", "next")]
    if can_cai_goi(FE):
        noi("Đang cài gói cho giao diện (chỉ lần đầu hoặc khi có cập nhật)...")
        if subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=FE, env=env).returncode:
            raise Loi("Cài gói npm bị lỗi. Kiểm tra mạng rồi chạy lại.")
    chuan_bi_dung_phim(npm, env)          # trước can_build: file mới trong public/ cũng cần build lại giao diện
    if can_build(FE):
        noi("Đang build giao diện...")
        if subprocess.run(next_js + ["build"], cwd=FE, env=env).returncode:
            raise Loi("Build giao diện bị lỗi, xem chi tiết ở trên.")
    return (subprocess.Popen(next_js + ["start", "-p", str(cong), "-H", "127.0.0.1"], cwd=FE, env=env),
            "http://127.0.0.1:%d" % cong)


# ---------- chạy ----------

def cho(ten, tien_trinh, xong):
    han = time.time() + CHO_TOI_DA
    while not xong():
        if tien_trinh and tien_trinh.poll() is not None:
            raise Loi("%s tự tắt khi đang khởi động, xem lỗi ở trên." % ten)
        if time.time() > han:
            raise Loi("%s không trả lời sau %d giây." % (ten, CHO_TOI_DA))
        time.sleep(0.5)


def mo(url):
    # Edge/Chrome có trong PATH thì mở thành cửa sổ riêng như trước, không thì dùng trình duyệt mặc định.
    exe = next(filter(None, map(shutil.which, ("msedge", "chrome"))), None) if WIN else None
    if exe:
        subprocess.Popen([exe, "--app=" + url])
    else:
        webbrowser.open(url)


def tat(tien_trinh):
    for p in tien_trinh:
        if p.poll() is None:
            p.terminate()
    for p in tien_trinh:
        try:
            p.wait(10)
        except subprocess.TimeoutExpired:
            p.kill()


def main():
    for luong in (sys.stdout, sys.stderr):
        luong.reconfigure(encoding="utf-8", errors="replace")
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))      # để khối finally bên dưới tắt server con
    con = []
    try:
        sv = bat_server()
        con += [sv] if sv else []
        try:
            fe, url = bat_giao_dien()
            con += [fe] if fe else []
            cho("Giao diện", fe, lambda: tai(url + "/app/jobs") is not None)
            url += "/app/jobs"
        except Loi as e:
            noi("CHƯA MỞ ĐƯỢC GIAO DIỆN MỚI. %s" % e)
            noi("Tạm dùng giao diện cũ.")
            url = "http://127.0.0.1:%d/" % CONG
        cho("Server", sv, server_san_sang)
        noi("Sẵn sàng: " + url)
        if "--noopen" not in sys.argv:
            mo(url)
        if not con:
            return 0
        noi("Giữ cửa sổ này mở khi dùng. Bấm Ctrl+C để tắt.")
        while all(p.poll() is None for p in con):
            time.sleep(1)
        raise Loi("Một server vừa tự tắt, xem lỗi ở trên rồi chạy lại.")
    except Loi as e:
        noi("LỖI: %s" % e)
        return 1
    except KeyboardInterrupt:
        return 0
    finally:
        tat(con)


if __name__ == "__main__":
    sys.exit(main())
