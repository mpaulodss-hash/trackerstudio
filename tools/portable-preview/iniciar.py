"""Serve only the verified compiled app on a fixed loopback origin; no dependencies."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote
from hashlib import sha256
import json
import sys
import threading
import webbrowser

HERE = Path(__file__).resolve().parent
DIST = (HERE / "dist").resolve()
HOST = "127.0.0.1"
PORT = 43862 if "--novo-espaco" in sys.argv else 43861
URL = f"http://{HOST}:{PORT}/"
MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
        ".map": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2":"font/woff2"}
ASSETS = {}
manifest = json.loads((HERE / "manifest.json").read_text(encoding="utf-8"))
for name, expected in manifest["files"].items():
    path = (DIST / name).resolve()
    if DIST not in path.parents:
        raise ValueError("Arquivo fora da previa: " + name)
    data = path.read_bytes()
    if sha256(data).hexdigest() != expected:
        raise ValueError("Arquivo alterado ou incompleto: " + name)
    ASSETS[name] = (data, MIME.get(path.suffix.lower(), "application/octet-stream"))

class Handler(BaseHTTPRequestHandler):
    def send_asset(self, head=False):
        if self.headers.get("Host") != f"{HOST}:{PORT}":
            self.send_error(403, "Use only the local preview address")
            return
        try:
            target = urlsplit(self.path)
            if target.scheme or target.netloc:
                self.send_error(403, "Invalid origin")
                return
            name = unquote(target.path).lstrip("/") or "index.html"
        except ValueError:
            self.send_error(400, "Invalid address")
            return
        asset = ASSETS.get(name)
        if asset is None:
            self.send_error(404, "Not found")
            return
        data, mime = asset
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if not head:
            self.wfile.write(data)
    def do_GET(self):
        self.send_asset()
    def do_HEAD(self):
        self.send_asset(head=True)
    def do_POST(self):
        self.send_error(405, "Method not allowed")
    def log_message(self, *_):
        pass

try:
    server = ThreadingHTTPServer((HOST, PORT), Handler)
except OSError as e:
    print(f"Nao consegui abrir a previa. Feche apenas a previa deste espaco. Porta {PORT}.")
    print(e)
    sys.exit(1)
print(f"Tracker Studio - previa local: {URL}\nMantenha esta janela aberta. Pressione Ctrl+C para encerrar.", flush=True)
if "--no-open" not in sys.argv:
    threading.Timer(.3, lambda: webbrowser.open(URL)).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
