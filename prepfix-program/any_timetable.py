"""
Any timetable -> the same data PREPFIX gets from a FET folder or the aSc PDFs.

For timetables NOT made with FET or aSc: typed in Excel or Word, or a PDF of them. PREPFIX only presents what the
school gives; it never makes or corrects the timetable. What the file(s) must have:

    * the school's name, e.g.  MAKINI PRI. SCHOOL      (inside the file, exactly the name the school is registered
                                                        under - the file's own name does not count)
    * the classes              a table per class (the class name above it, e.g. "GRADE 7 BLUE" / "FORM 2 EAST"),
                               or one master table with a class column (MON | 7B | ...)
    * the teachers' numbers    in each lesson box with the subject:  "MAT 12", "ENG/5", "KIS (7)", "12 SCI"
                               (a list "12 - MR. KAMAU J" anywhere in the files gives the teachers' names)
    * the time                 lessons numbered 1, 2, 3 ... and/or their times (8:00-8:40), breaks named
                               (BREAK, LUNCH, TEA ...)

Days can go down the side (MON, TUE ...) or across the top. A box two lessons wide (or two equal boxes side by side)
is a double lesson. Teacher timetables (one table per teacher, the classes in the boxes) are read too.

    data = read_files(["makini.xlsx"], log=print)        # .pdf  .xlsx/.xlsm  .docx  (several files together is fine)

A teachers' list (name and code, any layout, in PDF / Excel / Word / CSV) is matched to the codes in the timetable:
    names, rep = teacher_list(["teachers.xlsx"], codes=["1", "2", "KJ"])
"""
from __future__ import annotations

import re
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET


class ReadError(ValueError):
    pass


DAY_LABELS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
_DAYS = [
    r"MON(DAY)?|MO|JUMATATU",
    r"TUE(S|SDAY)?|TU|JUMANNE",
    r"WED(NESDAY)?|WE|JUMATANO",
    r"THU(R|RS|RSDAY)?|TH|ALHAMISI",
    r"FRI(DAY)?|FR|IJUMAA",
    r"SAT(URDAY)?|SA|JUMAMOSI",
    r"SUN(DAY)?|SU|JUMAPILI",
]
_DAY_RE = [re.compile(r"^(" + p + r")\.?$") for p in _DAYS]
TIME = re.compile(r"(\d{1,2})\s*[:.]\s*(\d{2})\s*(AM|PM|A\.M\.?|P\.M\.?)?\s*(?:-|–|—|TO|to)\s*"
                  r"(\d{1,2})\s*[:.]\s*(\d{2})\s*(AM|PM|A\.M\.?|P\.M\.?)?", re.I)
BREAK_WORDS = re.compile(r"\b(BREAK|LUNCH|TEA|RECESS|SNACKS?|HEALTH\s*BREAK|SHORT\s*BREAK|LONG\s*BREAK)\b", re.I)
PERIOD_NUM = re.compile(r"^(?:(?:LESSON|LSN|PERIOD|PRD|P|L)\s*\.?\s*)?(\d{1,2})(?:ST|ND|RD|TH)?\.?$", re.I)
SCHOOL_WORDS = re.compile(r"\b(SCHOOL|SCH|ACADEMY|COLLEGE|PRI|PRIM|PRIMARY|SEC|SECONDARY|HIGH|JUNIOR|J\.?S\.?S|"
                          r"COMPREHENSIVE|INSTITUTE|SEMINARY|SEN|SNR|SENIOR)\b\.?", re.I)
TITLE_WORDS = re.compile(r"^(MR|MRS|MS|MISS|MADAM|MDM|DR|TR|TCHR|SIR|REV|PASTOR|FR|SR|BRO|PROF|HON)\b\.?", re.I)
CLASS_HINT = re.compile(r"\b(FORM|GRADE|GRD|STD|STANDARD|CLASS|PP|PP1|PP2|PLAYGROUP|BABY\s*CLASS|F\d|G\d|JSS)\b", re.I)
NOT_LESSON = re.compile(r"^[\s\-–—_.xX*/\\]*$")


def _norm(s) -> str:
    return re.sub(r"\s+", " ", str(s if s is not None else "")).strip()


def day_of(text):
    t = re.sub(r"[^A-Z]", "", _norm(text).upper())
    if not t:
        return None
    for i, rx in enumerate(_DAY_RE):
        if rx.match(t):
            return i
    return None


_NUM_DAY = re.compile(r"^(?P<w>DAY|D|" + "|".join(_DAYS) + r")\.?\s*[-.]?\s*(?P<n>\d{1,2})$")


def numbered_day(text):
    """'SAT 1' / 'DAY 2' / 'D3' -> ('SAT', 1) / ('DAY', 2): days written as a number (day 1, day 2 ...)."""
    m = _NUM_DAY.match(re.sub(r"\s+", " ", _norm(text).upper()))
    if not m or not 1 <= int(m.group("n")) <= 7:
        return None
    return m.group("w"), int(m.group("n"))


def _day_entry(i, raw):
    """Day i as the file wrote it ("MONDAY", "DAY 2", "SAT 3"…). Its weekday: a weekday name gives it ("SAT 3" is a
    Saturday); "DAY 2" has none (a day of a cycle)."""
    if not raw:
        return {"label": DAY_LABELS[i], "wd": i + 1}
    nd = numbered_day(raw)
    if nd:
        w = day_of(nd[0]) if nd[0] not in ("DAY", "D") else None
        return {"label": raw, "wd": (w + 1) % 7 if w is not None else -1}
    w = day_of(raw)
    return {"label": raw, "wd": (w + 1) % 7 if w is not None else i + 1}


def numbered_days(labels):
    """True when the labels count the days (SAT 1, SAT 2 ... or DAY 1, DAY 2 ...) instead of naming them."""
    got = [numbered_day(x) for x in labels if x]
    got = [g for g in got if g]
    if not got:
        return False
    words = {w for w, _ in got}
    nums = {n for _, n in got}
    return len(words) == 1 and len(nums) >= 2


def _mins(h, m, ap):
    h, m = int(h), int(m)
    ap = (ap or "").upper().replace(".", "")
    if ap == "PM" and h < 12:
        h += 12
    elif ap == "AM" and h == 12:
        h = 0
    elif not ap and 1 <= h <= 6:                      # school day: 1:00 - 6:59 without am/pm is the afternoon
        h += 12
    return h * 60 + m


def time_of(text):
    m = TIME.search(_norm(text))
    if not m:
        return None
    a, b = _mins(m.group(1), m.group(2), m.group(3)), _mins(m.group(4), m.group(5), m.group(6) or m.group(3))
    if b <= a and b + 12 * 60 > a:
        b += 12 * 60
    return a, b


# =====================================================================================================================
# 1. the files -> regions: a grid of boxes + the lines of text above it
#    grid[r][c] = (text, box_id): boxes merged over several cells share one box_id
# =====================================================================================================================

class Region:
    def __init__(self, grid, above, src, sheet=""):
        self.grid, self.above, self.src, self.sheet = grid, above, src, sheet


def _pdf(path, log, tick=None):
    try:
        import pdfplumber
    except ImportError:
        raise ReadError("The PDF helper (pdfplumber) is missing. Start PREPFIX with Start PREPFIX.bat once.")
    regions, lines = [], []
    with pdfplumber.open(str(path)) as pdf:
        has_text = False
        npages = len(pdf.pages)
        for pno, page in enumerate(pdf.pages):
            if npages > 1:
                log(f"   page {pno + 1} of {npages} …")
            if tick:
                tick(pno / max(1, npages))
            words = page.extract_words(keep_blank_chars=False, use_text_flow=False)
            if words:
                has_text = True
            tables = [t for t in page.find_tables() if len(t.rows) >= 2]
            if not tables:
                tables = [t for t in page.find_tables({"vertical_strategy": "text", "horizontal_strategy": "lines"})
                          if len(t.rows) >= 2] or \
                         [t for t in page.find_tables({"vertical_strategy": "text", "horizontal_strategy": "text"})
                          if len(t.rows) >= 3]
            tables.sort(key=lambda t: (t.bbox[1], t.bbox[0]))
            in_table = lambda w: any(t.bbox[0] - 1 <= (w["x0"] + w["x1"]) / 2 <= t.bbox[2] + 1 and
                                     t.bbox[1] - 1 <= (w["top"] + w["bottom"]) / 2 <= t.bbox[3] + 1 for t in tables)
            free = [w for w in words if not in_table(w)]
            page_lines = _word_lines(free)
            lines += [x[1] for x in page_lines]
            prev = 0
            for t in tables:
                grid = _pdf_grid(t, words, f"p{pno}")
                if not grid:
                    continue
                above = [txt for top, txt in page_lines if prev - 2 <= top <= t.bbox[1] + 1]
                if not above:                                    # the heading may be beside it, or for all on the page
                    above = [txt for top, txt in page_lines if top <= t.bbox[1] + 1]
                regions.append(Region(grid, above, path.name, f"page {pno + 1}"))
                prev = t.bbox[3]
        if not has_text:
            raise ReadError(f"{path.name} has no text in it (a scan or a photo). Ask the school for the PDF saved "
                            "from Word or Excel, or the Word / Excel file itself.")
    return regions, lines


def _word_lines(words, tol=3):
    out = []
    for w in sorted(words, key=lambda w: (round(w["top"]), w["x0"])):
        if out and abs(out[-1][0] - w["top"]) <= tol:
            out[-1][1].append(w)
        else:
            out.append([w["top"], [w]])
    res = []
    for top, ws in out:
        ws.sort(key=lambda x: x["x0"])
        parts, last = [], None                                   # a wide gap on one line = two separate texts
        for w in ws:
            if last is not None and w["x0"] - last > 40:
                parts.append("   ")
            parts.append(w["text"] + " ")
            last = w["x1"]
        res.append((top, _norm("".join(parts).replace("    ", " | "))))
    return res


def _pdf_grid(table, words, tag):
    cells = [c for c in table.cells if c]
    if not cells:
        return None

    def edges(vals):
        out = []
        for v in sorted(vals):
            if not out or v - out[-1] > 2.5:
                out.append(v)
        return out
    xs = edges([c[0] for c in cells] + [c[2] for c in cells])
    ys = edges([c[1] for c in cells] + [c[3] for c in cells])
    near = lambda arr, v: min(range(len(arr)), key=lambda i: abs(arr[i] - v))
    R, C = len(ys) - 1, len(xs) - 1
    if R < 1 or C < 1:
        return None
    grid = [[("", None) for _ in range(C)] for _ in range(R)]
    for k, c in enumerate(cells):
        c0, c1, r0, r1 = near(xs, c[0]), near(xs, c[2]), near(ys, c[1]), near(ys, c[3])
        if c1 <= c0 or r1 <= r0:
            continue
        ws = [w for w in words if c[0] - 1 <= (w["x0"] + w["x1"]) / 2 <= c[2] + 1 and
              c[1] - 1 <= (w["top"] + w["bottom"]) / 2 <= c[3] + 1]
        txt = _cell_text(ws, c)
        for r in range(r0, r1):
            for cc in range(c0, c1):
                grid[r][cc] = (_norm(txt), f"{tag}-{id(table)}-{k}")
    return grid


def _cell_text(ws, box):
    """The words of one box, line by line. A word too long for the box is broken over two lines by the printer:
    "MAT" + "HS" -> "MATHS" (one word on the line and the two halves wider than the box)."""
    rows = []
    for w in sorted(ws, key=lambda w: (round(w["top"]), w["x0"])):
        if rows and abs(rows[-1][0] - w["top"]) <= 2:
            rows[-1][1].append(w)
        else:
            rows.append([w["top"], [w]])
    width = max(1.0, box[2] - box[0])
    out = ""
    prev = None
    for _, line in rows:
        line.sort(key=lambda w: w["x0"])
        for i, w in enumerate(line):
            if i == 0 and prev is not None:
                pw = prev[-1]
                split = len(prev) == 1 and re.fullmatch(r"[A-Za-z.]+", pw["text"]) and \
                    re.fullmatch(r"[A-Za-z.]+", w["text"]) and \
                    (pw["x1"] - pw["x0"]) + (w["x1"] - w["x0"]) > width * 0.85
                out += "" if split else " "
            elif i:
                out += " "
            out += w["text"]
        prev = line
    return _norm(out)


def _xlsx(path, log):
    try:
        import openpyxl
    except ImportError:
        raise ReadError("The Excel helper (openpyxl) is missing. Start PREPFIX with Start PREPFIX.bat once.")
    try:
        wb = openpyxl.load_workbook(str(path), data_only=True)
    except Exception as e:
        raise ReadError(f"{path.name} could not be opened as an Excel file: {e}")
    regions, lines = [], []
    for ws in wb.worksheets:
        if ws.sheet_state != "visible":
            continue
        R, C = ws.max_row or 0, ws.max_column or 0
        if not R or not C:
            continue
        R, C = min(R, 3000), min(C, 300)
        grid = [[("", f"{ws.title}!{r}:{c}") for c in range(C)] for r in range(R)]
        for r, row in enumerate(ws.iter_rows(min_row=1, max_row=R, max_col=C, values_only=True)):
            for c, v in enumerate(row):
                if v is not None:
                    if hasattr(v, "strftime"):                   # a time typed as a time: 08:00
                        v = v.strftime("%H:%M") if hasattr(v, "hour") else str(v)
                    grid[r][c] = (_norm(v), grid[r][c][1])
        for mr in ws.merged_cells.ranges:
            r0, c0, r1, c1 = mr.min_row - 1, mr.min_col - 1, mr.max_row - 1, mr.max_col - 1
            if r0 >= R or c0 >= C:
                continue
            txt, bid = grid[r0][c0]
            for r in range(r0, min(r1, R - 1) + 1):
                for c in range(c0, min(c1, C - 1) + 1):
                    grid[r][c] = (txt, bid)
        # the sheet's own heading rows (few filled boxes) are its lines too
        for r in range(R):
            vals = []
            for c in range(C):
                t, b = grid[r][c]
                if t and (not vals or vals[-1][1] != b):
                    vals.append((t, b))
            if 1 <= len(vals) <= 3:
                lines.append(" ".join(v[0] for v in vals))
        regions.append(Region(grid, [], path.name, ws.title))
    return regions, lines


W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def _docx(path, log):
    try:
        z = zipfile.ZipFile(str(path))
        root = ET.fromstring(z.read("word/document.xml"))
        extra = []
        for n in z.namelist():                                  # the school's name is often in the page header
            if re.match(r"word/header\d*\.xml$", n):
                extra.append(ET.fromstring(z.read(n)))
    except Exception as e:
        raise ReadError(f"{path.name} could not be opened as a Word file (.docx): {e}")

    def text(el):
        out = []
        for node in el.iter():
            if node.tag == W + "t" and node.text:
                out.append(node.text)
            elif node.tag in (W + "tab",):
                out.append(" ")
            elif node.tag in (W + "br", W + "cr"):
                out.append(" ")
            elif node.tag == W + "p":
                out.append(" ")
        return _norm("".join(out))

    regions, lines = [], []
    for h in extra:
        for p in h.iter(W + "p"):
            t = text(p)
            if t:
                lines.append(t)
    body = root.find(W + "body")
    pending = []
    tcount = [0]

    def table(tbl):
        tcount[0] += 1
        rows, vopen = [], {}
        for r_i, tr in enumerate(tbl.findall(W + "tr")):
            row, col = [], 0
            for tc in tr.findall(W + "tc"):
                pr = tc.find(W + "tcPr")
                span, vm = 1, None
                if pr is not None:
                    gs = pr.find(W + "gridSpan")
                    if gs is not None:
                        span = int(gs.get(W + "val", "1") or 1)
                    v = pr.find(W + "vMerge")
                    if v is not None:
                        vm = v.get(W + "val", "continue")
                txt = text(tc)
                if vm == "continue" and col in vopen:
                    txt, bid = vopen[col]
                else:
                    bid = f"d{tcount[0]}-{r_i}-{col}"
                    if vm == "restart":
                        vopen[col] = (txt, bid)
                    else:
                        vopen.pop(col, None)
                for k in range(span):
                    row.append((txt, bid))
                col += span
            rows.append(row)
        width = max((len(r) for r in rows), default=0)
        for r in rows:
            while len(r) < width:
                r.append(("", f"pad{id(r)}-{len(r)}"))
        return rows

    def walk(el):
        for ch in el:
            if ch.tag == W + "p":
                t = text(ch)
                if t:
                    pending.append(t)
                    lines.append(t)
            elif ch.tag == W + "tbl":
                g = table(ch)
                # a table inside a table cell (a layout table) is read as its own table
                regions.append(Region(g, list(pending[-6:]), path.name))
                pending.clear()
                for inner in ch.iter(W + "tbl"):
                    if inner is not ch:
                        regions.append(Region(table(inner), [], path.name))
            elif ch.tag in (W + "sdt", W + "sdtContent", W + "customXml"):
                walk(ch)
    if body is not None:
        walk(body)
    return regions, lines


def load(paths, log=print, tick=None):
    """tick(fraction 0..1) shows how far the reading has got."""
    regions, lines = [], []
    paths = [Path(p) for p in paths]
    for i, p in enumerate(paths):
        part = (lambda f, i=i: tick((i + f) / len(paths))) if tick else None
        log(f"⏳ Reading {p.name} ({i + 1} of {len(paths)}) …")
        if part:
            part(0)
        ext = p.suffix.lower()
        if ext == ".pdf":
            rg, ln = _pdf(p, log, part)
        elif ext in (".xlsx", ".xlsm"):
            rg, ln = _xlsx(p, log)
        elif ext == ".docx":
            rg, ln = _docx(p, log)
        elif ext in (".xls", ".doc"):
            raise ReadError(f"{p.name} is an old {ext} file. Open it in {'Excel' if ext == '.xls' else 'Word'} and "
                            f"Save As {'.xlsx' if ext == '.xls' else '.docx'} (or as PDF), then add it again.")
        else:
            raise ReadError(f"{p.name}: PREPFIX reads PDF, Excel (.xlsx) and Word (.docx) timetables.")
        log(f"   ✔ {p.name}: {len(rg)} table(s)")
        if part:
            part(1)
        if ext != ".xlsx" and ext != ".xlsm":                    # heading rows inside a table count as lines too
            for r in rg:
                for row in r.grid:
                    vals = _row_texts(row)
                    if 1 <= len(vals) <= 3:
                        ln.append(" ".join(vals))
        regions += rg
        lines += ln
    return regions, lines


# =====================================================================================================================
# 2. the school's name and the timetable's name
# =====================================================================================================================

_DROP = re.compile(r"\b(CLASS(ES)?|TEACHERS?'?|MASTER|LESSONS?|SCHOOL\s+TIME\s*-?\s*TABLES?|TIME\s*-?\s*TABLES?|"
                   r"TERM\s*(ONE|TWO|THREE|I{1,3}|[123])|(19|20)\d\d|REVISED|DRAFT|FINAL|VERSION\s*\d*|"
                   r"FOR\s+THE\s+YEAR|YEAR|WEEKLY|SCHEDULE)\b", re.I)
_COMMON = {"ST", "SAINT", "THE", "OF", "AND", "SCHOOL", "SCH", "HIGH", "GIRLS", "BOYS", "SEC", "SECONDARY", "SENIOR",
           "SEN", "JUNIOR", "MIXED", "DAY", "BOARDING", "ACADEMY", "PRIMARY", "PRI", "PRIM", "COMPREHENSIVE",
           "NATIONAL", "COUNTY", "SUB", "EXTRA", "COLLEGE", "SNR", "JSS", "INSTITUTE", "SEMINARY", "GIRL", "BOY", "S"}


def _school_part(line):
    """'MAKINI PRI. SCHOOL - TERM 1 2027 TIMETABLE' -> 'MAKINI PRI. SCHOOL'   (or '' when the line names no school)."""
    line = _norm(line)
    if not SCHOOL_WORDS.search(line) or re.search(r"\b(P\.?\s*O\.?\s*BOX|BOX|TEL|EMAIL|E-MAIL|MOTTO|WWW)\b", line, re.I):
        return ""
    best = ""
    for part in re.split(r"\s[-–—|:,]\s|\s*\|\s*|[,;]", line):
        if SCHOOL_WORDS.search(part):
            cut = _norm(_DROP.sub(" ", part)).strip(" -–—:.,")
            cut = re.sub(r"(?i)^(NAME\s+OF\s+(THE\s+)?SCHOOL|SCHOOL\s*NAME)\s*[:\-]?\s*", "", cut)
            words = [w for w in re.sub(r"[^A-Z0-9 ]+", " ", cut.upper()).split()]
            if any(w not in _COMMON and not w.isdigit() for w in words) and SCHOOL_WORDS.search(cut) and \
                    len(words) <= 9 and len(cut) > len(best):
                best = cut
    return best.upper()


def find_schools(lines):
    """Every school's name written INSIDE the file(s), the most often written first."""
    count, first = Counter(), {}
    for i, ln in enumerate(lines):
        s = _school_part(ln)
        if s:
            k = re.sub(r"[^A-Z0-9]", "", s)
            count[k] += 1
            first.setdefault(k, (i, s))
    return [first[k][1] for k in sorted(count, key=lambda k: (-count[k], first[k][0]))]


def find_school(lines, paths=()):
    """The school's name written inside the file(s). The file's own name does not count: the name must be in the
    timetable itself, exactly as the school is registered."""
    got = find_schools(lines)
    return got[0] if got else ""


def find_title(lines, school):
    for ln in lines:
        m = re.search(r"\bTERM\s*(ONE|TWO|THREE|I{1,3}|[123])\b(?:\s*[,/-]?\s*(?:19|20)\d\d)?", ln, re.I) or \
            re.search(r"\b(?:19|20)\d\d\s*[,/-]?\s*TERM\s*(ONE|TWO|THREE|I{1,3}|[123])\b", ln, re.I)
        if m:
            t = _norm(m.group(0)).upper().strip(" -–,:")
            t = re.sub(r"\bTIME\s*-?\s*TABLES?\b", "", t).strip()
            return _norm(t)
    return ""


# =====================================================================================================================
# 3. the tables -> lessons
# =====================================================================================================================

def _cell_kind(text):
    """'L' a lesson number, 'T' a time only, 'B' a break, 'D' a day, '' other."""
    t = _norm(text)
    if not t:
        return ""
    if day_of(t) is not None:
        return "D"
    tm = TIME.search(t)
    rest = _norm(TIME.sub(" ", t))
    if BREAK_WORDS.search(rest) or re.fullmatch(r"(?i)B\s*R\s*E\s*A\s*K|L\s*U\s*N\s*C\s*H", rest):
        return "B"
    if PERIOD_NUM.match(rest):
        return "L"
    if tm and not rest:
        return "T"
    return ""


def _blocks(region):
    """Split a region into timetable blocks. -> list of (grid, above_lines)."""
    g = region.grid
    R = len(g)
    if not R:
        return []
    C = max(len(r) for r in g)

    def kinds(r):
        return [_cell_kind(g[r][c][0]) if c < len(g[r]) else "" for c in range(C)]

    def is_header(r):
        k = kinds(r)
        seen, n = set(), Counter()
        for c in range(C):
            if k[c] in ("L", "T") and g[r][c][1] not in seen:
                seen.add(g[r][c][1])
                n[k[c]] += 1
        return n["L"] >= 2 or n["T"] >= 2

    def is_day_header(r):
        seen = set()
        for c in range(C):
            if c < len(g[r]) and day_of(g[r][c][0]) is not None:
                seen.add(day_of(g[r][c][0]))
        return len(seen) >= 3

    heads = [r for r in range(R) if is_header(r)]
    # a time row right under (or above) the numbers row belongs to the same header
    hdr_rows = []
    for r in heads:
        if hdr_rows and r - hdr_rows[-1][-1] == 1:
            hdr_rows[-1].append(r)
        else:
            hdr_rows.append([r])
    blocks = []
    if hdr_rows:
        for i, hr in enumerate(hdr_rows):
            top = hr[0]
            if top > 0 and is_day_header(top - 1):            # days across, the lesson numbers under them
                top -= 1
            end = hdr_rows[i + 1][0] if i + 1 < len(hdr_rows) else R
            if i + 1 < len(hdr_rows) and hdr_rows[i + 1][0] > 0 and is_day_header(hdr_rows[i + 1][0] - 1):
                end = hdr_rows[i + 1][0] - 1
            prev_end = (hdr_rows[i - 1][-1] + 1) if i else 0
            # heading rows between the last block and this header: few filled boxes = a title, e.g. "GRADE 7 BLUE"
            above, k = [], top - 1
            while k >= prev_end:
                vals = _row_texts(g[k])
                if not vals:
                    k -= 1
                    continue
                if len(vals) > 4:
                    break
                above.insert(0, " ".join(vals))
                k -= 1
            # rows of this block that end in a title for the next table are trimmed by _rows (no day / class there)
            sub = [g[r] for r in range(top, end)]
            blocks.append((sub, (region.above if i == 0 else []) + above, len(hr) + (hr[0] - top),
                           region.sheet))
        return blocks
    # days across the top, lessons down the side: turn it round
    for r in range(R):
        if is_day_header(r):
            if True:
                T = [[g[rr][c] if c < len(g[rr]) else ("", f"t{rr}{c}") for rr in range(r, R)] for c in range(C)]
                sub = Region(T, region.above + [" ".join(_row_texts(g[k])) for k in range(r) if _row_texts(g[k])],
                             region.src, region.sheet)
                # in the turned table the lesson numbers / times are in the first row
                got = _blocks_turned(sub)
                if got:
                    return got
            break
    return []


def _blocks_turned(region):
    g = region.grid
    if not g:
        return []
    # find the first column with lesson numbers / times (it is now a row)
    heads = []
    for r in range(min(5, len(g))):
        ks = [_cell_kind(t) for t, _ in g[r]]
        if sum(1 for k in ks if k == "L") >= 2 or sum(1 for k in ks if k == "T") >= 2:
            heads.append(r)
    if not heads:
        return []
    rest = [row for i, row in enumerate(g) if i not in heads]
    return [([g[r] for r in heads] + rest, region.above, len(heads), region.sheet)]


def _row_texts(row):
    out, seen = [], set()
    for t, b in row:
        if t and b not in seen:
            seen.add(b)
            out.append(t)
    return out


def _class_from(lines, school_key, sheet=""):
    """The class (or teacher) a table belongs to, from the lines above it."""
    cand = list(reversed(lines)) + ([sheet] if sheet and not re.fullmatch(r"(?i)sheet\s*\d*|page \d+", sheet) else [])
    for ln in cand:
        ln = _norm(ln)
        if not ln:
            continue
        if school_key and re.sub(r"[^A-Z0-9]", "", ln.upper()).startswith(school_key[:12]) and \
                not re.search(r"(?i)\b(CLASS|TEACHER|GRADE|FORM)\s*[:\-]", ln):
            continue
        m = re.search(r"(?i)\bTEACHER(?:'S)?\s*(?:NAME)?\s*[:\-]\s*(.+)$", ln)
        if m:
            return "teacher", _clean_entity(m.group(1))
        if TITLE_WORDS.match(ln) and len(ln.split()) <= 6:
            return "teacher", _clean_entity(ln)
        m = re.search(r"(?i)\bCLASS\s*[:\-]\s*(.+)$", ln)
        if m:
            return "class", _clean_entity(m.group(1))
        m = re.search(r"(?i)\b((?:FORM|GRADE|GRD|STD|STANDARD|CLASS|PP|JSS)\s*\.?\s*\d{0,2}\s*[A-Z0-9 ]{0,14})", ln)
        if m and re.search(r"\d|PP", m.group(1).upper()):
            return "class", _clean_entity(m.group(1))
        if re.fullmatch(r"(?i)\d{1,2}\s*[A-Z]{1,8}\d?|[A-Z]{1,2}\s*\d{1,2}\s*[A-Z]{0,8}", ln) and len(ln) <= 14:
            return "class", _clean_entity(ln)
    return "", ""


def _clean_entity(s):
    s = _norm(re.sub(r"(?i)\b(TIME\s*-?\s*TABLES?|TERM\s*(ONE|TWO|THREE|I{1,3}|[123])|(19|20)\d\d|CLASS\s*:|"
                     r"TEACHER\s*:)", " ", s))
    return s.strip(" -–:,|").upper()


def _is_person(s):
    s = _norm(s)
    return bool(TITLE_WORDS.match(s)) or bool(re.search(r"(?i)\b(MR|MRS|MS|MISS|MADAM|TR|DR)\b\.?\s+\w", s))


def _period_cols(rows, nhead):
    """Columns -> period: {col: dict(kind 'L'/'B', num, start, end, label, day)}; the first lesson column."""
    head = rows[:nhead]
    C = max(len(r) for r in rows)
    info = {}
    counted = numbered_days([r[c][0] for r in head for c in range(len(r))])
    for c in range(C):
        texts = []
        day = None
        for r in head:
            if c < len(r):
                t = r[c][0]
                if counted and numbered_day(t):
                    day = numbered_day(t)[1] - 1
                elif day_of(t) is not None:
                    day = day_of(t)
                elif t and t not in texts:
                    texts.append(t)
        joined = " ".join(texts)
        k = _cell_kind(joined) if joined else ""
        if not k:
            # "1  8:00-8:40" in one box, or the number and time in two header rows
            ks = [_cell_kind(t) for t in texts]
            k = "B" if "B" in ks else "L" if "L" in ks else "T" if "T" in ks else ""
        tm = time_of(joined)
        num = None
        for t in texts:
            m = PERIOD_NUM.match(_norm(TIME.sub(" ", t)))
            if m:
                num = int(m.group(1))
        label = _norm(TIME.sub(" ", joined))
        if k or day is not None:
            mt = TIME.search(joined)
            info[c] = {"kind": "B" if k == "B" else ("L" if k in ("L", "T") else ""), "num": num,
                       "start": tm[0] if tm else None, "end": tm[1] if tm else None,
                       "label": label, "day": day,
                       "traw": _norm(mt.group(0)) if mt else ""}          # the time exactly as written
    # days across: a day written once over its lessons (merged or not) covers the columns to its right
    cur = None
    for c in range(C):
        if c in info:
            if info[c]["day"] is not None:
                cur = info[c]["day"]
            elif cur is not None and info[c]["kind"]:
                info[c]["day"] = cur
    info = {c: v for c, v in info.items() if v["kind"]}
    first = min(info) if info else None
    return info, first


def _break_columns(rows, nhead, cols):
    """A column with only a time on top whose boxes say B-R-E-A-K (or are all one box) is a break."""
    for c, v in cols.items():
        if v["kind"] != "L" or v["num"] is not None:
            continue
        body = [r[c] for r in rows[nhead:] if c < len(r)]
        texts = [t for t, _ in body if t]
        if not texts:
            continue
        joined = re.sub(r"[^A-Z]", "", "".join(dict.fromkeys(t.upper() for t in texts)))
        ids = {b for t, b in body if t}
        if BREAK_WORDS.search(joined) or (len(ids) == 1 and len(body) >= 3 and all(t for t, _ in body)) or \
                all(len(re.sub(r"[^A-Z]", "", t.upper())) <= 1 for t in texts):
            v["kind"] = "B"
            v["label"] = v["label"] or (BREAK_WORDS.search(" ".join(texts)) or [None])[0] or "BREAK"


def split_cell(text, codes_known, class_names=None, teacher_page=False):
    """'MAT 12' -> ('MAT', ['12'])   on a teacher page: 'MAT 7B' -> ('MAT', ['7B'])."""
    t = _norm(text)
    if not t or NOT_LESSON.match(t):
        return "", []
    if BREAK_WORDS.fullmatch(t.strip(" .")):
        return "", []
    who = []
    spans = []
    for m in re.finditer(r"[A-Za-z0-9][A-Za-z0-9.&']*", t):
        tok = m.group(0).rstrip(".")
        up = tok.upper()
        if teacher_page:
            hit = (class_names and re.sub(r"[^A-Z0-9]", "", up) in class_names) or \
                  re.fullmatch(r"\d{1,2}[A-Z]{1,8}\d?|[FG]\d{1,2}[A-Z]{0,8}", up)
        else:
            hit = re.fullmatch(r"(?:T|TR|TCH)?\.?\d{1,3}", up) or up in codes_known
        if hit:
            code = re.sub(r"^(TCH|TR|T)\.?(?=\d)", "", up) if not teacher_page else up
            if code not in who:
                who.append(code)
            spans.append((m.start(), m.end()))
    subj = t
    for a, b in reversed(spans):
        subj = subj[:a] + " " + subj[b:]
    subj = re.sub(r"(?i)\b(DOUBLE|DBL)\b", " ", subj)
    subj = re.sub(r"[()\[\]{}]", " ", subj)
    subj = re.sub(r"\s*/\s*", "/", subj)
    subj = _norm(re.sub(r"\s*[-–—:,;]\s*", " ", subj)).strip(" /.-")
    subj = re.sub(r"/{2,}", "/", subj)
    return subj.upper(), who


def find_key(regions, lines, timetable_ids):
    """Teachers' numbers -> names, from a list anywhere in the files ('12 | MR. KAMAU J' or '12 - Mrs Wanjiku')."""
    key = {}

    def is_name(s):
        s = _norm(s)
        words = re.findall(r"[A-Za-z]{2,}", s)
        return (_is_person(s) or len(words) >= 2) and not re.search(r"\d{2,}", s) and \
            day_of(s) is None and not BREAK_WORDS.search(s) and len(s) <= 45

    def code_of(s):
        m = re.fullmatch(r"(?:T|TR|TCH|NO)?\.?\s*(\d{1,3})\.?", _norm(s).upper())
        return m.group(1) if m else None
    for rg in regions:
        for r, row in enumerate(rg.grid):
            if any(day_of(t) is not None for t, _ in row):
                continue
            vals = []
            for t, b in row:
                if t and (not vals or vals[-1][1] != b):
                    vals.append((t, b))
            texts = [v[0] for v in vals]
            for i in range(len(texts) - 1):
                a, b = texts[i], texts[i + 1]
                if code_of(a) and is_name(b):
                    key.setdefault(code_of(a), _norm(b).upper())
                elif code_of(b) and is_name(a) and not (i + 2 < len(texts) and code_of(texts[i + 2]) is None
                                                         and is_name(texts[i + 2])):
                    key.setdefault(code_of(b), _norm(a).upper())
    for ln in lines:
        for m in re.finditer(r"(?:^|\s{2,}|\|)\s*(?:T|TR|NO)?\.?\s*(\d{1,3})\s*[.\-–:)=]+\s*([A-Za-z][A-Za-z.' ]{3,40}?)"
                             r"(?=\s*(?:\||\s{2,}|\(|$|\s-\s))", ln):
            if is_name(m.group(2)):
                key.setdefault(m.group(1), _norm(m.group(2)).upper().strip(" ."))
    return key


def read_files(paths, log=print, progress=None) -> dict:
    """progress(0..100): how far the reading has got (the window shows it as a bar)."""
    paths = [Path(p) for p in paths]
    bar = (lambda v: progress(max(0, min(100, int(v))))) if progress else (lambda v: None)
    regions, lines = load(paths, log, tick=lambda f: bar(5 + 55 * f))
    bar(62)
    log("⏳ Finding the school's name and the timetables (days, lessons, times) …")
    schools_in = find_schools(lines + [ln for rg in regions for ln in rg.above])
    school = schools_in[0] if schools_in else ""
    if not school:                                        # PREPFIX says so (or offers TEST SCHOOL to Cyrus Ireri)
        log("⚠ The school's name was not found inside the file(s).")
    skey = re.sub(r"[^A-Z0-9]", "", school.upper())
    title = find_title(lines + [ln for rg in regions for ln in rg.above], school)

    # ---- blocks
    blocks, timetable_rows = [], set()
    last = None
    for rg in regions:
        got = _blocks(rg)
        if not got and last and rg.grid and abs(max(len(r) for r in rg.grid) - len(last[0][0])) <= 0 and \
                any(day_of(t) is not None for row in rg.grid for t, _ in row[:3]):
            # a table carried on to the next page without its heading row: it uses the heading from before
            got = [(last[0][:last[2]] + rg.grid, last[1], last[2], last[3])]
        if got:
            last = got[-1]
        for rows, above, nhead, sheet in got:
            blocks.append((rows, above, nhead, sheet, rg))
            for row in rows:
                for r, rr in enumerate(rg.grid):
                    if rr is row:
                        timetable_rows.add((id(rg), r))
    if not blocks:
        raise ReadError("No timetable grid was found: PREPFIX looks for a table with the days (MON, TUE ...) and the "
                        "lessons (1, 2, 3 ... or their times 8:00-8:40).")
    key = find_key(regions, lines, timetable_rows)
    known_codes = {k.upper() for k in key}
    bar(70)
    log(f"⏳ Reading the lesson boxes ({len(blocks)} timetable(s)) …")
    counted_log = []
    raw_days = {}                                     # each day's name exactly as the file writes it

    # ---- every block -> boxes: (kind, owner, day, period column info, text, box id)
    boxes = []
    period_sets = []
    for rows, above, nhead, sheet, rg in blocks:
        cols, first = _period_cols(rows, nhead)
        if first is None or sum(1 for v in cols.values() if v["kind"] == "L") < 2:
            continue
        _break_columns(rows, nhead, cols)
        # number lessons that have only a time
        n = 0
        for c in sorted(cols):
            v = cols[c]
            if v["kind"] == "L":
                n += 1
                if v["num"] is None:
                    v["num"] = n
        period_sets.append(cols)
        kind0, owner0 = _class_from(above, skey, sheet)
        day_cur, day_across = None, any(v["day"] is not None for v in cols.values())
        days_seen, ents_seen = False, False
        counted = numbered_days([row[c][0] for row in rows[nhead:] for c in range(min(first, len(row)))])
        for row in rows[nhead:]:
            labels = [row[c][0] for c in range(min(first, len(row))) if row[c][0]]
            if not any(t for t, _ in row):
                day_cur = None                                   # an empty row ends the day (and often the table)
                continue
            if counted:                                          # SAT 1, SAT 2 ... / DAY 1, DAY 2 ...: day 1, day 2 ...
                nd = [x for x in labels if numbered_day(x)]
                dl = [numbered_day(x)[1] - 1 for x in nd]
                for x in nd:
                    raw_days.setdefault(numbered_day(x)[1] - 1, _norm(x))
                for x in nd:
                    if x.upper() not in counted_log:
                        counted_log.append(x.upper())
                ents = [x for x in labels if not numbered_day(x) and day_of(x) is None and not TIME.fullmatch(x)
                        and not PERIOD_NUM.match(x)]
            else:
                dl = [day_of(x) for x in labels if day_of(x) is not None]
                for x in labels:
                    if day_of(x) is not None:
                        raw_days.setdefault(day_of(x), _norm(x))
                ents = [x for x in labels if day_of(x) is None and not TIME.fullmatch(x) and not PERIOD_NUM.match(x)]
            if dl:
                day_cur = dl[0]
                days_seen = True
                ents_seen = ents_seen or bool(ents)
            elif not day_across:
                if days_seen and not ents_seen:
                    break                                        # a class table has ended: a title or a list follows
                if not ents:
                    continue
            owner, kind = (ents[0].upper(), "class") if ents else (owner0, kind0 or "class")
            if ents and (_is_person(ents[0]) or kind0 == "teacher" and not CLASS_HINT.search(ents[0])):
                kind = "teacher"
            if not owner:
                continue
            for c in sorted(cols):
                if c >= len(row):
                    continue
                v = cols[c]
                d = v["day"] if v["day"] is not None else day_cur
                if d is None or v["kind"] != "L":
                    continue
                t, b = row[c]
                if not t:
                    continue
                boxes.append({"kind": kind, "owner": _norm(owner).upper(), "d": d, "col": v, "text": t, "bid": b,
                              "row_owner": bool(ents) and kind == "class"})
    if not boxes:
        raise ReadError("The tables were found but no lessons could be read. Each lesson box should have the subject "
                        "and the teacher's number (e.g. MAT 12), with the days down the side or across the top, and "
                        "each table needs its class name above it (e.g. GRADE 7 BLUE) or a class column.")

    # ---- one list of periods for everyone
    def pkey(v):
        if v["kind"] == "L":
            return ("L", v["num"])
        return ("B", v["start"], (v["label"] or "BREAK").upper())
    by_len = sorted(period_sets, key=lambda s: -len(s))
    periods, order = [], []
    for cs in by_len:
        last = -1
        for c in sorted(cs):
            k = pkey(cs[c])
            if k in order:
                last = order.index(k)
                if cs[c]["start"] is not None and periods[last]["start"] is None:
                    periods[last]["start"], periods[last]["end"] = cs[c]["start"], cs[c]["end"]
                    periods[last]["traw"] = cs[c].get("traw", "")
                continue
            order.insert(last + 1, k)
            v = cs[c]
            periods.insert(last + 1, {"brk": v["kind"] == "B", "start": v["start"], "end": v["end"],
                                      "label": (v["label"] or "BREAK").upper() if v["kind"] == "B" else "",
                                      "num": v["num"], "traw": v.get("traw", ""), "plab": v["label"] or ""})
            last += 1
    idx = {k: i for i, k in enumerate(order)}
    # 1:00 - 6:59 without am/pm is read as the afternoon; when the next lesson starts earlier in the morning
    # (6:00-7:00 then 7:00-8:00) it was the morning
    for i in range(len(periods) - 2, -1, -1):
        a, b = periods[i], periods[i + 1]
        if a["start"] and b["start"] and a["start"] >= 13 * 60 and a["start"] > b["start"] and \
                0 <= a["start"] - 12 * 60 <= b["start"]:
            a["start"] -= 12 * 60
            if a["end"]:
                a["end"] -= 12 * 60
    n = 0
    for p in periods:
        p["start"], p["end"] = p["start"] or 0, p["end"] or 0
        raw, plab = p.pop("traw", ""), p.pop("plab", "")
        p["time"] = raw or (f"{p['start'] // 60}:{p['start'] % 60:02d}-{p['end'] // 60}:{p['end'] % 60:02d}" if p["end"] else "")
        p["pm"] = p["start"] >= 13 * 60
        if not p["brk"]:
            n += 1
            p["label"], p["n"] = plab or f"L{n}", n           # the lesson's own name as written (L1… only if none)
        p.pop("num", None)
    P = len(periods)

    # ---- boxes -> lessons (a box over two lessons, or two equal boxes side by side, is a double)
    class_names = {re.sub(r"[^A-Z0-9]", "", b["owner"]) for b in boxes if b["kind"] == "class"}
    cls_box = [b for b in boxes if b["kind"] == "class"]
    per_owner = defaultdict(list)
    for b in boxes:
        b["j"] = idx[pkey(b["col"])]
        if b["kind"] == "class":
            b["s"], b["who"] = split_cell(b["text"], known_codes)
        else:
            b["s"], b["who"] = split_cell(b["text"], set(), class_names, teacher_page=True)
            b["who"] = [_match_class(x, class_names, cls_box) for x in b["who"]]
        if b["s"] or b["who"]:
            per_owner[(b["kind"], b["owner"], b["d"])].append(b)

    def apart_in_time(j1, j2):
        """Two lessons side by side with time between them (a break not written as a column) are not a double."""
        a, b = periods[j1], periods[j2]
        return bool(a["end"] and b["start"] and b["start"] - a["end"] > 5)

    runs = []                                                  # (kind, owner, d, [j...], subject, who)
    for (kind, owner, d), bs in per_owner.items():
        bs.sort(key=lambda b: b["j"])
        cur = None
        for b in bs:
            if cur and b["j"] == cur["js"][-1] + 1 and len(cur["js"]) < 3 and not apart_in_time(cur["js"][-1], b["j"]) \
                    and (b["bid"] == cur["bid"] or (b["s"], b["who"]) == (cur["s"], cur["who"])):
                cur["js"].append(b["j"])
                continue
            cur = {"kind": kind, "owner": owner, "d": d, "js": [b["j"]], "s": b["s"], "who": list(b["who"]),
                   "bid": b["bid"]}
            runs.append(cur)

    lessons = {}

    def add(d, js, subj, classes, teachers, apart=False):
        # apart: each class table's lesson is its own lesson. The same teacher in two classes at one time is then a
        # collision the check shows (it may be one lesson taught to the classes together; the school decides)
        k = (d, tuple(js), subj, tuple(sorted(teachers)) if teachers else tuple(sorted(classes)),
             tuple(sorted(classes)) if apart else ())
        L = lessons.setdefault(k, {"d": d, "js": list(js), "c": [], "s": subj, "t": []})
        if len(js) > len(L["js"]):
            L["js"] = list(js)
        for c in classes:
            if c not in L["c"]:
                L["c"].append(c)
        for t in teachers:
            if t not in L["t"]:
                L["t"].append(t)

    names = dict(key)
    if cls_box:
        for r in runs:
            if r["kind"] == "class":
                add(r["d"], r["js"], r["s"], [r["owner"]], r["who"], apart=True)
        # teacher tables next to class tables only give names to numbers (matched by where they teach)
        votes = defaultdict(Counter)
        slots = defaultdict(set)
        for L in lessons.values():
            for j in L["js"]:
                for c in L["c"]:
                    for t in L["t"]:
                        slots[(L["d"], j, re.sub(r"[^A-Z0-9]", "", c))].add(t)
        for r in runs:
            if r["kind"] != "teacher":
                continue
            own = re.search(r"\((?:T\.?\s*)?(\d{1,3})\)|\b(?:NO\.?|T\.?)\s*(\d{1,3})\b|^(\d{1,3})\b", r["owner"])
            if own:
                names.setdefault(next(g for g in own.groups() if g), re.sub(r"[(\[]?\b(?:NO\.?|T\.?)?\s*\d{1,3}\b[)\]]?", "", r["owner"]).strip(" -–:"))
                continue
            for j in r["js"]:
                for c in r["who"]:
                    for t in slots.get((r["d"], j, re.sub(r"[^A-Z0-9]", "", c)), ()):
                        votes[t][r["owner"]] += 1
        used = set(names.values())
        for v, code, nm in sorted(((v, code, nm) for code, cn in votes.items() for nm, v in cn.items()), reverse=True):
            if code not in names and nm not in used:
                names[code] = nm
                used.add(nm)
    else:
        for r in runs:
            own = re.search(r"\((?:T\.?\s*)?(\d{1,3})\)|\b(?:NO\.?|T\.?)\s*(\d{1,3})\b", r["owner"])
            code = next(g for g in own.groups() if g) if own else r["owner"]
            names.setdefault(code, r["owner"])
            add(r["d"], r["js"], r["s"], r["who"], [code])

    bar(82)
    log("⏳ Matching the teachers' numbers to their names …")
    lesson_list = sorted(lessons.values(), key=lambda L: (L["d"], L["js"][0]))
    used_codes = {t for L in lesson_list for t in L["t"]}
    for t in used_codes:
        names.setdefault(t, t)
    names = {k: v for k, v in names.items() if k in used_codes}
    try:                                                       # a teachers' list in the same files: name + code
        got, _r = teacher_list(codes=sorted(used_codes), loose=False, rows=[_row_texts(r) for rg in regions for r in rg.grid] +
                               [_line_cells(ln) for ln in lines], log=log)
        for c, nm in got.items():
            if names.get(c, c) == c:
                names[c] = nm
    except Exception:
        pass

    # ---- grids, exactly like the FET / aSc ones
    D = max(5, max((L["d"] for L in lesson_list), default=4) + 1)
    blank = lambda: [["" for _ in range(P)] for _ in range(D)]

    def nat(s):
        return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", s)]
    cname = sorted({c for L in lesson_list for c in L["c"]}, key=nat)
    tcode = sorted(names, key=nat)
    tg = {c: blank() for c in tcode}
    cg = {c: blank() for c in cname}
    mg = {c: blank() for c in cname}

    def put(grid, dd, j, cell, span):
        old = grid[dd][j]
        if isinstance(old, dict):
            for k, v in cell.items():
                if k in ("s", "t", "c") and v and v not in old.get(k, "").split(" / "):
                    old[k] = (old[k] + " / " + v) if old.get(k) else v
            return
        if old == "^":
            return
        grid[dd][j] = dict(cell)
        for k in range(1, span):
            if j + k < P and grid[dd][j + k] == "":
                grid[dd][j + k] = "^"

    out_lessons = []
    for L in lesson_list:
        js = sorted(L["js"])
        j, span = js[0], len(js)
        dbl = {"g": "DBL"} if span > 1 else {}
        codes = L["t"]
        subj = L["s"] or "—"
        for t in codes:
            put(tg[t], L["d"], j, {"c": ", ".join(L["c"]), "s": subj,
                                   **({"t": ", ".join(codes)} if len(codes) > 1 else {}), **dbl}, span)
        for c in L["c"]:
            put(cg[c], L["d"], j, {"s": subj, **({"t": ", ".join(codes)} if codes else {}), **dbl}, span)
            put(mg[c], L["d"], j, {"c": c, "s": subj, **({"t": ", ".join(codes)} if codes else {}), **dbl}, span)
        out_lessons.append({"d": L["d"], "p": j, "n": span, "c": list(L["c"]), "s": subj, "t": list(codes), "r": []})
    for g in list(cg.values()) + list(tg.values()) + list(mg.values()):
        for row in g:
            for j, p in enumerate(periods):
                if p["brk"] and row[j] == "":
                    row[j] = "X"

    load_ = lambda g: sum(1 for row in g for c in row if isinstance(c, dict) or c == "^")
    il = [x for x in (school, title) if x]
    data = {
        "format": 2,
        "periods": periods,
        "days": [_day_entry(i, raw_days.get(i)) for i in range(D)],
        "teachers": [{"id": f"T{i + 1}", "code": c, "name": names[c], "grid": tg[c], "load": load_(tg[c])}
                     for i, c in enumerate(tcode)],
        "classes": [{"id": f"C{i + 1}", "name": c, "grid": cg[c]} for i, c in enumerate(cname)],
        "master": [{"id": f"M{i + 1}", "name": c, "grid": mg[c]} for i, c in enumerate(cname)],
        "rooms": [],
        "institution": " ".join(il),
        "institution_lines": il,
        "institutions": {"classes": " ".join(il)},
        "colours": {},
        "fet": {"version": "", "when": ""},
        "source": "School file (" + ", ".join(p.name for p in paths) + ")",
        "school_found": school,
        "schools_found": schools_in,
        "title_found": title,
        "_lessons": out_lessons,
        "_unplaced": [],
        "_given": {"classes": any(b["kind"] == "class" and not b.get("row_owner") for b in boxes),
                   "master": any(b.get("row_owner") for b in boxes),
                   "teachers": any(b["kind"] == "teacher" for b in boxes)},
    }
    if not cname or len(out_lessons) < 5 * len(cname):
        raise ReadError("The timetable could not be read clearly (too few lessons for "
                        f"{len(cname)} class(es)). Ask the school for the Word or Excel file, or a PDF saved from it "
                        "with the table lines showing.")
    bar(92)
    data["_clashes"] = []                     # not looked for: PREPFIX shows what was imported, as it is
    no_t = sum(1 for L in out_lessons if not L["t"])
    unnamed = [c for c in tcode if names[c] == c and not _name_like(c)]
    data["_report"] = {"no_teacher": no_t, "unnamed": unnamed, "timed": sum(1 for p in periods if p["end"]),
                       "key": len(key), "counted_days": counted_log}
    log(f"✔ {school}: {len(tcode)} teachers · {len(cname)} classes · {len(out_lessons)} lessons · {D} days · "
        f"{n} lessons a day")
    if no_t:
        log(f"⚠ {no_t} lesson(s) have no teacher's number in their box.")
    if unnamed:
        log(f"ℹ {len(unnamed)} teacher number(s) have no name (add a list like “12 - MR. KAMAU J” to the file): "
            + ", ".join(unnamed[:15]))
    if not data["_report"]["timed"]:
        log("⚠ No lesson times were found (e.g. 8:00-8:40). The timetables will show lesson numbers only.")
    if counted_log:
        log(f"ℹ The days are numbered in the file ({', '.join(counted_log[:7])}): read as day 1, day 2 … = "
            + ", ".join(DAY_LABELS[:D]) + ".")
    bar(100)
    return data


def collisions(data):
    """Every teacher or class in two places at the same time, from the lessons read.
    -> [{"kind": "teacher"/"class", "who", "day", "period", "time", "what": [...], "msg"}]"""
    P, D = data["periods"], [d["label"] for d in data["days"]]
    tname = {t["code"]: t["name"] for t in data["teachers"]}
    by = defaultdict(list)
    for i, L in enumerate(data["_lessons"]):
        for k in range(L.get("n", 1)):
            p = L["p"] + k
            if p >= len(P) or P[p]["brk"]:
                continue
            for t in L["t"]:
                by[("teacher", t, L["d"], p)].append(i)
            for c in L["c"]:
                by[("class", c, L["d"], p)].append(i)
    out = []
    for (kind, who, d, p), ids in sorted(by.items(), key=lambda kv: (kv[0][2], kv[0][3], kv[0][0], str(kv[0][1]))):
        ids = sorted(set(ids))
        if len(ids) < 2:
            continue
        les = [data["_lessons"][i] for i in ids]
        if kind == "teacher":
            nm = tname.get(who, who)
            show = nm if nm == who else f"{nm} ({who})"
            what = [f"{', '.join(L['c'])} {L['s']}" for L in les]
            same = len({L["s"] for L in les}) == 1
            note = "  (same subject: if it is one lesson taught to these classes together, it can stay)" if same else ""
        else:
            show = who
            what = [f"{L['s']} ({', '.join(tname.get(t, t) for t in L['t'])})" if L["t"] else L["s"] for L in les]
            note = ""
        when = f"{D[d]} {P[p]['label']}" + (f" ({P[p]['time']})" if P[p].get("time") else "")
        out.append({"kind": kind, "who": show, "day": D[d], "period": P[p]["label"], "time": P[p].get("time", ""),
                    "what": what, "msg": f"{show} – {when}: " + "  AND  ".join(what) + note})
    return out


def _canon(name):
    k = re.sub(r"[^A-Z0-9]", "", (name or "").upper())
    return re.sub(r"^(FORM|GRADE|GRD|STANDARD|STD|CLASS|F|G|S)(?=\d)", "", k)


def _match_class(tok, class_names, cls_box):
    """A class written short on a teacher's table ("G7B", "7B", "F2E") -> the class's own name ("GRADE 7B")."""
    owners = {}
    for b in cls_box:
        owners.setdefault(_canon(b["owner"]), b["owner"])
    k = _canon(tok)
    if k in owners:
        return owners[k]
    for ck in sorted(owners, key=len):
        if ck.endswith(k) or k.endswith(ck):
            return owners[ck]
    return tok.upper()


# =====================================================================================================================
# 4. a teachers' list: name + code (+ anything else: subjects, phone ...) -> {code in the timetable: name}
# =====================================================================================================================

def code_key(s) -> str:
    """'T05' / 'Tr. 5' / '5' -> '5';  'k.j' -> 'KJ'."""
    k = re.sub(r"[^A-Z0-9]", "", _norm(s).upper())
    m = re.fullmatch(r"(?:TCH|TR|T|NO)?0*(\d{1,4})", k)
    return m.group(1) if m else k


def code_index(codes):
    """({key: the timetable's code}, [codes too alike to match]).  'T5' and '5' in ONE timetable are two teachers, so a
    list's "5" could be either: those are never matched by guessing."""
    by = {}
    for c in codes:
        by.setdefault(code_key(c), []).append(c)
    return {k: v[0] for k, v in by.items() if k and len(v) == 1}, [c for v in by.values() if len(v) > 1 for c in v]


def nameless(t) -> bool:
    """The timetable gave this teacher no name (empty, or only the code again: '12', 'Teacher 12')."""
    nm = _norm(t.get("name") or "")
    return not nm or code_key(re.sub(r"(?i)^teacher\s*", "", nm)) == code_key(t.get("code", ""))


_TITLES = {"MR", "MRS", "MS", "MISS", "MDM", "MADAM", "DR", "PROF", "REV", "FR", "SR", "TR", "MWALIMU", "TEACHER", "PST"}


def same_person(a, b) -> bool:
    """'MR. KAMAU J' and 'JOHN KAMAU' share a name; 'MR. KAMAU' and 'MRS. ACHIENG' do not."""
    w = lambda s: {x for x in re.findall(r"[A-Z']{3,}", _norm(s).upper()) if x not in _TITLES}
    a1, b1 = w(a), w(b)
    return not a1 or not b1 or bool(a1 & b1)


def put_names(teachers, listed, by_key=False) -> dict:
    """Names from a list go ONLY to teachers the timetable left without a name (or whose name came from a list before).
    A name the timetable itself has is never changed. listed: {code: name}, or {code_key: name} with by_key.
    -> {"filled": [codes], "differ": [(code, the timetable's name, the list's name)], "same": n}"""
    ix, _clash = code_index([t.get("code", "") for t in teachers])
    want = {c: listed[k] for k, c in ix.items() if k in listed} if by_key else listed
    out = {"filled": [], "differ": [], "same": 0}
    for t in teachers:
        nm = _norm(want.get(t.get("code")) or "")
        if not nm:
            continue
        if nameless(t) or t.get("nl"):
            if t.get("name") != nm:
                out["filled"].append(t["code"])
            t["name"], t["nl"] = nm, 1                       # nl: this name came from a list
        elif same_person(t["name"], nm):
            out["same"] += 1
        else:
            out["differ"].append((t["code"], t["name"], nm))
    return out


def _one_word_name(s) -> bool:
    # one name, with or without initials: 'WANJIRU', 'OKOTH P', 'J. K. MAINA'
    return bool(re.fullmatch(r"(?:[A-Za-z]\.?\s*){0,2}(?<![A-Za-z])[A-Za-z][A-Za-z']{3,24}(?:\s+[A-Za-z]\.?){0,2}", _norm(s))) and day_of(_norm(s)) is None and \
        not BREAK_WORDS.search(_norm(s)) and _norm(s).upper() not in ("NAME", "NAMES", "CODE", "CODES", "TEACHER", "TEACHERS", "NUMBER")


def code_is_name(c) -> bool:
    """The school used the teacher's name itself as the code (often in FET): 'MR. KAMAU', 'WANJIRU'."""
    return _name_like(c) or _one_word_name(c)


def _split_known(r, want):
    """'KJ  MR. KAMAU JOHN' or 'WANJIRU 5' written as one piece: parted at the timetable's own code."""
    if len(r) != 1:
        return r
    w = _norm(r[0]).split(" ")
    if len(w) > 1:
        if code_key(w[0].strip(".-:)")) in want:
            return [w[0].strip(".-:)"), " ".join(w[1:]).strip(" .-:")]
        if code_key(w[-1].strip(".-:()")) in want:
            return [" ".join(w[:-1]).strip(" .-:("), w[-1].strip(".-:()")]
    return r


def _name_like(s) -> bool:
    s = _norm(s)
    if not s or len(s) > 50 or re.search(r"\d|/|@", s) or day_of(s) is not None or BREAK_WORDS.search(s):
        return False
    words = re.findall(r"[A-Za-z][A-Za-z'.-]+", s)
    return _is_person(s) or len(words) >= 2


def _line_cells(ln):
    """'12 - MR. KAMAU J (MAT/PHY)' -> ['12', 'MR. KAMAU J', 'MAT/PHY']."""
    ln = _norm(ln)
    cells = [c.strip(" .") for c in re.split(r"\s+[-–—:=|]\s+|\s*[|\t;]\s*|\s{3,}|[()\[\]]|,\s*", ln) if c and c.strip(" .")]
    out = []
    for c in cells:                                         # '12. MR KAMAU' / 'MR KAMAU 12' in one piece
        m = re.fullmatch(r"(\d{1,4})[.)]?\s+(.+)", c) or re.fullmatch(r"(.+?)\s+(\d{1,4})", c)
        out += [m.group(1), m.group(2)] if m and (_name_like(m.group(1)) or _name_like(m.group(2))) else [c]
    return out


def text_rows(text):
    """A pasted list: every line as cells (tabs from Excel, dashes, commas or spaces between them)."""
    return [r for r in (_line_cells(ln) if "\t" not in ln else [_norm(c) for c in ln.split("\t") if _norm(c)]
                        for ln in str(text or "").splitlines()) if r]


def list_rows(paths, log=print):
    """Every row of every table and every line of text in the files, as lists of cell texts."""
    rows = []
    rest = []
    for p in paths:
        p = Path(p)
        if p.suffix.lower() in (".csv", ".txt"):
            raw = p.read_bytes()
            for enc in ("utf-8-sig", "cp1252", "latin-1"):
                try:
                    text = raw.decode(enc)
                    break
                except UnicodeDecodeError:
                    continue
            import csv
            import io
            if p.suffix.lower() == ".csv":
                rows += [[_norm(c) for c in r if _norm(c)] for r in csv.reader(io.StringIO(text))]
            else:
                rows += [_line_cells(ln) for ln in text.splitlines()]
        else:
            rest.append(p)
    if rest:
        regions, lines = load(rest, log)
        for rg in regions:
            for row in rg.grid:
                vals = _row_texts(row)
                if len(vals) == 1:
                    vals = _line_cells(vals[0])
                rows.append(vals)
        rows += [_line_cells(ln) for ln in lines]
    return [r for r in rows if r]


def teacher_list(paths=None, codes=(), rows=None, log=print, loose=True):
    """-> ({timetable code: name}, report).  The code column is the one whose values are the timetable's teacher codes;
    the name column the one with people's names. A list with a heading row (CODE / NO / INITIALS, NAME) is read by it."""
    if rows is None:
        rows = list_rows(paths, log)
    # loose: a file that IS a teachers' list. Inside a timetable (loose=False) '5 MATHS' is a lesson, never a name.
    want, clash = code_index(codes)
    if want and loose:
        rows = [_split_known(r, want) for r in rows]
    # a heading row says which column is which
    head_code = head_name = None
    for r in rows[:40]:
        up = [x.upper() for x in r]
        nc = [i for i, x in enumerate(up) if re.fullmatch(r"(TEACHER'?S?\s*)?(CODE|NO\.?|NUMBER|NUM|SHORT\s*NAME|"
                                                           r"INITIALS?|ABBR\.?|ABBREVIATION|T\.?\s*NO\.?|TSC\s*NO\.?)", x)]
        nn = [i for i, x in enumerate(up) if re.fullmatch(r"(TEACHER'?S?\s*)?(FULL\s*)?NAMES?(\s*OF\s*TEACHERS?)?|"
                                                           r"TEACHERS?", x)]
        if nc and nn:
            head_code, head_name, head_row = nc, nn[0], r
            break
    in_name_col = lambda r: loose and head_name is not None and head_name < len(r) and _one_word_name(r[head_name])
    good = [r for r in rows if (any(_name_like(x) for x in r) or in_name_col(r)) and not any(day_of(x) is not None for x in r)
            and not (head_code and r is head_row)]
    width = max((len(r) for r in good), default=0)

    def hits(i):
        return sum(1 for r in good if i < len(r) and code_key(r[i]) in want) if want else \
            sum(1 for r in good if i < len(r) and re.fullmatch(r"[A-Z0-9.]{1,6}", r[i].upper()))

    def serial(i):
        """The column only counts the lines (1, 2, 3 …): S/NO, not the teachers' codes."""
        v = [int(m.group(0)) for r in good if i < len(r) for m in [re.fullmatch(r"\d{1,3}", _norm(r[i]).rstrip("."))] if m]
        return len(v) >= 3 and all(b == a + 1 for a, b in zip(v, v[1:]))
    cols = list(head_code) if head_code else list(range(width))
    if len(cols) > 1 and any(hits(i) and not serial(i) for i in cols):       # a real code column beside the counting one
        top = max(hits(i) for i in cols if not serial(i))
        if top * 2 >= max(hits(i) for i in cols):
            cols = [i for i in cols if not serial(i)]
    ci = max(cols, key=hits) if cols else 0
    ni = head_name if head_name is not None else \
        max((i for i in range(width) if i != ci), key=lambda i: sum(1 for r in good if i < len(r) and _name_like(r[i])),
            default=None)
    out, listed, seen = {}, [], {}
    if want and loose:                                       # also the lines whose name is one word only
        good = good + [r for r in rows if r not in good and len(r) == 2 and any(_one_word_name(x) for x in r)
                       and not (head_code and r is head_row)]
    for r in good:
        if ci < len(r) and ni is not None and ni < len(r) and (_name_like(r[ni]) or in_name_col(r)) and \
                (not want or code_key(r[ci]) in want or head_code):
            k, nm = code_key(r[ci]), r[ni]
        elif want and ci < len(r) and ni is not None and ni < len(r) and _name_like(r[ni]) and \
                re.fullmatch(r"(?:T|TR|TCH)?\.?\d{1,3}", _norm(r[ci]).upper()):
            k, nm = code_key(r[ci]), r[ni]                    # a teacher of the list who is not in this timetable
        elif loose and len(r) == 2 and want and sum(code_key(x) in want for x in r) == 1 and any(_one_word_name(x) for x in r
                                                                                       if code_key(x) not in want):
            k = next(code_key(x) for x in r if code_key(x) in want)      # '5  WANJIRU': a code and one single name
            nm = next(x for x in r if code_key(x) not in want)
        else:                                                # a line written the other way round: 'Mrs X ..... 4'
            names_ = [x for x in r if _name_like(x)]
            cs = [x for x in r if not _name_like(x) and (code_key(x) in want if want else
                                                          re.fullmatch(r"[A-Z0-9.]{1,6}", x.upper()))]
            if len(names_) != 1 or not cs:
                continue
            k, nm = code_key(cs[-1]), names_[0]
        nm = re.sub(r"\.{2,}.*$", "", _norm(nm))
        if not k or len(k) > 8:
            continue
        listed.append(k)
        nm = _norm(nm).upper().strip(" .,-")
        if nm and nm not in seen.setdefault(k, []):
            seen[k].append(nm)
        if k in want and want[k] not in out:
            out[want[k]] = nm
    twice = {}                                               # one code, two DIFFERENT people in the list: nobody can say who it is
    for k, v in seen.items():
        if len(v) > 1 and not all(same_person(v[0], x) for x in v[1:]):
            twice[want.get(k, k)] = v
            out.pop(want.get(k), None)
    rep = {"twice": twice, "clash": clash, "all": {k: v[0] for k, v in seen.items() if v and want.get(k, k) not in twice},
           "listed": len(set(listed)), "matched": len(out),
           "not_in_list": [c for c in codes if c not in out],
           "not_in_timetable": sorted({k for k in listed if k not in want}, key=lambda x: (len(x), x))}
    return out, rep
