# -*- coding: utf-8 -*-
"""
Build the per-member assignment sheet.

Reads the same WBS tree used by build_schedule.py, so dates / hours / WBS codes
are guaranteed to match the official schedule. Outputs:
  1. a new sheet "Member Assignments" inside the schedule workbook
  2. deliverables/WIX2002_Member_Assignments.md
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import build_schedule as bs  # noqa: E402  (regenerates the schedule workbook as a side effect)

from openpyxl import load_workbook  # noqa: E402
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side  # noqa: E402
from openpyxl.utils import get_column_letter  # noqa: E402

ROOT = os.path.dirname(HERE)
XLSX = os.path.join(ROOT, "deliverables", "WIX2002_Project_Schedule_v1.xlsx")
MD = os.path.join(ROOT, "deliverables", "WIX2002_Member_Assignments.md")

PHASES = {"1.1": "Defining", "1.2": "Planning", "1.3": "Executing", "1.4": "Closing"}

ONE_LINER = {
    "A": "\u5bf9\u8fdb\u5ea6\u548c\u4ea4\u4ed8\u8d1f\u8d23\uff1a\u6392\u671f\u3001\u91cc\u7a0b\u7891\u3001\u98ce\u9669\u3001\u548c\u8001\u5e08\u6c9f\u901a\u3001\u50ac\u6bcf\u4e2a\u4eba\u4ea4\u4e1c\u897f\u3002",
    "B": "\u5bf9\u9700\u6c42\u8d1f\u8d23\uff1a\u628a\u95ee\u5377\u548c\u8bbf\u8c08\u53d8\u6210\u4e00\u4efd\u53ef\u5f00\u53d1\u7684\u529f\u80fd\u6e05\u5355\u548c\u4f18\u5148\u7ea7\u3002",
    "C": "\u5bf9\u4f53\u9a8c\u8d1f\u8d23\uff1a\u7ebf\u6846\u56fe \u2192 \u9ad8\u4fdd\u771f\u8bbe\u8ba1 \u2192 \u53ef\u7528\u6027\u6d4b\u8bd5\u811a\u672c\u3002",
    "D": "\u524d\u7aef\u5f00\u53d1\uff08\u4e3b\uff09\uff1a\u5217\u8868\u3001\u8be6\u60c5\u3001\u641c\u7d22\u7b5b\u9009\u3001\u6d88\u606f\u754c\u9762\u3002",
    "E": "\u524d\u7aef\u5f00\u53d1\uff08\u526f\uff09\uff1a\u6ce8\u518c\u767b\u5f55\u3001\u4e2a\u4eba\u4e2d\u5fc3\u3001\u7269\u54c1\u72b6\u6001\u6d41\u8f6c\u3001\u79fb\u52a8\u7aef\u9002\u914d\u3002",
    "F": "\u540e\u7aef\u5f00\u53d1\uff1a\u6570\u636e\u6a21\u578b\u3001API\u3001\u90ae\u7bb1\u9a8c\u8bc1\u3001\u90e8\u7f72\u4e0a\u7ebf\u3002",
    "G": "\u6d4b\u8bd5\u8d1f\u8d23\uff1a\u6d4b\u8bd5\u8ba1\u5212\u3001UAT\u3001\u7f3a\u9677\u8ddf\u8e2a\u3001\u7ec4\u7ec7\u53ef\u7528\u6027\u8bc4\u4f30\u5e76\u6253\u5206\u3002",
    "H": "\u6570\u636e\u8d1f\u8d23\uff1a\u95ee\u5377\u8bbe\u8ba1\u3001\u6570\u636e\u5206\u6790\u3001\u53ef\u7528\u6027\u5206\u6570\u7edf\u8ba1\u3001\u53ef\u6301\u7eed\u5f71\u54cd\u6d4b\u7b97\u3002",
    "I": "\u63a8\u5e7f\u8d1f\u8d23\uff1a\u62c9\u4eba\u3001\u793e\u7fa4\u6295\u653e\u3001\u7ebf\u4e0b\u6d3b\u52a8\u3001\u62db\u52df \u2265 10 \u4f4d\u8bc4\u4f30\u53c2\u4e0e\u8005\u3002",
    "J": "\u8bb0\u5f55\u8d1f\u8d23\uff1a\u5168\u7a0b\u62cd\u6444\u3001\u4f1a\u8bae\u7eaa\u8981\u3001\u526a\u8f91\u548c\u5b57\u5e55\u3002",
}

MAIN_OUTPUT = {
    "A": "WBS + Gantt + \u770b\u677f + \u98ce\u9669\u767b\u8bb0\u518c",
    "B": "\u9700\u6c42\u6e05\u5355 + product backlog",
    "C": "\u7ebf\u6846\u56fe + \u9ad8\u4fdd\u771f\u8bbe\u8ba1",
    "D": "\u5217\u8868 / \u641c\u7d22 / \u6d88\u606f\u754c\u9762",
    "E": "\u6ce8\u518c\u767b\u5f55 / \u4e2a\u4eba\u4e2d\u5fc3 / \u72b6\u6001\u6d41\u8f6c",
    "F": "API + \u90e8\u7f72\u4e0a\u7ebf",
    "G": "\u6d4b\u8bd5\u8ba1\u5212 + \u53ef\u7528\u6027\u8bc4\u4f30\u62a5\u544a",
    "H": "\u95ee\u5377\u5206\u6790 + \u5f71\u54cd\u6d4b\u7b97",
    "I": "\u2265 10 \u4f4d\u8bc4\u4f30\u53c2\u4e0e\u8005 + \u63a8\u5e7f\u7d20\u6750",
    "J": "\u89c6\u9891\u7d20\u6750\u5e93 + \u6210\u7247",
}

# deliverable ownership (letters of the members who actually produce it)
DELIV_OWNER = {
    "D1": ("A, C, D, E, F", "\u7f51\u9875\u5e94\u7528"),
    "D2": ("B, H, G", "\u95ee\u5377 + \u53ef\u7528\u6027\u8bc4\u4f30\u5305"),
    "D3": ("A, J", "PM \u4ea4\u4ed8\u7269"),
    "D4": ("I, J", "\u63a8\u5e7f\u5957\u88c5"),
    "D5": ("H", "\u5f71\u54cd\u6d4b\u7b97\u62a5\u544a"),
    "D6": ("A, J", "\u6700\u7ec8\u62a5\u544a"),
    "D7": ("J", "\u89c6\u9891\u6210\u7247"),
}

DELIVERABLE_DUE = {
    "D1": "Week 10 \u2014 18 Dec",
    "D2": "Week 4 (survey) \u2192 Week 11 (usability)",
    "D3": "ongoing \u2192 Week 14",
    "D4": "Week 11",
    "D5": "Week 12 \u2014 30 Dec",
    "D6": "Week 14",
    "D7": "Week 14",
}

MS_KEYWORD = {
    "A": ["Project Lead"],
    "B": ["Product Owner"],
    "C": ["UI/UX"],
    "D": ["Frontend"],
    "E": ["Frontend"],
    "F": ["Backend"],
    "G": ["QA"],
    "H": ["Impact"],
    "I": ["Marketing"],
    "J": ["Media"],
}


# ---------------------------------------------------------------- data -----
def iter_leaves(node, acc):
    kids = node.get("children") or []
    if not kids:
        acc.append(node)
    else:
        for c in kids:
            iter_leaves(c, acc)
    return acc


ALL_LEAVES = []
for _n in bs.TREE:
    iter_leaves(_n, ALL_LEAVES)

TASKS = [l for l in ALL_LEAVES
         if l.get("hrs") and sum(l["hrs"].values()) > 0 and not l.get("ms")]
MS = [l for l in ALL_LEAVES if l.get("ms")]


def fmt(d):
    return "%d %s" % (d.day, bs.MONTH_ABBR[d.month])


def week_span(t):
    a, b = bs.week_of(t["start"]), bs.week_of(t["end"])
    return "W%d" % a if a == b else "W%d\u2013W%d" % (a, b)


def phase_of(wbs):
    return PHASES.get(wbs[:3], "")


def clean(s):
    return s.replace("|", "/")


lead_of = {}
for t in TASKS:
    lead_of[id(t)] = max(bs.MEMBERS, key=lambda m: t["hrs"].get(m, 0.0))


def tasks_for(m):
    rows = [(t, t["hrs"][m]) for t in TASKS if t["hrs"].get(m, 0.0) > 0]
    rows.sort(key=lambda r: (r[0]["start"], r[0]["wbs"]))
    return rows


def milestones_for(m):
    kw = MS_KEYWORD[m]
    out = []
    for mid, title, day, _phase, owner in bs.MILESTONES:
        if "All" in owner:
            continue
        if any(k in owner for k in kw):
            out.append((mid, title, day, owner))
    return out


ALL_MS = [mid for mid, _t, _d, _p, owner in bs.MILESTONES if "All" in owner]


def fmt_h(v):
    if abs(v - round(v)) < 0.05:
        return "%d" % round(v)
    return "%.1f" % v


def half_split(m):
    a = b = 0.0
    for t, h in tasks_for(m):
        if bs.week_of(t["start"]) <= 6:
            a += h
        else:
            b += h
    return a, b


TOTALS = {m: sum(t["hrs"][m] for t in TASKS) for m in bs.MEMBERS}


def phase_totals(m):
    d = {}
    for t, h in tasks_for(m):
        p = phase_of(t["wbs"])
        d[p] = d.get(p, 0.0) + h
    return d


def busiest_phase(m):
    d = phase_totals(m)
    return max(d, key=d.get) if d else ""


# ------------------------------------------------------------- markdown -----
L = []
A = L.append

A("# CampusLoop \u2014 Member Assignment Sheet")
A("")
A("> **WIX2002 Project Management** \u00b7 generated from `WIX2002_Project_Schedule_v1.xlsx`")
A("> Week 1 = Mon 12 Oct 2026 \u00b7 hard deadline **Fri 1 Jan 2027** \u00b7 today = Week 2")
A("")
A("**How to use this sheet**")
A("")
A("1. Find your column letter (A\u2013J) in the table below and get the role from your "
  "Project Lead.")
A("2. Read **your own section** \u2014 that is your complete task list with dates and hours.")
A("3. Every task has exactly **one lead** (the person with the most hours on it). "
  "The lead is accountable; everyone else listed just contributes.")
A("4. Log the **actual hours** you spend each week in the same column of the Excel "
  "schedule. This is required for the final report.")
A("5. Anything you cannot finish must be raised at the weekly review \u2014 do not silently drop it.")
A("")
A("---")
A("")
A("## 1. At a glance")
A("")
A("| Col | Role | Est. hours | Hours W1\u2013W6 / W7\u2013W14 | Main output | Milestones you own |")
A("|---|---|---|---|---|---|")
for m in bs.MEMBERS:
    ms = milestones_for(m)
    ms_s = ", ".join(x[0] for x in ms) or "\u2014"
    p, q = half_split(m)
    A("| **%s** | %s | %.1f | %s / %s | %s | %s |"
      % (m, bs.ROLES[m], TOTALS[m], fmt_h(p), fmt_h(q), MAIN_OUTPUT[m], ms_s))
A("")
A("**Total estimated effort: %.0f person-hours \u00b7 %.1f h per member on average.**"
  % (sum(TOTALS.values()), sum(TOTALS.values()) / len(bs.MEMBERS)))
A("")
A("**All-hands milestones** (every member must be available and contribute): %s"
  % ", ".join(ALL_MS))
A("")
A("> The W1\u2013W6 / W7\u2013W14 split is based on each task's **start week**, so it shows "
  "*when you get busy*. If your numbers are heavily right-shifted (like the developers), "
  "plan your other commitments around November\u2013December now.")
A("")
A("---")
A("")
A("## 2. Who does what")
A("")
A("### \u26a0\ufe0f The three objective deadlines nobody can miss")
A("")
A("| Objective | Deadline | What must be true | Owned by |")
A("|---|---|---|---|")
A("| **O1** | **7 Nov 2026** | \u2265 50 survey responses collected and analysed; key features ranked | **H**, with **B** and **I** |")
A("| **O2** | **Week 10 (18 Dec)** | Web application released and working | **F** + **D** + **E** |")
A("| **O3** | **22 Dec 2026** | \u2265 10 potential users evaluated, average score \u2265 7/10 | **G**, with **H** and **I** |")
A("")
A("---")
A("")

for m in bs.MEMBERS:
    rows = tasks_for(m)
    A("### %s \u2014 %s  \u00b7  %.1f h" % (m, bs.ROLES[m], TOTALS[m]))
    A("")
    A("> %s" % ONE_LINER[m])
    A("")
    A("**Main output:** %s" % MAIN_OUTPUT[m])
    A("")
    A("| WBS | Task | Start | End | Weeks | Hours | Lead |")
    A("|---|---|---|---|---|---|---|")
    for t, h in rows:
        lead = "\u2713" if lead_of[id(t)] == m else ""
        A("| `%s` | %s | %s | %s | %s | %s | %s |"
          % (t["wbs"], clean(t["title"]), fmt(t["start"]), fmt(t["end"]),
             week_span(t), fmt_h(h), lead))
    A("| | **Total** | | | | **%.1f** | |" % TOTALS[m])
    A("")
    ms = milestones_for(m)
    if ms:
        A("**Milestones you personally own:**")
        A("")
        for mid, title, day, owner in ms:
            A("- **%s** \u2014 %s (%s)" % (mid, title, fmt(day)))
        A("")
    A("*\u2713 in the Lead column = you are the accountable person for that task.*")
    A("")
    A("---")
    A("")

A("## 3. Start here: Week 2 (19\u201325 Oct) and Week 3\u20134")
A("")
A("Everything below is the work that starts in the **next three weeks** only. "
  "If you do nothing else, do this.")
A("")
A("| Col | Role | Starts this week (W2) | Starts W3\u2013W4 |")
A("|---|---|---|---|")
for m in bs.MEMBERS:
    w2, w34 = [], []
    for t, h in tasks_for(m):
        w = bs.week_of(t["start"])
        line = "%s %s (%sh)" % (t["wbs"], clean(t["title"]), fmt_h(h))
        if w == 2:
            w2.append(line)
        elif w in (3, 4):
            w34.append(line)
    A("| **%s** | %s | %s | %s |"
      % (m, bs.ROLES[m],
         "<br>".join(w2) or "\u2014",
         "<br>".join(w34) or "\u2014"))
A("")
A("---")
A("")
A("## 4. Deliverable ownership")
A("")
A("| ID | Deliverable | Produced by | Due |")
A("|---|---|---|---|")
for did in ["D1", "D2", "D3", "D4", "D5", "D6", "D7"]:
    who, name = DELIV_OWNER[did]
    A("| **%s** | %s | %s | %s |" % (did, name, who, DELIVERABLE_DUE[did]))
A("")
A("---")
A("")
A("## 5. Working agreements")
A("")
A("- **Weekly review:** same day every week, 30 minutes, everyone attends "
  "(also the main source of video footage \u2014 **film it**).")
A("- **One accountable person per task.** Shared ownership means nobody owns it.")
A("- **Update the Kanban board before the weekly review**, not during it.")
A("- **Raise a blocker the day it appears**, not at the next meeting.")
A("- **Record actual hours weekly.** Reconstructing them in January is both "
  "inaccurate and obvious.")
A("- **Any scope change needs the Project Lead + Product Owner to agree**, and it "
  "gets written down. No silent additions.")
A("- **Video:** at least 2\u20133 clips every week, everyone appears on camera at some "
  "point. The rubric penalises footage concentrated at the end of term.")
A("")
A("---")
A("")
A("*Generated by `scripts/build_member_assignments.py` \u2014 do not edit by hand; "
  "edit the WBS and regenerate.*")

md = "\n".join(L) + "\n"
with open(MD, "w", encoding="utf-8", newline="\n") as f:
    f.write(md)


# --------------------------------------------------------------- excel -----
THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
HEAD_FILL = PatternFill("solid", fgColor="1F4E79")
HEAD_FONT = Font(bold=True, color="FFFFFF", size=10)
GRP_FILL = PatternFill("solid", fgColor="DDEBF7")
TOT_FILL = PatternFill("solid", fgColor="F2F2F2")

wb = load_workbook(XLSX)
if "Member Assignments" in wb.sheetnames:
    del wb["Member Assignments"]
ws = wb.create_sheet("Member Assignments")

ws["A1"] = "Member Assignments \u2014 who does what, when"
ws["A1"].font = Font(bold=True, size=14, color="1F4E79")
ws["A2"] = ("Generated from the WBS. One row per (member, task). 'Lead' marks the one "
            "person accountable for that task.")
ws["A2"].font = Font(italic=True, size=9, color="595959")

HEAD = ["Col", "Role", "WBS", "Task", "Start", "End", "Week(s)", "Est. hrs", "Lead"]
HROW = 4
for i, h in enumerate(HEAD, start=1):
    c = ws.cell(row=HROW, column=i, value=h)
    c.font = HEAD_FONT
    c.fill = HEAD_FILL
    c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    c.border = BORDER

r = HROW + 1
for m in bs.MEMBERS:
    ws.cell(row=r, column=1, value="%s  \u2014  %s" % (m, bs.ROLES[m]))
    ws.cell(row=r, column=8, value=TOTALS[m])
    ws.cell(row=r, column=9, value="TOTAL")
    for c in range(1, 10):
        cell = ws.cell(row=r, column=c)
        cell.fill = GRP_FILL
        cell.font = Font(bold=True, size=10)
        cell.border = BORDER
        if c == 8:
            cell.number_format = "0.0"
            cell.alignment = Alignment(horizontal="right")
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=7)
    r += 1

    for t, h in tasks_for(m):
        ws.cell(row=r, column=3, value=t["wbs"])
        ws.cell(row=r, column=4, value=t["title"])
        ws.cell(row=r, column=5, value=t["start"]).number_format = "dd mmm"
        ws.cell(row=r, column=6, value=t["end"]).number_format = "dd mmm"
        ws.cell(row=r, column=7, value=week_span(t))
        ws.cell(row=r, column=8, value=h).number_format = "0"
        ws.cell(row=r, column=9, value="YES" if lead_of[id(t)] == m else "")
        for c in range(1, 10):
            cell = ws.cell(row=r, column=c)
            cell.border = BORDER
            if c in (5, 6, 7):
                cell.alignment = Alignment(horizontal="center")
            if c == 8:
                cell.alignment = Alignment(horizontal="right")
            if c == 9 and cell.value:
                cell.font = Font(bold=True, color="C00000")
        r += 1

tot = r
ws.cell(row=tot, column=3, value="TOTAL")
ws.cell(row=tot, column=8, value=sum(TOTALS.values()))
for c in range(1, 10):
    cell = ws.cell(row=tot, column=c)
    cell.fill = TOT_FILL
    cell.font = Font(bold=True)
    cell.border = BORDER
ws.cell(row=tot, column=8).number_format = "0.0"

widths = [16, 24, 9, 62, 9, 9, 10, 9, 7]
for i, w in enumerate(widths, start=1):
    ws.column_dimensions[get_column_letter(i)].width = w
ws.freeze_panes = "A5"

wb.save(XLSX)

print("Markdown written:", MD)
print("Sheet 'Member Assignments' written into:", XLSX)
print("Members:", len(bs.MEMBERS), "| task rows:", len(TASKS), "| total hours:", sum(TOTALS.values()))
for m in bs.MEMBERS:
    print("  %s %-28s %6.1f h" % (m, bs.ROLES[m], TOTALS[m]))
