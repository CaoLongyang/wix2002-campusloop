# -*- coding: utf-8 -*-
"""
Build the WIX2002 Project Schedule (WBS + Gantt) workbook.

Anchor: Week 1 = Monday 12 Oct 2026  ->  Week 12 ends Fri 1 Jan 2027
(consistent with Dr Chiam's note 9 and the dates already entered in the draft template)
"""
from datetime import date, timedelta
import os

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

OUT = r"C:\Users\31944\Documents\默认项目\deliverables\WIX2002_Project_Schedule_v1.xlsx"

# ----------------------------------------------------------------------------
# Team / roles
# ----------------------------------------------------------------------------
MEMBERS = list("ABCDEFGHIJ")
ROLES = {
    "A": "Project Lead",
    "B": "Product Owner / BA",
    "C": "UI/UX Lead",
    "D": "Frontend Dev 1",
    "E": "Frontend Dev 2",
    "F": "Backend Dev",
    "G": "QA / Test Coordinator",
    "H": "Data & Impact Analyst",
    "I": "Marketing & Outreach Lead",
    "J": "Media & Documentation",
}


def H(all=None, **kw):
    d = {m: 0.0 for m in MEMBERS}
    if all is not None:
        for m in MEMBERS:
            d[m] = float(all)
    for k, v in kw.items():
        d[k] = float(v)
    return d


# ----------------------------------------------------------------------------
# Date helpers
# ----------------------------------------------------------------------------
BASE = date(2026, 10, 12)          # Monday of Week 1
CURRENT_WEEK = 1                    # today is 17 Oct 2026


def D(m, d, y=2026):
    return date(y, m, d)


def week_of(dt):
    return (dt - BASE).days // 7 + 1


WEEK_STARTS = [BASE + timedelta(days=7 * i) for i in range(14)]
MONTH_ABBR = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
              "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def week_label(i):
    s = WEEK_STARTS[i]
    e = s + timedelta(days=6)
    if s.month == e.month:
        rng = "%d\u2013%d %s" % (s.day, e.day, MONTH_ABBR[s.month])
    else:
        rng = "%d %s\u2013%d %s" % (s.day, MONTH_ABBR[s.month], e.day, MONTH_ABBR[e.month])
    return "W%d\n%s" % (i + 1, rng)


# ----------------------------------------------------------------------------
# WBS tree
# ----------------------------------------------------------------------------
def T(wbs, title, start, end, hrs=None, ms=None, children=None):
    return dict(wbs=wbs, title=title, start=start, end=end,
                hrs=hrs, ms=ms, children=children)


TREE = [
    # ======================= 1.1 DEFINING ================================
    T("1.1", "DEFINING", D(10, 12), D(10, 25), children=[
        T("1.1.1", "Kick-off meeting & team charter", D(10, 15), D(10, 16),
          H(all=2)),
        T("1.1.2", "Project selection: title, problem statement, objectives & deliverables",
          D(10, 15), D(10, 20), H(all=2)),
        T("1.1.3", "Team summary & role assignment", D(10, 16), D(10, 21),
          H(A=3, B=2, J=1)),
        T("1.1.4", "Identify & invite sponsor / collaborator / stakeholders",
          D(10, 16), D(10, 23), H(A=4, B=2, I=4)),
        T("1.1.5", "Prepare formal collaboration letter", D(10, 19), D(10, 23),
          H(A=3, B=2, J=2)),
        T("1.1.6", "[M1] Project charter & team formation approved",
          D(10, 23), D(10, 23), ms="M1"),
    ]),

    # ======================= 1.2 PLANNING ================================
    T("1.2", "PLANNING", D(10, 19), D(11, 9), children=[
        T("1.2.1", "Draft scope: technical requirements, limits & exclusions",
          D(10, 19), D(10, 25), H(A=2, B=4, D=3, F=3)),
        T("1.2.2", "Identify stakeholders, roles & responsibilities",
          D(10, 19), D(10, 24), H(A=2, B=3)),
        T("1.2.3", "Identify project management tools & other resources needed",
          D(10, 19), D(10, 21), H(A=3, B=1)),
        T("1.2.4", "Design, pilot & distribute user survey (Objective 1 \u2014 target n \u2265 50)",
          D(10, 20), D(11, 3), H(B=4, H=6, I=5)),
        T("1.2.5", "Analyse survey findings; identify key platform features & user preferences",
          D(11, 4), D(11, 7), H(B=3, H=6)),
        T("1.2.6", "Conduct user interviews (8\u201310) to support survey findings",
          D(10, 21), D(10, 30), H(B=5, C=6, H=3)),
        T("1.2.7", "Consolidate requirements & build product backlog",
          D(11, 6), D(11, 9), H(B=5, C=3)),
        T("1.2.8", "Draft timeline, milestones & schedule (WBS + Gantt)",
          D(10, 26), D(10, 30), H(A=6, J=1)),
        T("1.2.9", "Draft budget", D(10, 26), D(10, 30), H(A=3, H=2)),
        T("1.2.10", "Send collaboration letter & confirm collaborator",
          D(10, 23), D(11, 1), H(A=2, I=4)),
        T("1.2.11", "Obtain permission / approval & resources needed",
          D(10, 28), D(11, 3), H(A=4, I=2)),
        T("1.2.12", "Set up project management tool (board, backlog, Gantt)",
          D(10, 19), D(10, 23), H(A=3, J=2)),
        T("1.2.13", "Low-fidelity wireframes & user flow", D(10, 26), D(11, 2),
          H(B=3, C=10)),
        T("1.2.14", "Revise & finalise proposal content", D(10, 30), D(11, 3),
          H(all=1, A=2, B=3)),
        T("1.2.15", "Prepare proposal infographic", D(11, 1), D(11, 4),
          H(B=3, C=8, J=4)),
        T("1.2.16", "Rehearse proposal presentation", D(11, 4), D(11, 5), H(all=1)),
        T("1.2.17", "Set up development toolchain & Git workflow (local env, linters, branching)",
          D(10, 19), D(10, 23), H(D=2, E=4, F=2)),
        T("1.2.18", "UI design spike: listing card & browse prototype (de-risk the build)",
          D(10, 26), D(10, 30), H(C=2, E=6)),
        T("1.2.19", "Evaluate low-code / no-code fallback platform (contingency)",
          D(10, 26), D(10, 30), H(E=3, F=3)),
        T("1.2.20", "Draft test strategy, acceptance criteria & defect-tracking template",
          D(10, 21), D(11, 1), H(G=6)),
        T("1.2.21", "[M2] Survey closed \u2014 \u2265 50 responses collected", D(11, 3), D(11, 3), ms="M2"),
        T("1.2.22", "[M3] Project Proposal Presentation delivered (Week 4)",
          D(11, 5), D(11, 5), ms="M3"),
        T("1.2.23", "[M4] Survey analysed \u2014 key platform features & user preferences identified",
          D(11, 7), D(11, 7), ms="M4"),
        T("1.2.24", "[M5] Requirements & scope baseline frozen", D(11, 9), D(11, 9), ms="M5"),
    ]),

    # ======================= 1.3 EXECUTING ===============================
    T("1.3", "EXECUTING", D(11, 2), D(1, 1, 2027), children=[
        T("1.3.1", "Communications", D(11, 9), D(1, 1, 2027), children=[
            T("1.3.1.1", "Document weekly team meetings", D(11, 9), D(1, 1, 2027), H(J=8)),
            T("1.3.1.2", "Document collaborator meetings & feedback",
              D(11, 9), D(12, 27), H(B=6, J=3)),
            T("1.3.1.3", "Weekly progress report to lecturer", D(11, 9), D(1, 1, 2027), H(A=8)),
        ]),
        T("1.3.2", "Main Deliverable 1 \u2014 CampusLoop Web Application (D1) [Objective 2]",
          D(11, 6), D(12, 18), children=[
            T("1.3.2.1", "High-fidelity UI design (Figma)", D(11, 6), D(11, 16), H(B=3, C=14)),
            T("1.3.2.2", "Design system & component library", D(11, 9), D(11, 15), H(C=8, D=4)),
            T("1.3.2.3", "Project setup: repository, database schema, deployment pipeline",
              D(11, 6), D(11, 13), H(D=4, F=8)),
            T("1.3.2.4", "Implement UM email verification & user accounts",
              D(11, 9), D(11, 19), H(E=6, F=10)),
            T("1.3.2.5", "Implement item listing & photo upload", D(11, 16), D(11, 27), H(E=12, F=6)),
            T("1.3.2.6", "Implement browse, search & filters", D(11, 16), D(11, 27), H(D=10, F=5)),
            T("1.3.2.7", "Implement item detail page & shareable link",
              D(11, 23), D(11, 30), H(C=2, E=6)),
            T("1.3.2.8", "Implement in-app messaging", D(11, 23), D(12, 4), H(D=6, F=10)),
            T("1.3.2.9", "Implement 'my listings' & item status management",
              D(11, 30), D(12, 6), H(E=6, F=4)),
            T("1.3.2.10", "Implement analytics & event logging", D(11, 30), D(12, 6), H(F=6, H=4)),
            T("1.3.2.11", "Internal QA & bug fixing", D(12, 1), D(12, 13), H(D=6, E=6, F=4, G=14)),
            T("1.3.2.12", "Deploy & release the web application to production (Objective 2)",
              D(12, 15), D(12, 18), H(F=6, G=3)),
            T("1.3.2.13", "[M7] Core application feature-complete", D(12, 6), D(12, 6), ms="M7"),
            T("1.3.2.14", "[M8] Web application developed & released (Week 10 deadline)",
              D(12, 18), D(12, 18), ms="M8"),
        ]),
        T("1.3.3", "Main Deliverable 2 \u2014 User Testing, Usability Evaluation & Validation (D2)",
          D(11, 12), D(12, 28), children=[
            T("1.3.3.1", "Low-fidelity design review sessions (2 \u00d7 4 students)",
              D(11, 12), D(11, 16), H(B=4, C=6)),
            T("1.3.3.2", "Define usability test plan, test tasks & 1\u201310 scoring criteria",
              D(12, 4), D(12, 10), H(B=5, G=5)),
            T("1.3.3.3", "Recruit \u2265 10 usability evaluation participants",
              D(12, 4), D(12, 14), H(G=3, I=6)),
            T("1.3.3.4", "UAT Round 1 \u2014 task-based functional testing (8\u201310 students)",
              D(12, 11), D(12, 16), H(B=4, C=3, G=8)),
            T("1.3.3.5", "Usability evaluation with \u2265 10 potential users (Objective 3 \u2014 target average \u2265 7/10)",
              D(12, 16), D(12, 22), H(C=3, G=8, H=4)),
            T("1.3.3.6", "Analyse usability scores & compile evaluation report",
              D(12, 22), D(12, 28), H(B=4, G=5, H=4)),
            T("1.3.3.7", "[M6] Low-fidelity design validated", D(11, 16), D(11, 16), ms="M6"),
            T("1.3.3.8", "[M9] Usability evaluation completed \u2014 \u2265 10 users, average \u2265 7/10",
              D(12, 22), D(12, 22), ms="M9"),
        ]),
        T("1.3.4", "Main Deliverable 3 \u2014 Outreach, Promotion & Campus Engagement (D4)",
          D(11, 23), D(12, 20), children=[
            T("1.3.4.1", "Promo kit design (posters, share cards)", D(11, 23), D(11, 29), H(C=4, I=8)),
            T("1.3.4.2", "Hostel poster & QR placement", D(11, 30), D(12, 6), H(B=2, I=6, J=2)),
            T("1.3.4.3", "Social media & student group distribution",
              D(11, 30), D(12, 27), H(I=10, J=4)),
            T("1.3.4.4", "Assisted listing drive for departing students",
              D(12, 1), D(12, 12), H(B=5, H=3, I=8)),
            T("1.3.4.5", "Campus Activity 1 \u2014 reuse awareness booth",
              D(12, 8), D(12, 10), H(all=3)),
            T("1.3.4.6", "Campus Activity 2 \u2014 pre-departure swap event",
              D(12, 17), D(12, 20), H(all=3)),
        ]),
        T("1.3.5", "Supporting Workstream \u2014 Sustainability Impact Evidence (D5)",
          D(11, 16), D(1, 1, 2027), children=[
            T("1.3.5.1", "Item weight register & data capture process",
              D(11, 16), D(11, 22), H(G=3, H=6)),
            T("1.3.5.2", "Continuous transaction & weight data collection",
              D(11, 23), D(12, 30), H(B=2, H=8)),
            T("1.3.5.3", "Emission factor research & methodology note",
              D(12, 7), D(12, 14), H(H=7)),
            T("1.3.5.4", "Waste diverted & CO2e estimate", D(12, 21), D(12, 30), H(A=2, H=7)),
            T("1.3.5.5", "Impact dashboard & visuals", D(12, 21), D(12, 31), H(C=4, H=7)),
            T("1.3.5.6", "Impact section drafting", D(12, 28), D(1, 1, 2027), H(A=2, B=4, H=7)),
            T("1.3.5.7", "[M10] Impact & sustainability data frozen", D(12, 30), D(12, 30), ms="M10"),
        ]),
        T("1.3.6", "Monitoring and Controlling", D(11, 9), D(1, 1, 2027), children=[
            T("1.3.6.1", "Document task progress at each milestone",
              D(11, 9), D(1, 1, 2027), H(A=8, J=4)),
            T("1.3.6.2", "Document team performance at each milestone",
              D(11, 16), D(1, 1, 2027), H(A=4)),
            T("1.3.6.3", "Timeline analysis \u2014 estimated vs actual hours",
              D(12, 14), D(1, 1, 2027), H(A=5, H=3)),
            T("1.3.6.4", "Budget analysis \u2014 estimated vs actual cost",
              D(12, 14), D(1, 1, 2027), H(A=3, H=3)),
            T("1.3.6.5", "Progress update meetings with collaborator",
              D(11, 9), D(12, 27), H(A=5, B=4)),
            T("1.3.6.6", "Risk register review & change control",
              D(11, 9), D(1, 1, 2027), H(A=4)),
            T("1.3.6.7", "[M11] ALL PROJECT TASKS COMPLETE \u2014 hard deadline (Week 12)",
              D(1, 1, 2027), D(1, 1, 2027), ms="M11"),
        ]),
        T("1.3.7", "Main Deliverable 5 \u2014 Video Documentation (D7)",
          D(10, 15), D(1, 5, 2027), children=[
            T("1.3.7.1", "Continuous footage capture at meetings & activities",
              D(10, 15), D(1, 1, 2027), H(all=1, J=16)),
            T("1.3.7.2", "Scene script & storyboard preparation (5 scenes)",
              D(11, 23), D(11, 29), H(A=3, J=6)),
            T("1.3.7.3", "Product walkthrough screen recording & narration",
              D(12, 16), D(12, 22), H(B=3, D=4, J=6)),
            T("1.3.7.4", "Performance analysis segment recording (timeline, budget, metrics)",
              D(12, 28), D(1, 1, 2027), H(A=4, H=3, J=4)),
            T("1.3.7.5", "Talking-head reflection clips (all members)",
              D(12, 28), D(1, 1, 2027), H(all=1)),
            T("1.3.7.6", "Rough-cut edit", D(12, 30), D(1, 5, 2027), H(J=10)),
        ]),
    ]),

    # ======================= 1.4 CLOSING =================================
    T("1.4", "CLOSING", D(12, 28), D(1, 15, 2027), children=[
        T("1.4.1", "Final Project Report (D6)", D(1, 1, 2027), D(1, 10, 2027), children=[
            T("1.4.1.1", "Assemble all documents & artefacts", D(1, 1, 2027), D(1, 4, 2027), H(A=3, J=6)),
            T("1.4.1.2", "Prepare estimated vs actual hours summary",
              D(1, 1, 2027), D(1, 4, 2027), H(A=5)),
            T("1.4.1.3", "Prepare estimated vs actual cost summary",
              D(1, 1, 2027), D(1, 4, 2027), H(A=4, H=3)),
            T("1.4.1.4", "Receive project completion form from sponsor",
              D(1, 1, 2027), D(1, 5, 2027), H(A=3, B=4)),
            T("1.4.1.5", "Write final report (Part 1 + Part 2)",
              D(1, 1, 2027), D(1, 8, 2027), H(A=6, B=8, C=2, G=2, H=4, J=4)),
            T("1.4.1.6", "Internal review & finalise report", D(1, 8, 2027), D(1, 10, 2027), H(all=1)),
        ]),
        T("1.4.2", "Final Project Presentation", D(1, 4, 2027), D(1, 8, 2027), children=[
            T("1.4.2.1", "Prepare infographic final presentation", D(1, 4, 2027), D(1, 7, 2027), H(C=8, J=4)),
            T("1.4.2.2", "Practice final presentation (infographic)", D(1, 7, 2027), D(1, 8, 2027), H(all=1.5)),
            T("1.4.2.3", "[M12] Final Project Presentation completed (Week 13)",
              D(1, 8, 2027), D(1, 8, 2027), ms="M12"),
        ]),
        T("1.4.3", "Video Production Completion", D(1, 1, 2027), D(1, 13, 2027), children=[
            T("1.4.3.1", "Assemble all vlog footage & audio", D(1, 1, 2027), D(1, 4, 2027), H(J=6)),
            T("1.4.3.2", "Final edit, narration & subtitles", D(1, 4, 2027), D(1, 12, 2027), H(A=2, J=10)),
            T("1.4.3.3", "Internal review & export final video", D(1, 12, 2027), D(1, 13, 2027), H(all=0.5)),
        ]),
        T("1.4.4", "Peer Evaluation", D(1, 13, 2027), D(1, 15, 2027), children=[
            T("1.4.4.1", "Complete & submit peer evaluation form",
              D(1, 13, 2027), D(1, 15, 2027), H(all=1)),
        ]),
        T("1.4.5", "Project Closure & Handover", D(1, 13, 2027), D(1, 15, 2027), children=[
            T("1.4.5.1", "Lessons-learned session", D(1, 13, 2027), D(1, 14, 2027), H(all=1.5)),
            T("1.4.5.2", "Handover documentation & artefact archiving",
              D(1, 13, 2027), D(1, 15, 2027), H(A=3, B=2, J=4)),
            T("1.4.5.3", "[M13] Final report, video & peer evaluation submitted \u2014 project closed",
              D(1, 15, 2027), D(1, 15, 2027), ms="M13"),
        ]),
    ]),
]

# ----------------------------------------------------------------------------
# Recalibration: balance the workload across members.
# The first pass over-loaded the Project Lead and Media role and under-loaded
# the developers, which is not credible for an app project. These absolute
# values override the first pass. Key = (WBS number, member letter).
# ----------------------------------------------------------------------------
REBALANCE = {
    # Project Lead: trim coordination/admin tasks (it was carrying 131 h)
    ("1.1.4", "A"): 3, ("1.1.5", "A"): 2, ("1.2.1", "A"): 1, ("1.2.2", "A"): 1,
    ("1.2.3", "A"): 2, ("1.2.8", "A"): 5, ("1.2.9", "A"): 2, ("1.2.10", "A"): 1,
    ("1.2.11", "A"): 3, ("1.2.12", "A"): 2, ("1.2.14", "A"): 1,
    ("1.3.1.3", "A"): 6, ("1.3.5.4", "A"): 2, ("1.3.5.6", "A"): 2,
    ("1.3.6.1", "A"): 5, ("1.3.6.2", "A"): 3, ("1.3.6.3", "A"): 4,
    ("1.3.6.5", "A"): 4, ("1.3.6.6", "A"): 3, ("1.3.7.2", "A"): 2,
    ("1.3.7.4", "A"): 3, ("1.4.1.1", "A"): 2, ("1.4.1.2", "A"): 4,
    ("1.4.1.3", "A"): 3, ("1.4.1.4", "A"): 2, ("1.4.1.5", "A"): 5,
    ("1.4.5.2", "A"): 2,
    # Product Owner / BA: trim
    ("1.1.3", "B"): 1, ("1.2.1", "B"): 3,
    ("1.2.14", "B"): 2, ("1.2.15", "B"): 2,
    ("1.3.1.2", "B"): 5, ("1.3.4.4", "B"): 4,
    ("1.3.5.2", "B"): 2, ("1.3.6.5", "B"): 3, ("1.4.1.5", "B"): 7,
    # UI/UX Lead: trim
    ("1.2.15", "C"): 6, ("1.3.2.1", "C"): 12, ("1.3.2.2", "C"): 7, ("1.4.2.1", "C"): 7,
    # Data & Impact Analyst: trim
    ("1.2.4", "H"): 5, ("1.2.5", "H"): 5, ("1.3.5.2", "H"): 8,
    ("1.3.5.3", "H"): 7, ("1.3.5.4", "H"): 7, ("1.3.5.5", "H"): 7,
    ("1.3.5.6", "H"): 7, ("1.4.1.5", "H"): 3,
    # Marketing & Outreach Lead: raise (was under-loaded)
    ("1.3.4.1", "I"): 9, ("1.3.4.2", "I"): 7, ("1.3.4.3", "I"): 12, ("1.3.4.4", "I"): 10,
    # Media & Documentation: trim (was carrying 125 h)
    ("1.1.3", "J"): 0, ("1.1.5", "J"): 1, ("1.2.12", "J"): 1, ("1.2.15", "J"): 3,
    ("1.3.1.1", "J"): 6, ("1.3.4.3", "J"): 3, ("1.3.7.1", "J"): 10,
    ("1.3.7.3", "J"): 5, ("1.3.7.4", "J"): 3, ("1.3.7.6", "J"): 8,
    ("1.4.1.1", "J"): 4, ("1.4.2.1", "J"): 3, ("1.4.3.1", "J"): 4,
    ("1.4.3.2", "J"): 8, ("1.4.5.2", "J"): 3,
    # Frontend Dev 1 / 2 and Backend Dev: raise (development is the core workstream)
    ("1.3.2.2", "D"): 6, ("1.3.2.3", "D"): 6, ("1.3.2.4", "D"): 3,
    ("1.3.2.5", "D"): 4, ("1.3.2.6", "D"): 14, ("1.3.2.8", "D"): 10,
    ("1.3.2.11", "D"): 9, ("1.3.7.3", "D"): 5,
    ("1.3.2.4", "E"): 8, ("1.3.2.5", "E"): 18, ("1.3.2.6", "E"): 6,
    ("1.3.2.7", "E"): 8, ("1.3.2.8", "E"): 5, ("1.3.2.9", "E"): 8,
    ("1.3.2.11", "E"): 9,
    ("1.3.2.4", "F"): 12, ("1.3.2.5", "F"): 8, ("1.3.2.8", "F"): 12,
    ("1.3.2.11", "F"): 6,
    # QA Coordinator: raise slightly
    ("1.3.2.11", "G"): 16,
}


def _apply_rebalance(node):
    hrs = node.get("hrs")
    if hrs:
        for m in MEMBERS:
            key = (node["wbs"], m)
            if key in REBALANCE:
                hrs[m] = float(REBALANCE[key])
    for child in (node.get("children") or []):
        _apply_rebalance(child)


for _n in TREE:
    _apply_rebalance(_n)

MILESTONES = [
    ("M1", "Project charter & team formation approved", D(10, 23), "Defining", "All / Project Lead"),
    ("M2", "Survey closed \u2014 \u2265 50 responses collected  [Objective 1]", D(11, 3), "Planning", "Data & Impact Analyst"),
    ("M3", "Project Proposal Presentation delivered (5%)", D(11, 5), "Planning", "All"),
    ("M4", "Survey analysed \u2014 key platform features & user preferences identified  [Objective 1]", D(11, 7), "Planning", "Product Owner"),
    ("M5", "Requirements & scope baseline frozen", D(11, 9), "Planning", "Product Owner"),
    ("M6", "Low-fidelity design validated with users", D(11, 16), "Executing", "UI/UX Lead"),
    ("M7", "Core application feature-complete", D(12, 6), "Executing", "Backend + Frontend"),
    ("M8", "Web application developed & released  [Objective 2, by Week 10]", D(12, 18), "Executing", "All"),
    ("M9", "Usability evaluation completed \u2014 \u2265 10 users, average \u2265 7/10  [Objective 3]", D(12, 22), "Executing", "QA Coordinator"),
    ("M10", "Impact & sustainability data frozen", D(12, 30), "Executing", "Impact Analyst"),
    ("M11", "ALL PROJECT TASKS COMPLETE \u2014 hard deadline", D(1, 1, 2027), "Executing", "Project Lead"),
    ("M12", "Final Project Presentation completed (10%)", D(1, 8, 2027), "Closing", "All"),
    ("M13", "Final Report + Video + Peer Evaluation submitted", D(1, 15, 2027), "Closing", "All"),
]

# ----------------------------------------------------------------------------
# Styling
# ----------------------------------------------------------------------------
C_HEAD = "1F4E4A"
C_PHASE = "C6E0B4"
C_SUB = "E2EFDA"
C_MS = "FFE599"
C_TOTAL = "D9D9D9"
C_GANTT = "70AD47"
C_GANTT_MS = "BF8F00"
C_TODAY = "FCE4D6"

F_HEAD = Font(bold=True, color="FFFFFF", size=10)
F_PHASE = Font(bold=True, size=11)
F_SUB = Font(bold=True, size=10)
F_BODY = Font(size=10)
F_MS = Font(bold=True, size=10)
F_SMALL = Font(size=8, italic=True, color="666666")

thin = Side(style="thin", color="BFBFBF")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)

TOP_WRAP = Alignment(vertical="top", wrap_text=True)
TOP_LEFT = Alignment(vertical="top", horizontal="left", wrap_text=True)
CENTER = Alignment(vertical="center", horizontal="center", wrap_text=True)

DATE_FMT = "d-mmm"

wb = Workbook()

# ============================================================================
# SHEET 1 : WBS & Schedule
# ============================================================================
ws = wb.active
ws.title = "WBS & Schedule"

LAST_COL = 32            # AF
DATA_START = 9
MEMBER_EST_COLS = [6 + i for i in range(10)]      # F..O
TOTAL_EST_COL = 16                                # P
MS_COL = 17                                       # Q
ACT_START_COL = 18                                # R
MEMBER_ACT_COLS = [19 + i for i in range(10)]     # S..AB
TOTAL_ACT_COL = 29                                # AC
VAR_COL = 30                                      # AD
NOTES_COL = 31                                    # AE
FLAG_COL = 32                                     # AF

# --- title & notes ---
ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=LAST_COL)
ws.cell(row=1, column=1, value="WIX2002 Project Management \u2014 Team Project Schedule (WBS)  |  "
                               "Project: CampusLoop \u2014 Campus Reuse Platform, Universiti Malaya").font = \
    Font(bold=True, size=13, color=C_HEAD)
ws.row_dimensions[1].height = 24

notes = [
    "Timeline anchor:  Week 1 = Mon 12 Oct 2026  \u2192  Week 12 ends Fri 1 Jan 2027 (Dr Chiam note 9: all tasks complete by 1 Jan 2027).  Verify against the official academic calendar.",
    "The proposal only requires ESTIMATED hours (Dr Chiam note 7). Actual hours are to be added progressively and compared at the Final Presentation (Dr Chiam note 8).",
    "\u25c6 = milestone: a zero-duration checkpoint marking a phase completion, key approval or critical deliverable. 13 milestones defined (M1\u2013M13), see the 'Milestones' sheet.",
    "Columns F\u2013O = estimated hours per person (A\u2013J). Rename columns if your group has 8 or 9 members and delete the unused columns. Total (P) and per-person totals update automatically.",
]
for i, t in enumerate(notes):
    r = 2 + i
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=LAST_COL)
    ws.cell(row=r, column=1, value=t).font = F_SMALL
    ws.cell(row=r, column=1).alignment = TOP_LEFT
ws.row_dimensions[2].height = 26
ws.row_dimensions[3].height = 26
ws.row_dimensions[4].height = 26

# --- header row 6/7 ---
def hcell(r, c, v):
    cell = ws.cell(row=r, column=c, value=v)
    cell.font = F_HEAD
    cell.fill = PatternFill("solid", fgColor=C_HEAD)
    cell.alignment = CENTER
    cell.border = BORDER
    return cell

groups = [(1, 1, "WBS"), (2, 2, "Task / Deliverable"), (3, 3, "Start"), (4, 4, "End"),
          (5, 5, "Responsible (role)"), (6, 15, "Estimated Hours per Person"),
          (16, 16, "Total\nEst. Hours"), (17, 17, "Milestone"),
          (18, 18, "Actual\nStart"), (19, 28, "Actual Hours per Person"),
          (29, 29, "Total\nActual"), (30, 30, "Variance\n(Est \u2212 Act)"),
          (31, 31, "Status / Evidence"), (32, 32, "Leaf\n(helper)")]
for c1, c2, label in groups:
    if c1 != c2:
        ws.merge_cells(start_row=6, start_column=c1, end_row=6, end_column=c2)
    hcell(6, c1, label)
    for c in range(c1 + 1, c2 + 1):
        ws.cell(row=6, column=c).fill = PatternFill("solid", fgColor=C_HEAD)
        ws.cell(row=6, column=c).border = BORDER

for i, m in enumerate(MEMBERS):
    hcell(7, MEMBER_EST_COLS[i], m)
    hcell(7, MEMBER_ACT_COLS[i], m)
for c, label in [(1, "WBS"), (2, "Task / Deliverable"), (3, "Start"), (4, "End"), (5, "Responsible (role)"),
                 (16, "Total\nEst. Hours"), (17, "Milestone"), (18, "Actual\nStart"),
                 (29, "Total\nActual"), (30, "Variance\n(Est \u2212 Act)"), (31, "Status / Evidence"), (32, "Leaf\n(helper)")]:
    hcell(7, c, label)
ws.row_dimensions[6].height = 30
ws.row_dimensions[7].height = 18

# row 8 = member names placeholder
for i, m in enumerate(MEMBERS):
    c = ws.cell(row=8, column=MEMBER_EST_COLS[i], value=ROLES[m])
    c.font = F_SMALL
    c.alignment = Alignment(vertical="center", horizontal="center", wrap_text=True, text_rotation=0)
    c.border = BORDER
    c2 = ws.cell(row=8, column=MEMBER_ACT_COLS[i], value=ROLES[m])
    c2.font = F_SMALL
    c2.alignment = Alignment(vertical="center", horizontal="center", wrap_text=True)
    c2.border = BORDER
for c in range(1, LAST_COL + 1):
    if ws.cell(row=8, column=c).value is None:
        ws.cell(row=8, column=c).border = BORDER
ws.cell(row=8, column=2, value="(type team member names above / in the 'Team & Roles' sheet)").font = F_SMALL
ws.cell(row=8, column=2).alignment = TOP_LEFT
ws.row_dimensions[8].height = 26

# --- flatten tree ---
flat = []


def walk(node, depth):
    flat.append((node, depth))
    for ch in (node.get("children") or []):
        walk(ch, depth + 1)


for n in TREE:
    walk(n, 0)

node_row = {}
for i, (node, depth) in enumerate(flat):
    node_row[id(node)] = DATA_START + i


def leaf_rows(node):
    ch = node.get("children") or []
    if not ch:
        return [node_row[id(node)]]
    out = []
    for c in ch:
        out += leaf_rows(c)
    return out


# --- write rows ---
for i, (node, depth) in enumerate(flat):
    r = DATA_START + i
    is_phase = depth == 0
    is_ms = node.get("ms") is not None
    is_parent = bool(node.get("children"))
    indent = "    " * depth

    ws.cell(row=r, column=1, value=node["wbs"])
    ws.cell(row=r, column=2, value=indent + node["title"])
    ws.cell(row=r, column=3, value=node["start"]).number_format = DATE_FMT
    ws.cell(row=r, column=4, value=node["end"]).number_format = DATE_FMT

    hrs = node.get("hrs")
    if hrs and not is_ms:
        for k, m in enumerate(MEMBERS):
            c = ws.cell(row=r, column=MEMBER_EST_COLS[k], value=hrs[m])
            c.number_format = "0.0"
        if all(hrs[m] > 0 for m in MEMBERS):
            resp = "All members"
        else:
            resp = ", ".join(ROLES[m] for m in MEMBERS if hrs[m] > 0)
    else:
        resp = "All members" if is_ms else ""
    ws.cell(row=r, column=5, value=resp)

    if is_ms:
        ws.cell(row=r, column=17, value="\u25c6 " + node["ms"])
        total_val = 0
    elif is_parent:
        lr = leaf_rows(node)
        total_val = "=SUM(" + ",".join("P%d" % x for x in lr) + ")"
    else:
        total_val = sum(hrs[m] for m in MEMBERS)
    tc = ws.cell(row=r, column=TOTAL_EST_COL, value=total_val)
    tc.number_format = "0.0"

    ws.cell(row=r, column=ACT_START_COL)
    ac = ws.cell(row=r, column=TOTAL_ACT_COL, value="=SUM(S%d:AB%d)" % (r, r))
    ac.number_format = "0.0"
    vc = ws.cell(row=r, column=VAR_COL, value="=IF(P%d=0,\"\",P%d-AC%d)" % (r, r, r))
    vc.number_format = "0.0"
    ws.cell(row=r, column=FLAG_COL, value=0 if is_parent else 1)

    # styling
    for c in range(1, LAST_COL + 1):
        cell = ws.cell(row=r, column=c)
        cell.border = BORDER
        if c in (1,):
            cell.alignment = Alignment(vertical="top", horizontal="left")
        elif c in (3, 4, 18):
            cell.alignment = Alignment(vertical="top", horizontal="center")
        elif c in (16, 17, 29, 30, 32):
            cell.alignment = Alignment(vertical="top", horizontal="center")
        elif 6 <= c <= 15 or 19 <= c <= 28:
            cell.alignment = Alignment(vertical="top", horizontal="center")
        else:
            cell.alignment = TOP_LEFT
        cell.font = F_BODY

    if is_phase:
        for c in range(1, LAST_COL + 1):
            ws.cell(row=r, column=c).fill = PatternFill("solid", fgColor=C_PHASE)
            ws.cell(row=r, column=c).font = F_PHASE
    elif is_ms:
        for c in range(1, LAST_COL + 1):
            ws.cell(row=r, column=c).fill = PatternFill("solid", fgColor=C_MS)
            ws.cell(row=r, column=c).font = F_MS
    elif is_parent:
        for c in range(1, LAST_COL + 1):
            ws.cell(row=r, column=c).fill = PatternFill("solid", fgColor=C_SUB)
            ws.cell(row=r, column=c).font = F_SUB

DATA_END = DATA_START + len(flat) - 1
TOTAL_ROW = DATA_END + 2

# --- bottom totals ---
ws.cell(row=TOTAL_ROW, column=2, value="TOTAL PERSON-HOURS (all leaf tasks)")
for k, m in enumerate(MEMBERS):
    col = get_column_letter(MEMBER_EST_COLS[k])
    f = "=SUMIF($AF$%d:$AF$%d,1,%s$%d:%s$%d)" % (DATA_START, DATA_END, col, DATA_START, col, DATA_END)
    c = ws.cell(row=TOTAL_ROW, column=MEMBER_EST_COLS[k], value=f)
    c.number_format = "0.0"
gt = ws.cell(row=TOTAL_ROW, column=TOTAL_EST_COL,
             value="=SUM(F%d:O%d)" % (TOTAL_ROW, TOTAL_ROW))
gt.number_format = "0.0"
for c in range(1, LAST_COL + 1):
    ws.cell(row=TOTAL_ROW, column=c).fill = PatternFill("solid", fgColor=C_TOTAL)
    ws.cell(row=TOTAL_ROW, column=c).font = Font(bold=True, size=10)
    ws.cell(row=TOTAL_ROW, column=c).border = BORDER

AVG_ROW = TOTAL_ROW + 1
ws.cell(row=AVG_ROW, column=2, value="Average estimated hours per member (divide by group size)")
ws.cell(row=AVG_ROW, column=TOTAL_EST_COL, value="=P%d/10" % TOTAL_ROW).number_format = "0.0"
for c in range(1, LAST_COL + 1):
    ws.cell(row=AVG_ROW, column=c).fill = PatternFill("solid", fgColor=C_TOTAL)
    ws.cell(row=AVG_ROW, column=c).font = Font(bold=True, size=10)
    ws.cell(row=AVG_ROW, column=c).border = BORDER

# --- widths / freeze ---
widths = {1: 9, 2: 62, 3: 9, 4: 9, 5: 26, 16: 9, 17: 8, 18: 9, 29: 9, 30: 10, 31: 22, 32: 7}
for c, w in widths.items():
    ws.column_dimensions[get_column_letter(c)].width = w
for c in MEMBER_EST_COLS + MEMBER_ACT_COLS:
    ws.column_dimensions[get_column_letter(c)].width = 5.5

ws.freeze_panes = "C9"
ws.column_dimensions[get_column_letter(FLAG_COL)].hidden = True

# ============================================================================
# SHEET 2 : Gantt Chart
# ============================================================================
g = wb.create_sheet("Gantt Chart")
g.merge_cells(start_row=1, start_column=1, end_row=1, end_column=16)
g.cell(row=1, column=1, value="CampusLoop \u2014 Project Gantt Chart  (Week 1 = 12 Oct 2026  \u2192  Week 14 = 17 Jan 2027)").font = \
    Font(bold=True, size=13, color=C_HEAD)
g.row_dimensions[1].height = 24

gh = ["WBS", "Task / Deliverable"] + [week_label(i) for i in range(14)]
for c, v in enumerate(gh, start=1):
    cell = g.cell(row=2, column=c, value=v)
    cell.font = Font(bold=True, size=8, color="FFFFFF")
    cell.fill = PatternFill("solid", fgColor=C_HEAD)
    cell.alignment = CENTER
    cell.border = BORDER
g.row_dimensions[2].height = 30
g.column_dimensions["A"].width = 9
g.column_dimensions["B"].width = 62
for i in range(14):
    g.column_dimensions[get_column_letter(3 + i)].width = 8.5

gr = 3
for node, depth in flat:
    is_phase = depth == 0
    is_parent = bool(node.get("children"))
    is_ms = node.get("ms") is not None
    indent = "    " * depth

    for c, v in [(1, node["wbs"]), (2, indent + node["title"])]:
        cell = g.cell(row=gr, column=c, value=v)
        cell.font = F_BODY
        cell.alignment = TOP_LEFT
    if is_phase:
        for c in (1, 2):
            g.cell(row=gr, column=c).font = F_PHASE
            g.cell(row=gr, column=c).fill = PatternFill("solid", fgColor=C_PHASE)
    elif is_ms:
        for c in (1, 2):
            g.cell(row=gr, column=c).font = F_MS
            g.cell(row=gr, column=c).fill = PatternFill("solid", fgColor=C_MS)
    elif is_parent:
        for c in (1, 2):
            g.cell(row=gr, column=c).font = F_SUB
            g.cell(row=gr, column=c).fill = PatternFill("solid", fgColor=C_SUB)

    w1 = week_of(node["start"])
    w2 = week_of(node["end"])
    for wk in range(max(w1, 1), min(w2, 14) + 1):
        cell = g.cell(row=gr, column=2 + wk)
        cell.border = BORDER
        if is_ms:
            cell.value = "\u25c6"
            cell.fill = PatternFill("solid", fgColor=C_GANTT_MS)
            cell.font = Font(bold=True, color="FFFFFF", size=10)
            cell.alignment = CENTER
        else:
            cell.fill = PatternFill("solid", fgColor=C_GANTT if not is_parent else "A9D08E")
    for wk in range(1, 15):
        cell = g.cell(row=gr, column=2 + wk)
        if cell.border is None or cell.border.left.style is None:
            cell.border = BORDER
        if cell.alignment.wrap_text is not True:
            cell.alignment = CENTER
    for c in (1, 2):
        g.cell(row=gr, column=c).border = BORDER

    # highlight the current week column
    gr += 1

# current-week marker row
g.cell(row=gr, column=2, value="\u25b6 TODAY (Week 1)").font = Font(bold=True, size=9, color="C00000")
g.cell(row=gr, column=2).alignment = Alignment(horizontal="right")
mk = g.cell(row=gr, column=2 + CURRENT_WEEK, value="\u25b2")
mk.font = Font(bold=True, color="C00000")
mk.alignment = CENTER

g.freeze_panes = "C3"

# ============================================================================
# SHEET 3 : Milestones
# ============================================================================
m = wb.create_sheet("Milestones")
m.merge_cells(start_row=1, start_column=1, end_row=1, end_column=7)
m.cell(row=1, column=1, value="Milestone Register \u2014 zero-duration checkpoints (Dr Chiam note 2)").font = \
    Font(bold=True, size=13, color=C_HEAD)
m.row_dimensions[1].height = 24

mh = ["ID", "Milestone", "Planned Date", "Week", "Phase", "Owner", "Status (fill in)"]
for c, v in enumerate(mh, start=1):
    cell = m.cell(row=2, column=c, value=v)
    cell.font = F_HEAD
    cell.fill = PatternFill("solid", fgColor=C_HEAD)
    cell.alignment = CENTER
    cell.border = BORDER
m.row_dimensions[2].height = 22

for i, (mid, name, dt, phase, owner) in enumerate(MILESTONES):
    r = 3 + i
    vals = [mid, name, dt, "W%d" % week_of(dt), phase, owner, ""]
    for c, v in enumerate(vals, start=1):
        cell = m.cell(row=r, column=c, value=v)
        cell.border = BORDER
        cell.font = F_BODY
        cell.alignment = TOP_LEFT if c == 2 else CENTER
        if c == 3:
            cell.number_format = "ddd, d-mmm-yyyy"
    if mid == "M11":
        for c in range(1, 8):
            m.cell(row=r, column=c).fill = PatternFill("solid", fgColor=C_MS)
            m.cell(row=r, column=c).font = F_MS

for c, w in {1: 6, 2: 58, 3: 18, 4: 7, 5: 12, 6: 22, 7: 16}.items():
    m.column_dimensions[get_column_letter(c)].width = w
m.freeze_panes = "A3"

# ============================================================================
# SHEET 4 : Team & Roles
# ============================================================================
t = wb.create_sheet("Team & Roles")
t.merge_cells(start_row=1, start_column=1, end_row=1, end_column=4)
t.cell(row=1, column=1, value="Team Members & Roles \u2014 fill in the Name column (8\u201310 members)").font = \
    Font(bold=True, size=13, color=C_HEAD)
t.row_dimensions[1].height = 24
for c, v in enumerate(["Column", "Role", "Name (fill in)", "Key responsibilities"], start=1):
    cell = t.cell(row=2, column=c, value=v)
    cell.font = F_HEAD
    cell.fill = PatternFill("solid", fgColor=C_HEAD)
    cell.alignment = CENTER
    cell.border = BORDER

RESP = {
    "A": "Owns schedule, milestones, risk register, lecturer communication",
    "B": "Owns scope, requirements, backlog, user research, acceptance",
    "C": "Wireframes, high-fidelity design, usability testing, user journey",
    "D": "Frontend implementation and integration",
    "E": "Frontend implementation and integration",
    "F": "Data model, APIs, authentication, deployment",
    "G": "Test planning, UAT coordination, defect tracking, release sign-off",
    "H": "Survey design, metrics, waste-diverted and CO2e estimation",
    "I": "Campus promotion, social media, event logistics",
    "J": "Continuous filming, meeting minutes, artefact control, video editing",
}
for i, mb in enumerate(MEMBERS):
    r = 3 + i
    for c, v in enumerate([mb, ROLES[mb], "", RESP[mb]], start=1):
        cell = t.cell(row=r, column=c, value=v)
        cell.border = BORDER
        cell.font = F_BODY
        cell.alignment = CENTER if c == 1 else TOP_LEFT
for c, w in {1: 8, 2: 28, 3: 22, 4: 62}.items():
    t.column_dimensions[get_column_letter(c)].width = w

t.cell(row=15, column=1, value="Note: if your group has 8 or 9 members, merge roles (e.g. QA into Product Owner, "
                               "Documentation into Project Lead) and delete the unused hour columns in the 'WBS & Schedule' sheet.").font = F_SMALL
t.merge_cells(start_row=15, start_column=1, end_row=15, end_column=4)

# ============================================================================
# SHEET 5 : Notes & Assumptions
# ============================================================================
n = wb.create_sheet("Notes & Assumptions")
n.column_dimensions["A"].width = 4
n.column_dimensions["B"].width = 110
n.merge_cells(start_row=1, start_column=1, end_row=1, end_column=2)
n.cell(row=1, column=1, value="Notes, Assumptions & How to Use This Workbook").font = \
    Font(bold=True, size=13, color=C_HEAD)

NOTES = [
    ("h", "A. Timeline anchor"),
    ("p", "Week 1 = Monday 12 October 2026. Week 12 ends Friday 1 January 2027."),
    ("p", "This is derived from Dr Chiam's note 9 (\u201call project tasks should be completed by latest 1 January 2027, Friday, Week 12\u201d) and is consistent with the dates already entered in the draft template (Defining 10.12\u201310.21, Kick-off 10.15\u201310.16)."),
    ("p", "Week 13 = 4\u201310 Jan 2027, Week 14 = 11\u201317 Jan 2027. VERIFY the Week 4 / Week 13 / Week 14 dates with the tutorial lecturer before finalising."),
    ("h", "B. Project objectives delivered by this schedule"),
    ("p", "O1 \u2014 Identify key platform features and user preferences for a campus second-hand marketplace, using a survey to collect opinions from at least 50 university students, by 7 November 2026.  \u2192 tasks 1.2.4\u20131.2.5 (plus supporting interviews 1.2.6); milestones M2 and M4."),
    ("p", "O2 \u2014 Develop a web application to facilitate second-hand item trading and promote sustainable consumption among university students, by Week 10 (week ends 20 December 2026).  \u2192 tasks 1.3.2.1\u20131.3.2.12; milestone M8."),
    ("p", "O3 \u2014 Evaluate the web application with at least 10 potential users by 22 December 2026 and obtain an average usability score of at least 7 out of 10.  \u2192 tasks 1.3.3.2\u20131.3.3.6; milestone M9."),
    ("p", "Everything else in the Executing phase (outreach 1.3.4, impact evidence 1.3.5, video 1.3.7, monitoring 1.3.6) is supporting work that supplies the users, the sustainability evidence and the required PM artefacts. It is deliberately NOT presented as a separate objective."),
    ("h", "C. What has been filled in"),
    ("p", "All four phases (Defining, Planning, Executing, Closing) broken down to lowest-level tasks (verb phrases), each with start date, end date, responsible role, and estimated hours per member."),
    ("p", "13 milestones (M1\u2013M13), all zero-duration, marked with \u25c6. M2, M4, M8 and M9 map directly onto the three project objectives."),
    ("p", "Estimated hours only \u2014 as required for the proposal (Dr Chiam note 7). Actual hours columns are left blank for progressive entry (note 8)."),
    ("h", "D. What YOU must do"),
    ("p", "1. Write the actual team member names in row 8 of the 'WBS & Schedule' sheet (and in the 'Team & Roles' sheet)."),
    ("p", "2. Adjust the number of hour columns to match your group size (8\u201310). Delete unused columns \u2014 totals recalculate automatically."),
    ("p", "3. Review every estimated hour figure. They are a reasonable starting estimate ONLY \u2014 you must own and defend these numbers, and they must NOT be produced by AI (Dr Chiam / course AI policy)."),
    ("p", "4. Confirm the dates with the lecturer and the official academic calendar, then update."),
    ("p", "5. Record actual hours weekly, in the same columns as your team member letters."),
    ("h", "E. Assumptions made"),
    ("p", "\u2022 The scope is a web application for campus reuse (Track B). The objectives above are the team's own, as drafted for the proposal."),
    ("p", "\u2022 Executing work is organised into 5 workstreams: D1 web application, D2 user testing & usability evaluation, D4 outreach & promotion, D5 sustainability impact evidence, D7 video documentary. D3 (PM artefacts) sits under Communications and Monitoring & Controlling; D6 (final report) sits under Closing."),
    ("p", "\u2022 A sponsor / collaborator is required by the template. A student society, residential college office or campus sustainability unit is assumed; the formal collaboration letter is scheduled in Week 2."),
    ("p", "\u2022 Video capture begins in Week 1 and runs continuously, because the rubric penalises footage that is \u201cconcentrated near the end of the term\u201d."),
    ("h", "F. Sanity-check the effort numbers"),
    ("p", "The estimated effort totals roughly 900 person-hours spread over 10 members \u2014 about 90 h per person, i.e. about 7.5 h per member per week across 12 weeks. That is a plausible load for a project worth 50% of a course, but YOU must calibrate it to what your group can realistically commit, and be ready to defend every figure. Do not treat these as fixed."),
    ("p", "The load is deliberately spread unevenly (roughly 60\u2013105 h per member) because some roles carry heavier coordination, research and media duties. Adjust so that no member is visibly overloaded or idle \u2014 peer evaluation looks at task completion and responsibility."),
    ("h", "E. Reminders from the course brief"),
    ("p", "\u2022 The project must be completed within Weeks 1\u201312. Deliverables fall in Weeks 4 and 13\u201314."),
    ("p", "\u2022 A project management tool (Gantt / Kanban) must be used consistently from initiation to completion, and its charts/screenshots must appear in the report and video."),
    ("p", "\u2022 AI usage is limited to Level 2 (brainstorming and wording refinement only). AI must NOT be used for timeline analysis or budget analysis."),
    ("p", "\u2022 Video: 5\u20138 minutes, 100% human-recorded, all members on camera, subtitles required."),
]
r = 3
for kind, text in NOTES:
    cell = n.cell(row=r, column=2, value=text)
    if kind == "h":
        cell.font = Font(bold=True, size=11, color=C_HEAD)
        n.row_dimensions[r].height = 20
    else:
        cell.font = F_BODY
        cell.alignment = TOP_LEFT
    r += 1

os.makedirs(os.path.dirname(OUT), exist_ok=True)
wb.save(OUT)

# ============================================================================
# Markdown companion (same data, human-readable)
# ============================================================================
MD_OUT = os.path.join(os.path.dirname(OUT), "WIX2002_Schedule_v1.md")
lines = []
A = lines.append

A("# WIX2002 Project Schedule \u2014 WBS & Gantt (v1)")
A("")
A("> Project: **CampusLoop \u2014 Campus Reuse Platform, Universiti Malaya**  ")
A("> Track: Web/Mobile App Prototype \u2014 Sustainability  ")
A("> Anchor: **Week 1 = Mon 12 Oct 2026 \u2192 Week 12 ends Fri 1 Jan 2027** (Dr Chiam note 9; confirmed against the dates already in the draft template)  ")
A("> Week 13 = 4\u201310 Jan 2027, Week 14 = 11\u201317 Jan 2027. Verify all dates with the lecturer.")
A("")
A("This file mirrors the workbook `WIX2002_Project_Schedule_v1.xlsx`. "
  "Estimated hours only (Dr Chiam note 7); actual hours go into the workbook progressively (note 8).")
A("")
A("## 1. Phase summary")
A("")
A("| WBS | Phase | Start | End | Tasks | Est. person-hours |")
A("|---|---|---|---|---|---|")


def tree_leaf_hours(node):
    if node.get("children"):
        t = 0.0
        for c in node["children"]:
            t += tree_leaf_hours(c)
        return t
    return 0.0 if node.get("ms") else sum(node["hrs"].values())


def count_leaves(node):
    if node.get("children"):
        return sum(count_leaves(c) for c in node["children"])
    return 1


for n in TREE:
    A("| %s | %s | %s | %s | %d | %.1f |" % (
        n["wbs"], n["title"], n["start"].strftime("%d %b"), n["end"].strftime("%d %b"),
        count_leaves(n), tree_leaf_hours(n)))
grand = sum(tree_leaf_hours(n) for n in TREE)
A("| | **TOTAL** | | | **%d** | **%.1f** |" % (sum(count_leaves(n) for n in TREE), grand))
A("")

def render(node, depth):
    is_ms = node.get("ms") is not None
    label = ("    " * depth) + ("\u25c6 " if is_ms else "") + node["title"]
    if is_ms:
        hrs_txt = "\u2014"
        resp = "milestone"
    elif node.get("children"):
        hrs_txt = "%.1f" % tree_leaf_hours(node)
        resp = "\u2014"
    else:
        hrs_txt = "%.1f" % sum(node["hrs"].values())
        if all(node["hrs"][m] > 0 for m in MEMBERS):
            resp = "All"
        else:
            resp = ", ".join(m for m in MEMBERS if node["hrs"][m] > 0)
    A("| `%s` | %s | %s | %s | %s | %s |" % (
        node["wbs"], label, node["start"].strftime("%d %b"),
        node["end"].strftime("%d %b"), resp, hrs_txt))
    for c in (node.get("children") or []):
        render(c, depth + 1)


for n in TREE:
    A("## %s %s  (%s \u2013 %s)" % (n["wbs"], n["title"], n["start"].strftime("%d %b"), n["end"].strftime("%d %b")))
    A("")
    A("| WBS | Task | Start | End | Resp. | Est. h |")
    A("|---|---|---|---|---|---|")
    for c in n["children"]:
        render(c, 0)
    A("")

A("## Milestone register")
A("")
A("| ID | Milestone | Date | Week | Phase | Owner |")
A("|---|---|---|---|---|---|")
for mid, name, dt, phase, owner in MILESTONES:
    A("| **%s** | %s | %s | W%d | %s | %s |" % (
        mid, name, dt.strftime("%a, %d %b %Y"), week_of(dt), phase, owner))
A("")

A("## Text Gantt (W1\u2013W14)")
A("")
A("```")
hdr = "        " + "".join("%-3s" % ("W%d" % i) for i in range(1, 15))
A(hdr)
A("        " + "".join("%-3s" % ("|") for i in range(1, 15)))
for node, depth in flat:
    is_ms = node.get("ms") is not None
    w1, w2 = week_of(node["start"]), week_of(node["end"])
    bar = ""
    for wk in range(1, 15):
        if is_ms and wk == w1:
            bar += "\u25c6  "
        elif w1 <= wk <= w2:
            bar += "\u2588\u2588 "
        else:
            bar += "   "
    name = ("    " * depth) + node["title"]
    A("%-7s %s%s" % (node["wbs"][:7], name[:44].ljust(45), bar))
A("```")
A("")

A("## Estimated hours per member")
A("")
A("| %s |" % " | ".join(["Member"] + ["%s (%s)" % (m, ROLES[m]) for m in MEMBERS]))
A("|" + "---|" * (len(MEMBERS) + 1))
per = {m: 0.0 for m in MEMBERS}
for node, depth in flat:
    if node.get("children") or node.get("ms"):
        continue
    for m in MEMBERS:
        per[m] += node["hrs"][m]
A("| **Total** | " + " | ".join("%.1f" % per[m] for m in MEMBERS) + " |")
A("| h / week (12 wks) | " + " | ".join("%.1f" % (per[m] / 12) for m in MEMBERS) + " |")
A("")

with open(MD_OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("Markdown written:", MD_OUT)

# --- console summary ---
total_leaf = 0.0
per_member = {m: 0.0 for m in MEMBERS}
for node, depth in flat:
    if node.get("children"):
        continue
    if node.get("ms"):
        continue
    h = node["hrs"]
    for mb in MEMBERS:
        per_member[mb] += h[mb]
    total_leaf += sum(h.values())

print("Saved:", OUT)
print("Rows (incl. phases/parents):", len(flat))
print("Total estimated person-hours: %.1f" % total_leaf)
print("Per member avg: %.1f h" % (total_leaf / len(MEMBERS)))
for mb in MEMBERS:
    print("  %s (%s): %.1f h" % (mb, ROLES[mb], per_member[mb]))
