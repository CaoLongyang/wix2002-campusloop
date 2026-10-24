# -*- coding: utf-8 -*-
"""
Update the Week 4 project proposal draft.

Fills the four sections required by the Week 4 brief but missing from the draft
(Deliverables, Milestones, Stakeholders and roles, Reviews with customers), and
brings the existing text into line with the project schedule workbook.

Source: "Project mannagement draft.docx"  (never modified)
Output: deliverables/WIX2002_Project_Proposal_v2.docx
"""
import copy
import os

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph

SRC = r"C:\Users\31944\Downloads\Project mannagement draft.docx"
ROOT = r"C:\Users\31944\Documents\默认项目"
OUT = os.path.join(ROOT, "deliverables", "WIX2002_Project_Proposal_v2.docx")

doc = Document(SRC)
body_el = doc.paragraphs[1]._p      # a normal 12pt-spaced body paragraph
head_el = doc.paragraphs[0]._p      # a bold label paragraph

_orig = list(doc.paragraphs)


def para_after(anchor_el, parts, template=None):
    """Insert a paragraph after anchor_el. parts = [(text, bold), ...]."""
    tpl = template if template is not None else body_el
    p = copy.deepcopy(tpl)
    for ch in list(p):
        if ch.tag != qn("w:pPr"):
            p.remove(ch)
    anchor_el.addnext(p)
    para = Paragraph(p, doc)
    for text, bold in parts:
        if not text:
            continue
        run = para.add_run(text)
        if bold:
            run.bold = True
    return p


def block(anchor_el, items):
    cur = anchor_el
    for item in items:
        cur = para_after(cur, item)
    return cur


def block_before(anchor_el, items):
    """Insert paragraphs immediately before anchor_el, keeping list order."""
    for item in items:
        tpl = body_el
        p = copy.deepcopy(tpl)
        for ch in list(p):
            if ch.tag != qn("w:pPr"):
                p.remove(ch)
        anchor_el.addprevious(p)
        para = Paragraph(p, doc)
        for text, bold in item:
            if not text:
                continue
            run = para.add_run(text)
            if bold:
                run.bold = True


def find(starts_with):
    for para in doc.paragraphs:
        if para.text.strip().startswith(starts_with):
            return para
    raise LookupError(starts_with)


def replace_in_para(para, old, new):
    for run in para.runs:
        if old in run.text:
            run.text = run.text.replace(old, new)
            return True
    return False


# --------------------------------------------------------------- title -----
doc.paragraphs[1].runs[0].text = (
    "CampusLoop: A Sustainable Web Application for Campus Second-Hand Trading")


# ------------------------------------------------- problem statement ------
p3 = doc.paragraphs[3]
p3.add_run(
    " The scale of the problem is not anecdotal: Malaysia generates approximately "
    "[INSERT tonnes per day, source] of solid waste, of which [INSERT %] is recyclable "
    "material that still reaches landfill [INSERT source], while Universiti Malaya "
    "houses [INSERT number] students across its residential colleges, each of whom "
    "disposes of furniture, appliances and household goods at least once during their "
    "studies [INSERT source].")


# ------------------------------------------------------- SDG 12.5 ---------
sdg_anchor = doc.paragraphs[6]._p
para_after(sdg_anchor, [(
    "12.5 By 2030, substantially reduce waste generation through prevention, "
    "reduction, recycling and reuse.", False)])


# ------------------------------------------- objectives -> schedule tie ---
obj_last = find("To evaluate the web application")._p
para_after(obj_last, [(
    "Each objective is measured against a named milestone in the project schedule: "
    "Objective 1 closes at M4 on 7 November 2026, Objective 2 at M8 on 18 December "
    "2026, and Objective 3 at M9 on 22 December 2026.", False)])


# ------------------------------------------------------- DELIVERABLES -----
anchor = find("Technical requirements")._p
deliverables = [
    [("Deliverables", True)],
    [("The project hands over seven tangible outputs. Each is listed with the point at "
      "which it is due and the role accountable for it, so that \u201cdone\u201d is "
      "defined in advance rather than at the end of the term.", False)],
    [("D1 \u2014 CampusLoop web application. ", True),
     ("The deployed application at a public address, supporting registration with a "
      "university email address, listing with photographs, browsing by category, "
      "pick-up point, price and condition, keyword search, item detail, one-to-one "
      "messaging, the available/reserved/sold status cycle, favourites, mutual ratings "
      "and reporting. Due at the end of Week 10, 18 December 2026; owned by the "
      "frontend and backend developers.", False)],
    [("D2 \u2014 User research and usability evaluation pack. ", True),
     ("The survey instrument and its results from at least fifty students, the "
      "interview notes, and the ranked feature list that drives the backlog; later the "
      "usability test plan with per-participant scores and the average against the "
      "seven-out-of-ten target. Survey results are due on 7 November 2026 and usability "
      "results on 22 December 2026; owned by the business analyst, the data and impact "
      "analyst and the QA coordinator.", False)],
    [("D3 \u2014 Project management artefacts. ", True),
     ("The work breakdown structure, the Gantt chart in planned and actual versions, "
      "the Kanban board, the risk register, the meeting minutes and the progress "
      "dashboards. Maintained continuously to Week 14; owned by the project lead.", False)],
    [("D4 \u2014 Outreach and promotion kit. ", True),
     ("Category posters, share cards for student group chats and the material for two "
      "on-campus activities, together with photographs and participant counts as "
      "evidence that the activities ran. Due at the end of Week 11; owned by the "
      "marketing and outreach lead.", False)],
    [("D5 \u2014 Sustainability impact report. ", True),
     ("Items reused, estimated weight diverted from disposal and estimated CO\u2082e "
      "avoided, with the emission factors used and their sources stated, so that the "
      "figures can be checked rather than taken on trust. Due on 30 December 2026; "
      "owned by the data and impact analyst.", False)],
    [("D6 \u2014 Final project report. ", True),
     ("Part 1, this proposal, and Part 2, covering objectives achievement, the product "
      "summary, task and team tracking, the planned-versus-actual timeline and cost, "
      "and lessons learned. Due in Week 14; owned by the documentation officer with the "
      "project lead.", False)],
    [("D7 \u2014 Audio and video production. ", True),
     ("The five-to-eight-minute documentary, filmed across the whole twelve weeks rather "
      "than assembled at the end, with subtitles. Due in Week 14; owned by the media "
      "officer.", False)],
    [("Three intangible outcomes are intended alongside these: a reuse habit established "
      "among the students who take part, a documented handover pack that a student "
      "society could use to keep operating the platform, and a measurable shift in "
      "awareness of circular-economy practice on the campus.", False)],
]

# --------------------------------------------------------- MILESTONES -----
milestones = [
    [("Milestones", True)],
    [("The project occupies the twelve teaching weeks from Monday 12 October 2026 to "
      "Friday 1 January 2027, followed by two reporting weeks. Work is organised in "
      "four phases \u2014 defining, 12\u201325 October; planning, 19 October\u20139 "
      "November; executing, 2 November\u20131 January; closing, 28 December\u201315 "
      "January \u2014 and progress is measured at thirteen zero-duration milestones "
      "rather than through a daily task list. The full work breakdown structure, with "
      "its work packages and the hours allocated to each team member, is kept in the "
      "project schedule workbook and is not reproduced here.", False)],
    [("M1 \u2014 Project charter and team formation approved. ", True),
     ("23 October 2026, Week 2.", False)],
    [("M2 \u2014 Survey closed with at least fifty responses collected. ", True),
     ("3 November 2026, Week 4.", False)],
    [("M3 \u2014 Project proposal presentation delivered. ", True),
     ("5 November 2026, Week 4.", False)],
    [("M4 \u2014 Survey analysed and key platform features and user preferences "
      "identified. ", True),
     ("7 November 2026, Week 4. This is the point at which Objective 1 is met.", False)],
    [("M5 \u2014 Requirements and scope baseline frozen. ", True),
     ("9 November 2026, Week 5.", False)],
    [("M6 \u2014 Low-fidelity design validated with users. ", True),
     ("16 November 2026, Week 6.", False)],
    [("M7 \u2014 Core application feature-complete. ", True),
     ("6 December 2026, Week 8.", False)],
    [("M8 \u2014 Web application released. ", True),
     ("18 December 2026, Week 10. This is the point at which Objective 2 is met.", False)],
    [("M9 \u2014 Usability evaluation completed with at least ten users and an average "
      "score of at least seven out of ten. ", True),
     ("22 December 2026, Week 11. This is the point at which Objective 3 is met.", False)],
    [("M10 \u2014 Impact and sustainability data frozen. ", True),
     ("30 December 2026, Week 12.", False)],
    [("M11 \u2014 All project tasks complete. ", True),
     ("1 January 2027, Week 12. This is the hard deadline set by the course.", False)],
    [("M12 \u2014 Final project presentation delivered. ", True),
     ("8 January 2027, Week 13.", False)],
    [("M13 \u2014 Final report, video and peer evaluation submitted. ", True),
     ("15 January 2027, Week 14. The project closes at this point.", False)],
    [("Because the three objectives sit on M4, M8 and M9, the mid-project review can "
      "report progress against each one directly rather than reconstructing it after "
      "the fact, and any slip is visible in the Gantt chart as a deviation on a dated "
      "checkpoint.", False)],
]

cur = block_before(anchor, deliverables)
block_before(anchor, milestones)


# ------------------------------------- technical requirements wording -----
for para in doc.paragraphs:
    if "three sprints through GitHub Milestones" in para.text:
        replace_in_para(
            para,
            "For project management we track tasks in GitHub Projects, build Gantt "
            "charts and cost tables in Excel, and run the three sprints through GitHub "
            "Milestones.",
            "For project management we track tasks on a Kanban board in GitHub "
            "Projects, build the work breakdown structure, the Gantt chart and the cost "
            "table in Excel, and carry the project's thirteen milestones as GitHub "
            "milestones, so that the board, the schedule and the milestone register stay "
            "in step with one another.")
        break


# ------------------------------------------------------ STAKEHOLDERS ------
limits_last = find("Limits and exclusions")._p
stakeholders = [
    [("Stakeholders and roles", True)],
    [("Seven groups are affected by the project or can influence it. The students "
      "leaving campus and the students arriving are the primary customers: the first "
      "supply the listings and the second create the demand, and neither will use a "
      "channel that is slow, unverified or awkward to search. Residential college "
      "management controls access to the buildings where items are collected and "
      "posters are placed, and benefits directly from a cleaner move-out period. A "
      "student society or the campus sustainability office is the project's sponsor and "
      "collaborator: it signs the collaboration letter, gives the platform standing "
      "with students, and is the natural owner after handover. The tutorial lecturer is "
      "the client and assessor. Local waste and recycling operators provide context "
      "rather than participating, and the project team executes the work.", False)],
    [("Ten roles carry the work. Each task in the schedule has exactly one accountable "
      "role, which is what makes the plan enforceable when the term gets busy.", False)],
    [("A \u2014 Project lead. ", True),
     ("Owns the schedule, the thirteen milestones and the risk register, chairs the "
      "weekly review, maintains the project management board and is the single point of "
      "contact for the lecturer and the collaborator.", False)],
    [("B \u2014 Product owner and business analyst. ", True),
     ("Owns scope and requirements, designs and runs the survey, and converts what "
      "users say into a prioritised backlog.", False)],
    [("C \u2014 UI and UX lead. ", True),
     ("Produces the wireframes and the high-fidelity design, defines the test tasks "
      "used in the usability evaluation, and maps the user journey from registration to "
      "handover.", False)],
    [("D and E \u2014 Frontend developers. ", True),
     ("Implement the interface in two workstreams: listing, search and filtering in "
      "one; account, item status and messaging in the other.", False)],
    [("F \u2014 Backend developer. ", True),
     ("Owns the data model, the APIs, university-email verification and deployment to "
      "production.", False)],
    [("G \u2014 QA and test coordinator. ", True),
     ("Writes the test plan and acceptance criteria, coordinates user acceptance "
      "testing, tracks defects and runs the usability evaluation that closes "
      "Objective 3.", False)],
    [("H \u2014 Data and impact analyst. ", True),
     ("Designs the survey instrument, analyses the responses, tabulates the usability "
      "scores and produces the waste-diverted and CO\u2082e estimates.", False)],
    [("I \u2014 Marketing and outreach lead. ", True),
     ("Runs campus promotion, recruits the ten or more evaluation participants and "
      "organises the two on-campus activities.", False)],
    [("J \u2014 Media and documentation officer. ", True),
     ("Captures footage continuously from Week 1, keeps the minutes and the artefact "
      "register, and edits the final video with subtitles.", False)],
    [("The group has eight to ten members. With eight, the QA and documentation roles "
      "combine; with ten, the frontend role splits into three. The schedule workbook "
      "carries ten hour columns and unused columns are deleted, with totals recalculated "
      "automatically.", False)],
]

# ---------------------------------------------------------- REVIEWS ------
reviews = [
    [("Reviews with customers", True)],
    [("Feedback is collected on a fixed cadence rather than at the end, and every "
      "review produces a written artefact that is filed and reused in the report and "
      "the video. The nine reviews below run from requirements gathering to "
      "pre-submission.", False)],
    [("R1 \u2014 Requirements interviews, Weeks 2\u20133. ", True),
     ("Eight to ten students, fifteen minutes each, drawn from those who have recently "
      "moved out and those who have recently arrived. Output: interview notes and a "
      "consolidated requirement list.", False)],
    [("R2 \u2014 Online survey, Weeks 3\u20134, closing 3 November. ", True),
     ("The instrument described under Objective 1, distributed through student group "
      "chats and hostel outreach. Output: the response count, the result charts and the "
      "ranked feature list that becomes the backlog.", False)],
    [("R3 \u2014 Scope confirmation review, Week 4. ", True),
     ("Held with the lecturer before building starts. Output: a signed-off scope "
      "statement.", False)],
    [("R4 \u2014 Low-fidelity design review, Week 6. ", True),
     ("Two sessions of four students each, walking the flow from registration to "
      "contacting a seller. Output: annotated wireframes and a change log.", False)],
    [("R5 \u2014 User acceptance testing, round one, Week 10. ", True),
     ("Eight to ten students completing set tasks on the released application. Output: "
      "test scripts, a defect log and the fixes made.", False)],
    [("R6 \u2014 Usability evaluation, Week 11, 16\u201322 December. ", True),
     ("At least ten potential users, each scored on a 1\u201310 scale after completing "
      "the core tasks. Output: per-participant scores and the average against the "
      "seven-out-of-ten target; this closes Objective 3 at M9.", False)],
    [("R7 \u2014 Post-use survey, Week 11. ", True),
     ("Students who completed an exchange, on satisfaction and on whether they intend "
      "to reuse rather than discard in future. Output: a pre-and-post comparison of "
      "stated intent.", False)],
    [("R8 \u2014 Internal progress review, weekly. ", True),
     ("The whole team, thirty minutes, held against the board and the milestone "
      "register. Output: minutes and board screenshots.", False)],
    [("R9 \u2014 Pre-submission review, Week 13. ", True),
     ("Held with the lecturer. Output: review notes and the final adjustments.", False)],
    [("Every item raised in R1 to R7 is logged on the Kanban board with the identifier "
      "of the review that produced it, prioritised at the next planning point, and then "
      "either implemented or deferred with the reason recorded. Deferred items are "
      "reported in the final report rather than quietly dropped, which is what keeps "
      "the process a feedback loop rather than a list of meetings.", False)],
]

cur = block(limits_last, stakeholders)
block(cur, reviews)


# ------------------------------------------------------ layout fixes -----
# 1. The template carries a hard page break just before "Technical
#    requirements". The two new sections now sit there, so the break leaves a
#    nearly empty page. Drop it and let the text flow.
br_para = None
for para in doc.paragraphs:
    for run in para.runs:
        for br in run._r.findall(qn("w:br")):
            if br.get(qn("w:type")) == "page":
                br_para = para
if br_para is not None:
    br_para._p.getparent().remove(br_para._p)

# 2. Keep every section label with the paragraph that follows it, so a heading
#    never ends up alone at the foot of a page.
HEADINGS = (
    "Project title",
    "Problem statement",
    "SDG goal(s)",
    "Objectives",
    "Deliverables",
    "Milestones",
    "Technical requirements",
    "Stakeholders and roles",
    "Reviews with customers",
)
for para in doc.paragraphs:
    text = para.text.strip()
    if any(text.startswith(h) for h in HEADINGS):
        para.paragraph_format.keep_with_next = True

# 2b. The short intro paragraph under each new section should not be split
#     across a page boundary either, otherwise the heading ends up with two
#     orphaned lines at the foot of the page.
INTROS = (
    "The project hands over seven tangible outputs",
    "The project occupies the twelve teaching weeks",
    "Seven groups are affected by the project",
    "Feedback is collected on a fixed cadence",
)
for para in doc.paragraphs:
    if any(para.text.strip().startswith(i) for i in INTROS):
        para.paragraph_format.keep_together = True

# 3. The requirements table should not split a row across pages, and its header
#    row should repeat if it does break. The template stores both flags with
#    w:val="0", so clear the attribute rather than appending a duplicate.
def set_true(tr_pr, tag):
    el = tr_pr.find(qn(tag))
    if el is None:
        el = OxmlElement(tag)
        tr_pr.append(el)
    el.attrib.pop(qn("w:val"), None)


for ri, row in enumerate(doc.tables[0].rows):
    tr_pr = row._tr.get_or_add_trPr()
    set_true(tr_pr, "w:cantSplit")
    if ri == 0:
        set_true(tr_pr, "w:tblHeader")

doc.save(OUT)
print("saved:", OUT)
