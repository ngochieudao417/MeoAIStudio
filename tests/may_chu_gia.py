"""Máy chủ HTTP giả dùng chung cho test: ghi lại mọi request, trả lời theo hàm `tra_loi`."""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit


class MayChuGia:
    def __init__(self, tra_loi):
        self.nhat_ky = []
        ngoai = self

        class H(BaseHTTPRequestHandler):
            def _lam(self):
                u = urlsplit(self.path)
                dai = int(self.headers.get("Content-Length") or 0)
                req = {"cach": self.command, "duong": u.path, "headers": self.headers, "body": self.rfile.read(dai),
                       "q": {k: v[0] for k, v in parse_qs(u.query).items()}}
                ngoai.nhat_ky.append(req)
                ma, headers, body = tra_loi(req)
                body = body if isinstance(body, bytes) else json.dumps(body).encode()
                self.send_response(ma)
                for k, v in headers.items():
                    self.send_header(k, v)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            do_GET = do_POST = do_PUT = _lam

            def log_message(self, *a):
                pass

        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.goc = "http://127.0.0.1:%d" % self.srv.server_port
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def goi(self, duong, cach=None):
        return [r for r in self.nhat_ky if r["duong"] == duong and cach in (None, r["cach"])]

    def dong(self):
        self.srv.shutdown()
        self.srv.server_close()
