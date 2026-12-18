"""Draw public/og.png, the image shown when the link is pasted into WhatsApp, X and
others. Run after changing scripts/og.html:  python scripts/make-og.py"""
import base64, http.server, socketserver, threading
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


with socketserver.TCPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as srv:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch()
        g = b.new_page()
        g.goto(f"http://127.0.0.1:{srv.server_address[1]}/scripts/og.html")
        g.wait_for_function("!!window.__png", timeout=15000)
        (ROOT / "public/og.png").write_bytes(base64.b64decode(g.evaluate("window.__png").split(",")[1]))
        b.close()
    srv.shutdown()
print("wrote public/og.png")
