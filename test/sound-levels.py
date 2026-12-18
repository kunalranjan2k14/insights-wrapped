"""Measure every UI sound's loudness against its tier's target.

    python test/sound-levels.py            # report
    python test/sound-levels.py --fix      # also rewrite LEVELS in src/core/fx.js

Renders each sound offline in Chromium (nothing plays), so it runs anywhere.
Serves the repo on 127.0.0.1 for the duration and stops the server after.
"""
import http.server, json, re, socketserver, sys, threading
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
FX = ROOT / "src/core/fx.js"


def measure():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = partial(Quiet, directory=str(ROOT))
    with socketserver.TCPServer(("127.0.0.1", 0), handler) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        with sync_playwright() as p:
            b = p.chromium.launch()
            g = b.new_page()
            g.goto(f"http://127.0.0.1:{srv.server_address[1]}/test/sound-levels.html")
            for _ in range(300):
                if g.evaluate("!!window.__levels"):
                    break
                g.wait_for_timeout(100)
            levels = g.evaluate("window.__levels")
            b.close()
        srv.shutdown()
    return levels


def tiers():
    src = FX.read_text()
    out = {}
    for tier in ("background", "feedback", "moment"):
        block = re.search(tier + r":\s*\[([^\]]*)\]", src).group(1)
        for k in re.findall(r"'(\w+)'", block):
            out[k] = tier
    target = {k: float(v) for k, v in re.findall(r"(\w+): (-\d+)", re.search(r"TARGET_DB = \{([^}]*)\}", src).group(1))}
    current = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"LEVELS = \{([^}]*)\}", src).group(1))}
    return out, target, current


if __name__ == "__main__":
    levels = measure()
    tier, target, current = tiers()
    worst, fixed = 0, {}
    for x in levels:
        t = tier.get(x["kind"])
        if not t:
            print(f"{x['kind']:10s} has no tier"); worst = 99; continue
        off = x["db"] - target[t]
        worst = max(worst, abs(off))
        gain = current.get(x["kind"], 1) * 10 ** (-off / 20)
        fixed[x["kind"]] = round(min(6, max(0.2, gain)), 2)
        print(f"{x['kind']:10s} {t:10s} {x['db']:6.1f} dB  target {target[t]:5.0f}  off {off:+5.1f}  peak {x['peak']}")
    print(f"worst: {worst:.1f} dB")
    if "--fix" in sys.argv:
        body = ", ".join(f"{k}: {v}" for k, v in sorted(fixed.items()))
        FX.write_text(re.sub(r"export const LEVELS = \{[^}]*\};", f"export const LEVELS = {{ {body} }};", FX.read_text()))
        print("LEVELS updated")
    # Sounds made from random noise (shutter, scratch) vary about 2 dB run to run.
    sys.exit(0 if worst <= 2.5 else 1)
