"""Airplane-mode test: load once online, go offline, reload, read a PDF."""
import sys
from playwright.sync_api import sync_playwright
BASE, PDF = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page()
    pg.goto(BASE + "#upi")
    pg.evaluate("navigator.serviceWorker.ready")
    pg.wait_for_timeout(1500)
    ctx.set_offline(True)
    # Same tab, no reload: what a user does after switching on airplane mode
    pg.set_input_files("#file", PDF)
    pg.wait_for_selector(".card.active", timeout=30000)
    print("PASS read a PDF offline in the same tab")
    # Fresh reload while offline: served by the service worker
    pg.reload()
    pg.wait_for_selector("#file", state="attached", timeout=15000)
    pg.set_input_files("#file", PDF)
    pg.wait_for_selector(".card.active", timeout=30000)
    print("PASS reloaded offline and read a PDF")
    b.close()
