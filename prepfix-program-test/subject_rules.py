"""
SUBJECT ERRORS IN A CLASS'S WEEK (checked on every timetable PREPFIX opens, whatever made it)
DEVELOPED BY CYRUS IRERI 0720872582

    problems(data) -> [{"kind", "cls", "subject", "day", "d", "cells": [(d, p), ...], "teachers": [...], "label", "msg"}]

1. DOUBLE + SINGLE ON THE SAME DAY: a class has a double lesson of a subject (MATHS DBL, MATHS D, two lessons in a
   row) and another lesson of the same subject on the same day.                              kind "dbl_single"
2. A SUBJECT WITH MORE THAN 5 LESSONS A WEEK (Monday to Friday): at most 2 of it on any day, and at least 1 every
   day (5 days with 1, the extra ones make some days 2 - never 3).            kind "too_many" / "missing_day"

Data is the PREPFIX timetable dict: "days", "periods" (with "brk"), "classes" [{name, grid}], a lesson box is a dict
{s, t, c, r ...}, "^" = the next lesson of a double. Nothing is changed.
"""
from __future__ import annotations

import re

WEEKDAYS = ("MO", "TU", "WE", "TH", "FR")
_DBL = re.compile(r"(?:^|[\s/(\[-])(DBL|DOUBLE|D)\)?\]?\s*$")


def subject_key(s) -> str:
    """MATHS DBL, MATHS D, MATHS (D), MATHS 2 -> MATHS."""
    k = re.sub(r"\s+", " ", str(s or "").upper()).strip()
    k = _DBL.sub("", k).strip(" -/([")
    k = re.sub(r"\s*\d+$", "", k).strip()
    return k


def is_double_label(s) -> bool:
    return bool(_DBL.search(re.sub(r"\s+", " ", str(s or "").upper()).strip()))


def _codes(t):
    return [x.strip() for x in re.split(r"\s*(?:,|/|&|\+)\s*", str(t or "")) if x.strip()]


def sessions(row, periods):
    """One day of a class -> [(subject key, [periods], length, label)]. A double is "^" after the lesson, or the
    same subject in two lessons next to each other (no break between)."""
    out, p = [], 0
    while p < len(row):
        c = row[p]
        if not (isinstance(c, dict) and c.get("s")):
            p += 1
            continue
        k, ps = subject_key(c["s"]), [p]
        q = p + 1
        while q < len(row):
            nxt = row[q]
            brk = q < len(periods) and periods[q].get("brk")
            if nxt == "^":
                ps.append(q)
            elif isinstance(nxt, dict) and not brk and subject_key(nxt.get("s")) == k and k:
                ps.append(q)
            else:
                break
            q += 1
        n = len(ps)
        if n == 1 and is_double_label(c["s"]):
            n = 2                                     # one box that says DBL / D counts as a double
        out.append((k, ps, n, str(c["s"])))
        p = q
    return out


def problems(data) -> list:
    days = [str(d.get("label", "")) for d in (data or {}).get("days", [])]
    periods = (data or {}).get("periods", [])
    lab = lambda p: periods[p].get("label", f"L{p + 1}") if p < len(periods) else f"L{p + 1}"
    week = [d for d, x in enumerate(days) if x.strip().upper()[:2] in WEEKDAYS] or list(range(min(5, len(days))))
    out = []
    for cl in (data or {}).get("classes", []):
        name = str(cl.get("name", ""))
        grid = cl.get("grid", [])
        per = {}                                      # subject -> {day: [sessions]}
        for d in week:
            row = grid[d] if d < len(grid) else []
            for k, ps, n, raw in sessions(row, periods):
                if k:
                    per.setdefault(k, {}).setdefault(d, []).append((ps, n, raw))
        for k in sorted(per):
            byday = per[k]
            total = sum(n for d in byday for _, n, _ in byday[d])
            for d in week:
                ss = byday.get(d, [])
                cnt = sum(n for _, n, _ in ss)
                cells = [(d, p) for ps, _, _ in ss for p in ps]
                tch = sorted({t for ps, _, _ in ss for p in ps for t in _codes(
                    (grid[d][ps[0]] if isinstance(grid[d][ps[0]], dict) else {}).get("t"))})
                when = ", ".join((lab(ps[0]) + ("–" + lab(ps[-1]) if len(ps) > 1 else "")) + (" (double)" if n >= 2 else "")
                                 for ps, n, _ in ss)
                dname = days[d] if d < len(days) else f"day {d + 1}"
                if any(n >= 2 for _, n, _ in ss) and len(ss) >= 2:
                    out.append({"kind": "dbl_single", "cls": name, "subject": k, "day": dname, "d": d, "cells": cells,
                                "teachers": tch, "label": "DBL + SINGLE",
                                "msg": f"{name} – {dname}: {k} double AND single on the same day ({when})"})
                elif total > 5 and cnt > 2:
                    out.append({"kind": "too_many", "cls": name, "subject": k, "day": dname, "d": d, "cells": cells,
                                "teachers": tch, "label": f"{cnt} IN A DAY",
                                "msg": f"{name} – {dname}: {cnt} {k} lessons ({when}) — {k} has {total} a week, "
                                       "so at most 2 a day"})
                elif total > 5 and cnt == 0:
                    out.append({"kind": "missing_day", "cls": name, "subject": k, "day": dname, "d": d, "cells": [],
                                "teachers": [], "label": "",
                                "msg": f"{name} – {dname}: no {k} — {k} has {total} lessons a week, so every day "
                                       "needs at least 1"})
    return out
