"""Make fake statements in several layouts, to test the parser. No real data.

Layouts are approximations of common Indian formats, not copies of any bank's file.
"""
import csv
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.lib import pdfencrypt

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "test/fixtures")
OUT.mkdir(parents=True, exist_ok=True)
random.seed(7)

MERCHANTS = [
    ("SWIGGY", "swiggy@ybl", 380, 0.35, (19, 24)),
    ("ZOMATO LTD", "zomato@hdfcbank", 420, 0.2, (20, 25)),
    ("RAGHU TEA STALL", "q781234@ybl", 15, 0.9, (8, 19)),
    ("BLINKIT", "blinkit.payu@hdfcbank", 300, 0.25, (9, 23)),
    ("RAPIDO", "rapido@axisbank", 95, 0.3, (8, 21)),
    ("SRI SAI DARSHINI", "q99812@ybl", 90, 0.3, (8, 14)),
    ("THIRD WAVE COFFEE", "twc@icici", 290, 0.1, (9, 19)),
]


def make_txns(days=120, start=datetime(2026, 8, 1)):
    bal = 42000.0
    rows = []
    for d in range(days):
        day = start + timedelta(days=d)
        if day.day == 1:
            bal += 85000
            rows.append((day.replace(hour=9, minute=12), "credit", 85000.0, "NEFT CR-ACME TECH PVT LTD-SALARY", None, bal))
        for name, vpa, amt, p, (h0, h1) in MERCHANTS:
            if random.random() < p:
                a = float(max(5, round(amt + random.uniform(-0.4, 0.4) * amt)))
                hour = random.randint(h0, h1 - 1) % 24
                t = day.replace(hour=hour, minute=random.randint(0, 59))
                bal -= a
                rows.append((t, "debit", a, name, vpa, bal))
    rows.sort(key=lambda r: r[0])
    # recompute balances in time order
    bal = 42000.0
    out = []
    for t, typ, a, name, vpa, _ in rows:
        bal = bal + a if typ == "credit" else bal - a
        out.append((t, typ, a, name, vpa, round(bal, 2)))
    return out


def ref():
    return str(random.randint(10**11, 10**12 - 1))


def inr(x):
    # 1,23,456.78
    s = f"{x:.2f}"
    whole, frac = s.split(".")
    if len(whole) > 3:
        head, tail = whole[:-3], whole[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        whole = ",".join(parts + [tail])
    return f"{whole}.{frac}"


txns = make_txns()

# 1) Bank CSV: separate withdrawal/deposit columns, dd/mm/yy, a few preamble lines
with open(OUT / "bank-a.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Statement of account"])
    w.writerow(["Account No", "XXXXXXXX1234"])
    w.writerow([])
    w.writerow(["Date", "Narration", "Chq./Ref.No.", "Value Dt", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"])
    for t, typ, a, name, vpa, bal in txns:
        r = ref()
        narr = f"UPI-{name}-{vpa}-YESB0YBLUPI-{r}-PAYMENT" if vpa else name
        w.writerow([t.strftime("%d/%m/%y"), narr, r, t.strftime("%d/%m/%y"),
                    inr(a) if typ == "debit" else "", inr(a) if typ == "credit" else "", inr(bal)])

# 2) Excel: single amount column + Dr/Cr type, real Excel dates with times
wb = Workbook()
ws = wb.active
ws.append(["Transaction Date", "Description", "Amount", "Dr / Cr", "Balance"])
for t, typ, a, name, vpa, bal in txns:
    narr = f"UPI/{ref()}/{name}/{vpa}" if vpa else name
    ws.append([t, narr, a, "DR" if typ == "debit" else "CR", bal])
    ws.cell(row=ws.max_row, column=1).number_format = "dd-mm-yyyy hh:mm"
wb.save(OUT / "bank-b.xlsx")

# 3) Bank PDF: table with balance, wrapped narrations, newest first
def bank_pdf(path):
    c = canvas.Canvas(str(path), pagesize=A4)
    W, H = A4
    cols = [12, 36, 60, 140, 162, 184]
    heads = ["Txn Date", "Value Date", "Description", "Debit", "Credit", "Balance"]

    def header(y):
        c.setFont("Helvetica-Bold", 8)
        c.drawString(12 * mm, H - 14 * mm, "STATEMENT OF ACCOUNT  -  Account Number XXXXXXX1234")
        for x, h in zip(cols, heads):
            c.drawString(x * mm, y, h)
        c.setFont("Helvetica", 7.5)

    y = H - 24 * mm
    header(y)
    y -= 6 * mm
    for t, typ, a, name, vpa, bal in reversed(txns):
        if y < 20 * mm:
            c.showPage()
            y = H - 24 * mm
            header(y)
            y -= 6 * mm
        d = t.strftime("%d %b %Y")
        desc = f"TO TRANSFER-UPI/DR/{ref()}/{name}/YESB/{vpa}/UPI" if typ == "debit" else f"BY TRANSFER-{name}"
        c.drawString(cols[0] * mm, y, d)
        c.drawString(cols[1] * mm, y, d)
        cut = desc.rfind("/", 0, 44) + 1 if len(desc) > 44 else len(desc)
        c.drawString(cols[2] * mm, y, desc[:cut])
        if typ == "debit":
            c.drawRightString((cols[3] + 18) * mm, y, inr(a))
        else:
            c.drawRightString((cols[4] + 18) * mm, y, inr(a))
        c.drawRightString((cols[5] + 22) * mm, y, inr(bal))
        if cut < len(desc):
            y -= 3.6 * mm
            c.drawString(cols[2] * mm, y, desc[cut:cut + 44])
        y -= 5.5 * mm
    c.save()


bank_pdf(OUT / "bank-c.pdf")

# 4) UPI app style PDF, password protected: time on the line below, "Paid to"
def app_pdf(path, password):
    enc = pdfencrypt.StandardEncryption(password, canPrint=1)
    c = canvas.Canvas(str(path), pagesize=A4, encrypt=enc)
    W, H = A4
    y = H - 20 * mm
    c.setFont("Helvetica-Bold", 9)
    c.drawString(14 * mm, y, "Transaction Statement")
    y -= 8 * mm
    for x, h in zip([14, 50, 140, 170], ["Date", "Transaction Details", "Type", "Amount"]):
        c.drawString(x * mm, y, h)
    y -= 7 * mm
    for t, typ, a, name, vpa, bal in txns:
        if y < 20 * mm:
            c.showPage()
            y = H - 20 * mm
        c.setFont("Helvetica", 8)
        c.drawString(14 * mm, y, t.strftime("%b %d, %Y"))
        who = name.title()
        c.drawString(50 * mm, y, ("Paid to " if typ == "debit" else "Received from ") + who)
        c.drawString(140 * mm, y, "DEBIT" if typ == "debit" else "CREDIT")
        c.drawString(170 * mm, y, "INR " + (f"{a:,.0f}" if a == int(a) else f"{a:,.2f}"))
        y -= 4 * mm
        c.setFont("Helvetica", 7)
        c.drawString(14 * mm, y, t.strftime("%I:%M %p").lower())
        c.drawString(50 * mm, y, f"Transaction ID T{ref()}")
        y -= 7 * mm
    c.save()


app_pdf(OUT / "app-d-locked.pdf", "kunal1234")

print(f"{len(txns)} transactions per file; debits={sum(1 for r in txns if r[1]=='debit')}, "
      f"credits={sum(1 for r in txns if r[1]=='credit')}, spent={sum(r[2] for r in txns if r[1]=='debit'):.2f}")
