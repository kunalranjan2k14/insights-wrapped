"""End-to-end checks for Chat Personas in a phone-sized Chromium.

Usage: python3 test/chat_e2e.py http://localhost:4173/ test/fixtures shots/
Needs the fixtures from test/make_chat_fixtures.py in the same folder.
"""
import json
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE, FIX, SHOTS = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
SHOTS.mkdir(parents=True, exist_ok=True)
EXPECT = 683  # messages in the fixtures (see make_chat_fixtures.py)
ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"
IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

results = []


def check(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))


def open_chat(page):
    page.goto("about:blank")
    page.goto(BASE + "#chat")
    page.wait_for_selector("#chat-file", state="attached")


with sync_playwright() as p:
    browser = p.chromium.launch()

    # ---------- Upload flows on a phone ----------
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPHONE_UA)
    page = ctx.new_page()
    errors, outside = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: (not r.url.startswith((BASE, "blob:", "data:", "about:", "https://kunalranjan.goatcounter.com/count?p=/insights-wrapped"))) and outside.append(r.url))

    page.goto(BASE)
    page.wait_for_timeout(1500)
    page.screenshot(path=str(SHOTS / "chat-00-front.png"))
    check("front page lists both Wrapped", page.locator(".tile").count() == 2)

    open_chat(page)
    page.wait_for_timeout(1600)
    page.screenshot(path=str(SHOTS / "chat-01-home-iphone.png"), full_page=True)
    sel = page.get_attribute('.tabs button[aria-selected="true"]', "data-os")
    check("iPhone visitors see iPhone steps first", sel == "ios", sel)

    for f in ["android-group.txt", "iphone-chat.zip", "with-media.zip"]:
        open_chat(page)
        page.set_input_files("#chat-file", str(FIX / f))
        page.wait_for_selector(".card.active", timeout=60000)
        total = int(page.get_attribute('.card[data-i="0"] [data-count]', "data-count"))
        check(f"{f}: all messages read", total == EXPECT, f"got {total}")
        cast = page.eval_on_selector_all(".card .kicker", "els => els.map(e => e.textContent).filter(t => t.endsWith('is…'))")
        check(f"{f}: a persona for each of 4 people", len(cast) == 4, str(cast))

    for f, want in [("bomb.zip", "more chat text"), ("not-a-chat.txt", "doesn't look like")]:
        open_chat(page)
        page.set_input_files("#chat-file", str(FIX / f))
        page.wait_for_selector(".error", timeout=60000)
        msg = page.text_content(".error")
        check(f"{f}: refused with a clear message", want in msg, msg)

    # Walk the sample story and screenshot every card
    open_chat(page)
    page.click("#sample-chat")
    page.wait_for_selector(".card.active")
    n = page.eval_on_selector_all(".card", "els => els.length")
    for i in range(n):
        page.wait_for_timeout(1400)
        page.screenshot(path=str(SHOTS / f"chat-card-{i + 1:02d}.png"))
        if i < n - 1:
            page.mouse.click(330, 560)
    page.wait_for_function("() => document.querySelector('.share-preview')?.src?.startsWith('blob:')", timeout=10000)
    first = page.get_attribute(".share-preview", "src")
    page.click('[data-act="toggle-names"]')
    page.wait_for_function("(first) => { const s = document.querySelector('.share-preview').src; return s !== first && s.startsWith('blob:'); }", arg=first, timeout=10000)
    check("hide names redraws the share card", page.text_content('[data-act="toggle-names"]').strip() == "Show names")
    page.wait_for_timeout(600)
    page.screenshot(path=str(SHOTS / f"chat-card-{n:02d}-names-hidden.png"))

    check("no request left the device", not outside, ", ".join(outside[:3]))
    check("no page errors", not errors, " | ".join(errors[:3]))
    ctx.close()

    # ---------- Android: share straight from WhatsApp ----------
    # The test page can't submit forms (CSP form-action 'none'), so this context bypasses CSP
    # only to imitate Android's share sheet posting the file to the installed app.
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, user_agent=ANDROID_UA, bypass_csp=True)
    page = ctx.new_page()
    page.goto(BASE + "#chat")
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("() => navigator.serviceWorker.controller !== null", timeout=15000)
    sel = page.get_attribute('.tabs button[aria-selected="true"]', "data-os")
    check("Android visitors see Android steps first", sel == "android", sel)
    page.evaluate(
        """() => {
        const f = document.createElement('form');
        f.method = 'POST'; f.enctype = 'multipart/form-data'; f.action = './share-target';
        const i = document.createElement('input'); i.type = 'file'; i.name = 'chat'; i.id = 'share-input';
        f.appendChild(i); document.body.appendChild(f);
    }"""
    )
    page.set_input_files("#share-input", str(FIX / "iphone-chat.zip"))
    page.evaluate("document.querySelector('#share-input').form.submit()")
    page.wait_for_selector(".card.active", timeout=30000)
    total = int(page.get_attribute('.card[data-i="0"] [data-count]', "data-count"))
    check("shared from WhatsApp: opens straight into the story", total == EXPECT, f"got {total}, url {page.url}")
    check("shared file's address is cleaned up", "shared" not in page.url, page.url)
    left = page.evaluate("caches.keys()")
    check("shared chat is deleted from the on-device inbox", "shared-inbox" not in left, str(left))
    ctx.close()
    browser.close()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
