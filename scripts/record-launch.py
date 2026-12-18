"""Record the launch clips with sample or made-up data only (never a real
statement). Needs the built site served (npm run build && npx vite preview).

  python scripts/record-launch.py http://localhost:4173/ launch/

Writes walkthrough.mp4 (the whole story, ~45 s) and airplane.mp4 (works
offline: badge flips, a statement opens with no internet). 9:16, 1080x1920,
no sound (add music in the editor; the site's sounds aren't captured)."""
import base64, shutil, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE, OUT = sys.argv[1], Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
FIXTURE = Path(__file__).resolve().parent.parent / "test/fixtures/bank-a.csv"  # made up
VIEW = {"width": 390, "height": 693}  # 9:16


def to_mp4(frames, name, cut=0.4):
    """frames: [(jpeg bytes, timestamp)] from Chrome's screencast -> 30 fps mp4."""
    tmp = OUT / "raw"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir()
    lines = []
    for k, (data, ts) in enumerate(frames):
        (tmp / f"{k:05}.jpg").write_bytes(data)
        nxt = frames[k + 1][1] if k + 1 < len(frames) else ts + 0.5
        lines += [f"file '{k:05}.jpg'", f"duration {max(nxt - ts, 0.001):.4f}"]
    lines.append(f"file '{len(frames) - 1:05}.jpg'")
    (tmp / "list.txt").write_text("\n".join(lines))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"),
                    "-ss", str(cut), "-vf", "scale=1080:1920:flags=lanczos,fps=30", "-c:v", "libx264",
                    "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", str(OUT / name)], check=True)
    shutil.rmtree(tmp, ignore_errors=True)


def advance_to(page, cid, pause=1700, act=None):
    """Tap through the story until card `cid`, stopping on each card a moment."""
    for _ in range(40):
        cur = page.get_attribute(".card.active", "data-id")
        if cur == cid:
            return
        page.wait_for_timeout(pause)
        if act and cur in act:
            act[cur](page)
        page.keyboard.press("ArrowRight")


def record(fn, name):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport=VIEW, device_scale_factor=3, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        frames = []

        def on_frame(ev):
            frames.append((base64.b64decode(ev["data"]), ev["metadata"]["timestamp"]))
            cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})

        cdp.on("Page.screencastFrame", on_frame)
        cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": 1170, "maxHeight": 2079})
        fn(page, ctx)
        page.wait_for_timeout(800)
        cdp.send("Page.stopScreencast")
        b.close()
    to_mp4(frames, name)


def walkthrough(page, ctx):
    page.goto(BASE)
    page.wait_for_timeout(2500)
    page.click('[data-mode="roast"]')
    page.wait_for_timeout(700)
    page.click("#sample")
    page.wait_for_selector(".card.active", timeout=15000)

    def stop_reel(pg):
        pg.click(".card.active .reel-stop", force=True)
        pg.wait_for_timeout(2200)

    def tap(text):
        def go(pg):
            b = pg.locator(".card.active button", has_text=text).first
            if b.count():
                b.click(force=True)
                pg.wait_for_timeout(2600)
        return go

    def pick_first(sel):
        def go(pg):
            b = pg.locator(f".card.active {sel}").first
            if b.count():
                b.click(force=True)
                pg.wait_for_timeout(2600)
        return go

    # Play a few games on the way, the rest just tap through.
    advance_to(page, "persona", act={
        "intro": tap("Lock it in"),
        "clock": tap("Lock it in"),
        "versus": pick_first(".vs button"),
        "streak": tap("days"),
    })
    page.wait_for_timeout(1200)
    stop_reel(page)
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(2500)
    page.click(".card.active [data-look=post]")
    page.wait_for_timeout(1800)
    page.click(".card.active [data-look=story]")
    page.wait_for_timeout(1500)
    page.click(".card.active .share-frame")
    page.wait_for_timeout(3000)


def airplane(page, ctx):
    page.goto(BASE)
    page.wait_for_timeout(2500)  # the badge: "Don't trust us? Turn on airplane mode"
    ctx.set_offline(True)
    page.wait_for_timeout(2500)  # it flips: "You're offline..."
    page.set_input_files("#file", str(FIXTURE))
    page.wait_for_selector(".card.active", timeout=15000)
    page.wait_for_timeout(3500)
    for _ in range(3):
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(1800)


record(walkthrough, "walkthrough.mp4")
record(airplane, "airplane.mp4")
print("wrote", OUT / "walkthrough.mp4", "and", OUT / "airplane.mp4")
