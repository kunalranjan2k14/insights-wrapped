"""Make fake WhatsApp exports in the formats phones produce. No real chats.

Writes to the folder given (default test/fixtures):
  android-group.txt     Android, 12-hour, day first, " - " separator
  iphone-chat.zip       iPhone: _chat.txt inside a zip, [d/m/yy, h:mm:ss AM], invisible marks
  with-media.zip        "Include media" export: chat + 120 MB of photos (stored, not compressed)
  bomb.zip              a 400 MB chat text compressed to under 1 MB (must be refused, not crash)
  not-a-chat.txt        any other text file
Prints the expected message counts as JSON.
"""
import json
import os
import random
import sys
import zipfile
from datetime import datetime, timedelta
from pathlib import Path

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "test/fixtures")
OUT.mkdir(parents=True, exist_ok=True)
random.seed(11)

PEOPLE = {
    "Papa": (["Good morning 🌞🙏", "Good morning all", "<Media omitted>", "Very nice 👍"], (5, 9), 2.0),
    "Neha Sharma": (["Haha 😂😂", "On my way!", "Who is coming Sunday?", "Love this 😍"], (10, 23), 2.5),
    "Rohan": (["<Media omitted>", "lol", "hahahaha", "This message was deleted"], (22, 26), 2.0),
    "Mummy": (["<Media omitted>", "Khana kha liya?", "Call me"], (8, 21), 1.2),
}


def gen(days=90, start=datetime(2026, 9, 1)):
    msgs = []
    for d in range(days):
        day = start + timedelta(days=d)
        for who, (lines, (h0, h1), per) in PEOPLE.items():
            k = per * random.uniform(0.5, 1.5)
            while k > 0:
                if k < 1 and random.random() > k:
                    break
                k -= 1
                hour = random.randint(h0, h1 - 1)
                t = day + timedelta(hours=hour, minutes=random.randint(0, 59))
                msgs.append((t, who, random.choice(lines)))
    msgs.sort()
    return msgs


msgs = gen()


def android_line(t, who, text):
    h = t.strftime("%I").lstrip("0") or "12"
    return f"{t.strftime('%d/%m/%Y')}, {h}:{t.strftime('%M')} {t.strftime('%p').lower()} - {who}: {text}"


with open(OUT / "android-group.txt", "w", encoding="utf-8") as f:
    f.write("01/09/2026, 9:00 am - Messages and calls are end-to-end encrypted. Only people in this chat can read or listen to them.\n")
    f.write("01/09/2026, 9:00 am - Papa created group \"Sharma Family\"\n")
    for i, (t, who, text) in enumerate(msgs):
        if i == 10:
            text = "First line of a long message\nand a second line\nand a third"
        f.write(android_line(t, who, text) + "\n")


def ios_text(text):
    mapping = {
        "<Media omitted>": "\u200eimage omitted",
        "This message was deleted": "\u200eThis message was deleted.",
    }
    return mapping.get(text, text)


def ios_line(t, who, text):
    h = t.strftime("%I").lstrip("0") or "12"
    return f"\u200e[{t.day}/{t.month}/{t.strftime('%y')}, {h}:{t.strftime('%M:%S')}\u202f{t.strftime('%p')}] {who}: {ios_text(text)}"


chat_ios = "\n".join(ios_line(t, w, x) for t, w, x in msgs) + "\n"
with zipfile.ZipFile(OUT / "iphone-chat.zip", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("_chat.txt", chat_ios)

with zipfile.ZipFile(OUT / "with-media.zip", "w", zipfile.ZIP_STORED) as z:
    for i in range(6):
        z.writestr(f"0000{i}-PHOTO-2026-09-0{i + 1}.jpg", os.urandom(20 * 1024 * 1024))
    z.writestr("_chat.txt", chat_ios, compress_type=zipfile.ZIP_DEFLATED)

with zipfile.ZipFile(OUT / "bomb.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    with z.open("_chat.txt", "w", force_zip64=True) as f:
        block = b"a" * (1024 * 1024)
        for _ in range(400):
            f.write(block)

(OUT / "not-a-chat.txt").write_text("Shopping list\nmilk\neggs\nbread\n", encoding="utf-8")

print(json.dumps({"messages": len(msgs), "people": len(PEOPLE)}))
