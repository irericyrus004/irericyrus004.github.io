"""Shared look and background-task plumbing for the Ireri window."""
import queue
import threading
import traceback
import sys
import tkinter as tk
from tkinter import ttk, messagebox

import prepfix_core as core
import requests

BODY = ("Segoe UI", 11)                 # normal text: regular weight
SEMI = ("Segoe UI Semibold", 11)        # buttons, tabs, headings: semibold
LINE = "#B8C0CC"                        # soft grey border (navy only for the active tab)
YELLOW = "#FFE14D"            # whatever is touched (hover / pressed / selected) turns yellow
NAVY, NAVY2, GREEN, GOLD, CREAM, INK, MUTED, RED = ("#12284C", "#0B1B36", "#1E7F5C", "#C9A227", "#FBF6EA",
                                                    "#1F2937", "#4B5563", "#B42318")


def style(root):
    st = ttk.Style(root)
    try:
        st.theme_use("clam")
    except tk.TclError:
        pass
    st.configure(".", font=BODY, background=CREAM, foreground=INK)          # body text is regular weight
    st.configure("TFrame", background=CREAM)
    st.configure("Card.TFrame", background="white")
    st.configure("TLabel", background=CREAM)
    st.configure("Card.TLabel", background="white")
    st.configure("CardMuted.TLabel", background="white", foreground=MUTED)
    st.configure("H.TLabel", background="white", foreground=GREEN, font=("Segoe UI Semibold", 14))      # titles: green semibold
    st.configure("Big.TLabel", background="white", foreground=GREEN, font=("Segoe UI Semibold", 18))
    st.configure("Ok.TLabel", background="white", foreground=GREEN, font=SEMI)
    st.configure("Bad.TLabel", background="white", foreground=RED, font=SEMI)
    st.configure("TNotebook", background=CREAM, borderwidth=1, bordercolor=LINE, lightcolor=LINE, darkcolor=LINE)
    st.configure("TNotebook.Tab", padding=(20, 9), font=SEMI, borderwidth=1,
                 bordercolor=LINE, lightcolor=LINE, darkcolor=LINE)
    st.map("TNotebook.Tab", background=[("selected", "white"), ("active", YELLOW)], foreground=[("selected", NAVY), ("active", NAVY2)])
    st.configure("TButton", font=SEMI, padding=(14, 8), borderwidth=1, bordercolor=LINE, lightcolor="white", darkcolor=LINE)
    st.map("TButton", background=[("pressed", "#F5C400"), ("active", YELLOW)], foreground=[("active", NAVY2), ("pressed", NAVY2)],
           lightcolor=[("active", YELLOW), ("pressed", "#F5C400")])
    st.configure("TMenubutton", font=SEMI, padding=(12, 6), bordercolor=LINE)
    st.map("TMenubutton", background=[("pressed", "#F5C400"), ("active", YELLOW)], foreground=[("active", NAVY2)])
    st.configure("Accent.TButton", background=GREEN, foreground="white", font=("Segoe UI Semibold", 12),
                 padding=(20, 10), borderwidth=1, bordercolor=GREEN)
    st.map("Accent.TButton", background=[("disabled", "#9BB8AC"), ("pressed", "#F5C400"), ("active", YELLOW)],
           foreground=[("active", NAVY2), ("pressed", NAVY2)])
    st.configure("Gold.TButton", background=GOLD, foreground=NAVY2, font=SEMI,
                 padding=(16, 8), borderwidth=1, bordercolor=GOLD)
    st.map("Gold.TButton", background=[("pressed", "#F5C400"), ("active", YELLOW)], foreground=[("active", NAVY2)])
    # the two TEST buttons, each its own colour so they are never mixed up: app = purple, PREPFIX = blue
    # the four steps on the Schools tab: green = done, orange = not yet (strong colour below = press now)
    st.configure("StepDone.TButton", background="#D6F0DF", foreground="#14613F")
    st.map("StepDone.TButton", background=[("pressed", "#A9DDBD"), ("active", "#BDE6CC")], foreground=[("active", "#14613F")])
    st.configure("StepWait.TButton", background="#FFD9B0", foreground="#8A3B00")
    st.map("StepWait.TButton", background=[("disabled", "#FFD9B0"), ("pressed", "#FFC285"), ("active", "#FFCB96")],
           foreground=[("disabled", "#8A3B00"), ("active", "#8A3B00")])
    st.configure("TestApp.TButton", background="#6A1B9A", foreground="white", font=SEMI,
                 padding=(14, 8), borderwidth=1, bordercolor="#6A1B9A")
    st.map("TestApp.TButton", background=[("pressed", "#4A126C"), ("active", "#8E44AD")], foreground=[("active", "white"), ("pressed", "white")])
    st.configure("TestProg.TButton", background="#0D47A1", foreground="white", font=SEMI,
                 padding=(14, 8), borderwidth=1, bordercolor="#0D47A1")
    st.map("TestProg.TButton", background=[("pressed", "#082F6B"), ("active", "#1E6FD9")], foreground=[("active", "white"), ("pressed", "white")])
    st.configure("Treeview", font=BODY, rowheight=34, borderwidth=1, bordercolor=LINE, lightcolor=LINE, darkcolor=LINE)
    st.map("Treeview", background=[("selected", YELLOW)], foreground=[("selected", NAVY2)])
    st.configure("Treeview.Heading", font=SEMI, foreground=NAVY, background="#E7F2EC",
                 relief="solid", borderwidth=1, bordercolor=LINE, lightcolor=LINE, darkcolor=LINE, padding=(8, 8))
    st.map("Treeview.Heading", background=[("active", YELLOW)], foreground=[("active", NAVY2)])
    st.configure("TCombobox", bordercolor=LINE, lightcolor=LINE, darkcolor=LINE)
    st.configure("TEntry", bordercolor=LINE, lightcolor=LINE, darkcolor=LINE)
    st.configure("Horizontal.TProgressbar", troughcolor="#EDE6D3", background=GREEN)
    try:                                                  # the bottom bar: fills up and shows its percentage inside
        st.layout("Pct.Horizontal.TProgressbar",
                  [("Horizontal.Progressbar.trough", {"sticky": "nswe", "children": [
                      ("Horizontal.Progressbar.pbar", {"side": "left", "sticky": "ns"})]}),
                   ("Horizontal.Progressbar.label", {"sticky": ""})])
        st.configure("Pct.Horizontal.TProgressbar", troughcolor="#EDE6D3", background=GREEN, thickness=20,
                     text="", foreground=NAVY, font=("Segoe UI Semibold", 10), anchor="center")
    except tk.TclError:
        pass
    st.configure("TCheckbutton", background="white")


# ---------------------------------------------------------------- READABLE TEXT SIZE + GREEN TITLES
import tkinter.font as _tkf


def bold_everything(root):
    """Text stays easy to read: the standard fonts and any widget with its own font get one point bigger (also dialogs opened later).
    Weight is NOT forced: body text is regular, only titles and buttons are semibold/bold."""
    for n in ("TkDefaultFont", "TkTextFont", "TkMenuFont", "TkHeadingFont", "TkCaptionFont", "TkSmallCaptionFont",
              "TkTooltipFont", "TkFixedFont"):
        try:
            nf = _tkf.nametofont(n)
            sz = nf.actual("size")
            nf.configure(weight="normal", size=sz + 1 if sz > 0 else sz - 1)         # regular weight, one point bigger
        except tk.TclError:
            pass

    def one(w):
        if isinstance(w, ttk.Treeview):
            grid_lines(w)
            return
        try:
            f = w.cget("font")
        except (tk.TclError, AttributeError):
            return
        if not f or getattr(w, "_pfx_bold", None) is not None:
            return
        try:
            ft = _tkf.Font(root=w, font=f).copy()
            sz = ft.actual("size")
            ft.configure(size=sz + 1 if sz > 0 else sz - 1)                          # keep the widget's own weight, one point bigger
            w.configure(font=ft)
            w._pfx_bold = ft                                    # keep the font alive
        except (tk.TclError, AttributeError):
            pass

    def walk(w):
        one(w)
        for c in w.winfo_children():
            walk(c)
    walk(root)
    root.bind_all("<Map>", lambda e: one(e.widget), add="+")


class SectionTitle(tk.Frame):
    """A section title: green bold words with a thin gold line under them (same gold as the header rule)."""

    def __init__(self, parent, text="", size=13, bg="white"):
        super().__init__(parent, bg=bg)
        self._lbl = tk.Label(self, text=text, bg=bg, fg=GREEN, font=("Segoe UI Semibold", size), anchor="w")
        self._lbl.pack(fill="x")
        tk.Frame(self, bg=GOLD, height=2).pack(fill="x", pady=(1, 4))

    def configure(self, cnf=None, **kw):
        if "text" in kw:
            self._lbl.configure(text=kw.pop("text"))
        if kw or cnf:
            super().configure(cnf, **kw)
    config = configure


def title_label(parent, **kw):
    """Drop-in for the title labels (style H.TLabel / Big.TLabel): green bold with a gold underline.
    Short field names (those with a fixed width) stay ordinary labels."""
    if "width" in kw or "style" not in kw:
        return ttk.Label(parent, **kw)
    big = kw["style"] == "Big.TLabel"
    return SectionTitle(parent, text=kw.get("text", ""), size=17 if big else 13, bg=kw.get("background", "white"))


GRID = "#7C8AA0"                                           # table grid lines


def grid_lines(tree, color=GRID):
    """Draws a line under every row and between every column of a Treeview (Tk has no cell borders of its own).
    The lines are 1px frames placed over the table; they follow scrolling, resizing and new rows."""
    if getattr(tree, "_pfx_grid", None) is not None:
        return
    pool = {"h": [], "v": []}
    tree._pfx_grid = pool
    sig = {"v": None}

    def line(kind, i):
        lst = pool[kind]
        while len(lst) <= i:
            f = tk.Frame(tree, bg=color, bd=0, highlightthickness=0)
            lst.append(f)
        return lst[i]

    def hide_extra(kind, used):
        for f in pool[kind][used:]:
            f.place_forget()

    def cols():
        dc = tree.cget("displaycolumns")
        dc = tree.tk.splitlist(dc) if isinstance(dc, str) else dc
        dc = [str(c) for c in dc]
        allc = [str(c) for c in tree.tk.splitlist(tree.cget("columns"))]
        if not dc or "#all" in dc:
            return allc
        return [allc[int(c)] if str(c).isdigit() else c for c in dc]

    def shown():                                             # every row on show, the unfolded ones under a row too
        out = []
        def walk(p):
            for iid in tree.get_children(p):
                out.append(iid)
                if tree.item(iid, "open"):
                    walk(iid)
        walk("")
        return out

    def x0():                                                # the ▸ column at the left, when the table has one
        try:
            return int(tree.column("#0", "width")) if "tree" in str(tree.cget("show")) else 0
        except tk.TclError:
            return 0

    def redraw():
        rows = []
        for iid in shown():
            bb = tree.bbox(iid)
            if bb:
                rows.append(bb)
        if not rows:
            hide_extra("h", 0)
            hide_extra("v", 0)
            return
        w = tree.winfo_width()
        y0 = min(b[1] for b in rows)
        y1 = max(b[1] + b[3] for b in rows)
        for i, b in enumerate(rows):                         # a line under every row
            line("h", i).place(x=0, y=b[1] + b[3] - 1, width=w, height=1)
        hide_extra("h", len(rows))
        total = (x0() + sum(int(tree.column(c, "width")) for c in cols())) or 1
        off = int(round(tree.xview()[0] * total))
        x, n = x0() - off, 0
        if x0() and 0 < x < w + 1:                           # the line after the ▸ column
            line("v", n).place(x=x - 1, y=y0, width=1, height=y1 - y0)
            n += 1
        for c in cols():                                     # a line between every column
            x += int(tree.column(c, "width"))
            if 0 < x < w + 1:
                line("v", n).place(x=x - 1, y=y0, width=1, height=y1 - y0)
                n += 1
        hide_extra("v", n)

    def poll():
        try:
            key = (tuple(shown()), tree.yview(), tree.xview(), tree.winfo_width(), tree.winfo_height(),
                   tuple(tree.column(c, "width") for c in cols()), tree.winfo_ismapped())
            if key != sig["v"]:
                sig["v"] = key
                if key[-1]:
                    redraw()
            tree.after(120, poll)
        except tk.TclError:
            pass                                             # the table was closed
    tree.after(50, poll)



def hover_rows(tree):
    """The row under the mouse turns yellow (the selected row is yellow too)."""
    tree.tag_configure("hover", background=YELLOW)
    st = {"iid": None, "odd": False}

    def undo():
        iid = st["iid"]
        if iid is not None and tree.exists(iid):
            t = [x for x in tree.item(iid, "tags") if x != "hover"]
            tree.item(iid, tags=tuple(t + (["odd"] if st["odd"] else [])))
        st["iid"] = None

    def move(e):
        iid = tree.identify_row(e.y)
        if iid == st["iid"]:
            return
        undo()
        if iid and tree.exists(iid):
            t = list(tree.item(iid, "tags"))
            st["iid"], st["odd"] = iid, "odd" in t
            tree.item(iid, tags=tuple([x for x in t if x != "odd"] + ["hover"]))   # the stripe tint steps aside
    tree.bind("<Motion>", move, add="+")
    tree.bind("<Leave>", lambda e: undo(), add="+")


class PctBar(tk.Canvas):
    """The bottom progress bar. It draws its own percentage (e.g. "45 %") in the middle, so the number is always
    visible whatever the Windows theme. Same small interface as ttk.Progressbar: stop(), configure(mode=), ["value"]."""

    def __init__(self, parent, height=32):
        super().__init__(parent, height=height, bg="#EDE6D3", highlightthickness=1, highlightbackground="#CFC6AB", bd=0)
        self.value, self.text = 0.0, "0 %"
        self.bind("<Configure>", lambda e: self._draw())

    def stop(self):
        pass

    def configure(self, cnf=None, **kw):
        kw.pop("mode", None)
        kw.pop("maximum", None)
        if cnf or kw:
            super().configure(cnf, **kw)

    config = configure

    def __setitem__(self, key, val):
        if key == "value":
            self.value = max(0.0, min(100.0, float(val)))
            self._draw()
        else:
            super().__setitem__(key, val)

    def set_text(self, text):
        self.text = text
        self._draw()

    def _draw(self):
        self.delete("all")
        w, h = max(self.winfo_width(), 2), max(self.winfo_height(), 2)
        fw = int(w * self.value / 100.0)
        if fw > 0:
            self.create_rectangle(0, 0, fw, h, fill=GREEN, outline="")
        if not str(self.text).strip():
            return
        import tkinter.font as tkfont
        f = tkfont.Font(family="Segoe UI", size=12, weight="bold")      # big and bold, always the same dark-on-white label
        x, y = w // 2, h // 2
        tw = f.measure(self.text)
        pad_x, pad_y = 14, max(3, (h - f.metrics("linespace")) // 2 - 1)
        top, bot = max(1, y - f.metrics("linespace") // 2 - 3), min(h - 1, y + f.metrics("linespace") // 2 + 3)
        self.create_rectangle(x - tw // 2 - pad_x, top, x + tw // 2 + pad_x, bot, fill="white", outline=NAVY2, width=1)
        self.create_text(x, y, text=self.text, font=f, fill=NAVY2)


BRAND_DIR = core.APP_DIR / "teacher_app" / "brand"


def _logo(file, factor):
    try:
        return tk.PhotoImage(file=str(BRAND_DIR / file)).subsample(factor)
    except Exception:
        return None


def school_name():
    """The school this copy belongs to (from its signed licence); "" in Cyrus Ireri's own PREPFIX."""
    try:
        return str((core.load_licence() or {}).get("name") or "").strip()
    except Exception:
        return ""


def fit_font(root, text, width, size, least=14, family="Segoe UI Black"):
    """The biggest font (up to `size`) in which `text` fits on one line of `width`."""
    import tkinter.font as tkf
    while size > least and tkf.Font(root=root, font=(family, size)).measure(text) > width:
        size -= 1
    return (family, size)


def header(root, title):
    head = tk.Frame(root, bg="white")
    head.pack(fill="x")
    small = root.winfo_screenheight() < 900                      # laptops (e.g. 1366 x 768): a smaller header
    # the PREPFIX Timetable Toolkit badge, then its name and slogan
    img = _logo("prepfix-badge-64.png" if small else "prepfix-badge-84.png", 1) or \
        (_logo("prepfix-logo-230.png", 1) if small else None) or _logo("prepfix-logo-320.png", 1)
    if img:
        lbl = tk.Label(head, image=img, bg="white")
        lbl.image = img
        lbl.pack(side="left", padx=(12, 8), pady=3 if small else 6)
    name = tk.Frame(head, bg="white")
    name.pack(side="left")
    tk.Label(name, text="PREPFIX Timetable Toolkit", bg="white", fg=NAVY,
             font=("Segoe UI Black", 17 if small else 20)).pack(anchor="w")
    sl = tk.Frame(name, bg="white")
    sl.pack(anchor="w")
    for word, col in (("Prepare.", NAVY), ("Perfect.", GREEN), ("Present.", NAVY)):
        tk.Label(sl, text=word, bg="white", fg=col, font=("Segoe UI Semibold", 10 if small else 11)).pack(side="left", padx=(0, 4))
    if title:
        tk.Label(head, text=title, bg="white", fg=NAVY, font=("Segoe UI Semibold", 15)).pack(side="left", padx=10, pady=12)
    right = tk.Label(head, text="", bg=NAVY, fg="#C9D3E6", font=("Segoe UI Semibold", 10), padx=12, pady=6)
    right.pack(side="right", padx=16)
    school = school_name()
    if school:                                           # a school's copy: its name, big, in place of the small label
        right.pack_forget()
        room = max(300, root.winfo_screenwidth() - 520)
        tk.Label(head, text=school, bg="white", fg=GREEN, font=fit_font(root, school, room, 22 if small else 28),
                 wraplength=room, justify="center").pack(side="left", expand=True, fill="x", padx=12)
    tk.Frame(root, bg=GOLD, height=3).pack(fill="x")
    return right


# ---------------------------------------------------------------- PRIVATE DETAILS NEVER SHOWN
# Nothing on screen may show email addresses, the website host's name, accounts or storage names: they are hidden from
# every log line, summary and message box. Extra private words (account / storage names) are added at start.
import re as _re
PRIVATE_WORDS = set()
_EMAIL = _re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_GHURL = _re.compile(r"https?://(?:www\.)?(?:api\.)?github(?:usercontent)?\.com\S*", _re.I)
_GHIO = _re.compile(r"(?:https?://)?\b[\w-]+\.github\.io\S*", _re.I)


def file_name(what, school="", ext=".txt"):
    """A save name that says what it is, for which school and when, so files are never overwritten or renamed by hand:
    'PREPFIX problems - KIANYAGA SEN. SCHOOL - 15 Dec 2026 16.07.txt'"""
    import datetime as _dt
    stamp = _dt.datetime.now().strftime("%d %b %Y %H.%M")
    parts = [what, (school or "").strip(), stamp]
    name = " - ".join(p for p in parts if p)
    name = _re.sub(r'[\\/:*?"<>|]+', " ", name)
    name = _re.sub(r"\s+", " ", name).strip().rstrip(".")
    return name[:150] + ext


def hide_private(text):
    t = str(text)
    t = _EMAIL.sub("(hidden)", t)
    t = _GHURL.sub("(the website host)", t)
    t = _GHIO.sub("your website", t)
    for w in sorted((w for w in PRIVATE_WORDS if w and len(w) >= 4), key=len, reverse=True):
        t = _re.sub(_re.escape(w), "(hidden)", t, flags=_re.I)
    t = _re.sub(r"\(hidden\)\s*/\s*\(hidden\)", "(hidden)", t)
    t = _re.sub(r"\s*\(\s*\(hidden\)\s*\)", "", t)
    t = _re.sub(r"\bGit[Hh]ub\b", "the website host", t)
    return t


def _to_front(win):
    """Windows gives the keyboard only to the window in front; a window opened after a slow start can miss it."""
    try:
        import ctypes
        u, k = ctypes.windll.user32, ctypes.windll.kernel32
        h, fg = u.GetAncestor(win.winfo_id(), 2), u.GetForegroundWindow()
        if not h or h == fg:
            return
        me, other = k.GetCurrentThreadId(), (u.GetWindowThreadProcessId(fg, None) if fg else 0)
        tie = bool(other and other != me and u.AttachThreadInput(me, other, True))
        try:
            u.BringWindowToTop(h)
            u.SetForegroundWindow(h)
        finally:
            if tie:
                u.AttachThreadInput(me, other, False)
    except Exception:
        pass                                             # not Windows, or not allowed: the box still has the cursor


def type_here(win, box, front=True):
    """The cursor waits in `box`: type at once, no click. A click on an empty part of the window keeps it there."""
    def go():
        try:
            if not (win.winfo_exists() and box.winfo_exists()):
                return
            win.lift()
            if front:
                _to_front(win)
            now = win.focus_get()
            if now is not None and now is not box and now.winfo_toplevel() is win and now.winfo_class() in ("Entry", "TEntry"):
                return                                   # already typing in another box of this window
            win.focus_force()
            box.focus_force()
        except (tk.TclError, KeyError):
            pass

    def click(e):
        try:
            if e.widget.winfo_class() in ("Toplevel", "Label", "TLabel", "Frame", "TFrame", "Canvas"):
                box.focus_set()
        except (tk.TclError, AttributeError):
            pass
    box.focus_set()
    win.bind("<Button-1>", click, add="+")
    win.bind("<FocusIn>", lambda e: e.widget is win and box.winfo_exists() and box.focus_set(), add="+")
    for ms in (60, 250, 600, 1200):                      # once the window is really on the screen (Windows can be slow)
        win.after(ms, go)


def _cursor_in_question(parent=None):
    """The small question windows (askstring): the cursor in their box too."""
    root = parent or getattr(tk, "_default_root", None)
    if root is None:
        return

    def find():
        try:
            w = root.grab_current()
            if w is not None and getattr(w, "entry", None) is not None:
                type_here(w, w.entry)
        except (tk.TclError, KeyError):
            pass
    try:
        root.after(120, find)
    except tk.TclError:
        pass


QUIET = None          # publishing several timetables by themselves: boxes are not shown, their words go here (the reason in the list)


def _wrap_messageboxes():
    from tkinter import messagebox as _mb, simpledialog as _sd
    for name in ("showinfo", "showwarning", "showerror", "askyesno", "askokcancel", "askyesnocancel", "askretrycancel",
                 "askquestion"):
        f = getattr(_mb, name, None)
        if f and not getattr(f, "_private", False):
            def g(title=None, message=None, *a, _f=f, _n=name, **k):
                if QUIET is not None:
                    QUIET(hide_private(message or title or ""))
                    return {"askyesnocancel": None, "askquestion": "no"}.get(_n, False) if _n.startswith("ask") else "ok"
                return _f(hide_private(title or ""), hide_private(message or ""), *a, **k)
            g._private = True
            setattr(_mb, name, g)
    for name in ("askstring", "askinteger"):
        f = getattr(_sd, name, None)
        if f and not getattr(f, "_private", False):
            def g(title, prompt, *a, _f=f, **k):
                _cursor_in_question(k.get("parent"))
                return _f(hide_private(title), hide_private(prompt), *a, **k)
            g._private = True
            setattr(_sd, name, g)


_wrap_messageboxes()

class Runner:
    """Runs slow work in a thread and keeps the window responsive."""

    def __init__(self, root, logbox: tk.Text, prog, after_done=None):
        self.root, self.logbox, self.prog = root, logbox, prog
        self.q = queue.Queue()
        self.busy = False
        self.pct = 0.0                                   # what the bar shows, 0-100
        self.real = False                                # the task reports its own progress
        self.after_done = after_done
        root.after(100, self._pump)

    def log(self, msg):
        self.q.put(("log", hide_private(msg)))

    def progress(self, p):
        self.q.put(("prog", p))

    def ui(self, fn):
        self.q.put(("call", fn))

    def _pump(self):
        try:
            while True:
                kind, val = self.q.get_nowait()
                if kind == "log":
                    self.logbox.configure(state="normal")
                    self.logbox.insert("end", val + "\n")
                    self.logbox.see("end")
                    self.logbox.configure(state="disabled")
                elif kind == "prog":
                    try:
                        v = float(val)
                    except (TypeError, ValueError):
                        continue
                    if 0 < v <= 1 and not float(v).is_integer():
                        v *= 100                         # a fraction (0.45) is 45 %
                    self.real = True
                    if self.busy:
                        self._show(max(self.pct, min(v, 99)))
                elif kind == "call":
                    try:
                        val()
                    except tk.TclError as e:            # a window closed meanwhile (e.g. PREPFIX restarting after
                        if "invalid command name" not in str(e) and "has been destroyed" not in str(e):
                            raise                       # an update): the late answer has nowhere to go - skip it
        except queue.Empty:
            pass
        self.root.after(100, self._pump)

    def _show(self, v, text=None):
        """Put the bar at v % and write the percentage in it."""
        self.pct = max(0.0, min(100.0, v))
        self.prog.stop()
        self.prog.configure(mode="determinate")
        self.prog["value"] = self.pct
        txt = text if text is not None else f"{int(self.pct)} %"
        try:
            self.prog.set_text(txt)
        except (AttributeError, tk.TclError):
            pass
        if getattr(self, "pct_lbl", None) is not None:
            self.pct_lbl.configure(text=txt)

    def _creep(self):
        """While a task runs the bar keeps moving forward: it follows the task's own steps when it reports them,
        and in between (or for tasks that do not report) it moves on slowly, never past 95 % before the end."""
        if not self.busy:
            return
        top = 95.0
        if self.pct < top:
            step = (top - self.pct) * (0.004 if self.real else 0.02)
            self._show(self.pct + max(step, 0.05))
        self.root.after(150, self._creep)

    def run(self, fn, quiet=False, after=None):
        """after: called on the window when fn finished without a problem."""
        if self.busy:
            if not quiet:
                messagebox.showinfo("Please wait", "Still working on the previous task…")
            return
        self.busy = True
        self.real = False
        self.root.config(cursor="watch")
        self._show(0)
        self.root.after(150, self._creep)

        ok = []
        core.NET_NOTE = self.log                          # "The internet dropped - trying again (2 of 5)…"

        def again():                                      # Retry: the same job once the last one has finished
            if self.busy:
                self.root.after(300, again)
            else:
                self.run(fn, quiet, after)

        def work():
            try:
                fn()
                ok.append(1)
            except (getattr(core, "NetError", ()), requests.RequestException) as e:
                self.log("✖ The internet dropped - not finished. Nothing was lost.")
                if not quiet:
                    msg = getattr(core, "NET_MSG", "The internet connection dropped. Check it, then press Retry.")
                    self.ui(lambda: messagebox.askretrycancel("Internet problem", msg) and self.root.after(300, again))
            except (core.PublishError, ValueError, OSError) as e:
                if not quiet:
                    self.log("✖ " + str(e))
                    msg = str(e)
                    self.ui(lambda: messagebox.showerror("Problem", msg))
            except Exception as e:
                self.log("✖ Unexpected error: " + repr(e))
                self.log(traceback.format_exc())
                if not quiet:
                    msg = repr(e)
                    self.ui(lambda: messagebox.showerror("Unexpected error", msg))
            finally:
                def done():
                    self.busy = False
                    self.root.config(cursor="")
                    if ok:
                        self._show(100, "100 %  ✔ Done")
                    else:
                        self._show(self.pct, f"{int(self.pct)} %  ✖ Stopped")

                    def clear():
                        if not self.busy:
                            self._show(0, "")
                    self.root.after(4000, clear)
                    if self.after_done:
                        self.after_done()
                    if after and ok:
                        after()
                self.ui(done)

        threading.Thread(target=work, daemon=True).start()


def bottom_log(root):
    bottom = ttk.Frame(root, padding=(12, 8, 12, 10))
    bottom.pack(fill="x", side="bottom")
    prog = PctBar(bottom)
    prog.pack(fill="x")
    logbox = tk.Text(bottom, height=3 if root.winfo_screenheight() < 900 else 6, bg=NAVY2, fg="#F1F5F9", insertbackground="white", font=("Segoe UI", 10),
                     relief="flat", wrap="word", padx=8, pady=6)
    logbox.pack(fill="x", pady=(6, 0))
    logbox.configure(state="disabled")
    return logbox, prog


def set_icon(root):
    try:                                            # Windows: the PREPFIX icon in the title bar and the taskbar
        if sys.platform.startswith("win"):
            try:
                import ctypes
                ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("PREPFIX.TimetableToolkit")
            except Exception:
                pass
            ico = BRAND_DIR / "prepfix-toolkit.ico"
            root.iconbitmap(default=str(ico if ico.exists() else BRAND_DIR / "prepfix.ico"))
    except Exception:
        pass
    try:
        png = BRAND_DIR / "prepfix-toolkit-icon-256.png"
        root.iconphoto(True, tk.PhotoImage(file=str(png if png.exists() else BRAND_DIR / "prepfix-mark.png")))
    except Exception:
        try:
            root.iconphoto(True, tk.PhotoImage(file=str(core.APP_DIR / "teacher_app" / "icons" / "icon-192.png")))
        except Exception:
            pass


class Guide:
    """STEP BY STEP for a new person: a line at the top says what to do now, and a moving arrow with a gold frame shows
    the button. ask() -> dict(step, say, at=button or None, tab=its tab, skip=text or None) - asked again and again, so
    the guide always follows what the person has really done. Off and on at any time."""
    NAMES = ("Import", "Preview", "Publish", "Teachers")

    def __init__(self, root, nb, ask, off, skip):
        self.root, self.nb, self.ask, self.off_cb, self.skip_cb = root, nb, ask, off, skip
        self.on, self.key, self.t, self.spot = False, None, 0, None
        self.bar = tk.Frame(root, bg="#FFF3CC", highlightthickness=1, highlightbackground=GOLD)
        ttk.Button(self.bar, text="Turn off the guide", command=self.off_cb).pack(side="right", padx=(6, 10), pady=5)
        self.b_skip = ttk.Button(self.bar, text="Skip", command=self.skip_cb)
        self.b_show = ttk.Button(self.bar, text="Show me", style="Accent.TButton", command=self.show)
        self.b_show.pack(side="right", pady=5)
        self.chips = []
        for i, n in enumerate(self.NAMES, 1):
            c = tk.Label(self.bar, text=f" {i} {n} ", font=("Segoe UI Semibold", 10), bg="#FFF3CC", fg=MUTED, padx=6, pady=3)
            c.pack(side="left", padx=(10 if i == 1 else 2, 0), pady=6)
            self.chips.append(c)
        self.say = tk.Label(self.bar, text="", bg="#FFF3CC", fg=NAVY2, font=("Segoe UI Semibold", 11), anchor="w", justify="left")
        self.say.pack(side="left", fill="x", expand=True, padx=12)
        self.bar.bind("<Configure>", lambda e: self.say.configure(wraplength=max(200, self.say.winfo_width() - 8)))
        self.parts = []

    def start(self):
        if not self.on:
            self.on, self.key = True, None
            self.bar.pack(fill="x", side="top", padx=12, pady=(8, 0), before=self.nb)
            self._look()
            self._move()

    def stop(self):
        self.on = False
        self.bar.pack_forget()
        self._clear()

    def _clear(self):
        for w in self.parts:
            try:
                w.destroy()
            except tk.TclError:
                pass
        self.parts, self.spot = [], None

    def _look(self):
        """What is next? (twice a second)"""
        if not self.on:
            return
        try:
            n = self.ask()
            at, tab = n.get("at"), n.get("tab")
            here = tab is None or str(self.nb.select()) == str(tab)
            key = (n["step"], n["say"], str(at), here)
            if key != self.key:
                new_step = self.key is None or self.key[0] != n["step"] or self.key[2] != str(at)
                self.key, self.now = key, n
                for i, c in enumerate(self.chips, 1):
                    done, cur = i < n["step"], i == n["step"]
                    c.configure(text=f" {'✓' if done else i} {self.NAMES[i - 1]} ", bg=GREEN if done else NAVY if cur else "#FFF3CC",
                                fg="white" if done or cur else MUTED)
                self.say.configure(text=n["say"])
                (self.b_skip.configure(text=n["skip"]), self.b_skip.pack(side="right", padx=6, pady=5, before=self.chips[0])) if n.get("skip") else self.b_skip.pack_forget()
                self.b_show.pack(side="right", pady=5, before=self.chips[0]) if at is not None and not here else self.b_show.pack_forget()
                self._clear()
                # a tab's name is shown from above: a little room is made for the arrow
                self.bar.pack_configure(pady=(8, 78 if isinstance(at, tuple) else 0))
                if at is not None and here:
                    self.root.after(60, lambda: self._point(at, scroll=new_step))
            elif self.spot is not None and self._box(self.spot["at"]) != self.spot["box"]:      # the window changed: point again
                self._point(self.spot["at"])
        except (tk.TclError, KeyError):
            pass
        self.root.after(500, self._look)

    def show(self):
        n = getattr(self, "now", {})
        if n.get("tab") is not None:
            self.nb.select(n["tab"])
        self.key = None

    @staticmethod
    def _home(w):
        """(the frame the button scrolls with, its scrolling canvas)"""
        p = w
        while p is not None and p.master is not None:
            if isinstance(p.master, tk.Canvas):
                return p, p.master
            p = p.master
        return w.winfo_toplevel(), None

    def _tab_box(self, tab):
        """Where a tab's name stands on the notebook: (left, top, width, height)."""
        nb, want = self.nb, str(self.nb.index(tab))

        def at(x, y):
            try:
                return str(nb.tk.call(nb._w, "index", f"@{x},{y}")) == want
            except tk.TclError:
                return False
        xs = [x for x in range(0, nb.winfo_width(), 3) if at(x, 18)]
        if not xs:
            return None
        ys = [y for y in range(0, 80) if at(xs[len(xs) // 2], y)]
        return (nb.winfo_x() + xs[0], nb.winfo_y() + ys[0], xs[-1] - xs[0] + 3, len(ys))

    def _box(self, w):
        if isinstance(w, tuple):
            return self._tab_box(w[1])
        h = self._home(w)[0]
        return (w.winfo_rootx() - h.winfo_rootx(), w.winfo_rooty() - h.winfo_rooty(), w.winfo_width(), w.winfo_height())

    def _point(self, at, scroll=False):
        self._clear()
        is_tab = isinstance(at, tuple)
        if not self.on or not (is_tab or at.winfo_ismapped()):
            return
        self.root.update_idletasks()
        home, cv = (self.nb.master, None) if is_tab else self._home(at)
        b = self._box(at)
        if b is None:
            return
        x, y, w, h = b
        if cv is not None and scroll:                    # the button may be further down: bring it into sight
            H, V, top = max(1, home.winfo_height()), cv.winfo_height(), cv.canvasy(0)
            if y < top + 10 or y + h > top + V - 60:
                cv.yview_moveto(max(0, min(1, (y - V * 0.45) / H)))
        taken = []                                       # words and buttons the arrow must not cover

        def walk(p):
            for c in p.winfo_children():
                if c.winfo_ismapped():
                    if c.winfo_children() and c.winfo_class() in ("TFrame", "Frame", "SectionTitle"):
                        walk(c)
                    elif c.winfo_class() not in ("TFrame", "Frame"):
                        taken.append((c.winfo_rootx() - home.winfo_rootx(), c.winfo_rooty() - home.winfo_rooty(), c.winfo_width(), c.winfo_height()))
        walk(home)
        L, W = 74, 40
        spots = [("right", x + w + 8, y + (h - W) // 2, L, W), ("left", x - L - 8, y + (h - W) // 2, L, W),
                 ("below", x + w // 2 - W // 2, y + h + 6, W, L), ("above", x + w // 2 - W // 2, y - L - 6, W, L)]

        def free(s):
            _, a, c, sw, sh = s
            return a >= 0 and c >= 0 and a + sw <= home.winfo_width() and not any(
                a < tx + tw and tx < a + sw and c < ty + th and ty < c + sh for tx, ty, tw, th in taken)
        s = spots[3] if is_tab else next((s for s in spots if free(s)), None)
        for fx, fy, fw, fh in ((x - 5, y - 5, w + 10, 4), (x - 5, y + h + 1, w + 10, 4), (x - 5, y - 5, 4, h + 10), (x + w + 1, y - 5, 4, h + 10)):
            f = tk.Frame(home, bg="#F5B400")
            f.place(x=fx, y=fy, width=fw, height=fh)
            f.lift()
            self.parts.append(f)
        arrow = None
        if s:
            side, a, c, sw, sh = s
            arrow = tk.Canvas(home, width=sw, height=sh, bg=CREAM if is_tab else "white", highlightthickness=0, bd=0)
            pts = [(0, 14), (40, 14), (40, 0), (66, 20), (40, 40), (40, 26), (0, 26)]       # pointing right
            pts = {"left": pts, "right": [(L - 8 - px, py) for px, py in pts], "above": [(py, px) for px, py in pts],
                   "below": [(py, L - 8 - px) for px, py in pts]}[side]
            self._pts = pts
            arrow.create_polygon([v for p in pts for v in p], fill="#F5B400", outline=NAVY2, width=2, tags="a")
            arrow.place(x=a, y=c)
            arrow.bind("<Button-1>", lambda e: self.nb.select(at[1]) if is_tab else at.invoke() if hasattr(at, "invoke") else None)
            self.parts.append(arrow)
        self.spot = {"at": at, "box": b, "arrow": arrow, "side": s[0] if s else ""}

    def _move(self):
        """The arrow goes to and fro, towards the button."""
        if not self.on:
            return
        self.t += 1
        sp = self.spot
        if sp and sp["arrow"] is not None:
            try:
                import math
                k = 4 + 4 * math.sin(self.t / 4.0)
                dx, dy = {"left": (k, 0), "right": (8 - k, 0), "above": (0, k), "below": (0, 8 - k)}[sp["side"]]
                sp["arrow"].coords("a", *[v + (dx if i % 2 == 0 else dy) for i, v in enumerate(v for p in self._pts for v in p)])
            except tk.TclError:
                pass
        self.root.after(45, self._move)


class Splash:
    """The opening screen: full screen, the PREPFIX logo with TIMETABLE TOOLKIT and the slogan, big. The logo rises
    in, a timetable fills itself in cell by cell, a gold bar runs while PREPFIX loads, then it fades into the app."""
    CELLS = ["#2F6FE4", "#F28C28", "#1E7F5C", "#C9A227", "#7B4BD8", "#E04F7A", "#1AA6B7", "#12284C"]

    def __init__(self, root):
        import time
        self.root, self.t0, self.time = root, time.time(), time
        self.ok = False
        try:
            root.withdraw()
            w = self.w = tk.Toplevel(root)
            w.overrideredirect(True)
            W, H = w.winfo_screenwidth(), w.winfo_screenheight()
            self.W, self.H = W, H
            w.geometry(f"{W}x{H}+0+0")
            w.configure(bg="white")
            try:
                w.attributes("-topmost", True)
                w.attributes("-alpha", 0.0)
            except tk.TclError:
                pass
            img = None
            # the PREPFIX Timetable Toolkit badge, as big as the screen allows
            for name in ("prepfix-badge-700.png", "prepfix-badge-520.png", "prepfix-badge-380.png",
                         "prepfix-logo-760.png", "prepfix-logo.png"):
                try:
                    cand = tk.PhotoImage(file=str(BRAND_DIR / name))
                except Exception:
                    continue
                img = cand
                if cand.height() <= H * 0.52:
                    break
            self.img = img
            c = self.c = tk.Canvas(w, width=W, height=H, bg="white", highlightthickness=0)
            c.pack(fill="both", expand=True)
            c.create_rectangle(0, 0, W, 8, fill=GOLD, outline="")                    # brand edges
            c.create_rectangle(0, H - 46, W, H, fill=NAVY, outline="")
            c.create_text(W // 2, H - 23, text=f"{core.LOCKED_BRAND}   ©Cyrus Ireri   ||Success Is Mindset||", fill="white",
                          font=("Segoe UI Semibold", 12))
            self.cy = int(H * 0.33)
            self.logo = c.create_image(W // 2, self.cy + 70, image=img) if img else \
                c.create_text(W // 2, self.cy, text="PREPFIX", fill=NAVY, font=("Segoe UI Black", 72))
            lh = img.height() if img else 120
            # a little timetable that fills itself in, under the logo
            self.gy = self.cy + lh // 2 + 26
            school = school_name()
            if school:                                   # a school's copy opens with the school's own name
                c.create_text(W // 2, self.gy + 14, text=school, fill=GREEN, width=int(W * 0.92), justify="center",
                              font=fit_font(w, school, int(W * 0.9), 36 if H >= 900 else 28))
                self.gy += 62 if H >= 900 else 50
            cw, ch, gap, cols, rows = 40, 18, 5, 8, 3
            gx = W // 2 - (cols * cw + (cols - 1) * gap) // 2
            self.cells = []
            for r in range(rows):
                for k in range(cols):
                    x, y = gx + k * (cw + gap), self.gy + r * (ch + gap)
                    self.cells.append(c.create_rectangle(x, y, x + cw, y + ch, fill="#F1EEE6", outline=""))
            self.order = [(k * 5 + 3) % len(self.cells) for k in range(len(self.cells))]
            by = self.gy + rows * (ch + gap) + 22
            bw = min(520, int(W * 0.4))
            self.bar = (W // 2 - bw // 2, by, W // 2 + bw // 2, by + 6)
            c.create_rectangle(*self.bar, fill="#E9E4D6", outline="")
            self.run = c.create_rectangle(self.bar[0], by, self.bar[0], by + 6, fill=GOLD, outline="")
            self.msg = c.create_text(W // 2, by + 24, text="", fill=MUTED, font=("Segoe UI", 12))
            self.ok = True
            self.animate(2.2)
        except Exception:
            self.close()

    def frame(self, t):
        """Draw the opening at time t (seconds)."""
        c, W = self.c, self.W
        ease = lambda x: 1 - (1 - max(0.0, min(1.0, x))) ** 3
        try:
            self.w.attributes("-alpha", min(1.0, t / 0.45))
        except tk.TclError:
            pass
        rise = ease(t / 0.9)
        c.coords(self.logo, W // 2, self.cy + 70 * (1 - rise))
        n = int(len(self.cells) * ease((t - 0.5) / 1.3))
        for i, idx in enumerate(self.order):
            c.itemconfigure(self.cells[idx], fill=self.CELLS[idx % len(self.CELLS)] if i < n else "#F1EEE6")
        x0, y0, x1, y1 = self.bar
        seg = (x1 - x0) * 0.28
        pos = ((t * 0.9) % 1.0) * (x1 - x0 + seg) - seg
        c.coords(self.run, x0 + max(0, pos), y0, x0 + min(x1 - x0, pos + seg), y1)
        words = ["Preparing your timetables", "Loading the rules", "Getting everything ready"]
        c.itemconfigure(self.msg, text=words[min(2, int(t / 0.8))] + "." * (1 + int(t * 3) % 3))

    def animate(self, seconds):
        end = self.time.time() + seconds
        while self.ok and self.time.time() < end:
            self.frame(self.time.time() - self.t0)
            self.w.update()
            self.time.sleep(1 / 60)

    def keep_alive(self):
        """While the main window is being built: keep the bar moving."""
        if self.ok:
            try:
                self.frame(self.time.time() - self.t0)
                self.w.update()
            except tk.TclError:
                self.ok = False

    def close(self, after_ms=0):
        def go():
            if getattr(self, "w", None) is not None:
                if self.ok:
                    try:                                       # fade out
                        for k in range(10, -1, -1):
                            self.w.attributes("-alpha", k / 10)
                            self.w.update()
                            self.time.sleep(0.02)
                    except tk.TclError:
                        pass
                try:
                    self.w.destroy()
                except tk.TclError:
                    pass
            self.ok = False
            try:
                self.root.deiconify()
                try:
                    self.root.state("zoomed")
                except tk.TclError:
                    self.root.attributes("-zoomed", True)
                self.root.lift()
                self.root.focus_force()
            except tk.TclError:
                pass
        if after_ms:
            self.root.after(after_ms, go)
        else:
            go()


def splash(root, ms=0):
    """Kept for older callers."""
    s = Splash(root)
    s.close(ms)
    return s


def dpi_aware():
    try:
        from ctypes import windll
        windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass
