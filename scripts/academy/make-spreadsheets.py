# Builds the MM Academy spreadsheet templates into content/academy/*/downloads/.
# Usage: python scripts/academy/make-spreadsheets.py content/academy   (needs: pip install openpyxl)
import os, sys
from datetime import date, timedelta
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment

ROOT = sys.argv[1]  # content/academy
PINK = "FF808B"
F = "Arial"
title_font = Font(name=F, size=16, bold=True)
h_font = Font(name=F, size=11, bold=True, color="FFFFFF")
h_fill = PatternFill("solid", fgColor="111111")
body = Font(name=F, size=10)
bold = Font(name=F, size=10, bold=True)
input_font = Font(name=F, size=10, color="0000FF")
input_fill = PatternFill("solid", fgColor="FFFF00")
note = Font(name=F, size=9, italic=True, color="666666")
thin = Side(style="thin", color="DDDDDD")
box = Border(left=thin, right=thin, top=thin, bottom=thin)
wrap = Alignment(wrap_text=True, vertical="top")
GBP = '£#,##0.00;(£#,##0.00);"-"'
PCT = '0.0%;(0.0%);"-"'
NUM = '#,##0;(#,##0);"-"'


def header(ws, row, labels):
    for i, label in enumerate(labels, 1):
        c = ws.cell(row=row, column=i, value=label)
        c.font, c.fill, c.alignment, c.border = h_font, h_fill, Alignment(wrap_text=True, vertical="center"), box


def legend(ws, cell):
    ws[cell] = "How to use: fill in the yellow cells with blue text. Everything else works itself out."
    ws[cell].font = note


def style_all(ws):
    for row in ws.iter_rows():
        for c in row:
            if c.font == Font():
                c.font = body


# ---------------------------------------------------------------- Paid ads
wb = Workbook()
ws = wb.active
ws.title = "Budget calculator"
ws["A1"] = "MM Academy · Paid Ads Budget Calculator"
ws["A1"].font = title_font
legend(ws, "A2")
ws["A4"], ws["A4"].font = "Your numbers", bold
inputs = [
    ("Average profit from one new customer (£)", 150, GBP, "Think about the profit from their first purchase, plus repeat business if they usually come back."),
    ("How many enquiries become customers (%)", 0.33, PCT, "Example: if you win 1 in 3 enquiries, enter 33%."),
    ("Target cost per lead as a share of your maximum (%)", 0.5, PCT, "Aim well below break-even. 50% leaves room for profit."),
    ("Daily ad budget (£)", 10, GBP, "Start with an amount you're comfortable losing while you learn."),
    ("Days the campaign runs", 28, NUM, "Give a campaign at least two to four weeks."),
]
for i, (label, val, fmt, tip) in enumerate(inputs):
    r = 5 + i
    ws.cell(row=r, column=1, value=label).font = body
    c = ws.cell(row=r, column=2, value=val)
    c.font, c.fill, c.number_format, c.border = input_font, input_fill, fmt, box
    c.comment = Comment(tip, "MM Academy")
ws["A11"], ws["A11"].font = "What it means", bold
outputs = [
    ("Most you can pay per lead and break even (£)", "=B5*B6", GBP),
    ("Your target cost per lead (£)", "=B12*B7", GBP),
    ("Total ad spend for the campaign (£)", "=B8*B9", GBP),
    ("Leads you need just to break even", "=IFERROR(B14/B12,0)", '0.0'),
    ("Leads you'd get at your target cost per lead", "=IFERROR(B14/B13,0)", '0.0'),
    ("Customers that would bring in", "=B16*B6", '0.0'),
    ("Profit from those customers (£)", "=B17*B5", GBP),
    ("Profit after ad spend (£)", "=B18-B14", GBP),
]
for i, (label, f, fmt) in enumerate(outputs):
    r = 12 + i
    ws.cell(row=r, column=1, value=label).font = body
    c = ws.cell(row=r, column=2, value=f)
    c.font, c.number_format, c.border = bold if r in (12, 13, 19) else body, fmt, box
ws["A21"] = "Rule of thumb: if your real cost per lead stays under your target for two weeks, increase the budget by about 20% every few days."
ws["A21"].font = note
ws.column_dimensions["A"].width = 58
ws.column_dimensions["B"].width = 16

# Results tracker
t = wb.create_sheet("Results tracker")
t["A1"], t["A1"].font = "Fortnightly results tracker", title_font
t["A2"] = "Fill in one row every two weeks. Row 4 is an example: overwrite it with your own numbers."
t["A2"].font = note
cols = ["Fortnight starting", "Platform", "Spend (£)", "Clicks", "Leads", "Customers", "Cost per lead (£)", "Click to lead rate", "Cost per customer (£)", "One change to try next"]
header(t, 3, cols)
example = [date(2027, 1, 4), "Meta", 140, 210, 9, 3]
for r in range(4, 30):
    for col in range(1, 7):
        c = t.cell(row=r, column=col, value=example[col - 1] if r == 4 else None)
        c.font, c.fill, c.border = input_font, input_fill, box
    t.cell(row=r, column=1).number_format = "dd/mm/yyyy"
    t.cell(row=r, column=3).number_format = GBP
    for col in (4, 5, 6):
        t.cell(row=r, column=col).number_format = NUM
    t.cell(row=r, column=7, value=f'=IF(E{r}>0,C{r}/E{r},"")').number_format = GBP
    t.cell(row=r, column=8, value=f'=IF(D{r}>0,E{r}/D{r},"")').number_format = PCT
    t.cell(row=r, column=9, value=f'=IF(F{r}>0,C{r}/F{r},"")').number_format = GBP
    c = t.cell(row=r, column=10, value="Test a new headline on the best ad" if r == 4 else None)
    c.font, c.fill, c.border = input_font, input_fill, box
    for col in (7, 8, 9):
        t.cell(row=r, column=col).border = box
        t.cell(row=r, column=col).font = body
dv = DataValidation(type="list", formula1='"Meta,Google,Other"', allow_blank=True)
t.add_data_validation(dv)
dv.add("B4:B29")
for col, w in zip("ABCDEFGHIJ", [16, 12, 12, 10, 10, 12, 16, 16, 18, 40]):
    t.column_dimensions[col].width = w
t.freeze_panes = "A4"

# Negative keywords
n = wb.create_sheet("Negative keywords")
n["A1"], n["A1"].font = "Starter negative keywords for Google Ads", title_font
n["A2"] = "Add these as negative keywords from day one, then add more from your search terms report every week."
n["A2"].font = note
header(n, 3, ["Negative keyword", "Why it's here"])
negs = [
    ("jobs", "People looking for work, not your service"), ("job", "As above"), ("vacancy", "As above"),
    ("salary", "As above"), ("career", "As above"), ("apprenticeship", "As above"),
    ("course", "People wanting to learn the trade"), ("training", "As above"), ("qualification", "As above"),
    ("free", "People not looking to pay"), ("cheap", "Often low-value enquiries; remove if you compete on price"),
    ("diy", "People doing it themselves"), ("how to", "Research searches, not buyers"), ("youtube", "Looking for videos"),
    ("second hand", "Not looking for a new product or service"), ("wikipedia", "Research searches"),
    ("definition", "Research searches"), ("template", "Looking for free downloads"), ("pdf", "Looking for free downloads"),
    ("reddit", "Research and opinions"),
]
for i, (k, why) in enumerate(negs):
    n.cell(row=4 + i, column=1, value=k).font = body
    n.cell(row=4 + i, column=2, value=why).font = body
r = 4 + len(negs)
for i in range(10):
    for col in (1, 2):
        c = n.cell(row=r + i, column=col)
        c.fill, c.font = input_fill, input_font
n.cell(row=r - 1 + 11, column=1, value="Yellow rows: add your own.").font = note
n.column_dimensions["A"].width = 24
n.column_dimensions["B"].width = 60

out = os.path.join(ROOT, "paid-ads-101", "downloads")
os.makedirs(out, exist_ok=True)
wb.calculation.fullCalcOnLoad = True
wb.save(os.path.join(out, "MM-Academy-Paid-Ads-Budget-Calculator.xlsx"))

# ---------------------------------------------------------------- Social calendar
wb = Workbook()
p = wb.active
p.title = "Content pillars"
p["A1"], p["A1"].font = "MM Academy · Content Pillars", title_font
legend(p, "A2")
header(p, 3, ["Pillar", "What it covers for your business", "Idea 1", "Idea 2", "Idea 3", "Idea 4", "Idea 5"])
pillars = [
    ["Teach", "Tips and answers to questions customers ask", "3 things to check before booking", "Our most asked question, answered", "Myth vs fact", "Quick how-to video", "Seasonal checklist"],
    ["Show", "Our work, products and results", "Before and after", "Finished job of the week", "New stock or service", "Product in use", "Time-lapse of a job"],
    ["Behind the scenes", "The people and the process", "Meet the team", "A day in the life", "How we make it", "Our workspace", "Bloopers"],
    ["Prove", "Reviews, stories and milestones", "Review of the week", "Customer story", "Milestone or award", "Client spotlight", "Results in numbers"],
    ["Sell", "Offers and clear calls to action", "Book now: limited slots", "New service launch", "Seasonal offer", "Gift idea", "Last chance reminder"],
]
for i, row in enumerate(pillars):
    for j, v in enumerate(row):
        c = p.cell(row=4 + i, column=j + 1, value=v)
        c.font, c.fill, c.border, c.alignment = input_font, input_fill, box, wrap
p["A10"] = "These are examples. Rewrite the pillars and ideas for your own business; the Calendar tab picks up the pillar names."
p["A10"].font = note
for col, w in zip("ABCDEFG", [20, 36, 24, 24, 24, 24, 24]):
    p.column_dimensions[col].width = w

c = wb.create_sheet("Calendar")
c["A1"], c["A1"].font = "30-day content calendar", title_font
c["A2"] = "Start date (Monday):"
c["A2"].font = bold
c["B2"] = date(2027, 1, 4)
c["B2"].font, c["B2"].fill, c["B2"].number_format = input_font, input_fill, "dd/mm/yyyy"
c["C2"] = "Change this and every date below updates. Row 5 shows the format: overwrite it."
c["C2"].font = note
cols = ["Date", "Day", "Platform", "Pillar", "Format", "Hook (first line)", "Caption notes", "Call to action", "Photo or video ready?", "Status"]
header(c, 4, cols)
offsets = [0, 2, 4, 7, 9, 11, 14, 16, 18, 21, 23, 25]  # Mon / Wed / Fri for four weeks
for i, off in enumerate(offsets):
    r = 5 + i
    c.cell(row=r, column=1, value=f"=$B$2+{off}").number_format = "dd/mm/yyyy"
    c.cell(row=r, column=2, value=f'=TEXT(A{r},"ddd")')
    for col in range(1, 11):
        cell = c.cell(row=r, column=col)
        cell.border, cell.alignment = box, wrap
        if col >= 3:
            cell.font, cell.fill = input_font, input_fill
        else:
            cell.font = body
    if i == 0:
        for col, v in zip(range(3, 11), ["Instagram", "Teach", "Carousel", "3 things to check before you book a wedding venue", "Slide per tip, end with our favourite venue", "Save this for later", "Yes", "Scheduled"]):
            c.cell(row=r, column=col, value=v)
last = 4 + len(offsets)
for formula, rng in [
    ('"Instagram,Facebook,LinkedIn,TikTok,YouTube"', f"C5:C{last}"),
    ("'Content pillars'!$A$4:$A$8", f"D5:D{last}"),
    ('"Photo,Carousel,Reel or short video,Story,Text post,Live"', f"E5:E{last}"),
    ('"Yes,No"', f"I5:I{last}"),
    ('"Idea,Written,Scheduled,Posted"', f"J5:J{last}"),
]:
    dv = DataValidation(type="list", formula1=formula, allow_blank=True)
    c.add_data_validation(dv)
    dv.add(rng)
for col, w in zip("ABCDEFGHIJ", [12, 7, 13, 18, 18, 40, 40, 22, 12, 12]):
    c.column_dimensions[col].width = w
c.freeze_panes = "A5"

m = wb.create_sheet("Monthly review")
m["A1"], m["A1"].font = "Monthly review (30 minutes)", title_font
m["A2"] = "Fill in once a month. Row 4 is an example: overwrite it."
m["A2"].font = note
header(m, 3, ["Month", "Posts published", "Total reach", "Engagements", "Engagement rate", "Enquiries from social", "Best post (what and why)", "One change for next month"])
for r in range(4, 16):
    for col in range(1, 9):
        cell = m.cell(row=r, column=col)
        cell.border, cell.alignment = box, wrap
        if col != 5:
            cell.font, cell.fill = input_font, input_fill
    m.cell(row=r, column=5, value=f'=IF(C{r}>0,D{r}/C{r},"")').number_format = PCT
    m.cell(row=r, column=5).font = body
    for col in (2, 3, 4, 6):
        m.cell(row=r, column=col).number_format = NUM
for col, v in zip(range(1, 9), ["January", 12, 8400, 520, None, 4, "Before and after reel: real result, first second hooked", "More short video, fewer text posts"]):
    if v is not None:
        m.cell(row=4, column=col, value=v)
for col, w in zip("ABCDEFGH", [12, 10, 12, 12, 12, 12, 40, 36]):
    m.column_dimensions[col].width = w

out = os.path.join(ROOT, "social-media-that-works", "downloads")
os.makedirs(out, exist_ok=True)
wb.calculation.fullCalcOnLoad = True
wb.save(os.path.join(out, "MM-Academy-Content-Calendar.xlsx"))
print("saved")
