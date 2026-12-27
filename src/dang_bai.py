"""Đăng video lên YouTube, Facebook Page và TikTok bằng API chính thức.

Người dùng tự tạo app trên Google / Meta / TikTok rồi nhập khóa ở trang Cài đặt.
Khóa và token được mã hóa qua `bao_mat_key` (DPAPI trên Windows), không ghi ra
log và không trả về giao diện.

Tài liệu đã đối chiếu (12/2026):
- YouTube:  developers.google.com/youtube/v3/guides/using_resumable_upload_protocol
- Facebook: developers.facebook.com/docs/video-api/guides/reels-publishing (và /publishing)
- TikTok:   developers.tiktok.com/doc/content-posting-api-reference-upload-video
"""
import base64
import hashlib
import json
import os
import secrets
import subprocess
import threading
import time
from urllib.parse import urlencode

import requests

NEN = {"yt": "YouTube", "fb": "Facebook Page", "tt": "TikTok"}

# Địa chỉ gốc để ở biến riêng cho test thay bằng server giả.
YT_AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
YT_TOKEN = "https://oauth2.googleapis.com/token"
YT_API = "https://www.googleapis.com"
FB_GRAPH = "https://graph.facebook.com/v27.0"
FB_GRAPH_VIDEO = "https://graph-video.facebook.com/v27.0"
TT_AUTH = "https://www.tiktok.com/v2/auth/authorize/"
TT_API = "https://open.tiktokapis.com"

YT_SCOPE = ("https://www.googleapis.com/auth/youtube.upload "
            "https://www.googleapis.com/auth/youtube.readonly")
TT_DUONG_DAN_CALLBACK = "/oauth/tiktok/"

_khoa = threading.RLock()
_cho_oauth = {}          # state -> {nen, verifier, redirect, han}
_kho_test = None         # test gán dict vào đây để không đụng kho khóa thật


class LoiDang(Exception):
    """Lỗi có thông báo tiếng Việt, an toàn để hiện cho người dùng."""


# ---------- kho cấu hình (mã hóa) ----------

def _doc(nen):
    if _kho_test is not None:
        return dict(_kho_test.get(nen) or {})
    import bao_mat_key
    try:
        return json.loads(bao_mat_key.doc_key("dang_bai_" + nen) or "{}")
    except (ValueError, OSError):
        return {}


def _ghi(nen, cfg):
    if _kho_test is not None:
        _kho_test[nen] = dict(cfg)
        return
    import bao_mat_key
    bao_mat_key.luu_key(json.dumps(cfg, ensure_ascii=False) if cfg else "", "dang_bai_" + nen)


def _kiem_nen(nen):
    if nen not in NEN:
        raise LoiDang("Nền tảng không hợp lệ.")


def redirect_uri(nen, cong):
    # Google chỉ ghi rõ dạng http://127.0.0.1:port (không đường dẫn) cho app desktop.
    # TikTok bắt đăng ký URI tĩnh có port trong phần cấu hình Login Kit.
    goc = "http://127.0.0.1:%d" % cong
    return goc if nen == "yt" else goc + TT_DUONG_DAN_CALLBACK


def tai_khoan(cong):
    """Trạng thái kết nối cho giao diện. Không bao giờ chứa khóa hay token."""
    kq = {}
    for nen, ten in NEN.items():
        c = _doc(nen)
        if nen == "fb":
            co_cau_hinh = ket_noi = bool(c.get("page_token"))
        else:
            co_cau_hinh = bool(c.get("client_id"))
            ket_noi = bool(c.get("refresh_token"))
        kq[nen] = {
            "ten": ten, "co_cau_hinh": co_cau_hinh, "ket_noi": ket_noi,
            "tai_khoan": c.get("tai_khoan", "") if ket_noi else "",
            "redirect_uri": "" if nen == "fb" else redirect_uri(nen, cong),
        }
    kq["tt"]["dang_thang"] = bool(_doc("tt").get("dang_thang"))
    return kq


def luu_cau_hinh(nen, body):
    _kiem_nen(nen)

    def lay(k, ten):
        v = str(body.get(k) or "").strip()
        if not v:
            raise LoiDang("Thiếu %s." % ten)
        return v

    with _khoa:
        if nen == "fb":
            _ghi("fb", _fb_ket_noi(lay("app_id", "App ID"), lay("app_secret", "App Secret"),
                                   lay("page_id", "Page ID"), lay("user_token", "User access token")))
            return
        cfg = {"client_id": lay("client_id", "Client ID / Client key"),
               "client_secret": lay("client_secret", "Client secret")}
        if nen == "tt":
            cfg["dang_thang"] = bool(body.get("dang_thang"))
        _ghi(nen, cfg)       # đổi khóa thì token cũ hết giá trị


def ngat(nen):
    _kiem_nen(nen)
    with _khoa:
        _ghi(nen, {})


# ---------- HTTP ----------

def _goi(cach, url, **kw):
    """requests nhưng không để lộ URL/token trong thông báo lỗi."""
    kw.setdefault("timeout", 60)
    try:
        return requests.request(cach, url, **kw)
    except requests.RequestException as e:
        raise LoiDang("Không kết nối được máy chủ nền tảng (%s). Kiểm tra mạng rồi thử lại."
                      % type(e).__name__) from None


def _json(r):
    try:
        d = r.json()
        return d if isinstance(d, dict) else {}
    except ValueError:
        return {}


class _TepTienDo:
    """Đọc một khúc của file và báo tiến độ; requests stream thẳng, không nạp cả file vào RAM."""

    def __init__(self, f, dau, dai, tong, bao):
        self.f, self.con, self.dai, self.tong, self.bao = f, dai, dai, tong, bao
        self.xong = dau
        f.seek(dau)

    def __len__(self):
        return self.dai

    def read(self, n=-1):
        n = self.con if n is None or n < 0 else min(n, self.con)
        b = self.f.read(n)
        self.con -= len(b)
        self.xong += len(b)
        if b and self.tong:
            self.bao(int(self.xong * 100 / self.tong), "Đang tải lên")
        return b


# ---------- OAuth (YouTube, TikTok) ----------

def url_ket_noi(nen, cong):
    _kiem_nen(nen)
    c = _doc(nen)
    if nen == "fb":
        raise LoiDang("Facebook kết nối bằng token, không cần bước này.")
    if not c.get("client_id"):
        raise LoiDang("Hãy lưu Client ID và Client secret trước.")
    state = secrets.token_urlsafe(24)
    verifier = secrets.token_urlsafe(64)
    redirect = redirect_uri(nen, cong)
    bam = hashlib.sha256(verifier.encode()).digest()
    with _khoa:
        for s in [s for s, v in _cho_oauth.items() if v["han"] < time.time()]:
            del _cho_oauth[s]
        _cho_oauth[state] = {"nen": nen, "verifier": verifier, "redirect": redirect,
                             "han": time.time() + 900}
    chung = {"redirect_uri": redirect, "response_type": "code", "state": state,
             "code_challenge_method": "S256"}
    if nen == "yt":
        return YT_AUTH + "?" + urlencode({
            **chung, "client_id": c["client_id"], "scope": YT_SCOPE,
            "code_challenge": base64.urlsafe_b64encode(bam).rstrip(b"=").decode(),
            "access_type": "offline", "prompt": "consent"})
    # TikTok yêu cầu code_challenge là HEX của SHA256, khác chuẩn base64url.
    scope = "user.info.basic,video.upload" + (",video.publish" if c.get("dang_thang") else "")
    return TT_AUTH + "?" + urlencode({
        **chung, "client_key": c["client_id"], "scope": scope, "code_challenge": bam.hex()})


def la_callback(state):
    with _khoa:
        return state in _cho_oauth


def nhan_callback(q):
    """Đổi `code` lấy token. `q` là dict query string. Trả tên nền tảng; lỗi thì ném LoiDang."""
    with _khoa:
        cho = _cho_oauth.pop(q.get("state") or "", None)
    if not cho or cho["han"] < time.time():
        raise LoiDang("Phiên kết nối đã hết hạn. Hãy bấm Kết nối lại trong Cài đặt.")
    nen = cho["nen"]
    if q.get("error") or not q.get("code"):
        raise LoiDang("Bạn chưa cấp quyền cho ứng dụng (%s)." % (q.get("error") or "không có mã")[:80])
    with _khoa:
        c = _doc(nen)
        d = _xin_token(nen, c, {"grant_type": "authorization_code", "code": q["code"],
                                "redirect_uri": cho["redirect"], "code_verifier": cho["verifier"]})
        if not d.get("refresh_token"):
            raise LoiDang("Nền tảng không trả refresh token. Hãy thử kết nối lại.")
        _nhan_token(c, d)
        c["tai_khoan"] = _ten_tai_khoan(nen, c["access_token"])
        _ghi(nen, c)
    return NEN[nen]


def _xin_token(nen, c, form):
    khoa_id = "client_id" if nen == "yt" else "client_key"
    r = _goi("POST", YT_TOKEN if nen == "yt" else TT_API + "/v2/oauth/token/",
             data={khoa_id: c.get("client_id", ""), "client_secret": c.get("client_secret", ""), **form})
    d = _json(r)
    if not d.get("access_token"):
        ly_do = d.get("error_description") or d.get("error") or "HTTP %d" % r.status_code
        if form["grant_type"] == "refresh_token":
            raise LoiDang("Phiên %s đã hết hạn. Vào Cài đặt bấm Kết nối lại. (%s)" % (NEN[nen], str(ly_do)[:160]))
        raise LoiDang("%s từ chối kết nối: %s" % (NEN[nen], str(ly_do)[:200]))
    return d


def _nhan_token(c, d):
    c["access_token"] = d["access_token"]
    c["het_han"] = time.time() + int(d.get("expires_in") or 3600) - 120
    if d.get("refresh_token"):       # TikTok xoay refresh token sau mỗi lần làm mới
        c["refresh_token"] = d["refresh_token"]


def _token(nen):
    with _khoa:
        c = _doc(nen)
        if not c.get("refresh_token"):
            raise LoiDang("Chưa kết nối %s. Vào Cài đặt để kết nối." % NEN[nen])
        if c.get("het_han", 0) < time.time():
            _nhan_token(c, _xin_token(nen, c, {"grant_type": "refresh_token",
                                               "refresh_token": c["refresh_token"]}))
            _ghi(nen, c)
        return c["access_token"]


def _ten_tai_khoan(nen, token):
    """Tên kênh để người dùng biết sẽ đăng vào đâu; không lấy được thì để trống."""
    h = {"Authorization": "Bearer " + token}
    try:
        if nen == "yt":
            d = _json(_goi("GET", YT_API + "/youtube/v3/channels",
                           params={"part": "snippet", "mine": "true"}, headers=h))
            return d["items"][0]["snippet"]["title"]
        d = _json(_goi("GET", TT_API + "/v2/user/info/", params={"fields": "display_name"}, headers=h))
        return d["data"]["user"]["display_name"]
    except (LoiDang, KeyError, IndexError, TypeError):
        return ""


# ---------- đăng ----------

def dang(nen, video, tieu_de, mo_ta, tuy_chon=None, bao=None):
    """Đăng 1 video. `bao(pct, msg)` nhận tiến độ. Trả {"url", "msg"}; lỗi thì ném LoiDang."""
    _kiem_nen(nen)
    if not os.path.isfile(video):
        raise LoiDang("Không thấy file video. Có thể file đã bị xóa hoặc chuyển đi.")
    ham = {"yt": _dang_yt, "fb": _dang_fb, "tt": _dang_tt}[nen]
    return ham(video, (tieu_de or "").strip(), (mo_ta or "").strip(), tuy_chon or {},
               bao or (lambda pct, msg: None))


def _dang_yt(video, tieu_de, mo_ta, tc, bao):
    token = _token("yt")
    tong = os.path.getsize(video)
    sach = lambda s: s.replace("<", "").replace(">", "")
    rieng_tu = tc.get("rieng_tu") if tc.get("rieng_tu") in ("public", "unlisted", "private") else "private"
    meta = {"snippet": {"title": sach(tieu_de)[:100] or "Video", "description": sach(mo_ta)[:5000]},
            "status": {"privacyStatus": rieng_tu, "selfDeclaredMadeForKids": bool(tc.get("cho_tre_em"))}}
    r = _goi("POST", YT_API + "/upload/youtube/v3/videos",
             params={"uploadType": "resumable", "part": "snippet,status"},
             headers={"Authorization": "Bearer " + token, "X-Upload-Content-Type": "video/*",
                      "X-Upload-Content-Length": str(tong)}, json=meta)
    phien = r.headers.get("Location")
    if r.status_code != 200 or not phien:
        raise LoiDang("YouTube không nhận video: " + _loi_google(r))

    dau = 0
    for lan in range(6):
        h = {"Authorization": "Bearer " + token, "Content-Type": "video/*"}
        if dau:
            h["Content-Range"] = "bytes %d-%d/%d" % (dau, tong - 1, tong)
        r = None
        try:
            with open(video, "rb") as f:
                r = _goi("PUT", phien, data=_TepTienDo(f, dau, tong - dau, tong, bao), headers=h, timeout=600)
        except LoiDang:
            pass                      # đứt mạng: hỏi lại YouTube đã nhận tới đâu
        if r is not None and r.status_code in (200, 201):
            break
        if r is not None and r.status_code < 500 and r.status_code != 308:
            raise LoiDang("YouTube không nhận video: " + _loi_google(r))
        if lan == 5:
            raise LoiDang("Mạng không ổn định, tải lên YouTube bị ngắt nhiều lần. Kiểm tra trên "
                          "YouTube Studio trước khi đăng lại.")
        bao(int(dau * 100 / tong), "Mạng chập chờn, đang nối lại")
        time.sleep(_NGHI * 2 ** lan)
        try:
            r = _goi("PUT", phien, headers={"Authorization": "Bearer " + token,
                                            "Content-Range": "bytes */%d" % tong})
        except LoiDang:
            continue
        if r.status_code in (200, 201):
            break
        if r.status_code == 308:
            khoang = r.headers.get("Range", "")
            dau = int(khoang.rsplit("-", 1)[1]) + 1 if "-" in khoang else 0
    vid = _json(r).get("id")
    if not vid:
        raise LoiDang("YouTube đã nhận file nhưng không trả mã video. Kiểm tra trên YouTube Studio.")
    return {"url": "https://youtu.be/" + vid,
            "msg": {"public": "Đã đăng công khai", "unlisted": "Đã đăng, chỉ ai có link mới xem được",
                    "private": "Đã tải lên ở chế độ riêng tư"}[rieng_tu]}


_NGHI = 1.0      # giây, nhân đôi sau mỗi lần thử lại; test đặt về 0


def _loi_google(r):
    e = _json(r).get("error") or {}
    if not isinstance(e, dict):
        return str(e)[:200]
    ly_do = ((e.get("errors") or [{}])[0] or {}).get("reason", "")
    dich = {"quotaExceeded": "đã hết hạn mức API hôm nay.",
            "uploadLimitExceeded": "kênh đã đạt giới hạn số video tải lên, thử lại sau.",
            "youtubeSignupRequired": "tài khoản Google này chưa có kênh YouTube."}
    return dich.get(ly_do) or str(e.get("message") or "HTTP %d" % r.status_code)[:200]


def _loi_fb(r):
    e = _json(r).get("error") or {}
    if isinstance(e, dict) and e.get("code") == 190:
        return "token đã hết hạn hoặc bị thu hồi. Vào Cài đặt nhập lại token."
    if isinstance(e, dict) and (e.get("error_user_msg") or e.get("message")):
        return str(e.get("error_user_msg") or e["message"])[:250]
    return "HTTP %d" % r.status_code


def _fb_ket_noi(app_id, app_secret, page_id, user_token):
    r = _goi("GET", FB_GRAPH + "/oauth/access_token", params={
        "grant_type": "fb_exchange_token", "client_id": app_id, "client_secret": app_secret,
        "fb_exchange_token": user_token})
    dai_han = _json(r).get("access_token")
    if not dai_han:
        raise LoiDang("Facebook không nhận App ID, App Secret hoặc token: " + _loi_fb(r))
    r = _goi("GET", "%s/%s" % (FB_GRAPH, page_id),
             params={"fields": "name,access_token", "access_token": dai_han})
    d = _json(r)
    if not d.get("access_token"):
        raise LoiDang("Không lấy được quyền đăng lên Page này. Kiểm tra Page ID và quyền "
                      "pages_show_list, pages_read_engagement, pages_manage_posts. (%s)" % _loi_fb(r))
    # Không lưu App Secret: chỉ cần nó một lần để đổi token dài hạn.
    return {"app_id": app_id, "page_id": page_id, "user_token": dai_han,
            "page_token": d["access_token"], "tai_khoan": d.get("name", "")}


def kich_thuoc(video):
    """(rộng, cao, giây) theo ffprobe, đã tính góc xoay. Không đo được thì trả (0, 0, 0)."""
    try:
        ra = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
             "stream=width,height:stream_side_data=rotation:format=duration", "-of", "json", video],
            capture_output=True, timeout=60, check=True).stdout
        d = json.loads(ra)
        s = d["streams"][0]
        r, c = int(s["width"]), int(s["height"])
        xoay = next((x["rotation"] for x in s.get("side_data_list") or [] if "rotation" in x), 0)
        if int(xoay) % 180:
            r, c = c, r
        return r, c, float(d["format"]["duration"])
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, IndexError):
        return 0, 0, 0.0


def _dang_fb(video, tieu_de, mo_ta, tc, bao):
    c = _doc("fb")
    if not c.get("page_token"):
        raise LoiDang("Chưa kết nối Facebook Page. Vào Cài đặt để kết nối.")
    rong, cao, giay = kich_thuoc(video)
    # Reels chỉ nhận 3–90 giây, tối thiểu 540x960. Ngoài khoảng đó thì đăng thành video thường.
    la_reel = 3 <= giay <= 90 and rong >= 540 and cao >= 960 and cao > rong
    return (_fb_reel if la_reel else _fb_video)(c, video, tieu_de, mo_ta, bao)


def _fb_reel(c, video, tieu_de, mo_ta, bao):
    tong = os.path.getsize(video)
    url = "%s/%s/video_reels" % (FB_GRAPH, c["page_id"])
    r = _goi("POST", url, json={"upload_phase": "start", "access_token": c["page_token"]})
    d = _json(r)
    if not d.get("video_id") or not d.get("upload_url"):
        raise LoiDang("Facebook không nhận Reel: " + _loi_fb(r))
    with open(video, "rb") as f:
        r2 = _goi("POST", d["upload_url"], data=_TepTienDo(f, 0, tong, tong, bao), timeout=600,
                  headers={"Authorization": "OAuth " + c["page_token"], "offset": "0",
                           "file_size": str(tong), "Content-Type": "application/octet-stream"})
    if not _json(r2).get("success"):
        raise LoiDang("Tải Reel lên Facebook bị lỗi: " + _loi_fb(r2))
    r3 = _goi("POST", url, data={"upload_phase": "finish", "video_id": d["video_id"],
                                 "video_state": "PUBLISHED", "title": tieu_de[:255],
                                 "description": mo_ta or tieu_de, "access_token": c["page_token"]})
    if not _json(r3).get("success"):
        raise LoiDang("Facebook nhận file nhưng không đăng được: " + _loi_fb(r3))
    # success ở bước finish chỉ nghĩa là đã nhận lệnh; phải chờ khâu xử lý mới biết kết quả thật.
    lien_ket = "https://www.facebook.com/reel/%s" % d["video_id"]
    for _ in range(40):
        bao(100, "Facebook đang xử lý video")
        time.sleep(_NGHI * 5)
        st = _json(_goi("GET", "%s/%s" % (FB_GRAPH, d["video_id"]),
                        params={"fields": "status", "access_token": c["page_token"]})).get("status") or {}
        if st.get("video_status") in ("error", "upload_failed", "expired"):
            loi = (st.get("processing_phase") or {}).get("error") or (st.get("publishing_phase") or {}).get("error") or {}
            raise LoiDang("Facebook xử lý video bị lỗi: " + str(loi.get("message") or st["video_status"])[:200])
        if (st.get("publishing_phase") or {}).get("publish_status") == "published" or st.get("video_status") == "ready":
            return {"url": lien_ket, "msg": "Đã đăng Reel"}
    return {"url": lien_ket, "msg": "Đã gửi Reel, Facebook vẫn đang xử lý"}


def _fb_video(c, video, tieu_de, mo_ta, bao):
    tong = os.path.getsize(video)
    h = {"Authorization": "OAuth " + c["user_token"]}
    r = _goi("POST", "%s/%s/uploads" % (FB_GRAPH, c["app_id"]), params={
        "file_name": "video.mp4", "file_length": tong, "file_type": "video/mp4",
        "access_token": c["user_token"]})
    phien = _json(r).get("id")
    if not phien:
        raise LoiDang("Facebook không nhận video: " + _loi_fb(r))
    with open(video, "rb") as f:
        r = _goi("POST", "%s/%s" % (FB_GRAPH, phien), headers={**h, "file_offset": "0"},
                 data=_TepTienDo(f, 0, tong, tong, bao), timeout=600)
    tay_cam = _json(r).get("h")
    if not tay_cam:
        raise LoiDang("Tải video lên Facebook bị lỗi: " + _loi_fb(r))
    r = _goi("POST", "%s/%s/videos" % (FB_GRAPH_VIDEO, c["page_id"]), timeout=300, data={
        "access_token": c["page_token"], "title": tieu_de[:255], "description": mo_ta or tieu_de,
        "fbuploader_video_file_chunk": tay_cam})
    vid = _json(r).get("id")
    if not vid:
        raise LoiDang("Facebook nhận file nhưng không đăng được: " + _loi_fb(r))
    return {"url": "https://www.facebook.com/%s/videos/%s" % (c["page_id"], vid),
            "msg": "Đã đăng video thường (video dài hơn 90 giây hoặc không phải khung dọc nên không thành Reel)"}


def chia_khuc_tiktok(tong):
    """(chunk_size, total_chunk_count): mỗi khúc 5–64 MB, khúc cuối được phép lớn hơn, tối đa 1000 khúc."""
    if tong <= 64_000_000:
        return tong, 1
    khuc = max(10_000_000, -(-tong // 1000))
    return khuc, tong // khuc


def _tt(duong, token, body=None):
    r = _goi("POST", TT_API + duong, json=body if body is not None else {},
             headers={"Authorization": "Bearer " + token, "Content-Type": "application/json; charset=UTF-8"})
    d = _json(r)
    e = d.get("error") or {}
    if r.status_code != 200 or e.get("code") not in (None, "ok"):
        ma = e.get("code") or "HTTP %d" % r.status_code
        dich = {
            "unaudited_client_can_only_post_to_private_accounts":
                "app của bạn chưa qua audit nên chỉ đăng thẳng được lên tài khoản riêng tư. "
                "Hãy dùng cách gửi vào hộp thư nháp.",
            "scope_not_authorized": "tài khoản chưa cấp đủ quyền. Vào Cài đặt bấm Kết nối lại.",
            "spam_risk_too_many_pending_share": "đang có 5 bản nháp chưa đăng trong 24 giờ. "
                                                "Hãy đăng hoặc xóa bớt trong app TikTok.",
            "spam_risk_too_many_posts": "tài khoản đã đạt giới hạn số bài hôm nay.",
            "rate_limit_exceeded": "gửi quá nhanh, chờ một phút rồi thử lại."}
        raise LoiDang("TikTok từ chối: " + (dich.get(ma) or str(e.get("message") or ma)[:200]))
    return d.get("data") or {}


def _dang_tt(video, tieu_de, mo_ta, tc, bao):
    thang = tc.get("cach") == "thang"
    if thang and not _doc("tt").get("dang_thang"):
        raise LoiDang("Chưa bật quyền đăng thẳng cho TikTok trong Cài đặt.")
    token = _token("tt")
    tong = os.path.getsize(video)
    khuc, so = chia_khuc_tiktok(tong)
    body = {"source_info": {"source": "FILE_UPLOAD", "video_size": tong, "chunk_size": khuc,
                            "total_chunk_count": so}}
    if thang:
        nguoi = _tt("/v2/post/publish/creator_info/query/", token)
        muc = tc.get("rieng_tu") or "SELF_ONLY"
        if muc not in (nguoi.get("privacy_level_options") or []):
            raise LoiDang("Tài khoản TikTok này không cho chọn mức riêng tư đó.")
        toi_da = nguoi.get("max_video_post_duration_sec")
        if toi_da and kich_thuoc(video)[2] > toi_da:
            raise LoiDang("Video dài quá giới hạn %d giây của tài khoản TikTok này." % toi_da)
        body["post_info"] = {"title": (mo_ta or tieu_de)[:2200], "privacy_level": muc,
                             "disable_comment": bool(nguoi.get("comment_disabled")),
                             "disable_duet": bool(nguoi.get("duet_disabled")),
                             "disable_stitch": bool(nguoi.get("stitch_disabled")),
                             "brand_content_toggle": False, "brand_organic_toggle": False}
    d = _tt("/v2/post/publish/video/init/" if thang else "/v2/post/publish/inbox/video/init/", token, body)
    if not d.get("upload_url") or not d.get("publish_id"):
        raise LoiDang("TikTok không trả địa chỉ tải lên.")
    kieu = {".mov": "video/quicktime", ".webm": "video/webm"}.get(os.path.splitext(video)[1].lower(), "video/mp4")
    with open(video, "rb") as f:
        for i in range(so):
            dau = i * khuc
            cuoi = tong - 1 if i == so - 1 else dau + khuc - 1
            for lan in range(3):
                try:
                    r = _goi("PUT", d["upload_url"], timeout=600,
                             data=_TepTienDo(f, dau, cuoi - dau + 1, tong, bao),
                             headers={"Content-Type": kieu, "Content-Range": "bytes %d-%d/%d" % (dau, cuoi, tong)})
                except LoiDang:
                    r = None
                if r is not None and r.status_code in (200, 201, 206):
                    break
                if lan == 2 or (r is not None and r.status_code < 500):
                    raise LoiDang("Tải video lên TikTok bị ngắt%s. Hãy thử lại."
                                  % ("" if r is None else " (HTTP %d)" % r.status_code))
                time.sleep(_NGHI * 2 ** lan)
    for _ in range(40):
        bao(100, "TikTok đang xử lý video")
        time.sleep(_NGHI * 5)
        st = _tt("/v2/post/publish/status/fetch/", token, {"publish_id": d["publish_id"]})
        if st.get("status") == "FAILED":
            raise LoiDang("TikTok xử lý video bị lỗi: " + str(st.get("fail_reason") or "không rõ")[:120])
        if st.get("status") == "SEND_TO_USER_INBOX":
            return {"url": "", "msg": "Đã gửi vào hộp thư TikTok. Mở app TikTok để thêm caption và bấm Đăng"}
        if st.get("status") == "PUBLISH_COMPLETE":
            return {"url": "", "msg": "Đã đăng lên TikTok"}
    return {"url": "", "msg": "Đã gửi video, TikTok vẫn đang xử lý. Kiểm tra trong app TikTok"}
