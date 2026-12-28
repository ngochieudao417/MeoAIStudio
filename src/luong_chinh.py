"""Luồng chính: link video -> tải về -> dịch -> phụ đề -> đăng.

Mỗi link là một job, lưu trong <data>/_luong/jobs.json nên tắt app mở lại vẫn chạy tiếp.
Module này chỉ điều phối: tải, nghe, dịch và render vẫn do backend sẵn có làm, gọi qua
chính các API HTTP mà giao diện cũ dùng (/api/crawl, /api/xu_ly, /api/queue_get, /api/srt_*).
Khâu đăng nằm ở `dang_bai.py`.

Trạng thái job = (buoc, tt):
  buoc: tai | dich | phude | dang
  tt:   cho (tới lượt thì chạy) | chay | cho_ban (chờ người dùng) | loi | xong
"""
import html
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import parse_qs, urlsplit

import requests

import dang_bai
import dich_agy
from dang_bai import LoiDang

SRC = os.path.dirname(os.path.abspath(__file__))
GOC = "http://127.0.0.1:8770"      # khoi_dong() đặt lại theo cổng thật
NHIP = 2.0                         # giây giữa hai vòng theo dõi
CHO_TAI_TOI_DA = 3600              # một lượt tải quá lâu thì báo lỗi thay vì treo mãi

NEN_NGUON = {
    "dy": ("Douyin", ("douyin.com", "iesdouyin.com")),
    "bili": ("Bilibili", ("bilibili.com", "b23.tv")),
    "tt": ("TikTok", ("tiktok.com",)),
    "yt": ("YouTube", ("youtube.com", "youtu.be")),
    "hg": ("Hồng Quả", ("hongguoapp.cn", "hongguoduanju.com")),
}
CAN_DANG_NHAP = ("dy", "bili")
MAU_MA = {
    "dy": r"(?:/video/|/note/|modal_id=)(\d{8,})",
    "bili": r"(BV[0-9A-Za-z]{10})",
    "tt": r"/(?:video|photo)/(\d{8,})",
    "yt": r"(?:[?&]v=|youtu\.be/|/shorts/|/embed/|/live/)([\w-]{11})",
}
TOOL_HONG_QUA = os.path.join(SRC, "tai_honggo.py")
MAU_TAP_HONG_QUA = r"/vodplay/\d+-\d+-(\d+)"
# Kiểm ngày 25/12/2026: trang chính chủ chỉ đưa video qua luồng mã hóa và API có chữ ký; app không lách lớp bảo vệ đó.
HONG_QUA_CHINH_CHU = ("Trang hongguoduanju.com đã khóa việc tải video nên app không tải được từ link này. "
                      "Nếu bạn đã có sẵn file video, hãy thêm vào Thư viện rồi bấm Xử lý.")
LA_THANH_PHAM = re.compile(r"_(xuly|phude|longtieng|bandung)\.|\.cut\.", re.I)

_khoa = threading.RLock()
_kho = {"so_tiep": 1, "jobs": []}
_dang_lam = set()                  # id job đang có việc nền, tránh giao hai lần
_tho_tai = ThreadPoolExecutor(1, "luong-tai")     # backend chỉ cào được một lượt mỗi lúc
_tho_phu = ThreadPoolExecutor(2, "luong-phu")
_tho_dang = ThreadPoolExecutor(1, "luong-dang")


class LoiLuong(Exception):
    """Lỗi có thông báo tiếng Việt để hiện cho người dùng."""


# ---------- lưu trữ ----------

def _thu_muc():
    goc = os.environ.get("MC_DATA_DIR") or os.path.join(SRC, "Meowcrawler", "data")
    d = os.path.join(goc, "_luong")
    os.makedirs(d, exist_ok=True)
    return d


def _ghi_json(ten, du_lieu):
    p = os.path.join(_thu_muc(), ten)
    tam = p + ".tmp"
    with open(tam, "w", encoding="utf-8") as f:
        json.dump(du_lieu, f, ensure_ascii=False)
    os.replace(tam, p)


def _doc_json(ten, mac_dinh):
    try:
        with open(os.path.join(_thu_muc(), ten), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return mac_dinh


def _luu():
    _ghi_json("jobs.json", _kho)


def _tim(jid):
    return next((j for j in _kho["jobs"] if j["id"] == jid), None)


def _lay(jid):
    with _khoa:
        j = _tim(jid)
        if not j:
            raise LoiLuong("Không tìm thấy job này.")
        return dict(j)


def _sua(jid, **moi):
    """Cập nhật job; job đã bị xóa giữa chừng thì trả None để việc nền tự dừng."""
    with _khoa:
        j = _tim(jid)
        if not j:
            return None
        if any(j.get(k) != v for k, v in moi.items()):
            j.update(moi)
            _luu()
        return dict(j)


def _tuyet_doi(p):
    return p if not p or os.path.isabs(p) else os.path.join(SRC, p)


# ---------- gọi backend sẵn có ----------

def _api(duong, body=None, timeout=60):
    try:
        r = requests.request("GET" if body is None else "POST", GOC + duong, json=body, timeout=timeout)
        d = r.json()
    except (requests.RequestException, ValueError):
        raise LoiLuong("Backend xử lý video không trả lời (%s)." % duong.split("?")[0]) from None
    return d if isinstance(d, dict) else {}


# ---------- link ----------

def nen_tang_cua(link):
    host = (urlsplit(link).hostname or "").lower()
    for ma, (_, mien) in NEN_NGUON.items():
        if any(host == m or host.endswith("." + m) for m in mien):
            return ma
    return ""


def tach_link(chu):
    """Lấy mọi URL trong đoạn dán vào. Douyin/TikTok hay chép kèm cả câu chữ quanh link."""
    ra = []
    for u in re.findall(r"https?://[^\s<>\"'，。、]+", chu or ""):
        u = u.rstrip(".,;)】》")
        if u not in ra:
            ra.append(u)
    return ra


def ma_video(link, nen):
    m = re.search(MAU_MA[nen], link)
    return m.group(1) if m else ""


def la_hong_qua_chinh_chu(link):
    host = (urlsplit(link if "//" in link else "//" + link).hostname or "").lower()
    return host == "hongguoduanju.com" or host.endswith(".hongguoduanju.com")


def _kiem_hong_qua(link):
    """Mỗi job là một tập, nên chỉ nhận link tập."""
    if la_hong_qua_chinh_chu(link):
        raise LoiLuong(HONG_QUA_CHINH_CHU)
    if not re.search(MAU_TAP_HONG_QUA, link):
        raise LoiLuong("Link Hồng Quả này chưa chỉ ra tập nào. Chọn tập cần tải rồi chạy lại: %s" % link[:80])


def phim_hong_qua(link):
    """Tên phim và link từng tập, để người dùng chọn tập từ link của cả bộ."""
    if nen_tang_cua(link) != "hg":
        raise LoiLuong("Đây không phải link Hồng Quả.")
    if la_hong_qua_chinh_chu(link):
        raise LoiLuong(HONG_QUA_CHINH_CHU)
    import tai_honggo
    ma = tai_honggo.tach_id(link)
    if not ma:
        raise LoiLuong("Không nhận ra phim từ link này. Cần link dạng hongguoapp.cn/voddetail/<mã phim>.html.")
    try:
        ten, _, tap = tai_honggo.liet_ke_bo(ma, delay=0.2)[:3]
    except OSError as e:          # gồm cả lỗi HTTP của urllib
        raise LoiLuong("Không mở được trang phim (%s). Kiểm tra mạng rồi thử lại." % e) from None
    if not tap:
        raise LoiLuong("Không thấy tập nào ở link này.")
    return {"ten": ten, "tap": [{"so": t[1], "link": t[2]} for t in tap]}


def _tieu_de_tu_ten(ten):
    t = os.path.splitext(os.path.basename(ten))[0]
    t = re.sub(r"\.cut$", "", t)
    t = re.sub(r"\s*\[[\w-]{6,}\]\s*$", "", t)          # yt-dlp: "Tên [id]"
    t = re.sub(r"_(\d{8,}|BV[0-9A-Za-z]{10})$", "", t)  # crawler: "Tên_id"
    return t.replace("_", " ").strip() or "Video"


# ---------- tạo job ----------

MAC_DINH = {"phu_de": True, "duyet": True, "long_tieng": False, "giong": "BV074_streaming",
            "che_chu": True, "cat_qc": False, "loi_thoai": "ocr", "phong_cach": [], "tao_thumb": False}


def _loc_tuy_chon(o):
    o = o if isinstance(o, dict) else {}
    kq = dict(MAC_DINH)
    for k in ("phu_de", "duyet", "long_tieng", "che_chu", "cat_qc", "tao_thumb"):
        if k in o:
            kq[k] = bool(o[k])
    if re.fullmatch(r"[\w-]{3,60}", str(o.get("giong") or "")):
        kq["giong"] = o["giong"]
    if o.get("loi_thoai") in ("ocr", "doc"):
        kq["loi_thoai"] = o["loi_thoai"]
    if isinstance(o.get("phong_cach"), list):
        kq["phong_cach"] = [str(x)[:30] for x in o["phong_cach"]][:7]
    return kq


def _loc_dich_den(ds):
    return [n for n in dang_bai.NEN if n in (ds or [])]


def tao(body):
    links = tach_link(str(body.get("links") or ""))
    paths = [str(p) for p in (body.get("paths") or []) if p]
    if not links and not paths:
        raise LoiLuong("Hãy dán ít nhất một link video.")
    if len(links) + len(paths) > 50:
        raise LoiLuong("Mỗi lần tối đa 50 video.")
    la = [u for u in links if not nen_tang_cua(u)]
    if la:
        raise LoiLuong("Chưa hỗ trợ link này: %s. Dùng được: Douyin, Bilibili, TikTok, YouTube, Hồng Quả." % la[0][:80])
    for u in links:
        if nen_tang_cua(u) == "hg":
            _kiem_hong_qua(u)
    thieu = [p for p in paths if not os.path.isfile(_tuyet_doi(p))]
    if thieu:
        raise LoiLuong("Không thấy file: %s" % os.path.basename(thieu[0]))
    tc = _loc_tuy_chon(body.get("tuy_chon"))
    den = _loc_dich_den(body.get("dich_den"))
    ids = []
    with _khoa:
        for link, path in [(u, "") for u in links] + [("", p) for p in paths]:
            j = {"id": _kho["so_tiep"], "tao_luc": int(time.time()), "link": link,
                 "nen": nen_tang_cua(link) if link else "", "ten": _tieu_de_tu_ten(path) if path else link,
                 "nguon": path, "tuy_chon": tc, "dich_den": den,
                 # Có sẵn file mà không cắt quảng cáo thì bỏ qua bước tải.
                 "buoc": "tai" if link or tc["cat_qc"] else "dich", "tt": "cho", "pct": 0,
                 "msg": "Đang chờ tới lượt", "can_dang_nhap": "", "queue_id": None, "da_duyet": False,
                 "srt_sua": "", "luc_render": 0, "out": "", "canh_bao": "", "tieu_de": "", "mo_ta": "", "dang": {}}
            _kho["so_tiep"] += 1
            _kho["jobs"].append(j)
            ids.append(j["id"])
        _luu()
    return ids


# ---------- bước 1: tải về ----------

def _ds_file():
    return [f for f in _api("/api/files?wf=1").get("files") or [] if not LA_THANH_PHAM.search(f.get("name") or "")]


def _tai(jid):
    j = _sua(jid, tt="chay", pct=0, msg="Đang chuẩn bị tải", can_dang_nhap="")
    if not j:
        return
    nguon = j["nguon"]
    if not nguon:
        nguon = _tai_hong_qua(j) if j["nen"] == "hg" else _tai_link(j)
        if not nguon:
            return
    if j["tuy_chon"]["cat_qc"] and not nguon.endswith(".cut.mp4"):
        _sua(jid, msg="Đang dò quảng cáo", nguon=nguon)
        nguon, ghi_chu = _cat_quang_cao(nguon)
        _sua(jid, canh_bao=ghi_chu)
    _sua(jid, buoc="dich", tt="cho", pct=0, nguon=nguon, msg="Đang chờ tới lượt")


def _tai_link(j):
    jid, link, nen = j["id"], j["link"], j["nen"]
    ten_nen = NEN_NGUON[nen][0]
    if nen in CAN_DANG_NHAP and (_api("/api/login_trangthai").get("trang_thai") or {}).get(nen) == "out":
        _sua(jid, tt="loi", can_dang_nhap=nen,
             msg="Cần đăng nhập %s trước khi tải. Đăng nhập xong bấm Chạy lại." % ten_nen)
        return ""
    ma = ma_video(link, nen)
    truoc = _ds_file()
    san = next((f for f in truoc if ma and ma in f["p"]), None)
    if san:                                        # đã tải từ trước, khỏi tải lại
        _sua(jid, ten=san.get("ten_vi") or _tieu_de_tu_ten(san["name"]))
        return san["p"]
    seq0 = _api("/api/crawl_kq").get("seq") or 0
    r = _api("/api/crawl", {"platform": nen, "type": "detail", "input": link, "count": "1"})
    if r.get("busy"):
        _sua(jid, tt="cho", msg="Đang chờ lượt tải khác chạy xong")
        time.sleep(NHIP * 3)
        return ""
    if not r.get("ok"):
        raise LoiLuong(r.get("msg") or "Không bắt đầu tải được.")
    han = time.time() + CHO_TAI_TOI_DA
    while True:
        time.sleep(NHIP)
        if time.time() > han:
            raise LoiLuong("Tải quá lâu không xong. Kiểm tra mạng rồi bấm Chạy lại.")
        kq = _api("/api/crawl_kq")
        if kq.get("seq") != seq0 and kq.get("trang_thai") in ("xong", "loi"):
            break
        m = re.search(r"Đang tải (\d+)%", "\n".join((_api("/api/log?lang=vi").get("lines") or [])[-4:]))
        if not _sua(jid, msg="Đang tải từ " + ten_nen, pct=int(m.group(1)) if m else 0):
            return ""
    if kq["trang_thai"] == "loi":
        raise LoiLuong(kq.get("msg") or "Không tải được video này.")
    cu = {f["p"] for f in truoc}
    moi = [f for f in _ds_file() if f["p"] not in cu]
    trung = [f for f in moi if ma and ma in f["p"]] or moi
    if not trung:
        raise LoiLuong("Tải xong nhưng không thấy file mới. Có thể video đã có sẵn: vào Thư viện, "
                       "chọn video rồi bấm Xử lý.")
    f = max(trung, key=lambda x: x.get("mb") or 0)
    _sua(jid, ten=f.get("ten_vi") or _tieu_de_tu_ten(f["name"]))
    return f["p"]


def _giet_cay(p):
    """Tắt cả ffmpeg con; chỉ tắt tiến trình cha thì ffmpeg vẫn tải tiếp."""
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True,
                       creationflags=subprocess.CREATE_NO_WINDOW)
    else:
        os.killpg(p.pid, signal.SIGKILL)
    p.wait()


def _tai_hong_qua(j):
    """Tải một tập bằng tai_honggo.py. Trả đường dẫn file, hoặc "" nếu job đã bị bỏ."""
    jid, so = j["id"], int(re.search(MAU_TAP_HONG_QUA, j["link"]).group(1))
    env = {**os.environ, "PYTHONIOENCODING": "utf-8"}
    thu_muc_data = _api("/api/data_dir").get("data_dir")
    if thu_muc_data:
        env["MC_DATA_DIR"] = thu_muc_data
    rieng = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {"start_new_session": True}
    with tempfile.TemporaryFile() as ra:
        p = subprocess.Popen([sys.executable, "-u", TOOL_HONG_QUA, "--input", j["link"], "--mot-tap"],
                             cwd=SRC, env=env, stdout=ra, stderr=subprocess.STDOUT, **rieng)
        han = time.time() + CHO_TAI_TOI_DA
        while p.poll() is None:
            if not _sua(jid, msg="Đang tải từ Hồng Quả"):
                _giet_cay(p)
                return ""
            if time.time() > han:
                _giet_cay(p)
                raise LoiLuong("Tải quá lâu không xong. Kiểm tra mạng rồi bấm Chạy lại.")
            time.sleep(NHIP)
        ra.seek(0)
        dong = ra.read().decode("utf-8", "replace").strip().splitlines()
    try:
        kq = json.loads(dong[-1])
        thu_muc = kq["thu_muc"] if kq.get("ok") else ""
    except (IndexError, KeyError, TypeError, ValueError):
        print("[LUONG] tai_honggo.py lỗi: %s" % " | ".join(dong[-3:])[:500], flush=True)
        kq, thu_muc = {}, ""
    if not thu_muc:
        raise LoiLuong(kq.get("msg") or "Không tải được tập này. Bấm Chạy lại.")
    ten = next((f for f in os.listdir(thu_muc) if f.endswith(" - Tap %02d.mp4" % so)), None)
    if not ten:
        raise LoiLuong("Tập %d tải bị lỗi, chưa có file video. Bấm Chạy lại." % so)
    dich = os.path.join(thu_muc, ten)
    _sua(jid, ten="%s - Tập %d" % (kq.get("ten") or "Hồng Quả", so))
    # Dùng đúng cách ghi đường dẫn của Thư viện nếu có, để khớp với hàng đợi render.
    return next((f["p"] for f in _ds_file() if os.path.normpath(_tuyet_doi(f["p"])) == os.path.normpath(dich)), dich)


def _cat_quang_cao(nguon):
    """Trả (đường dẫn dùng tiếp, ghi chú). Dò/cắt hỏng thì dùng bản gốc và nói rõ, không chặn cả luồng."""
    try:
        import ads
        vao = _tuyet_doi(nguon)
        doan = ads.detect_ads_by_resolution(vao)
        if not doan:
            return nguon, "Không phát hiện quảng cáo chèn giữa."
        ra = os.path.splitext(nguon)[0] + ".cut.mp4"
        ads.cut_ads(vao, doan, _tuyet_doi(ra), quality=23)
        return ra, "Đã cắt %d đoạn quảng cáo (%d giây)." % (len(doan), sum(b - a for a, b in doan))
    except Exception as e:      # ads.py gọi PyAV + ffmpeg, lỗi rất đa dạng
        print("[LUONG] Cắt quảng cáo lỗi: %r" % e, flush=True)
        return nguon, "Không cắt được quảng cáo, đang dùng video gốc."


# ---------- bước 2 + 3: dịch, phụ đề ----------

def _vao_kho(nguon):
    """Backend chỉ nhận video trong thư mục dữ liệu, nên video chọn từ nơi khác được đưa vào đó trước."""
    that = os.path.realpath(_tuyet_doi(nguon))
    d = _api("/api/data_dir")
    kho = [os.path.normcase(os.path.realpath(x)) + os.sep for x in (d.get("data_dir"), d.get("processed_dir")) if x]
    if not d.get("data_dir") or os.path.normcase(that).startswith(tuple(kho)):
        return nguon
    thu_muc = os.path.join(d["data_dir"], "may_tinh", "videos", "link")
    os.makedirs(thu_muc, exist_ok=True)
    goc, duoi = os.path.splitext(os.path.basename(that))
    n, dich, tt = 1, os.path.join(thu_muc, goc + duoi), os.stat(that)
    while os.path.exists(dich):
        co = os.stat(dich)
        if (co.st_size, int(co.st_mtime)) == (tt.st_size, int(tt.st_mtime)):      # đã đưa vào từ lần trước
            return dich
        n += 1
        dich = os.path.join(thu_muc, "%s (%d)%s" % (goc, n, duoi))
    try:
        os.link(that, dich)                    # cùng ổ đĩa thì không tốn thêm dung lượng
    except OSError:
        shutil.copy2(that, dich + ".part")
        os.replace(dich + ".part", dich)
    return dich


def _xep_hang(j):
    tc = j["tuy_chon"]
    nguon = _vao_kho(j["nguon"])
    if nguon != j["nguon"]:
        j = _sua(j["id"], nguon=nguon)
        if not j:
            return
    co_loi = tc["phu_de"] or tc["long_tieng"]
    if not co_loi and not tc["che_chu"] and not tc["tao_thumb"]:      # không có gì để render
        _toi_buoc_dang(j, j["nguon"])
        return
    opts = {"phude": tc["phu_de"], "long_tieng": tc["long_tieng"], "tach_nhac": tc["long_tieng"],
            "xoa_nhac": False, "che_chu": tc["che_chu"], "engine": "gemini" if co_loi else "",
            "loi_thoai": tc["loi_thoai"], "tao_thumb": tc["tao_thumb"]}
    if tc["phong_cach"]:
        opts["phong_cach"] = tc["phong_cach"]
    if not co_loi:
        _sua(j["id"], luc_render=time.time())
    else:           # luôn dừng sau khi dịch: luồng này kiểm bản dịch trống trước khi cho render
        # Không có AI key mà có agy thì backend chỉ lấy lời thoại, khâu dịch do _dien_trong lo.
        opts.update(dich_thu_cong=True, pha_dung="asr" if dich_agy.co() and not _co_ai_key() else "dich")
    cu = {i.get("id") for i in _api("/api/queue_get").get("items") or []}
    r = _api("/api/xu_ly", {"paths": [j["nguon"]], "opts": opts, "langs": ["vi"], "lang_voices": _giong(tc)})
    if not r.get("ok") or not r.get("so"):
        raise LoiLuong(r.get("msg") or "Không đưa được video vào hàng đợi.")
    moi = [i for i in _api("/api/queue_get").get("items") or [] if i.get("id") not in cu]
    trung = [i for i in moi if i.get("p") == j["nguon"]] or moi
    if not trung:
        raise LoiLuong("Backend nhận video nhưng không thấy trong hàng đợi. Bấm Chạy lại.")
    _sua(j["id"], tt="chay", queue_id=trung[-1]["id"], da_duyet=False, pct=0, msg="Đang chờ tới lượt",
         buoc="dich" if co_loi else "phude")


def _co_ai_key():
    return any(k.get("trang_thai") == "ok" for k in _api("/api/aikeys_get").get("keys") or [])


def _giong(tc):
    may = "edge" if tc["giong"].startswith("vi-VN-") else "capcut"      # mã giọng CapCut: xem capcut_tts.GIONG
    return {"vi": {"tts": may, "voice": tc["giong"]}} if tc["long_tieng"] else {}


def _theo_doi_hang_doi():
    with _khoa:
        can = [dict(j) for j in _kho["jobs"] if j["buoc"] in ("dich", "phude") and j["tt"] in ("cho", "chay")]
    if not can:
        return
    for j in can:
        if j["tt"] == "cho":
            _an_toan_chay(_xep_hang, j)
    muc = {i.get("id"): i for i in _api("/api/queue_get").get("items") or []}
    for j in can:
        if j["tt"] != "chay" or j["id"] in _dang_lam:
            continue
        i = muc.get(j["queue_id"])
        if not i:
            _sua(j["id"], tt="loi", msg="Video không còn trong hàng đợi (có thể đã bị xóa). Bấm Chạy lại.")
            continue
        t = i.get("trang_thai")
        if t == "xong":
            _xong_render(j, i)
        elif t == "loi":
            tc = j["tuy_chon"]
            if not tc["phu_de"] and not tc["long_tieng"] and "che chữ" in (i.get("thieu") or ""):
                # Chỉ chọn xóa chữ mà video không có chữ thì backend coi là thất bại; với người dùng thì không.
                _toi_buoc_dang(j, j["nguon"], "Không xóa được chữ cứng (có thể video không có chữ), "
                                              "đang dùng video chưa xử lý.")
            else:
                # Bỏ câu "sao chép log (📋) gửi hỗ trợ" của giao diện cũ, giao diện này xem nhật ký tại chỗ.
                msg = re.split(r"\s*(?:—|-) thử render lại", i.get("msg") or "")[0].strip()
                _sua(j["id"], tt="loi", msg=(msg.rstrip(".") or "Xử lý video bị lỗi") + ".")
        elif t == "cho_srt" and not j["da_duyet"]:
            _giao(_tho_phu, _den_luc_duyet, j["id"])
        elif t == "tam_dung":
            _sua(j["id"], msg="Đang tạm dừng trong hàng đợi")
        else:
            _sua(j["id"], pct=int(i.get("pct") or 0),
                 msg=(i.get("step") or "Đang xử lý") if t == "dang" else "Đang chờ tới lượt")


def doc_srt(chu):
    """SRT -> [{st, en, text}]. Chịu được câu trống (backend để trống câu AI không dịch được)."""
    dong = (chu or "").replace("\r", "").split("\n")
    moc = [(k, m) for k, m in ((k, re.match(r"\s*(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+)", d))
                               for k, d in enumerate(dong)) if m]
    ra = []
    for n, (k, m) in enumerate(moc):
        het = moc[n + 1][0] - 1 if n + 1 < len(moc) else len(dong)
        ra.append({"st": m.group(1).replace(".", ","), "en": m.group(2).replace(".", ","),
                   "text": "\n".join(d.strip() for d in dong[k + 1:het] if d.strip())})
    return ra


def viet_srt(cau):
    return "\n".join("%d\n%s --> %s\n%s\n" % (n, c["st"], c["en"], c["dich"].strip())
                     for n, c in enumerate(cau, 1))


def _giay(t):
    h, m, s = t.replace(",", ".").split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def ghep_cau(goc, dich):
    """Ghép câu gốc vào câu dịch. Số câu lệch nhau (backend có gộp câu) thì khớp theo thời gian."""
    if len(goc) == len(dich):
        return [{"st": d["st"], "en": d["en"], "goc": g["text"], "dich": d["text"], "tam": False}
                for g, d in zip(goc, dich)]
    if not dich:
        return [{"st": g["st"], "en": g["en"], "goc": g["text"], "dich": "", "tam": False} for g in goc]
    ra = []
    for d in dich:
        a, b = _giay(d["st"]), _giay(d["en"])
        chu = [g["text"] for g in goc if a <= (_giay(g["st"]) + _giay(g["en"])) / 2 < b]
        ra.append({"st": d["st"], "en": d["en"], "goc": " ".join(chu), "dich": d["text"], "tam": False})
    return ra


def _google(chu):
    import web_app
    return (web_app.dich_google(chu, "vi", "auto") or "").strip()


def _dich_google(cau):
    """Dịch từng nhóm 20 câu để đỡ số lượt gọi; Google trả lệch số dòng thì dịch lẻ nhóm đó."""
    ra = []
    for k in range(0, len(cau), 20):
        nhom = [" ".join(c.split()) for c in cau[k:k + 20]]
        dich = _google("\n".join(nhom)).split("\n")
        ra += [d.strip() for d in dich] if len(dich) == len(nhom) else [_google(c) for c in nhom]
    return ra


def _cau_trong(cau):
    return [c for c in cau if c["goc"].strip() and not c["dich"].strip()]


def _dien_trong(j, cau):
    """Câu backend để trống thì dịch bằng agy; vẫn trống thì điền tạm bằng Google và đánh dấu `tam`.

    Trả số câu phải nhờ Google, tức là số câu người dùng cần soát lại.
    """
    trong = _cau_trong(cau)
    if trong and dich_agy.co():
        _sua(j["id"], msg="Đang dịch bằng Antigravity (%d câu)" % len(trong))
        for c, d in zip(trong, dich_agy.dich([c["goc"] for c in trong], j["ten"], j["tuy_chon"]["phong_cach"])):
            c["dich"] = d
        trong = _cau_trong(cau)
    if not trong:
        return 0
    try:
        for c, d in zip(trong, _dich_google([c["goc"] for c in trong])):
            c["dich"], c["tam"] = d, bool(d)
    except Exception as e:      # mạng hoặc giới hạn lượt: vẫn cho người dùng tự dịch
        print("[LUONG] Dịch tạm bằng Google lỗi: %r" % e, flush=True)
    return len(trong)


def _den_luc_duyet(jid):
    j = _lay(jid)
    if j["srt_sua"]:                                # chạy lại: dùng đúng bản người dùng đã sửa
        _gui_phu_de(j, j["srt_sua"])
        return
    lay = lambda loai: doc_srt(_api("/api/srt_export?id=%s&loai=%s" % (j["queue_id"], loai)).get("content"))
    cau = ghep_cau(lay("zh"), lay("vi"))
    if not cau:
        raise LoiLuong("Không nghe thấy lời nói trong video. Hãy thử lấy phụ đề bằng cách đọc chữ trên video.")
    may_thieu = bool(_cau_trong(cau))
    trong = _dien_trong(j, cau)
    _ghi_json("phu_de_%d.json" % jid, cau)
    if trong or j["tuy_chon"]["duyet"]:
        tam = sum(c["tam"] for c in cau)
        msg = "Bản dịch đã xong, chờ bạn duyệt"
        if trong:
            msg = (("AI không dịch được %d/%d câu. " % (trong, len(cau)) if dich_agy.co() or _co_ai_key()
                    else "Chưa có AI key hoạt động nên %d/%d câu chưa được AI dịch. " % (trong, len(cau)))
                   + ("Đã điền tạm bằng Google, hãy soát lại." if tam == trong else "Hãy tự điền các câu trống."))
        _sua(jid, tt="cho_ban", pct=100, msg=msg)
        return
    if may_thieu:                                   # bản dịch của agy backend chưa có, phải gửi sang
        _gui_phu_de(j, viet_srt(cau))
        return
    _sua(jid, luc_render=time.time())
    r = _api("/api/srt_duyet", {"id": j["queue_id"], "lang_voices": _giong(j["tuy_chon"])})
    if not r.get("ok"):
        raise LoiLuong(r.get("error") or "Không gửi được phụ đề đi render.")
    _sua(jid, buoc="phude", tt="chay", pct=0, da_duyet=True, msg="Đang chờ tới lượt")


def _gui_phu_de(j, srt):
    # Backend nghiệm thu bằng cách đếm chữ trong file bản dịch máy `<tên>_vi.vi.srt`, không đếm trên
    # bản người dùng sửa. Bản máy trống thì video in đủ phụ đề vẫn bị báo "thất bại", nên cập nhật cả hai.
    may = os.path.splitext(_tuyet_doi(j["nguon"]))[0] + "_vi.vi.srt"
    if os.path.isfile(may):
        with open(may, "w", encoding="utf-8") as f:
            f.write(srt)
    _sua(j["id"], luc_render=time.time())
    r = _api("/api/srt_luu", {"id": j["queue_id"], "content": srt, "chay_tiep": True,
                              "lang_voices": _giong(j["tuy_chon"])})
    if not r.get("ok"):
        raise LoiLuong(r.get("error") or "Không lưu được phụ đề.")
    _sua(j["id"], buoc="phude", tt="chay", pct=0, da_duyet=True, srt_sua=srt, msg="Đang chờ tới lượt")


def lay_phu_de(jid):
    _lay(jid)
    return _doc_json("phu_de_%d.json" % jid, [])


def luu_phu_de(jid, dich, chay_tiep):
    j = _lay(jid)
    if j["buoc"] != "dich" or j["tt"] != "cho_ban":
        raise LoiLuong("Job này không ở bước duyệt phụ đề.")
    cau = lay_phu_de(jid)
    if not isinstance(dich, list) or len(dich) != len(cau):
        raise LoiLuong("Số câu gửi lên không khớp. Hãy tải lại trang.")
    for c, d in zip(cau, dich):
        d = re.sub(r"\n\s*\n+", "\n", str(d)).strip()      # dòng trống giữa câu làm hỏng định dạng SRT
        if d != c["dich"]:
            c["dich"], c["tam"] = d, False
    _ghi_json("phu_de_%d.json" % jid, cau)
    if chay_tiep:
        if not any(c["dich"] for c in cau):
            raise LoiLuong("Phụ đề đang trống hoàn toàn. Hãy nhập bản dịch trước.")
        _gui_phu_de(j, viet_srt(cau))


def _tim_thanh_pham(j, out_hang_doi):
    """File do chính lượt render này ghi ra, hoặc "".

    Không tin `out` của hàng đợi: render lại cùng một video thì backend ghi "<tên>_vi (2)_xuly.mp4"
    nhưng `out` vẫn trỏ file đầu tiên, tức là sẽ đăng nhầm bản cũ. Vì vậy chỉ nhận file được ghi
    sau lúc gửi đi render và chưa thuộc về job khác.
    """
    ten = re.escape(os.path.splitext(os.path.basename(j["nguon"]))[0])
    mau = re.compile(ten + r"_vi( \(\d+\))?_xuly\.\w+$")
    goc = {os.path.join(SRC, "processed_videos"), os.environ.get("VC_PROCESSED_DIR") or ""}
    if out_hang_doi:
        goc.add(os.path.dirname(_tuyet_doi(out_hang_doi)))
    with _khoa:
        cua_job_khac = {_tuyet_doi(x["out"]) for x in _kho["jobs"] if x["out"] and x["id"] != j["id"]}
    ung = [os.path.join(d, f) for g in goc if g for d, _, fs in os.walk(g) for f in fs if mau.match(f)]
    ung = [p for p in ung if os.path.getmtime(p) >= j["luc_render"] - 1 and p not in cua_job_khac]
    if not ung:
        return ""
    p = max(ung, key=os.path.getmtime)
    # Trả đường dẫn tương đối theo SRC như các API khác để /video và /api/reveal_file nhận được.
    return os.path.relpath(p, SRC).replace(os.sep, "/") if p.startswith(SRC + os.sep) else p


def _xong_render(j, i):
    out = _tim_thanh_pham(j, i.get("out") or "")
    if not out:
        _sua(j["id"], tt="loi", msg="Render xong nhưng không tìm thấy file thành phẩm mới.")
        return
    _toi_buoc_dang(j, out, "Video xuất ra thiếu: %s." % i["thieu"] if i.get("thieu") else "")


def _toi_buoc_dang(j, out, ghi_chu=""):
    canh_bao = (j["canh_bao"] + " " + ghi_chu).strip()
    ten = _tieu_de_tu_ten(j["nguon"]) if j["ten"].startswith("http") else j["ten"]
    _sua(j["id"], buoc="dang", tt="cho_ban", pct=100, out=out, canh_bao=canh_bao,
         tieu_de=j["tieu_de"] or ten, msg="Video đã xong, chờ bạn duyệt và đăng")
    if not j["tieu_de"]:
        _giao(_tho_phu, _dich_tieu_de, j["id"], ten)


def _dich_tieu_de(jid, ten):
    try:
        vi = (_api("/api/dich_tieu_de", {"titles": [ten]}).get("map") or {}).get(ten)
        if not vi or vi == ten:         # API trên chỉ dịch tiếng Trung
            vi = _google(ten)
    except Exception as e:              # gợi ý thôi, hỏng thì giữ tên gốc
        print("[LUONG] Dịch tiêu đề lỗi: %r" % e, flush=True)
        return
    if vi and _lay(jid)["tieu_de"] == ten:       # người dùng đã sửa thì thôi
        _sua(jid, tieu_de=vi.strip())


# ---------- bản dựng từ trình dựng phim (opencut/) ----------

BAN_DUNG_TOI_DA = 8 << 30


def _thu_muc_ban_dung():
    d = os.path.join(os.environ.get("VC_PROCESSED_DIR") or os.path.join(SRC, "processed_videos"), "ban_dung")
    os.makedirs(d, exist_ok=True)
    return d


def _ghi_khuc(doc, dai, q):
    """Ghi một khúc vào file tạm. Trả (file tạm, đã đủ chưa).

    Trình duyệt phải gửi từng khúc vì Next.js chỉ chuyển tiếp 10 MB đầu của mỗi request.
    """
    ma, tu, tong = q["ma"], int(q["tu"]), int(q["tong"])
    if not re.fullmatch(r"[0-9a-f-]{36}", ma) or dai <= 0 or tu < 0 or tu + dai > tong:
        raise ValueError("khuc")
    if tong > BAN_DUNG_TOI_DA:
        raise LoiLuong("Bản dựng quá lớn (tối đa 8 GB).")
    thu_muc = _thu_muc_ban_dung()
    tam = os.path.join(thu_muc, ma + ".part")
    if tu == 0:
        for f in os.listdir(thu_muc):             # file tạm của lần gửi bị bỏ dở (đóng tab giữa chừng)
            p = os.path.join(thu_muc, f)
            if re.fullmatch(r"[0-9a-f-]{36}\.part(\.mp4)?", f) and time.time() - os.path.getmtime(p) > 86400:
                os.remove(p)
        if shutil.disk_usage(thu_muc).free < tong * 2 + (200 << 20):      # ghi tạm rồi ghép lại nên cần gấp đôi
            raise LoiLuong("Ổ đĩa không đủ chỗ để lưu bản dựng.")
    elif not os.path.isfile(tam) or os.path.getsize(tam) != tu:
        raise LoiLuong("Lưu bản dựng bị gián đoạn. Hãy thử lại.")
    con = dai
    with open(tam, "ab" if tu else "wb") as f:
        while con:
            khuc = doc(min(con, 1 << 20))
            if not khuc:
                raise LoiLuong("Kết nối bị ngắt khi đang lưu bản dựng. Hãy thử lại.")
            f.write(khuc)
            con -= len(khuc)
    return tam, tu + dai == tong


def _dong_goi_ban_dung(tam, ten):
    """File tạm đã đủ -> MP4 trong thư mục thành phẩm. Trả đường dẫn như các API khác dùng."""
    thu_muc = os.path.dirname(tam)
    ten = re.sub(r'[\\/:*?"<>|\x00-\x1f\s]+', " ", ten).strip(" .")[:100].strip(" .") or "Video"
    xong = tam + ".mp4"
    try:
        # Trình duyệt không nén được AAC (Chrome trên Linux) thì dùng Opus, Facebook và TikTok dễ từ chối.
        r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "mp4", "-i", tam, "-map", "0:v:0", "-map", "0:a:0?",
                            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", xong],
                           stdin=subprocess.DEVNULL, capture_output=True, text=True, errors="replace",
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        if r.returncode:
            print("[LUONG] Lưu bản dựng lỗi: %s" % r.stderr[-500:], flush=True)
            raise LoiLuong("File bản dựng bị hỏng hoặc không phải MP4. Hãy xuất lại.")
        n = 1
        while True:
            dich = os.path.join(thu_muc, "%s%s_bandung.mp4" % (ten, " (%d)" % n if n > 1 else ""))
            try:
                os.close(os.open(dich, os.O_CREAT | os.O_EXCL))        # giữ chỗ, hai lần lưu không đè nhau
                break
            except FileExistsError:
                n += 1
        os.replace(xong, dich)
    except FileNotFoundError:
        raise LoiLuong("Không tìm thấy FFmpeg nên chưa lưu được bản dựng.") from None
    finally:
        for p in (tam, xong):
            if os.path.exists(p):
                os.remove(p)
    return os.path.relpath(dich, SRC).replace(os.sep, "/") if dich.startswith(SRC + os.sep) else dich


def nhan_ban_dung(doc, dai, q):
    """Nhận một khúc MP4 từ trình dựng; đủ khúc thì trả số job giữ bản dựng, chưa đủ thì trả None.

    Bản dựng thay video của job đang chờ đăng. Mở từ Thư viện hoặc job đã đăng thì thành job mới.
    """
    jid = int(q.get("id") or 0)
    ten = (q.get("ten") or "").strip()[:300] or "Video"
    tam, du = _ghi_khuc(doc, dai, q)
    if not du:
        return None
    out = _dong_goi_ban_dung(tam, ten)
    with _khoa:
        cu = _tim(jid)
        if cu and cu["buoc"] == "dang" and not any(d.get("tt") in ("chay", "xong") for d in cu["dang"].values()):
            _sua(cu["id"], out=out, canh_bao="", msg="Bản dựng đã xong, chờ bạn duyệt và đăng")
            return cu["id"]
        cu = cu or {}
        j = {"id": _kho["so_tiep"], "tao_luc": int(time.time()), "link": "", "nen": cu.get("nen", ""), "ten": ten,
             "nguon": cu.get("nguon") or q.get("nguon") or out, "tuy_chon": cu.get("tuy_chon") or dict(MAC_DINH),
             "dich_den": cu.get("dich_den") or [], "buoc": "dang", "tt": "cho_ban", "pct": 100,
             "msg": "Bản dựng đã xong, chờ bạn duyệt và đăng", "can_dang_nhap": "", "queue_id": None,
             "da_duyet": False, "srt_sua": "", "luc_render": 0, "out": out, "canh_bao": "",
             "tieu_de": cu.get("tieu_de") or ten, "mo_ta": cu.get("mo_ta", ""), "dang": {}}
        _kho["so_tiep"] += 1
        _kho["jobs"].append(j)
        _luu()
        return j["id"]


# ---------- bước 4: đăng ----------

def sua_thong_tin(jid, body):
    _lay(jid)
    moi = {}
    if "tieu_de" in body:
        moi["tieu_de"] = str(body["tieu_de"])[:300]
    if "mo_ta" in body:
        moi["mo_ta"] = str(body["mo_ta"])[:5000]
    if "dich_den" in body:
        moi["dich_den"] = _loc_dich_den(body["dich_den"])
    _sua(jid, **moi)
    _xet_xong(jid)


def _sua_dang(jid, nen, **moi):
    with _khoa:
        j = _tim(jid)
        if j:
            j["dang"] = {**j["dang"], nen: {**j["dang"].get(nen, {}), **moi}}
            _luu()


def _xet_xong(jid):
    """Mọi nền tảng đã chọn đều đăng xong thì job hoàn tất."""
    with _khoa:
        j = _tim(jid)
        if not j or j["buoc"] != "dang":
            return
        het = bool(j["dich_den"]) and all(j["dang"].get(n, {}).get("tt") == "xong" for n in j["dich_den"])
        _sua(jid, tt="xong" if het else "cho_ban",
             msg="Đã đăng xong" if het else "Video đã xong, chờ bạn duyệt và đăng")


def dang(jid, nen, tuy_chon):
    j = _lay(jid)
    if j["buoc"] != "dang":
        raise LoiLuong("Video chưa xong nên chưa đăng được.")
    if nen not in dang_bai.NEN:
        raise LoiLuong("Nền tảng không hợp lệ.")
    if not j["tieu_de"].strip():
        raise LoiLuong("Hãy nhập tiêu đề trước khi đăng.")
    with _khoa:       # kiểm và đánh dấu trong cùng một khóa để bấm đúp không đăng hai lần
        if _tim(jid)["dang"].get(nen, {}).get("tt") in ("chay", "xong"):
            raise LoiLuong("Video này đang được đăng hoặc đã đăng lên %s." % dang_bai.NEN[nen])
        if nen not in j["dich_den"]:
            _sua(jid, dich_den=_loc_dich_den(j["dich_den"] + [nen]))
        _sua_dang(jid, nen, tt="chay", cach="api", pct=0, msg="Đang chờ tới lượt", url="")
    _tho_dang.submit(_chay_dang, jid, nen, tuy_chon if isinstance(tuy_chon, dict) else {})


def _chay_dang(jid, nen, tuy_chon):
    try:
        j = _lay(jid)
        chu_thich = j["tieu_de"] + ("\n\n" + j["mo_ta"] if j["mo_ta"].strip() else "")
        cuoi = [None]

        def bao(pct, msg):
            if (pct, msg) != cuoi[0]:
                cuoi[0] = (pct, msg)
                _sua_dang(jid, nen, pct=pct, msg=msg)

        kq = dang_bai.dang(nen, _tuyet_doi(j["out"]), j["tieu_de"],
                           j["mo_ta"] if nen == "yt" else chu_thich, tuy_chon, bao)
        _sua_dang(jid, nen, tt="xong", pct=100, msg=kq["msg"], url=kq["url"], luc=int(time.time()))
    except (LoiDang, LoiLuong) as e:
        _sua_dang(jid, nen, tt="loi", msg=str(e))
    except Exception as e:
        print("[LUONG] Đăng %s lỗi: %s" % (nen, type(e).__name__), flush=True)
        _sua_dang(jid, nen, tt="loi", msg="Lỗi không mong đợi khi đăng (%s)." % type(e).__name__)
    _xet_xong(jid)


def da_dang_tay(jid, nen, url):
    """Người dùng tự đăng trên trang của nền tảng rồi quay lại đánh dấu."""
    j = _lay(jid)
    if j["buoc"] != "dang" or nen not in dang_bai.NEN:
        raise LoiLuong("Chưa đánh dấu được cho job này.")
    url = str(url or "").strip()
    if url and not re.match(r"https?://", url):
        raise LoiLuong("Link bài đăng phải bắt đầu bằng http:// hoặc https://")
    if j["dang"].get(nen, {}).get("tt") == "chay":
        raise LoiLuong("Đang đăng qua API, chờ xong rồi hãy đánh dấu.")
    if nen not in j["dich_den"]:
        _sua(jid, dich_den=_loc_dich_den(j["dich_den"] + [nen]))
    _sua_dang(jid, nen, tt="xong", cach="tay", pct=100, msg="Bạn đã tự đăng", url=url, luc=int(time.time()))
    _xet_xong(jid)


# ---------- chạy lại, xóa ----------

def chay_lai(jid):
    j = _lay(jid)
    if j["tt"] != "loi":
        raise LoiLuong("Chỉ chạy lại được job đang lỗi.")
    if j["queue_id"] is not None:
        _api("/api/queue_cancel", {"id": j["queue_id"]})
    _sua(jid, buoc="tai" if j["buoc"] == "tai" else "dich", tt="cho", pct=0, queue_id=None,
         da_duyet=False, can_dang_nhap="", msg="Đang chờ tới lượt")


def xoa(jid):
    """Bỏ job khỏi danh sách và dừng việc đang chạy. Không xóa file video nào."""
    j = _lay(jid)
    if any(d.get("tt") == "chay" for d in j["dang"].values()):
        raise LoiLuong("Đang đăng video, chờ xong rồi hãy xóa.")
    with _khoa:
        _kho["jobs"] = [x for x in _kho["jobs"] if x["id"] != jid]
        _luu()
    if j["buoc"] == "tai" and j["tt"] == "chay" and j["link"] and j["nen"] != "hg":   # hg: _tai_hong_qua tự dừng
        _api("/api/stop", {})
    elif j["buoc"] in ("dich", "phude") and j["queue_id"] is not None:
        _api("/api/queue_cancel", {"id": j["queue_id"]})
    try:
        os.remove(os.path.join(_thu_muc(), "phu_de_%d.json" % jid))
    except OSError:
        pass


# ---------- vòng chạy nền ----------

def _an_toan_chay(ham, j, *a):
    """Chạy một việc của job; lỗi thì ghi vào chính job đó, không làm sập vòng chạy."""
    jid = j["id"] if isinstance(j, dict) else j
    try:
        ham(j, *a)
    except LoiLuong as e:
        _sua(jid, tt="loi", msg=str(e))
    except Exception as e:
        print("[LUONG] Job %s lỗi: %r" % (jid, e), flush=True)
        _sua(jid, tt="loi", msg="Lỗi không mong đợi (%s). Bấm Chạy lại." % type(e).__name__)


def _giao(tho, ham, jid, *a):
    with _khoa:
        if jid in _dang_lam:
            return
        _dang_lam.add(jid)

    def viec():
        try:
            _an_toan_chay(ham, jid, *a)
        finally:
            _dang_lam.discard(jid)
    tho.submit(viec)


def mot_vong():
    with _khoa:
        cho_tai = [j["id"] for j in _kho["jobs"] if j["buoc"] == "tai" and j["tt"] == "cho"]
    for jid in cho_tai:
        _giao(_tho_tai, _tai, jid)
    _theo_doi_hang_doi()


def _vong():
    while True:
        try:
            mot_vong()
        except LoiLuong:
            pass              # server chưa sẵn sàng, vòng sau thử lại
        except Exception as e:
            print("[LUONG] Vòng chạy lỗi: %r" % e, flush=True)
        time.sleep(NHIP)


def nap():
    """Đọc job đã lưu và sửa các trạng thái dở dang do app tắt giữa chừng."""
    with _khoa:
        _kho.update(_doc_json("jobs.json", {"so_tiep": 1, "jobs": []}))
        for j in _kho["jobs"]:
            if j["buoc"] == "tai" and j["tt"] == "chay":
                j["tt"] = "cho"
            for d in j["dang"].values():
                if d.get("tt") == "chay":      # không tự đăng lại: có thể nền tảng đã nhận video
                    d.update(tt="loi", msg="App tắt khi đang đăng. Kiểm tra trên nền tảng trước khi đăng lại.")


def khoi_dong(cong):
    global GOC
    GOC = "http://127.0.0.1:%d" % cong
    nap()
    threading.Thread(target=_vong, daemon=True, name="luong-chinh").start()


# ---------- HTTP ----------

def _cong_khai(j):
    return {k: v for k, v in j.items() if k not in ("srt_sua", "da_duyet")}


def _xu_ly(cach, duong, q, b, cong):
    if cach == "GET":
        if duong == "/api/luong/ds":
            with _khoa:
                return {"jobs": [_cong_khai(j) for j in reversed(_kho["jobs"])]}
        if duong == "/api/luong/phu_de":
            return {"cau": lay_phu_de(int(q["id"]))}
        if duong == "/api/luong/phim":
            return phim_hong_qua(q["link"])
        if duong == "/api/dang/tai_khoan":
            return {"nen": dang_bai.tai_khoan(cong)}
        if duong == "/api/dang/ket_noi":
            return {"url": dang_bai.url_ket_noi(q.get("nen"), cong)}
        return None
    if duong == "/api/luong/tao":
        return {"ids": tao(b)}
    if duong == "/api/dang/cau_hinh":
        dang_bai.luu_cau_hinh(b.get("nen"), b)
        return {}
    if duong == "/api/dang/ngat":
        dang_bai.ngat(b.get("nen"))
        return {}
    viec = {
        "/api/luong/phu_de": lambda i: luu_phu_de(i, b.get("dich"), bool(b.get("chay_tiep"))),
        "/api/luong/sua": lambda i: sua_thong_tin(i, b),
        "/api/luong/dang": lambda i: dang(i, b.get("nen"), b.get("tuy_chon")),
        "/api/luong/da_dang": lambda i: da_dang_tay(i, b.get("nen"), b.get("url")),
        "/api/luong/chay_lai": chay_lai,
        "/api/luong/xoa": xoa,
    }.get(duong)
    if not viec:
        return None
    viec(int(b["id"]))
    return {}


def _goi_hop_le(h):
    """Các route này điều khiển tài khoản mạng xã hội, nên không cho trang web lạ gọi hộ.

    Header riêng buộc trình duyệt hỏi trước (CORS preflight) mà server không cho phép;
    kiểm Host để chặn DNS rebinding.
    """
    # Next.js chuyển tiếp thì đổi Host thành địa chỉ backend, địa chỉ gốc nằm ở X-Forwarded-Host.
    hosts = [h.headers.get("Host") or ""] + (h.headers.get_all("X-Forwarded-Host") or [])
    return h.headers.get("X-ClipSync") == "1" and all(
        urlsplit("//" + x).hostname in ("127.0.0.1", "localhost", "::1") for x in hosts)


def _tra(h, ma, noi_dung, kieu):
    h.send_response(ma)
    h.send_header("Content-Type", kieu + "; charset=utf-8")
    h.send_header("Content-Length", str(len(noi_dung)))
    h.send_header("Cache-Control", "no-store")
    h.send_header("Referrer-Policy", "no-referrer")
    h.end_headers()
    h.wfile.write(noi_dung)


def _tra_json(h, ma, d):
    _tra(h, ma, json.dumps(d, ensure_ascii=False).encode("utf-8"), "application/json")


def phuc_vu(h, cach):
    """Xử lý request của luồng chính. Trả False nếu không phải route của module này."""
    u = urlsplit(h.path)
    q = {k: v[0] for k, v in parse_qs(u.query).items()}
    if cach == "GET" and (u.path == dang_bai.TT_DUONG_DAN_CALLBACK
                          or (u.path == "/" and dang_bai.la_callback(q.get("state")))):
        try:
            chu = "Đã kết nối %s." % dang_bai.nhan_callback(q)
        except LoiDang as e:
            chu = str(e)
        _tra(h, 200, ("<!doctype html><meta charset=utf-8><title>ClipSyncAI</title>"
                      "<body style='font:18px system-ui;padding:48px'><p>%s</p>"
                      "<p>Bạn có thể đóng tab này và quay lại ứng dụng.</p>" % html.escape(chu)).encode("utf-8"),
             "text/html")
        return True
    if not u.path.startswith(("/api/luong/", "/api/dang/")):
        return False
    if not _goi_hop_le(h):
        h.close_connection = True
        _tra_json(h, 403, {"ok": False, "msg": "Chỉ dùng được trên chính máy đang chạy ứng dụng."})
        return True
    try:
        b = {}
        if cach == "POST" and u.path == "/api/luong/ban_dung":      # thân request là file MP4, không phải JSON
            h.close_connection = True       # lỗi giữa chừng thì phần chưa đọc không bị hiểu là request kế tiếp
            jid = nhan_ban_dung(h.rfile.read, int(h.headers.get("Content-Length") or 0), q)
            _tra_json(h, 200, {"ok": True, "id": jid})
            return True
        if cach == "POST":
            dai = int(h.headers.get("Content-Length") or 0)
            if dai > 5_000_000:
                h.close_connection = True
                raise LoiLuong("Dữ liệu gửi lên quá lớn.")
            b = json.loads(h.rfile.read(dai) or b"{}")
            if not isinstance(b, dict):
                raise ValueError("body")
        kq = _xu_ly(cach, u.path, q, b, h.server.server_port)
        if kq is None:
            _tra_json(h, 404, {"ok": False, "msg": "Không có chức năng này."})
        else:
            _tra_json(h, 200, {"ok": True, **kq})
    except (LoiLuong, LoiDang) as e:
        _tra_json(h, 200, {"ok": False, "msg": str(e)})
    except (KeyError, ValueError, TypeError):
        _tra_json(h, 400, {"ok": False, "msg": "Dữ liệu gửi lên không hợp lệ."})
    return True
