"""Chạy TRÊN MÁY COLAB: dựng app từ gói đã gửi lên rồi xử lý từng video, không cần giao diện.

Chỉ dùng thư viện chuẩn vì file này chạy bằng Python của Colab; app thì chạy bằng Python 3.11 riêng
(các module .pyc trong src/ chỉ nạp được bằng 3.11).

Thư mục làm việc (mặc định /content/clipsync):
  goi.tar.gz           gói app do colab_may.py đóng, không có key hay cookie
  viec/<tên>/viec.json {"video": "v.mp4", "tuy_chon": {...}, "ten_ra": "Phim - Tập 3.mp4"}
                       -> ghi ket_qua.json và ra.mp4 cạnh đó; Drive đã gắn thì chép thêm vào DRIVE
"""
import glob
import json
import os
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.request

GOC = os.environ.get("CLIPSYNC_GOC") or "/content/clipsync"
CONG = int(os.environ.get("CLIPSYNC_CONG") or 8770)
APP = os.path.join(GOC, "app")
PY = os.path.join(APP, ".venv", "bin", "python")
XONG_MOI_TRUONG = os.path.join(APP, ".venv", ".xong")
DRIVE = os.environ.get("CLIPSYNC_DRIVE") or "/content/drive/MyDrive"
CHO_IM_LANG = 1800          # job đứng yên quá lâu thì bỏ, khỏi đốt unit


def noi(chu):
    print("[colab] " + chu, flush=True)


def api(duong, body=None, cho=60):
    r = urllib.request.Request("http://127.0.0.1:%d%s" % (CONG, duong),
                               data=None if body is None else json.dumps(body).encode("utf-8"),
                               headers={"X-ClipSync": "1", "Content-Type": "application/json"})
    with urllib.request.urlopen(r, timeout=cho) as f:
        d = json.load(f)
    if d.get("ok") is False:
        raise RuntimeError(d.get("msg") or duong)
    return d


def co_gpu():
    return bool(shutil.which("nvidia-smi")) and subprocess.run(["nvidia-smi", "-L"], capture_output=True).returncode == 0


def moi_truong_cuda():
    """App chỉ tự nạp thư viện CUDA trên Windows; trên Linux phải chỉ đường sẵn."""
    env = dict(os.environ)
    cuda = glob.glob(os.path.join(APP, ".venv", "lib", "python3.11", "site-packages", "nvidia", "*", "lib"))
    if cuda:
        env["LD_LIBRARY_PATH"] = os.pathsep.join(cuda + [x for x in [env.get("LD_LIBRARY_PATH")] if x])
    return env


# Bản mới cần CUDA 13 (driver từ 580); 1.26.0 là bản cuối dùng CUDA 12, cho máy có driver cũ hơn.
GOI_GPU = ("onnxruntime-gpu[cuda,cudnn]", "onnxruntime-gpu[cuda,cudnn]==1.26.0")
# Phải tính thử một model thật: danh sách provider luôn có CUDA kể cả khi không dùng được.
THU_CUDA = """
import glob, os, numpy, onnxruntime as o, rapidocr
m = glob.glob(os.path.join(os.path.dirname(rapidocr.__file__), "models", "*det_small.onnx"))[0]
s = o.InferenceSession(m, providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
s.run(None, {s.get_inputs()[0].name: numpy.zeros((1, 3, 320, 320), "float32")})
raise SystemExit(0 if s.get_providers()[0] == "CUDAExecutionProvider" else 1)
"""


def thu_cuda():
    return subprocess.run([PY, "-c", THU_CUDA], capture_output=True, text=True, errors="replace", env=moi_truong_cuda())


def chuan_bi_gpu():
    """Trả True khi OCR tính được trên GPU. Không được thì app vẫn chạy bằng CPU."""
    if not co_gpu():
        return False
    if thu_cuda().returncode == 0:          # đã cài từ lượt trước
        return True
    uv = shutil.which("uv")
    for goi in GOI_GPU:                     # các gói này ghi đè file của nhau nên phải gỡ trước
        subprocess.run([uv, "pip", "uninstall", "-q", "--python", PY, "onnxruntime", "onnxruntime-gpu", "nvidia-cudnn-cu13"], check=True)
        subprocess.run([uv, "pip", "install", "-q", "--python", PY, goi], check=True)
        r = thu_cuda()
        if r.returncode == 0:
            return True
        noi("%s không chạy được trên GPU: %s" % (goi, " ".join((r.stderr + r.stdout).split())[-900:]))
    return False


def dung_moi_truong():
    if not os.path.isfile(XONG_MOI_TRUONG):
        with tarfile.open(os.path.join(GOC, "goi.tar.gz")) as t:
            t.extractall(APP, filter="data")
        uv = shutil.which("uv")
        if not uv:
            subprocess.run([sys.executable, "-m", "pip", "install", "-q", "uv"], check=True)
            uv = shutil.which("uv")
        subprocess.run([uv, "venv", "-q", "--clear", "--python", "3.11", os.path.join(APP, ".venv")], check=True)
        subprocess.run([uv, "pip", "install", "-q", "--python", PY, "-r", os.path.join(APP, "src", "goi_python.txt")], check=True)
        open(XONG_MOI_TRUONG, "w").close()


def bat_server(gpu):
    env = {**moi_truong_cuda(), "VC_PORT": str(CONG), "PYTHONIOENCODING": "utf-8", "CLIPSYNC_GPU": "1" if gpu else "0",
           "MC_DATA_DIR": os.path.join(GOC, "data"), "VC_PROCESSED_DIR": os.path.join(GOC, "ra")}
    for d in (env["MC_DATA_DIR"], env["VC_PROCESSED_DIR"]):
        os.makedirs(d, exist_ok=True)
    with open(os.path.join(GOC, "server.log"), "a") as nhat_ky:
        p = subprocess.Popen([PY, "local_server.py", "--noopen"], cwd=APP, env=env, stdout=nhat_ky, stderr=nhat_ky)
    for _ in range(120):
        if p.poll() is not None:
            raise RuntimeError("Server tự tắt, xem %s/server.log" % GOC)
        try:
            api("/api/luong/ds")
            return p
        except (OSError, urllib.error.URLError):
            time.sleep(1)
    p.kill()
    raise RuntimeError("Server không trả lời sau 2 phút")


def cho_job(jid, dung_o):
    """Chờ tới một trong các trạng thái (bước, tt). In tiến độ để CLI không tưởng là treo."""
    truoc, moc = None, time.time()
    while True:
        j = next(x for x in api("/api/luong/ds")["jobs"] if x["id"] == jid)
        nay = (j["buoc"], j["tt"], j["pct"], j["msg"])
        if nay != truoc:
            truoc, moc = nay, time.time()
            noi("%s · %s%% · %s" % (j["buoc"], j["pct"], j["msg"]))
        if (j["buoc"], j["tt"]) in dung_o:
            return j
        if j["tt"] == "loi":
            raise RuntimeError(j["msg"])
        if time.time() - moc > CHO_IM_LANG:
            raise RuntimeError("Đứng yên quá lâu ở bước %s" % j["buoc"])
        time.sleep(1)


def lam(thu_muc, kq):
    """Ghi dần vào kq để hỏng giữa chừng vẫn còn thời gian của khâu đã xong."""
    with open(os.path.join(thu_muc, "viec.json"), encoding="utf-8") as f:
        v = json.load(f)
    t = time.time()
    jid = api("/api/luong/tao", {"paths": [os.path.join(thu_muc, v["video"])], "tuy_chon": v["tuy_chon"]})["ids"][0]
    j = cho_job(jid, {("dich", "cho_ban"), ("dang", "cho_ban")})
    kq["giay"]["loi_thoai"] = round(time.time() - t, 1)
    if j["buoc"] == "dich":
        kq["cau"] = api("/api/luong/phu_de?id=%d" % jid)["cau"]
        t = time.time()
        # Câu nào chưa dịch được thì giữ chữ gốc để vẫn đo được khâu xuất video.
        api("/api/luong/phu_de", {"id": jid, "dich": [c["dich"] or c["goc"] for c in kq["cau"]], "chay_tiep": True})
        j = cho_job(jid, {("dang", "cho_ban")})
        kq["giay"]["xuat_video"] = round(time.time() - t, 1)
    kq["out"] = j["out"] if os.path.isabs(j["out"]) else os.path.join(APP, "src", j["out"])
    shutil.copy(kq["out"], os.path.join(thu_muc, "ra.mp4"))
    if os.path.isdir(DRIVE):
        dich = os.path.join(DRIVE, "ClipSyncAI", v.get("ten_ra") or os.path.basename(kq["out"]))
        os.makedirs(os.path.dirname(dich), exist_ok=True)
        shutil.copy(kq["out"], dich)
        if os.path.getsize(dich) != os.path.getsize(kq["out"]):
            raise RuntimeError("Chép vào Drive không đủ file")
        kq["drive"] = dich


def main():
    t = time.time()
    dung_moi_truong()
    gpu = chuan_bi_gpu()
    server = bat_server(gpu)
    noi("Dựng app xong sau %d giây, %d nhân CPU, GPU: %s" % (time.time() - t, os.cpu_count(), "dùng được" if gpu else "không dùng"))
    hong = 0
    try:
        goc_viec = os.path.join(GOC, "viec")
        for ten in sorted(os.listdir(goc_viec)):
            thu_muc = os.path.join(goc_viec, ten)
            ra = os.path.join(thu_muc, "ket_qua.json")
            if os.path.exists(ra):
                continue
            noi("Bắt đầu " + ten)
            kq = {"ok": True, "gpu": gpu, "giay": {}}
            try:
                lam(thu_muc, kq)
            except Exception as e:          # một video hỏng không được làm hỏng cả lượt
                kq.update(ok=False, msg=str(e))
                hong += 1
            try:
                kq["log"] = [str(d)[:1000] for d in (api("/api/log?lang=vi").get("lines") or [])[-300:]]
            except Exception as e:
                kq["log"] = ["Không lấy được nhật ký: %s" % e]
            for dong in [] if kq["ok"] else kq["log"][-25:]:
                noi("  | " + dong[:300])
            with open(ra, "w", encoding="utf-8") as f:
                json.dump(kq, f, ensure_ascii=False)
            noi("Xong %s: %s" % (ten, json.dumps({k: kq.get(k) for k in ("ok", "msg", "giay")}, ensure_ascii=False)))
    finally:
        server.terminate()
        server.wait(20)
    if hong:
        sys.exit(1)


if __name__ == "__main__":
    main()
