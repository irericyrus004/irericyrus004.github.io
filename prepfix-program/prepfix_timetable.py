"""
PREPFIX Timetable Toolkit V1.
Choose the school, name the timetable, add the FET folder, press Publish.
Run with: Start PREPFIX.bat
"""
import os
import threading
import hmac
import re
import webbrowser
from datetime import datetime
import tkinter as tk
from pathlib import Path
from tkinter import ttk, filedialog, simpledialog
from tkinter import messagebox as _real_messagebox


class _FrontMessageBox:
    """Same as tkinter.messagebox, but a pop-up never opens BEHIND the opening (splash) screen: the splash steps aside
    first and the box belongs to the PREPFIX window. (Otherwise the OK button is hidden and PREPFIX looks stuck.)"""

    def __getattr__(self, name):
        fn = getattr(_real_messagebox, name)
        if not callable(fn) or not name.startswith(("show", "ask")):
            return fn

        def wrapped(*a, **kw):
            try:
                root = tk._default_root
                if root is not None:
                    sp = getattr(root, "_splash", None)
                    if sp is not None and getattr(sp, "w", None) is not None:
                        sp.w.withdraw()
                    if "parent" not in kw and root.winfo_viewable():
                        kw["parent"] = root
                    root.lift()
            except Exception:
                pass
            return fn(*a, **kw)
        return wrapped


messagebox = _FrontMessageBox()

import prepfix_core as core
import prepfix_lock as LOCK
import prepfix_security as SEC
import security_ui as SECUI
import fet_reader
import asc_pdf
import any_timetable
import notes_file
import notes_word
import constraints as K
import constraints_ui as CU
import move_ui as MV
import prepfix_ui as U
import checks as CH
import autofix as AF
import subject_rules as SR
import transfer_ui as TU
import time
import preview_server as PS
import fet_rules as FR
import my_rules_ui as MR
import phones_ui as PH

TOKEN_URL = "https://github.com/settings/tokens/new?scopes=public_repo&description=PREPFIX+Timetable+Toolkit"
EXAMPLES = ""


# rule types the teachers' app (phones) can check itself
PHONE_RULES = {"teacher_clash", "class_clash", "room_clash", "break_lessons", "teacher_max_day", "teacher_max_week",
               "teacher_max_consec", "teacher_unavailable", "subject_max_day", "subject_periods"}


def when(iso):
    try:
        return datetime.fromisoformat(iso).strftime("%d %b %Y, %H:%M")
    except Exception:
        return iso or "—"


class App:
    def __init__(self, root):
        self.root = root
        school = U.school_name()                           # a school's copy: its name first, also on the taskbar
        root.title((school + " — " if school else "") + "PREPFIX " + core.PRODUCT_NAME + " " + core.PRODUCT_VERSION)
        root.geometry("1040x860")
        root.minsize(900, 680)
        try:                                               # opens full screen (maximised, taskbar still visible)
            if root.state() != "withdrawn":                # behind the opening screen: maximised when it closes
                root.state("zoomed")
        except tk.TclError:
            try:
                root.attributes("-zoomed", True)
            except tk.TclError:
                pass
        root.configure(bg=U.CREAM)
        U.set_icon(root)
        U.style(root)
        root.after(300, lambda: U.bold_everything(root))        # readable text size (also in windows opened later)
        self.head_right = U.header(root, "")
        self.logbox, self.prog = U.bottom_log(root)
        self.run = U.Runner(root, self.logbox, self.prog)
        self.pub = core.Publisher(log=self.run.log)
        if not self.pub.is_school:                    # uploads put online the app teachers HAVE; only "Send app to
            core.LIVE_APP["on"] = True                # phones" changes it (TEST and previews show the newest files)
            try:
                core.ensure_live_app()
            except OSError:
                pass
        try:                                             # account / storage names that must never show on screen
            U.PRIVATE_WORDS.update(w for w in (*core.LOCKED_GITHUB_OWNERS, self.pub.s.get("owner") or "", self.pub.repo or "",
                                               *(x.get("github") or "" for x in self.pub.s.get("schools", []))) if w)
        except Exception:
            pass
        if True:                                 # nothing on screen names the tools behind PREPFIX (GitHub…)
            _log = self.run.log
            self.run.log = lambda m, *a, **k: _log(core.public_text(m, self.pub.is_school), *a, **k)
            self.pub.log = self.run.log
            _CRASH["log"] = self.run.log
            for _n in ("showinfo", "showerror", "showwarning", "askyesno", "askokcancel", "askyesnocancel"):
                _f = getattr(messagebox, _n)
                setattr(messagebox, _n, (lambda f: lambda title="", message="", *a, **k:
                                         f(core.public_text(title, self.pub.is_school), core.public_text(message, self.pub.is_school), *a, **k))(_f))
        self.data = None
        self.orig_data = None
        self._reviewed = None
        self.folder = None
        self.ran = False
        self.applied_con = False                 # were the rules applied the last time Run was pressed?
        self.use_con = tk.BooleanVar(value=False)   # (old switch - the rules in operation are now always kept)
        self.rules_op, self.ops_src, self.ops_notes = [], "", []   # RULES IN OPERATION (from FET): kept on every move
        self._ops_cache = (None, None)
        try:
            core.check_brand_files()
        except core.PublishError as e:
            messagebox.showerror("PREPFIX", str(e))
            root.destroy()
            return

        self.just_updated = False                    # reopened by its own update a moment ago (not a fault)
        try:
            mk = core.DATA_DIR / "just_updated.txt"
            if mk.is_file():
                self.just_updated = time.time() - float(mk.read_text(encoding="utf-8").strip() or 0) < 600
                mk.unlink()
        except Exception:
            pass
        if not self.owner_login():                   # Cyrus's PREPFIX and every school's copy open with a password
            root.destroy()
            return
        sp = getattr(root, "_splash", None)
        if sp is not None and sp.ok and getattr(sp, "w", None) is not None:
            try:
                sp.w.deiconify()                         # signed in: the opening screen again while PREPFIX loads
            except tk.TclError:
                pass

        self._idle_start()
        try:                                             # after sign-in only: a Security button in the header, on every tab
            if not getattr(SEC, "ENABLED", True):        # school copies have no Security Centre
                raise RuntimeError("no security here")
            tk.Button(self.head_right.master, text="🛡  Security", command=self.open_security, bg="#F2D37A", fg="#1B2A4A",
                      font=("Segoe UI Semibold", 11), relief="flat", padx=14, pady=4, cursor="hand2").pack(side="right", padx=6)
        except Exception:
            pass
        self.btn_rev = None
        if not self.pub.is_school:               # Cyrus's copy: teachers' reviews (gold when there is a new one)
            self.btn_rev = tk.Button(self.head_right.master, text="⭐  Reviews", command=self.open_reviews, bg="#FFFFFF", fg="#1B2A4A",
                                     font=("Segoe UI Semibold", 11), relief="flat", padx=14, pady=4, cursor="hand2")
            self.btn_rev.pack(side="right", padx=6)
            self.root.after(9000, self.reviews_check)
        self.sub_bar = None
        if self.pub.is_school:                   # always in sight: how long the subscription still runs
            self.sub_bar = tk.Label(root, text="", anchor="w", font=("Segoe UI Semibold", 10), padx=14, pady=5)
            self.sub_bar.pack(fill="x", side="top")
            try:
                u, dl, _, susp = self.pub.my_subscription(online=False)
                self.show_sub(u, dl)
            except Exception:
                pass
        self._sig_build(root)                     # the bottom line: DEVELOPED BY CYRUS IRERI ©Cyrus Ireri ||Success Is Mindset||
        nb = ttk.Notebook(root)
        nb.pack(fill="both", expand=True, padx=12, pady=(10, 0))
        self.nb = nb
        self.tab_imp = ttk.Frame(nb, padding=(0, 10, 0, 0))
        self.tab_pub = ttk.Frame(nb, padding=(0, 10, 0, 0))
        self.tab_sch = ttk.Frame(nb, padding=(0, 10, 0, 0))
        self.tab_list = ttk.Frame(nb, padding=(0, 10, 0, 0))     # the schools list on its own: the whole width and height
        self.tab_set = ttk.Frame(nb, padding=(0, 10, 0, 0))
        # Four tabs, in the order the work is done. Rules and moving lessons are steps of the paths on
        # "Import & Run" and open in their own windows, so they are not tabs any more.
        # A school's own copy (set up by Cyrus Ireri, publishing through his service) has no Setup page: only Cyrus's
        # toolkit shows it. The school's backup and password have their own tab instead.
        self.no_setup = bool(self.pub.is_school and self.pub.relay)
        tabs = ([] if self.no_setup else [(self.tab_set, "Setup (once)")]) + ([] if self.pub.is_school else [(self.tab_sch, "Schools"), (self.tab_list, "Schools list")]) + \
               [(self.tab_imp, "Import & Run"), (self.tab_pub, "Publish")]
        if self.no_setup:                            # a school's copy: its own tab, never hidden under a long list
            self.tab_bak = ttk.Frame(nb, padding=(0, 10, 0, 0))
            tabs.append((self.tab_bak, "Backup & password"))
        for i, (t, name) in enumerate(tabs, 1):
            nb.add(t, text=f"  {i} · {name}  ")
        # the RULES window: 1. the rules in operation (read from FET; kept on every move)  2. extra checks (optional)
        self.rules_win = tk.Toplevel(root)
        self.rules_win.title("PREPFIX — Rules")
        self.rules_win.geometry("1000x700")
        self.rules_win.configure(bg=U.CREAM)
        self.rules_win.withdraw()
        self.rules_win.protocol("WM_DELETE_WINDOW", self.rules_win.withdraw)
        rb = ttk.Frame(self.rules_win, style="Card.TFrame", padding=(14, 8))
        rb.pack(fill="x", side="bottom")
        ttk.Button(rb, text="Close", style="Accent.TButton", command=self.rules_win.withdraw).pack(side="right")
        op = ttk.Frame(self.rules_win, style="Card.TFrame", padding=(14, 10))
        op.pack(fill="x", padx=10, pady=(10, 0))
        U.title_label(op, text="1.  Rules in operation", style="H.TLabel").pack(anchor="w")
        ttk.Label(op, style="CardMuted.TLabel", wraplength=940, justify="left",
                  text="The rules the timetable was made with. PREPFIX reads them by itself from the FET folder (the "
                       "*_data_and_timetable.fet file). Or paste them: open the .fet file with Notepad, Ctrl+A, Ctrl+C, "
                       "then “Paste rules”. PREPFIX only checks the timetable with them: it never moves a lesson.").pack(anchor="w")
        self.ops_lbl = tk.Label(op, text="", bg="white", fg=U.NAVY, font=("Segoe UI Semibold", 10), wraplength=940,
                                justify="left")
        self.ops_lbl.pack(anchor="w", pady=(6, 4))
        ob = ttk.Frame(op, style="Card.TFrame")
        ob.pack(fill="x")
        ttk.Button(ob, text="📋  Paste rules…", style="Gold.TButton", command=self.paste_ops).pack(side="left")
        ttk.Button(ob, text="📂  Read a .fet file…", command=self.read_ops_file).pack(side="left", padx=6)
        ttk.Button(ob, text="✔  Check the timetable with them", command=self.check_ops).pack(side="left")
        ttk.Button(ob, text="List them…", command=self.list_ops).pack(side="left", padx=6)
        ttk.Button(ob, text="Remove", command=self.clear_ops).pack(side="right")
        U.title_label(self.rules_win, text="   2.  Extra checks (optional) — rules that may have been left out",
                  style="H.TLabel", background=U.CREAM).pack(anchor="w", padx=10, pady=(10, 0))
        self.tab_con = ttk.Frame(self.rules_win)
        self.tab_con.pack(fill="both", expand=True, padx=10, pady=(2, 6))
        self.tab_move = ttk.Frame(self.rules_win)          # the Move lessons starting page is no longer shown:
                                                           # moving opens straight into its full screen
        self.build_setup()
        self.build_publish()
        if self.no_setup:
            self.build_backup()
        self.con = CU.ConstraintsTab(self, self.tab_con)
        self.move = MV.MoveTab(self, self.tab_move)
        self.my = MR.MyRules(self)                         # MY RULES: written in my own words, run when I want
        threading.Thread(target=PS.tidy_old_profiles, daemon=True).start()   # the preview browser kept small
        self.build_schools()
        nb.bind("<<NotebookTabChanged>>", lambda e: self.on_tab())
        self.refresh_header()
        nb.select(self.tab_imp if (self.pub.ready or self.pub.is_school or self.no_setup) else self.tab_set)
        if self.pub.is_school:                       # the school's PREPFIX updates itself from Cyrus Ireri's website
            threading.Thread(target=self._self_update, daemon=True).start()
            if self.pub.is_test_copy():
                self.root.after(1500, self._test_after)
            elif getattr(self, "just_updated", False):
                self.root.after(1200, lambda: self._notice("✓  PREPFIX is up to date",
                                                           "It updated itself to the newest version. All your work is safe.",
                                                           6000, ok=True))
            try:                                         # suspended / ended (as this computer last knew): closed at once
                u, dl, _, susp = self.pub.my_subscription(online=False)
                if susp or (dl is not None and dl < 0):
                    self.lock_closed(u, susp)
            except Exception:
                pass
            threading.Thread(target=self._sub_check, daemon=True).start()
        if not self.pub.ready and self.pub.is_school:
            self.run.log(f"Welcome, {self.pub.bound_school['name']}. Import & Run: add a timetable, check it, fix it, "
                         "preview and print — all on this computer.")
        elif not self.pub.ready:
            self.run.log("Welcome. Do the one-time Setup first. See SETUP GUIDE.html.")
        else:
            self.run.log("Ready. On “Import & Run”: 📥 Import timetable (FET, aSc PDF, PDF, Excel or Word) → notes → Preview → Publish.")
            self.root.after(1500, lambda: self._safe(self.load_last_upload))   # what was uploaded last, shown again
            if not self.pub.is_school:
                self.run.run(self.bg_sync_register, quiet=True)
            else:                                    # school copy: bring the newest teachers' app to the school's site
                def school_start():
                    self.pub.sync_app_update()                    # quietly, behind the scenes (no message)
                    self.pub.send_cover_pw()                      # the app's Cover list is confirmed with this copy's password
                    try:
                        if self.pub.ensure_trial_lock():
                            self.run.log("🔒 Your timetables open only for the teachers you add in Teachers & phones.")
                    except Exception:
                        pass
                    self.pub.send_checkin()                       # tells Cyrus Ireri how this copy is (version, errors)
                    ok = self.pub.mobile_allowed_here()           # has Cyrus Ireri switched the mobile app on?
                    self._mobile_here = ok
                    try:
                        if self.pub.sheet_backup_all():              # this school's timetables kept in the Google Sheet
                            self.run.log("☁ Backup done.")
                    except Exception:
                        pass

                    def show():
                        self.school_changed()
                        self.update_pub_state()
                        if ok is False:
                            self.run.log("🖥 This school uses PREPFIX on this computer (preview and print). The mobile "
                                         "app for teachers' phones is not switched on — contact Cyrus Ireri, "
                                         + core.LOCKED_CONTACT + ".")
                    self.run.ui(show)
                self.run.run(school_start, quiet=True)
        self.root.after(50, self.apply_edition)
        self.guide = U.Guide(root, nb, self.guide_ask, lambda: self.guide_set(False), self.guide_skip)
        self.btn_guide = tk.Button(self.head_right.master, text="❓  Guide me", command=lambda: self.guide_set(not self.guide.on), bg="#FFF3CC", fg="#1B2A4A",
                                   font=("Segoe UI Semibold", 11), relief="flat", padx=12, pady=4, cursor="hand2")
        self.btn_guide.pack(side="right", padx=(6, 14))
        self.root.after(2500, self.guide_first)

    # ------------------------------------------------------------------ the GUIDE: one step at a time, with an arrow
    def guide_first(self):
        """A school's copy: on by itself until its first timetable has been published; then as the person left it."""
        try:
            want = self.pub.s.get("guide")
            if want is None:
                want = bool(self.pub.is_school and not any(self.pub.timetables(s["code"]) for s in self.pub.schools()))
            if want:
                self.guide_set(True, keep=False)
        except Exception:
            pass

    def guide_set(self, on, keep=True):
        if keep:
            self.pub.s.set("guide", bool(on))
        if on:
            self._guide_old = self.data                  # what was already open is not "imported now"
            self._guide_done = None
            self.guide.start()
            if keep:
                self.nb.select(self.tab_imp)
        else:
            self.guide.stop()
        self.btn_guide.configure(text="❓  Guide: on" if on else "❓  Guide me")

    def guide_skip(self):
        if getattr(self, "_guide_done", None) is not None:           # the last step: finished
            self.guide_set(False)
            self.run.log("✔ Well done: the timetable is with your teachers. For help next time press ❓ Guide me, at the top.")
        else:
            self._guide_noname = self.data

    def _no_teachers(self) -> bool:
        """School copy: no teacher with a phone number typed here yet (quick: no internet used)."""
        sch = self.current_school() or {}
        return bool(self.pub.is_school and hasattr(self, "btn_people") and sch.get("code") and not self._roster_ok
                    and not any(p.get("phone") for p in self.pub.phones(sch["code"])))

    _roster_ok = False                                       # True: Cyrus Ireri added the teachers from his side

    def teachers_first(self) -> bool:
        """Teachers' names and phone numbers are a must before anything is published, in a trial too. True = they are there."""
        if not self._no_teachers():
            return True
        self.root.configure(cursor="watch")
        self.root.update_idletasks()
        try:
            self._roster_ok = self.pub.has_teachers(self.current_school()["code"])
        finally:
            self.root.configure(cursor="")
        if self._roster_ok:
            return True
        if messagebox.askokcancel("Add your teachers first", "Before publishing, add each teacher's name and phone number.\n\n"
                                  "Only these teachers will open the timetables, with their own number and PIN.\n\n"
                                  "OK opens Teachers & phones. Save the list, then press Publish again."):
            self.nb.select(self.tab_pub)
            self.open_phones()
        return False

    def guide_ask(self):
        """The next step, from what has really been done."""
        d = self.data if self.data is not None and self.data is not getattr(self, "_guide_old", None) else None
        if self.run.busy:
            return {"step": 1 if d is None else 3 if self.ran else 2, "say": "PREPFIX is working. Wait until it reaches 100 %.", "at": None}
        done = getattr(self, "_guide_done", None)
        if done is not None and (d is None or d is done):
            sch = self.current_school() or {}
            return {"step": 4, "say": "Last step: press Copy and send this link to your teachers on WhatsApp.", "at": self.btn_copy, "tab": self.tab_pub,
                    "skip": "Finish"}
        if d is None:
            return {"step": 1, "say": "Press Import timetable and choose your FET folder, PDF, Excel or Word file.", "at": self.btn_import, "tab": self.tab_imp}
        none = sum(1 for t in d.get("teachers", []) if any_timetable.nameless(t))
        if none and not self.ran and getattr(self, "_guide_noname", None) is not d:
            return {"step": 1, "say": f"{none} teacher{'s have' if none != 1 else ' has'} no name yet. Press Teachers' names to add them, or skip.",
                    "at": self.btn_names, "tab": self.tab_imp, "skip": "Skip"}
        if not self.ran:
            return {"step": 2, "say": "Press Preview and look at the timetables. Close the preview to come back here.", "at": self.steps[0], "tab": self.tab_imp}
        if self._no_teachers():                              # needed before publishing: only they open the timetables
            if str(self.nb.select()) != str(self.tab_pub):
                return {"step": 3, "say": f"Next, your teachers' phone numbers. Open {self.nb.tab(self.tab_pub, 'text').strip()}, where the arrow shows.",
                        "at": ("tab", self.tab_pub), "tab": None}
            return {"step": 3, "say": "Now press Teachers & phones: add each teacher's name and phone number, then Save.",
                    "at": self.btn_people, "tab": self.tab_pub}
        if str(self.nb.select()) == str(self.tab_pub):
            return {"step": 3, "say": "Press Publish to send the timetable to teachers' phones.", "at": self.btn_pub, "tab": self.tab_pub}
        return {"step": 3, "say": f"Happy with it? Open {self.nb.tab(self.tab_pub, 'text').strip()}, where the arrow shows.",
                "at": ("tab", self.tab_pub), "tab": None}

    # ------------------------------------------------------------------ Publish tab
    def scrollable(self, outer):
        """A frame inside `outer` that scrolls up / down (mouse wheel or the bar) when it is taller than the window,
        so nothing is ever cut off on a small screen (e.g. a 1366 x 768 laptop)."""
        cv = tk.Canvas(outer, bg=U.CREAM, highlightthickness=0, bd=0)
        sb = ttk.Scrollbar(outer, orient="vertical", command=cv.yview)
        inner = ttk.Frame(cv)
        win = cv.create_window((0, 0), window=inner, anchor="nw")
        cv.configure(yscrollcommand=sb.set)

        def resize(e=None):
            cv.itemconfigure(win, width=cv.winfo_width())
            need = inner.winfo_reqheight()
            cv.itemconfigure(win, height=max(need, cv.winfo_height()))
            cv.configure(scrollregion=(0, 0, cv.winfo_width(), max(need, cv.winfo_height())))
            if need > cv.winfo_height() + 2:
                if not sb.winfo_ismapped():
                    sb.pack(side="right", fill="y")
            elif sb.winfo_ismapped():
                sb.pack_forget()
                cv.yview_moveto(0)
        cv.bind("<Configure>", resize)
        inner.bind("<Configure>", resize)
        cv.pack(side="left", fill="both", expand=True)

        def wheel(e):
            if sb.winfo_ismapped():
                cv.yview_scroll(int(-e.delta / 120) if e.delta else (-1 if e.num == 4 else 1), "units")
        for seq in ("<MouseWheel>", "<Button-4>", "<Button-5>"):
            inner.bind_all(seq, lambda e: wheel(e) if str(self.nb.select()) == str(outer) else None, add="+")
        return inner

    def build_backup(self):
        """A school's copy, tab 3: each button big, with what it does beside it."""
        f = self.scrollable(self.tab_bak)
        c = ttk.Frame(f, style="Card.TFrame", padding=18)
        c.pack(fill="x")

        def line(text, cmd, says, style="TButton"):
            r = ttk.Frame(c, style="Card.TFrame")
            r.pack(fill="x", pady=5)
            h = ttk.Frame(r, style="Card.TFrame", width=330, height=48)
            h.pack(side="left")
            h.pack_propagate(False)
            ttk.Button(h, text=text, style=style, command=cmd).pack(fill="both", expand=True)
            ttk.Label(r, text=says, style="Card.TLabel", wraplength=700, justify="left").pack(side="left", padx=16)
        U.title_label(c, text="Backup", style="H.TLabel").pack(anchor="w", pady=(0, 4))
        self.bak_lbl = tk.Label(c, text="", bg="white", fg=U.NAVY, font=("Segoe UI Semibold", 11), justify="left", wraplength=1000)
        self.bak_lbl.pack(anchor="w", pady=(0, 6))
        line("💾  Save backup now", self.save_now, "Keeps your timetables, teachers' list and notes in your backup folder.", "Accent.TButton")
        line("📁  Backup folder…", self.choose_save_folder, "Choose where the backup is kept. A flash disk is best: it is safe if this computer spoils.")
        line("📂  Import a saved folder…", self.import_folder, "New computer? Bring everything back from your backup.")
        U.title_label(c, text="Password", style="H.TLabel").pack(anchor="w", pady=(18, 4))
        line("🔑  Change PREPFIX password", self.change_tk_password, "The password that opens PREPFIX on this computer.")
        if self.pub.is_school:
            line("📧  Email for a forgotten password", self.change_tk_mail, "A code is sent there, so you can make a new password yourself.")
        if getattr(SEC, "ENABLED", True):
            line("🛡  Security Centre", self.open_security, "Security settings.")
        if os.name == "nt":                          # (Windows guards the copy while PREPFIX is closed)
            U.title_label(c, text="Folder protection", style="H.TLabel").pack(anchor="w", pady=(18, 4))
            line("🔓  Unlock the folder…", self.unlock_with_code, "The folder can be copied but not deleted. To move or remove it, "
                 f"ask Cyrus Ireri, {core.LOCKED_CONTACT}, for today's code.")
        self.show_backup()

    def show_backup(self):
        """When the last backup was made, read from the backup itself."""
        if not hasattr(self, "bak_lbl"):
            return
        d = self.pub.s.get("save_folder")
        if not d:
            t, col = "No backup yet. Press “Save backup now” and choose a place, such as a flash disk.", "#B5463A"
        else:
            try:
                at = next(core.json.loads(p.read_text("utf-8")).get("saved", "") for p in
                          (Path(d) / core.SCHOOL_BACKUP, Path(d) / core.SETUP_FILE) if p.is_file())      # (or an older backup)
                t, col = f"✓ Last backup: {when(at)}\nKept in: {d}", "#1E7F5C"
            except Exception:
                t, col = f"No backup found in: {d}\nIf it is on a flash disk, put the flash disk in. Or press “Save backup now”.", "#8A5A12"
        self.bak_lbl.configure(text=t, fg=col)

    def build_publish(self):
        f = self.scrollable(self.tab_imp)                    # Import & Run: scrolls when the screen is small
        g = self.scrollable(self.tab_pub)                    # tab 4: Timetable name, link, Publish (scrolls, so the published list is never squeezed out of sight)
        top = ttk.Frame(f, style="Card.TFrame", padding=14)
        top.pack(fill="x")
        r = ttk.Frame(top, style="Card.TFrame")
        r.pack(fill="x")
        U.title_label(r, text="School:", style="H.TLabel", width=11).pack(side="left")
        self.school_var = tk.StringVar()
        self.school_box = ttk.Combobox(r, textvariable=self.school_var, state="readonly", width=40,
                                       font=("Segoe UI", 11))
        self.school_box.pack(side="left", padx=8)
        self.school_box.bind("<<ComboboxSelected>>", lambda e: self.school_changed())
        self.btn_reg = ttk.Button(r, text="+ Register my school (once only)…" if self.pub.is_school
                                  else "+ Register a school…", command=self.new_school)
        if self.pub.is_school:                               # the owner registers schools on the Schools tab
            self.btn_reg.pack(side="left")
        ttk.Label(r, text="", style="CardMuted.TLabel").pack(side="left", padx=6)
        self.days_lbl = tk.Label(r, text="", font=("Segoe UI Semibold", 11), padx=10, pady=2)   # the school's days left
        self.days_lbl.pack(side="right")

        top2 = ttk.Frame(g, style="Card.TFrame", padding=14)
        top2.pack(fill="x")
        r1 = ttk.Frame(top2, style="Card.TFrame")
        r1.pack(fill="x", pady=(10, 0))
        U.title_label(r1, text="Timetable:", style="H.TLabel", width=11).pack(side="left")
        self.tt_var = tk.StringVar()
        self.tt_box = ttk.Combobox(r1, textvariable=self.tt_var, width=40, font=("Segoe UI", 11))
        self.tt_box.pack(side="left", padx=8)
        self.tt_var.trace_add("write", lambda *a: self.tt_changed(typed=not getattr(self, "_auto_tt", False)))
        self.tt_box.bind("<<ComboboxSelected>>", lambda e: self.warn_replace(now=True))
        self.tt_state = ttk.Label(r1, text="", style="CardMuted.TLabel")
        self.tt_state.pack(side="left", padx=4)
        ttk.Label(top2, text="New = add · existing = replace",
                  style="CardMuted.TLabel", wraplength=960).pack(anchor="w", pady=(4, 0))

        r2 = ttk.Frame(top2, style="Card.TFrame")
        r2.pack(fill="x", pady=(10, 0))
        ttk.Label(r2, text="Teachers' link:", style="Card.TLabel", width=14).pack(side="left")
        self.link_var = tk.StringVar()
        link_box = ttk.Entry(r2, textvariable=self.link_var, state="readonly", width=20)      # placed last: it takes what is left
        link_btns = ttk.Frame(r2, style="Card.TFrame")
        self.btn_copy = ttk.Button(link_btns, text="Copy", command=self.copy_link)
        self.btn_copy.pack(side="left")
        ttk.Button(link_btns, text="Open", command=lambda: self.open_link("")).pack(side="left", padx=4)
        ttk.Button(link_btns, text="QR poster", command=lambda: self.open_link("?poster=1")).pack(side="left")
        if self.pub.is_school:                        # a school copy has no Schools tab: its teachers' list is here
            self.btn_people = ttk.Button(r2, text="👥  Teachers & phones…", style="Accent.TButton", command=self.open_phones)
            self.btn_people.pack(side="right", padx=(14, 0))
        link_btns.pack(side="right")
        link_box.pack(side="left", padx=8, fill="x", expand=True)

        s2 = ttk.Frame(g, style="Card.TFrame", padding=14)
        s2.pack(fill="x", pady=(10, 0))
        s1 = ttk.Frame(f, style="Card.TFrame", padding=14)
        s1.pack(fill="both", expand=True, pady=(10, 0))
        t = ttk.Frame(s1, style="Card.TFrame")
        t.pack(fill="x")
        U.title_label(t, text="1.  Add the timetable",
                  style="H.TLabel").pack(side="left")
        self.btn_import = ttk.Button(t, text="📥  Import timetable", style="Gold.TButton", command=self.import_timetable)
        self.btn_import.pack(side="right")
        self.btn_names = ttk.Button(t, text="👥  Teachers' names", command=self.import_teacher_list)
        self.btn_names.pack(side="right", padx=6)
        self.folder_lbl = ttk.Label(s1, text="One button for all: a FET folder, aSc PDFs, or a "
                                             "PDF / Excel / Word timetable.  The school's name inside the files must be "
                                             "exactly its registered name.",
                                    style="CardMuted.TLabel", wraplength=900, justify="left")
        self.folder_lbl.pack(anchor="w", pady=(4, 2))
        nmr = ttk.Frame(s1, style="Card.TFrame")                     # the timetable's name - typed here, at once
        nmr.pack(fill="x", pady=(4, 2))
        U.title_label(nmr, text="Timetable name:", style="H.TLabel").pack(side="left")
        self.tt_box2 = ttk.Combobox(nmr, textvariable=self.tt_var, width=34, font=("Segoe UI", 11))
        self.tt_box2.pack(side="left", padx=8)
        self.tt_box2.bind("<<ComboboxSelected>>", lambda e: self.warn_replace(now=True))
        self.tt_state2 = ttk.Label(nmr, text="", style="CardMuted.TLabel")
        self.tt_state2.pack(side="left", padx=4)
        ttk.Label(s1, text="e.g. TERM 1 2027",
                  style="CardMuted.TLabel", wraplength=900).pack(anchor="w")
        rr = ttk.Frame(s1, style="Card.TFrame")                      # the classic Run (kept; the paths below use it)
        self.btn_run = ttk.Button(rr, text="▶  Run", style="Accent.TButton", command=lambda: self.run_once(False),
                                  state="disabled")
        # ---- after the folder is read: choose a path
        nrow = ttk.Frame(s1, style="Card.TFrame")                   # notes come BEFORE the paths
        nrow.pack(fill="x", pady=(4, 2))
        U.title_label(nrow, text="Notes under the timetables (optional):", style="H.TLabel").pack(side="left")
        self.notes_count = ttk.Label(nrow, text="", style="CardMuted.TLabel")
        self.notes_count.pack(side="left", padx=8)
        ttk.Button(nrow, text="📌  Add / edit notes…", command=self.open_notes).pack(side="right")
        pf = ttk.Frame(s1, style="Card.TFrame")
        pf.pack(fill="x", pady=(2, 6))
        ck = ttk.Frame(pf, style="Card.TFrame")
        self.check_line = ttk.Label(ck, text="Check: load a timetable first.", style="CardMuted.TLabel",
                                    wraplength=760, justify="left")
        self.check_line.pack(side="left")
        self.btn_fullcheck = ttk.Button(ck, text="🔎  Run full check", command=self.show_check_report, state="disabled")
        self.btn_fullcheck.pack(side="right")
        self.path_mark = {}
        self.path = "B"
        self.steps = []
        # Publishing has ONE button only, on the Publish tab: a line here says where to go after the preview.
        for head, txt, cmd in (("2.  Preview", "👁  Preview", lambda: self.browser_preview(True)),):
            U.title_label(pf, text=head, style="H.TLabel").pack(anchor="w", pady=(6, 4))
            row = ttk.Frame(pf, style="Card.TFrame")
            row.pack(fill="x")
            b = ttk.Button(row, text=txt, command=lambda c=cmd: self.step(c),
                           style="Accent.TButton")
            b.pack(side="left", padx=(0, 4))
            self.steps.append(b)
            self.go_pub = ttk.Label(pf, text="", style="CardMuted.TLabel")      # under the buttons (see update_path_steps)
            self.go_pub.pack(anchor="w", pady=(8, 0))
        self.rules_state = tk.Label(pf, text="", bg="white", fg="#7A5A00", font=("Segoe UI", 9), wraplength=920,
                                    justify="left")
        self.pv = PS.PreviewServer()
        self.check_lbl = ttk.Label(s1, text="", style="Card.TLabel", wraplength=900, justify="left")
        self.check_lbl.pack(anchor="w")
        self.summary = tk.Text(s1, height=4 if self.root.winfo_screenheight() < 900 else 8, relief="flat", bg="#FBF8EF", font=("Segoe UI", 10), wrap="word",
                               padx=10, pady=8)
        self.summary.pack(fill="both", expand=True, pady=(6, 0))
        self.set_summary("Nothing loaded yet.")

        U.title_label(s2, text="Publish to teachers' phones", style="H.TLabel").pack(anchor="w")
        self.pub_status = ttk.Label(s2, text="", style="CardMuted.TLabel", wraplength=900, justify="left")
        self.pub_status.pack(anchor="w", pady=(2, 0))
        n = ttk.Frame(s2, style="Card.TFrame")
        n.pack(fill="x", pady=(6, 0))
        ttk.Label(n, text="Message to teachers (optional):", style="Card.TLabel").pack(side="left")
        self.note_var = tk.StringVar()
        ttk.Entry(n, textvariable=self.note_var).pack(side="left", fill="x", expand=True, padx=8)
        b = ttk.Frame(s2, style="Card.TFrame")
        b.pack(fill="x", pady=(10, 0))
        pass
        self.btn_pub = ttk.Button(b, text="🚀  Publish", style="Accent.TButton", command=self.publish, state="disabled")
        self.btn_pub.pack(side="right")
        ttk.Button(b, text="↶  Undo last publish of this timetable", command=self.undo).pack(side="left")

        s4 = ttk.Frame(g, style="Card.TFrame", padding=14)             # what is on teachers' phones now - delete
        s4.pack(fill="both", expand=True, pady=(10, 0))
        h4 = ttk.Frame(s4, style="Card.TFrame")
        h4.pack(fill="x")
        U.title_label(h4, text="On teachers' phones now", style="H.TLabel").pack(side="left")
        # each job has ONE button on this tab: here = take off phones / delete; uploads below = open / put on phones
        self.btn_pdel = ttk.Button(h4, text="🗑  Delete timetable…", command=self.delete_published)
        self.btn_pdel.pack(side="right")
        self.btn_poff = ttk.Button(h4, text="⛔  Take off phones…", command=self.delete_timetable)
        self.btn_poff.pack(side="right", padx=8)
        self.btn_pall = ttk.Button(h4, text="☑  Tick all", command=self.tick_all)
        self.btn_pall.pack(side="right")
        self._ticks = set()                              # the ticked timetables (their ids)
        self.pub_tree = ttk.Treeview(s4, columns=("tick", "no", "name", "see", "first", "updated", "times", "size"), show="headings", height=6,
                                     selectmode="none")
        self.pub_tree.bind("<ButtonRelease-1>", self.tick_click)
        self.pub_tree.tag_configure("on", background="#FFF1B8")
        for c, t, w in (("tick", "☐", 44), ("no", "No.", 50), ("name", "Timetable", 240), ("see", "Look at it", 110), ("first", "First published", 160), ("updated", "Last published", 160),
                        ("times", "Times published", 110), ("size", "Teachers · Classes", 140)):
            self.pub_tree.heading(c, text=t)
            self.pub_tree.column(c, width=w, anchor="w")
        self.pub_tree.pack(fill="both", expand=True, pady=(6, 0))
        ttk.Label(s4, text="👁 Preview shows a timetable as teachers see it. 👆 Tick one or several timetables, then press a button. Taken off phones, they stay in the uploads below.",
                  style="CardMuted.TLabel", wraplength=900).pack(anchor="w", pady=(4, 0))

        s5 = ttk.Frame(g, style="Card.TFrame", padding=14)             # every upload, newest first
        s5.pack(fill="both", expand=True, pady=(10, 0))
        h5 = ttk.Frame(s5, style="Card.TFrame")
        h5.pack(fill="x")
        U.title_label(h5, text="All uploads, newest first", style="H.TLabel").pack(
            side="left")
        self.rec_all = tk.BooleanVar(value=False)
        if not self.pub.is_school:                       # a school's copy has only its own school
            ttk.Checkbutton(h5, text="All schools", variable=self.rec_all, command=lambda: self.fill_record()).pack(side="left", padx=12)
        self.rec_note = ttk.Label(h5, text="", style="CardMuted.TLabel")
        self.rec_note.pack(side="left")
        self.btn_del_up = ttk.Button(h5, text="🗑  Delete upload…", command=self.delete_upload)
        self.btn_del_up.pack(side="right")
        self.btn_ron = ttk.Button(h5, text="↻  Put on phones…", style="Accent.TButton", command=self.republish_selected)
        self.btn_ron.pack(side="right", padx=8)
        ttk.Button(h5, text="📂  Open", command=self.open_recorded).pack(side="right")
        self.btn_rall = ttk.Button(h5, text="☑  Tick all", command=self.rtick_all)
        self.btn_rall.pack(side="right", padx=8)
        self._rticks = set()                             # the ticked uploads (see _rkey)
        self.rec_tree = ttk.Treeview(s5, columns=("tick", "when", "school", "name", "see", "what", "src", "size", "now"), show="headings",
                                     height=9, selectmode="none")
        self.rec_tree.bind("<ButtonRelease-1>", self.rtick_click)
        self.rec_tree.tag_configure("on", background="#FFF1B8")
        for c, t, w in (("tick", "☐", 44), ("when", "When", 150), ("school", "School", 170), ("name", "Timetable", 190), ("see", "Look at it", 110), ("what", "What happened", 150),
                        ("src", "Published from", 170), ("size", "Teachers · Classes", 120), ("now", "On phones now?", 120)):
            self.rec_tree.heading(c, text=t)
            self.rec_tree.column(c, width=w, anchor="w")
        if self.pub.is_school:
            self.rec_tree.configure(displaycolumns=("tick", "when", "name", "see", "what", "src", "size", "now"))
        self.rec_tree.tag_configure("off", foreground="#8A8F99")
        self.rec_tree.tag_configure("wd", foreground="#B5463A")
        self.rec_tree.pack(fill="both", expand=True, pady=(6, 0))
        ttk.Label(s5, text="👆 Tick one or several uploads, then press a button. 👁 Preview = look at that upload. Open = change or print it here. Put on phones = teachers "
                           "get them again (older uploads too).",
                  style="CardMuted.TLabel", wraplength=900).pack(anchor="w", pady=(4, 0))

        # ---- NOTES under the timetables: paste or type, choose who it is for (own window, opened from Import & Run
        #      BEFORE the paths, so the previews of A and B already show them and they can be checked)
        self.notes_win = tk.Toplevel(self.root)
        self.notes_win.title("PREPFIX — Notes under the timetables")
        self.notes_win.geometry("1000x620")
        self.notes_win.configure(bg=U.CREAM)
        self.notes_win.withdraw()
        self.notes_win.protocol("WM_DELETE_WINDOW", self.close_notes)
        nb_ = ttk.Frame(self.notes_win, style="Card.TFrame", padding=(14, 10))
        nb_.pack(fill="x", side="bottom")
        ttk.Button(nb_, text="Done", style="Accent.TButton", command=self.close_notes).pack(side="right")
        ttk.Button(nb_, text="👁  Preview with the notes", command=lambda: (self.close_notes(), self.browser_preview(
            True, start="classes"))).pack(side="right", padx=8)
        s3 = ttk.Frame(self.notes_win, style="Card.TFrame", padding=14)
        s3.pack(fill="both", expand=True, padx=10, pady=(10, 0))
        U.title_label(s3, text="📌  Notes under the timetables", style="H.TLabel").pack(anchor="w")
        ttk.Label(s3, style="CardMuted.TLabel", wraplength=900, justify="left",
                  text="Type or paste a note, choose who it is for and press “Add note”. It shows under that class's or "
                       "teacher's timetable on phones and on printed pages. Notes go out with the next Publish "
                       "(and show in the preview at once). They stay until you remove them.").pack(anchor="w", pady=(2, 6))
        nr = ttk.Frame(s3, style="Card.TFrame")
        nr.pack(fill="x")
        ttk.Label(nr, text="For:", style="Card.TLabel").pack(side="left")
        self.note_to = tk.StringVar(value="Auto — PREPFIX finds who it is for")
        self.note_to_box = ttk.Combobox(nr, textvariable=self.note_to, state="readonly", width=40,
                                        values=["Auto — PREPFIX finds who it is for", "Every class", "Every teacher"])
        self.note_to_box.pack(side="left", padx=8)
        ttk.Button(nr, text="＋  Add note", style="Gold.TButton", command=self.add_tt_note).pack(side="left")
        ttk.Button(nr, text="Remove selected", command=self.remove_tt_note).pack(side="left", padx=6)
        nr2 = ttk.Frame(s3, style="Card.TFrame")                    # many notes at once: a Word template
        nr2.pack(fill="x", pady=(6, 0))
        ttk.Label(nr2, text="Many notes?", style="Card.TLabel").pack(side="left")
        ttk.Button(nr2, text="⬇  Download notes template (Word)", command=self.notes_template).pack(side="left", padx=8)
        ttk.Button(nr2, text="📥  Import notes from file…", command=self.import_tt_notes).pack(side="left")
        ttk.Label(nr2, text="write “9N: …”, “All teachers: …” or just name the class — PREPFIX finds it",
                  style="CardMuted.TLabel").pack(side="left", padx=8)
        nb2 = ttk.Frame(s3, style="Card.TFrame")                    # the note (left) and the saved notes (right)
        nb2.pack(fill="both", expand=True, pady=(6, 0))
        self.note_text = tk.Text(nb2, height=5, width=44, relief="solid", bd=1, font=("Segoe UI", 10), wrap="word",
                                 padx=8, pady=6)
        self.note_text.pack(side="left", fill="both", expand=True)
        self.note_tree = ttk.Treeview(nb2, columns=("to", "text"), show="headings", height=5)
        self.note_tree.heading("to", text="For")
        self.note_tree.heading("text", text="Saved notes")
        self.note_tree.column("to", width=150, stretch=False)
        self.note_tree.column("text", width=330)
        self.note_tree.pack(side="left", fill="both", expand=True, padx=(8, 0))
        self.reload_schools()

    # ------------------------------------------------------------------ Schools tab
    def build_schools(self):
        f = ttk.Frame(self.tab_sch, style="Card.TFrame", padding=14)
        f.pack(fill="both", expand=True)
        head = ttk.Frame(f, style="Card.TFrame")
        head.pack(fill="x")
        U.title_label(head, text="Registered schools", style="Big.TLabel").pack(side="left")
        # V1: only what Cyrus himself does - schools publish and keep their teachers' lists in their own copies
        row = ttk.Frame(f, style="Card.TFrame")
        row.pack(fill="x", pady=(6, 6))
        ttk.Button(row, text="+ Register a school…", command=self.new_school).pack(side="left")
        ttk.Button(row, text="📦  Update school copy", command=self.make_copy).pack(side="left", padx=(6, 0))
        ttk.Button(row, text="Open school's app", command=self.open_selected_school).pack(side="left", padx=6)
        ttk.Button(row, text="✏  Edit name…", command=self.rename_school).pack(side="left")
        more = ttk.Menubutton(row, text="More…")
        mm = tk.Menu(more, tearoff=0)
        mm.add_command(label="🔑  Password reset code…", command=self.show_reset_code)   # rare: a school that lost its number
        mm.add_separator()
        mm.add_command(label="🗑  Delete school…", command=self.delete_school)
        more["menu"] = mm
        more.pack(side="right")
        ttk.Button(row, text="▶  Restore", command=lambda: self.suspend_school(False)).pack(side="right", padx=6)
        ttk.Button(row, text="⏸  Suspend…", command=lambda: self.suspend_school(True)).pack(side="right")
        # ONE PATH for the toolkit and the teachers' app together: to TEST -> the TEST toolkit (it takes the change, and publishes) -> the
        # TEST app (shows what was published) -> all is OK -> to everyone. Colour = what to press next. See refresh_send_state.
        self.send_box = tk.Frame(f, bg="white", highlightthickness=1, highlightbackground="#C9D3E3")
        self.send_box.pack(fill="x", pady=(0, 8))
        self.send_btn = {}
        r = tk.Frame(self.send_box, bg="white")
        r.pack(fill="x", padx=10, pady=(8, 0))
        for i, (txt, cmd) in enumerate((("🧪  Send to TEST", self.push_test), ("💻  Open TEST toolkit", self.open_test_toolkit),
                                        ("📱  Open TEST app", self.open_test_app), ("✓  All is OK", self.all_is_ok),
                                        ("🚀  Send to phones and toolkits", self.push_all)), 1):
            if i > 1:
                tk.Label(r, text="›", bg="white", fg="#8A94A8", font=("Segoe UI Semibold", 14)).pack(side="left", padx=2)
            bt = ttk.Button(r, text=f"{i}  {txt}", command=cmd)
            bt.pack(side="left")
            self.send_btn[i] = bt
        self.send_app_lbl = tk.Label(self.send_box, text="", anchor="w", justify="left", bg="white", font=("Segoe UI Semibold", 10), padx=10, pady=4,
                                     wraplength=1240)
        self.send_app_lbl.pack(fill="x")
        row2 = ttk.Frame(f, style="Card.TFrame")
        row2.pack(fill="x", pady=(0, 8))
        ttk.Button(row2, text="🏫  Schools using FET…", command=self.edit_fet_schools).pack(side="left", padx=(0, 6))
        ttk.Button(row2, text="⭐  Ultimate Timetabling Solution…", command=self.edit_fet_features).pack(side="left")
        ttk.Button(row2, text="🎭  DEMO school…", command=self.open_demo_school).pack(side="left", padx=6)
        if not self.pub.is_school:                            # Cyrus's copy: PREPFIX saved in his own Google Drive by itself
            ttk.Button(row2, text="☁  Online backup…", command=self.open_online_backup).pack(side="left")
            obl = tk.Label(f, text="", anchor="w", justify="left", bg="white", font=("Segoe UI Semibold", 10), wraplength=1240)
            obl.pack(fill="x", padx=2, pady=(0, 6))
            try:
                import online_backup
                online_backup.start(self, obl)
            except Exception as e:
                self.run.log(f"Online backup not started: {type(e).__name__}")
        key = tk.Frame(self.send_box, bg="white")            # what the colours mean
        key.pack(fill="x", padx=10, pady=(0, 6))
        for col, txt in (("#D6F0DF", "Done"), ("#6A1B9A", "Press now"), ("#FFD9B0", "Not yet")):
            tk.Label(key, bg=col, width=2, font=("Segoe UI", 7)).pack(side="left", padx=(0, 4))
            tk.Label(key, text=txt, bg="white", fg="#44506A", font=("Segoe UI", 9)).pack(side="left", padx=(0, 14))
        self.not_yet_dot = tk.PhotoImage(width=12, height=12)      # orange dot on the Schools tab while something is not yet sent
        for y in range(12):
            for x in range(12):
                if (x - 5.5) ** 2 + (y - 5.5) ** 2 <= 30:
                    self.not_yet_dot.put("#F57C00", (x, y))
        self.root.after(800, self.refresh_send_state)
        row3 = ttk.Frame(f, style="Card.TFrame")              # the school's account: its own row, so no button is cut off
        row3.pack(fill="x", pady=(0, 8))
        ttk.Button(row3, text="📱  Who has the app…", command=self.open_phones).pack(side="left", padx=(0, 6))
        ttk.Button(row3, text="📂  Open FOR_SCHOOLS", command=self.open_for_schools).pack(side="right")
        ttk.Button(row3, text="📨  Zip to share…", style="Gold.TButton", command=self.make_zip).pack(side="right", padx=6)
        ttk.Button(row3, text="🔄  Renew 1 year…", command=self.renew_school).pack(side="left")
        ttk.Button(row3, text="🩺  School health…", command=self.show_health).pack(side="left", padx=6)
        ttk.Button(row3, text="🧪  Start trial…", command=self.trial_school).pack(side="left")
        ttk.Button(row3, text="👁  On trial…", command=self.who_on_trial).pack(side="left", padx=6)

        tk.Label(f, text="📋  The list of schools is on its own tab — “Schools list” — with the whole screen for it. Click a school "
                         "there (or right-click it for everything you can do), then use the buttons here or there.",
                 bg="white", fg="#12284C", font=("Segoe UI Semibold", 11), anchor="w", justify="left", wraplength=1300,
                 padx=10, pady=8, highlightthickness=1, highlightbackground="#C9D3E3").pack(fill="x", pady=(4, 0))
        selrow = ttk.Frame(f, style="Card.TFrame")
        selrow.pack(fill="x", pady=8)
        ttk.Button(selrow, text="📋  Open the Schools list", command=lambda: self.nb.select(self.tab_list)).pack(side="left")
        self.sel_lbl = ttk.Label(selrow, text="No school selected yet — the buttons above act on the school you click in the list.",
                                 style="Card.TLabel")
        self.sel_lbl.pack(side="left", padx=12)

        # ---- THE SCHOOLS LIST tab: the list fills it; the school's actions are one click (or a right-click) away
        f = ttk.Frame(self.tab_list, style="Card.TFrame", padding=(14, 8))
        f.pack(fill="both", expand=True)
        lhead = ttk.Frame(f, style="Card.TFrame")
        lhead.pack(fill="x")
        U.title_label(lhead, text="Schools list", style="Big.TLabel").pack(side="left")
        self.sch_count = ttk.Label(lhead, text="", style="CardMuted.TLabel")
        self.sch_count.pack(side="left", padx=12)
        ttk.Button(lhead, text="+ Register a school…", command=self.new_school).pack(side="right")
        acts = ttk.Menubutton(lhead, text="⚙  Selected school ▾")
        self._sch_menu = am = tk.Menu(acts, tearoff=0)
        for lab, fn in (("Open school's app", self.open_selected_school), ("Publish for it (Publish tab)", self.goto_publish),
                        (None, None), ("📱  Who has the app…", self.open_phones), ("🩺  School health…", self.show_health),
                        (None, None), ("🔄  Renew 1 year…", self.renew_school), ("🧪  Start trial…", self.trial_school),
                        ("⏸  Suspend…", lambda: self.suspend_school(True)), ("▶  Restore", lambda: self.suspend_school(False)),
                        (None, None), ("📦  Update school copy", self.make_copy), ("📨  Zip to share…", self.make_zip), ("📂  Open FOR_SCHOOLS", self.open_for_schools),
                        ("✏  Edit name…", self.rename_school), ("🔑  Password reset code…", self.show_reset_code),
                        (None, None), ("🗑  Delete school…", self.delete_school)):
            am.add_separator() if lab is None else am.add_command(label=lab, command=fn)
        acts["menu"] = am
        acts.pack(side="right", padx=8)

        # every registered school: show by month or term of registering, sort, days left
        frow = ttk.Frame(f, style="Card.TFrame")
        frow.pack(fill="x", pady=(0, 6))
        ttk.Label(frow, text="Show:", style="Card.TLabel").pack(side="left")
        self.sch_show = tk.StringVar(value="All schools")
        self.sch_show_cb = ttk.Combobox(frow, textvariable=self.sch_show, state="readonly", width=30)
        self.sch_show_cb.pack(side="left", padx=(4, 12))
        self.sch_show_cb.bind("<<ComboboxSelected>>", lambda e: self.fill_schools_local())
        ttk.Label(frow, text="Sort:", style="Card.TLabel").pack(side="left")
        self.sch_sort = tk.StringVar(value="Newest registered first")
        cb2 = ttk.Combobox(frow, textvariable=self.sch_sort, state="readonly", width=24,
                           values=["Newest registered first", "Oldest registered first", "Name A–Z", "Fewest days left first"])
        cb2.pack(side="left", padx=4)
        cb2.bind("<<ComboboxSelected>>", lambda e: self.fill_schools_local())
        self.sch_shown = ttk.Label(frow, text="", style="CardMuted.TLabel")
        self.sch_shown.pack(side="left", padx=12)
        ttk.Label(frow, text="Terms: 1 = Jan–Apr · 2 = May–Aug · 3 = Sep–Dec", style="CardMuted.TLabel").pack(side="right")

        cols = ("school", "registered", "term", "paid", "left", "status", "phones", "health", "timetables", "last")
        tw = ttk.Frame(f, style="Card.TFrame")
        tw.pack(fill="both", expand=True)
        self.sch_tree = ttk.Treeview(tw, columns=cols, show="tree headings", height=12)
        self.sch_tree.heading("#0", text="No.")              # the school's number, and ▸ / ▾ to fold its timetables
        self.sch_tree.column("#0", width=70, minwidth=60, stretch=False, anchor="w")
        for c, t, w in (("school", "School", 220), ("registered", "Registered", 150), ("term", "Term", 100), ("paid", "Paid until", 110), ("left", "Days left", 120), ("status", "Status", 110), ("phones", "Phones signed in", 230), ("health", "School health (their PREPFIX)", 270), ("timetables", "Timetables published", 250), ("last", "Last published", 140)):
            self.sch_tree.heading(c, text=t)
            self.sch_tree.column(c, width=w, minwidth=70, anchor="w", stretch=False)
        # the published timetables come straight after the school's name, so they are always in sight
        self.sch_tree["displaycolumns"] = ("school", "timetables", "last", "status", "left", "paid", "phones", "health",
                                           "registered", "term")
        sb = ttk.Scrollbar(tw, orient="vertical", command=self.sch_tree.yview)
        sbx = ttk.Scrollbar(tw, orient="horizontal", command=self.sch_tree.xview)   # wide list: slide sideways
        self.sch_tree.configure(yscrollcommand=sb.set, xscrollcommand=sbx.set)
        sbx.pack(side="bottom", fill="x")
        sb.pack(side="right", fill="y")
        self.sch_tree.pack(side="left", fill="both", expand=True)
        self.sch_tree.bind("<Double-1>", lambda e: None if self.sch_tree.identify_row(e.y) in getattr(self, "_sch_tts", {}) else self.goto_publish())
        self.sch_tree.bind("<Button-1>", self._sch_click, add="+")
        self.sch_tree.bind("<Button-3>", self._sch_rclick)
        self.sch_tree.bind("<<TreeviewSelect>>", self._sch_sel_text, add="+")
        self.sch_tree.bind("<<TreeviewOpen>>", lambda e: self.root.after(1, self._sch_fold_text))
        self.sch_tree.bind("<<TreeviewClose>>", lambda e: self.root.after(1, self._sch_fold_text))
        U.hover_rows(self.sch_tree)

        self._act_open = tk.BooleanVar(value=False)            # folded at first: the schools get the room
        abar = ttk.Frame(f, style="Card.TFrame")
        abar.pack(fill="x", pady=(8, 2))
        self._act_btn = ttk.Button(abar, text="▸  Activity — everything that happened (click to show)",
                                   command=self._toggle_activity)
        self._act_btn.pack(side="left")
        self._act_wrap = ttk.Frame(f, style="Card.TFrame")
        self.act_tree = ttk.Treeview(self._act_wrap, columns=("when", "school", "tt", "what", "note"), show="headings", height=6)
        for c, t, w in (("when", "When", 150), ("school", "School", 250), ("tt", "Timetable", 190),
                        ("what", "What happened", 170), ("note", "Message to teachers", 200)):
            self.act_tree.heading(c, text=t)
            self.act_tree.column(c, width=w, anchor="w")
        self.act_tree.pack(fill="x")
        self.sch_loaded = False

    def _toggle_activity(self):
        on = not self._act_open.get()
        self._act_open.set(on)
        if on:
            self._act_wrap.pack(fill="x")
        else:
            self._act_wrap.pack_forget()
        self._act_btn.configure(text=("▾  Activity — everything that happened (click to hide)" if on else
                                      "▸  Activity — everything that happened (click to show)"))

    def on_tab(self):
        if self.nb.select() == str(getattr(self, "tab_bak", "")):
            self.show_backup()
        if self.nb.select() != str(self.tab_move):
            self.move.want_open = False                    # a load started from "Move lessons" was abandoned
        if self.nb.select() == str(self.tab_con):
            self.con.refresh()
        if self.nb.select() == str(self.tab_move):
            self.move.refresh()
        if self.nb.select() in (str(self.tab_sch), str(getattr(self, "tab_list", ""))):
            self.fill_schools_local()
            self.root.after(200, self.refresh_send_state)
            if self.pub.ready:
                if self.run.busy:                      # still busy starting up: try again in a moment, no pop-up
                    self.root.after(1200, self.on_tab)
                else:
                    self.load_schools()

    @staticmethod
    def _reg_date(s):
        try:
            return datetime.strptime(str(s.get("registered") or "")[:10], "%Y-%m-%d")
        except Exception:
            return None

    @staticmethod
    def _term_of(d):
        return None if d is None else (1 if d.month <= 4 else 2 if d.month <= 8 else 3)

    def _school_filters(self, schools):
        """'All schools', then every term and month that has registrations (newest first)."""
        terms, months = set(), set()
        for s in schools:
            d = self._reg_date(s)
            if d:
                terms.add((d.year, self._term_of(d)))
                months.add((d.year, d.month))
        vals = ["All schools", "Trials only"]
        vals += [f"Term {t} {y}  (registered)" for y, t in sorted(terms, reverse=True)]
        vals += [f"{datetime(y, m, 1).strftime('%B %Y')}  (registered)" for y, m in sorted(months, reverse=True)]
        return vals

    def _school_shown(self, s, pick):
        if not pick or pick == "All schools":
            return True
        if pick == "Trials only":
            return bool(s.get("trial"))
        d = self._reg_date(s)
        if d is None:
            return False
        p = pick.replace("  (registered)", "")
        if p.startswith("Term "):
            t, y = p[5:].split()
            return d.year == int(y) and self._term_of(d) == int(t)
        return d.strftime("%B %Y") == p

    def _sch_sel_text(self, e=None):
        try:
            code = self.selected_code()
            sch = self.pub.school(code) if code else None
            if hasattr(self, "sel_lbl"):
                self.sel_lbl.configure(text=(f"Selected: {sch['name']} — the buttons above act on it." if sch else
                                             "No school selected yet — the buttons above act on the school you click in the list."))
        except Exception:
            pass

    def _sch_rclick(self, e):
        """Right-click a school: it is selected and every action for it is in the menu."""
        try:
            row = self.sch_tree.identify_row(e.y)
            if not row:
                return
            top = self.sch_tree.parent(row) or row
            self.sch_tree.selection_set(top)
            self.sch_tree.focus(top)
            self.sch_tree.event_generate("<<TreeviewSelect>>")
            self._sch_menu.tk_popup(e.x_root, e.y_root)
        finally:
            try:
                self._sch_menu.grab_release()
            except Exception:
                pass

    def _sch_click(self, e):
        """A click on a school's 'N timetables published' opens / folds the list of their names."""
        try:
            row, col = self.sch_tree.identify_row(e.y), self.sch_tree.identify_column(e.x)
            hit = getattr(self, "_sch_tts", {}).get(row)
            if hit and hit[1] and col != "#0":            # a timetable's own line: look at it
                self.root.after(1, lambda: self.preview_published(*hit))
                return
            if row and not self.sch_tree.parent(row) and self.sch_tree.get_children(row) and col and col != "#0" and self.sch_tree.column(col, "id") == "timetables":
                self.sch_tree.item(row, open=not self.sch_tree.item(row, "open"))
                self._sch_fold_text()
        except Exception:
            pass

    def _sch_fold_text(self):
        """'6 timetables published ▸ click to see them' / '▾ click to fold' — matches what is showing."""
        try:
            for i in self.sch_tree.get_children():
                n = len(self.sch_tree.get_children(i))
                if n:
                    self.sch_tree.set(i, "timetables", ("▾ " if self.sch_tree.item(i, "open") else "▸ ")
                                      + f"{n} timetable{'s' if n != 1 else ''}"
                                      + (" · click one to see it" if self.sch_tree.item(i, "open") else " · click to see"))
        except Exception:
            pass

    def fill_schools_local(self, activity=None):
        opened = {i for i in self.sch_tree.get_children() if self.sch_tree.item(i, "open")}   # keep what was unfolded
        picked = set(self.sch_tree.selection())                                               # … and what was selected
        self.sch_tree.delete(*self.sch_tree.get_children())
        self._sch_tts = {}                               # the line of each timetable: (school, timetable, name), for a click = preview
        web = getattr(self, "web_meta", {}) or {}
        allsch = self.pub.schools()
        if hasattr(self, "sch_show_cb"):
            vals = self._school_filters(allsch)
            self.sch_show_cb.configure(values=vals)
            if self.sch_show.get() not in vals:
                self.sch_show.set("All schools")
        pick = self.sch_show.get() if hasattr(self, "sch_show") else "All schools"
        rows = [s for s in allsch if self._school_shown(s, pick)]
        srt = self.sch_sort.get() if hasattr(self, "sch_sort") else ""
        if srt.startswith("Name"):
            rows.sort(key=lambda s: s.get("name", "").lower())
        elif srt.startswith("Fewest"):
            rows.sort(key=lambda s: (core.days_left(core.sub_until(s)) if core.days_left(core.sub_until(s)) is not None else 10 ** 6))
        else:
            rows.sort(key=lambda s: str(s.get("registered") or ""), reverse=not srt.startswith("Oldest"))
        if hasattr(self, "sch_shown"):
            self.sch_shown.configure(text=f"Showing {len(rows)} of {len(allsch)}")
        for ri, s in enumerate(rows):
            tts = self.pub.timetables(s["code"])
            names = [t["name"] for t in tts]
            tids = [t["id"] for t in tts]
            dates = [t.get("updated", "") for t in tts]
            last = max((t.get("updated", "") for t in tts), default="")
            wm = web.get(s["code"]) or {}                  # what the school itself published (from the website)
            wt = wm.get("timetables") or []
            if wt and (wm.get("updated", "") >= last):
                names, last = [t.get("name", "") for t in wt], wm.get("updated", "") or last
                dates = [t.get("updated", "") for t in wt]
                tids = [t.get("id") or "" for t in wt]
            u = core.sub_until(s)
            dl = core.days_left(u)
            paid = "—" if dl is None else (f"ENDED {core.nice_day(u)}" if dl < 0 else core.nice_day(u))
            if s.get("trial") and dl is not None and dl >= 0:
                dl_show = dl + 1                                    # a trial counts today too: 14-day trial = 14 days left today
                left = "last day" if dl == 0 else f"{dl_show} days (trial)"
            else:
                left = "—" if dl is None else ("ended" if dl < 0 else "today" if dl == 0 else f"{dl} day{'s' if dl != 1 else ''}")
            rd = self._reg_date(s)
            term = f"Term {self._term_of(rd)} {rd.year}" if rd else "—"
            tag = ("susp",) if s.get("suspended") or (dl is not None and dl < 0) else ("due",) if dl is not None and dl <= 30 else ()
            tag = tag + (("odd",) if ri % 2 else ())                 # every second row tinted, so rows are easy to follow
            if self._health_text(s)[1] and not s.get("suspended"):
                tag = tag + ("sick",)                                # their PREPFIX needs a look: shown in red
            self.sch_tree.insert("", "end", iid=s["code"], tags=tag, text=f"{ri + 1}.", values=(
                s["name"], when(s.get("registered", "")), term, paid, left, "⏸ Suspended" if s.get("suspended") else
                (("⛔ Trial ended" if s.get("trial") else "⛔ Not paid") if dl is not None and dl < 0 else
                 ("🧪 TRIAL · website" if s.get("self") else "🧪 TRIAL") if s.get("trial") else "✔ Active"), self._phones_text(s), self._health_text(s)[0],
                (f"▸ {len(names)} timetable{'s' if len(names) != 1 else ''} · click to see" if names else "— none yet —"),
                when(last) if last else "—"), open=s["code"] in opened)
            for k, nm in enumerate(names, 1):              # one line each, by name, under the school (folded at first)
                dt = dates[k - 1] if k - 1 < len(dates) else ""
                self.sch_tree.insert(s["code"], "end", iid=f"{s['code']}::{k}", tags=("ttrow",),
                                     values=("", "", "", "", "", "", "", "", f"👁 {k}.  {nm}", when(dt) if dt else ""))
                self._sch_tts[f"{s['code']}::{k}"] = (s["code"], tids[k - 1], nm)
        n = len(self.pub.schools())
        ns = sum(1 for s in self.pub.schools() if s.get("suspended"))
        pc = getattr(self, "phone_counts", {}) or {}
        nph = sum(v[0] for v in pc.values() if isinstance(v, tuple))
        ntr = sum((getattr(self, "trial_counts", {}) or {}).values())
        self.sch_count.configure(text=f"{n} school{'s' if n != 1 else ''}" + (f" · {ns} suspended" if ns else "")
                                 + (f" · 📱 {nph} teacher{'s' if nph != 1 else ''} signed in" if pc else "")
                                 + (f" · 🧪 {ntr} testing trials" if ntr else ""))
        self.sch_tree.tag_configure("susp", foreground="#B5463A")
        self.sch_tree.tag_configure("due", foreground="#8A5A12")
        self.sch_tree.tag_configure("odd", background="#EEF4F0")
        self.sch_tree.tag_configure("ttrow", background="#FFF8E1", foreground="#12284C")
        self.sch_tree.tag_configure("sick", foreground="#B3261E")
        self._sch_fold_text()
        keep = [i for i in picked if self.sch_tree.exists(i)]
        if keep:
            try:
                self.sch_tree.selection_set(keep)
            except Exception:
                pass
        live = getattr(self, "_live_at", None)
        if live and not self.pub.is_school:
            self.sch_count.configure(text=self.sch_count.cget("text") + f"   ·   🔄 Live · updated {live}")
        if activity is not None:
            self.act_tree.delete(*self.act_tree.get_children())
            for a in activity:
                self.act_tree.insert("", "end", values=(when(a.get("time", "")), a.get("name", ""), a.get("timetable", ""),
                                                        a.get("what", ""), a.get("note", "")))

    def _health_text(self, s):
        """('✓ opened 2 h ago · newest PREPFIX', needs_a_look) from the school's last check-in."""
        h = (getattr(self, "health", {}) or {}).get(s["code"])
        if not h:
            return ("— no check-in yet (opens with the new PREPFIX)", False)
        try:
            opened = datetime.fromtimestamp(int(h.get("at", 0)) / 1000)
            age = datetime.now() - opened
            ago = f"{int(age.total_seconds() // 60)} min ago" if age.total_seconds() < 3600 else \
                f"{int(age.total_seconds() // 3600)} h ago" if age.days < 1 else f"{age.days} day{'s' if age.days != 1 else ''} ago"
        except Exception:
            age, ago = None, "?"
        g = self.pub.s.get
        pv = h.get("pv", "")
        ver = "newest PREPFIX" if pv and pv == g("prog_live") else "TEST version" if pv and pv == g("prog_tested") else "⚠ older PREPFIX"
        bad = []
        if h.get("err") and h.get("errat"):
            try:
                ea = datetime.fromisoformat(h["errat"]).replace(tzinfo=None)
                if (datetime.now() - ea).days < 7:
                    bad.append("⚠ ERROR " + ea.strftime("%d %b"))
            except Exception:
                pass
        if age is not None and age.days >= 14:
            bad.append(f"⚠ not opened for {age.days} days")
        if ver.startswith("⚠") and g("prog_live"):
            bad.append(ver)
        stale = age is not None and age.days >= 14
        txt = (" · ".join(bad) if bad else "✓") + ("" if stale else f" · opened {ago}" if bad else f" opened {ago}") + \
            ("" if ver.startswith("⚠") else " · " + ver)
        return (txt, bool(bad))

    def show_health(self):
        """Schools tab: everything the clicked school's PREPFIX last said about itself."""
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("School health", "Click a school in the list first.")
            return
        h = (getattr(self, "health", {}) or {}).get(code)
        if not h:
            messagebox.showinfo("School health", f"{sch['name']}\n\nNo check-in yet. The school's PREPFIX checks in each time it "
                                "is opened with internet, once it has the newest PREPFIX (Toolkit, 4 Send to schools).")
            return
        txt, _ = self._health_text(sch)
        lines = [sch["name"], "", txt, "",
                 f"Last opened:   {when(datetime.fromtimestamp(int(h.get('at', 0)) / 1000).astimezone().isoformat()) if h.get('at') else '?'}",
                 f"Last published:   {h.get('pub') or '—'}{('  (' + when(h['pubat']) + ')') if h.get('pubat') else ''}",
                 f"Timetables kept on that computer:   {h.get('tts', 0)}",
                 f"Computer:   {h.get('os') or '?'}",
                 f"PREPFIX version:   {h.get('pv') or '?'}   (newest sent to schools: {self.pub.s.get('prog_live') or '—'})"]
        if h.get("err"):
            lines += ["", f"Last error ({when(h['errat']) if h.get('errat') else '?'}):", h["err"]]
        messagebox.showinfo("School health", "\n".join(lines))

    def _phones_text(self, s):
        """How many of the school's registered teachers have signed in on a phone: '3 of 12'."""
        v = (getattr(self, "phone_counts", {}) or {}).get(s["code"])
        if v is None:
            return "…" if s.get("lock") else "— open link"
        if isinstance(v, tuple):
            j, n = v[0], v[1]
            return f"📱 {j} of {n}" if n else "no teachers yet"      # one number = 1, however many phones it is on
        return str(v)

    def count_phones(self):
        """Owner: ask the sign-in service, school by school, how many phones are signed in."""
        pc = {}
        for sc in self.pub.schools():
            if not sc.get("lock"):
                if sc.get("trial"):                      # a trial: anyone with the link - count the devices testing it
                    try:
                        t = self.pub.tried_devices(sc["code"])
                        n = int(t.get("devices") or 0)
                        pc[sc["code"]] = (f"🧪 {n} testing" + (f" · {t.get('installed') or 0} installed" if n else "")
                                          + (f" · {t.get('active7') or 0} this week" if n else "")) if t else "🧪 open link"
                        self.trial_counts = {**(getattr(self, "trial_counts", {}) or {}), sc["code"]: n}
                    except Exception:
                        pc[sc["code"]] = "? (no internet)"
                continue
            try:
                ppl = self.pub.roster_people(sc["code"])
                pc[sc["code"]] = (sum(1 for x in ppl if x.get("joined")), len(ppl))
            except Exception:
                pc[sc["code"]] = "? (no internet)"
        self.phone_counts = pc
        return pc

    def load_schools(self):
        if not self.pub.ready:
            self.fill_schools_local()
            return

        def go():
            d = self.pub.remote_directory()
            self.pub._merge_register(d.get("register") or d.get("schools", []))
            if self.pub.refresh_school_sites():
                d = self.pub.remote_directory()
            wm = {}
            for sc in self.pub.schools():
                try:
                    m = self.pub.remote_json(f"s/{sc['code']}/meta.json")
                    if m:
                        wm[sc["code"]] = m
                except Exception:
                    pass
            self.web_meta = wm
            if not self.pub.is_school:
                try:
                    self.count_phones()
                except Exception:
                    pass
                try:
                    self.health = self.pub.checkins()             # every school's PREPFIX: how it is
                except Exception:
                    self.health = {}
            self._live_at = datetime.now().strftime("%H:%M")
            self.run.ui(lambda: (setattr(self, "sch_loaded", True), self.fill_schools_local(d.get("activity", [])),
                                 self.reload_schools(), self.live_start()))
        self.run.run(go)

    # LIVE (Cyrus's copy only): every 2 minutes, while PREPFIX is open and not busy, quietly fetch what the schools'
    # PREPFIX and teachers' phones report (check-ins, devices, published timetables) and refresh the Schools tab —
    # no restart, no pop-ups, nothing in the log. What is unfolded or selected stays as it is.
    LIVE_MS = 2 * 60 * 1000

    def live_start(self):
        if getattr(self, "_live_on", False) or self.pub.is_school:
            return
        self._live_on = True
        self.root.after(self.LIVE_MS, self._live_tick)

    # ---- REVIEWS from teachers: the school is named, the teacher never. Looked for at the start and every 2 minutes.
    def reviews_check(self):
        if getattr(self, "_rev_busy", False) or self.pub.is_school:
            return
        self._rev_busy = True

        def work():
            try:
                L = self.pub.reviews()
                self.run.ui(lambda: self._safe_ui(lambda: self.reviews_badge(L)))
            except Exception:
                pass                                       # no internet, or the service is not updated yet: next time
            finally:
                self._rev_busy = False
        threading.Thread(target=work, daemon=True).start()

    def reviews_badge(self, L):
        new = [r for r in L if r.get("fresh")]
        n, was = len(new), getattr(self, "_rev_new", 0)
        self._rev_new = n
        self.btn_rev.configure(text=f"⭐  {n} new review{'' if n == 1 else 's'}" if n else "⭐  Reviews", bg="#F2D37A" if n else "#FFFFFF")
        if n > was:
            self.run.log(f"⭐ {n} new review{'' if n == 1 else 's'}: " + ", ".join(dict.fromkeys(r["school"] for r in new)) + ". Press ⭐ at the top to read and reply.")

    def open_reviews(self):
        """Read every review, reply, or delete one."""
        w = tk.Toplevel(self.root)
        w.title("PREPFIX — teachers' reviews")
        w.geometry("980x600")
        w.configure(bg=U.CREAM)
        head = U.title_label(w, text="Teachers' reviews", style="H.TLabel", background=U.CREAM)
        head.pack(anchor="w", padx=14, pady=(12, 0))
        tk.Label(w, text="The school is shown, the teacher is never named. Everyone using PREPFIX sees the review and your reply.",
                 bg=U.CREAM, fg="#667085", font=("Segoe UI", 10)).pack(anchor="w", padx=14, pady=(2, 6))
        b = tk.Frame(w, bg=U.CREAM)
        b.pack(side="bottom", fill="x", padx=14, pady=10)
        say = tk.Label(b, text="Loading…", bg=U.CREAM, fg="#667085", font=("Segoe UI", 10))
        ttk.Button(b, text="Close", command=w.destroy).pack(side="right")
        low = ttk.Frame(w, style="Card.TFrame", padding=12)
        low.pack(side="bottom", fill="x", padx=14)
        full = tk.Label(low, text="Click a review to read it.", bg="white", fg=U.NAVY, font=("Segoe UI", 12), justify="left", anchor="w", wraplength=900)
        full.pack(fill="x")
        ttk.Label(low, text="Your reply:", style="Card.TLabel").pack(anchor="w", pady=(8, 2))
        box = tk.Text(low, height=3, font=("Segoe UI", 11), wrap="word", relief="solid", bd=1, padx=8, pady=6)
        box.pack(fill="x")
        tv = ttk.Treeview(w, columns=("day", "school", "stars", "text", "reply"), show="headings", selectmode="browse")
        for c, t, n in (("day", "Date", 105), ("school", "School", 240), ("stars", "Stars", 90), ("text", "Review", 360), ("reply", "Your reply", 130)):
            tv.heading(c, text=t)
            tv.column(c, width=n, anchor="w", stretch=c == "text")
        tv.tag_configure("new", background="#FFF3CC")
        tv.pack(fill="both", expand=True, padx=14, pady=(0, 8))
        R = {}

        def call(op, then, **k):
            for x in (send, gone):
                x.state(["disabled"])
            say.configure(text="One moment…", fg="#667085")

            def work():
                try:
                    out, err = self.pub.reviews(op, **k), ""
                except Exception as e:
                    out, err = None, str(e)

                def show():
                    if not w.winfo_exists():
                        return
                    for x in (send, gone):
                        x.state(["!disabled"])
                    if err:
                        say.configure(text="Not done: " + err[:140], fg="#B5463A")
                    else:
                        then(out)
                self.run.ui(lambda: self._safe_ui(show))
            threading.Thread(target=work, daemon=True).start()

        def fill(L):
            R.clear()
            tv.delete(*tv.get_children())
            for r in L:
                R[r["id"]] = r
                tv.insert("", "end", iid=r["id"], tags=("new",) if r.get("fresh") else (), values=(
                    core.nice_day(r["day"]), r["school"], "★" * int(r["stars"]), " ".join(r["text"].split()), "✓ replied" if r.get("reply") else "—"))
            head.configure(text=f"Teachers' reviews: {len(L)}")
            say.configure(text="No reviews yet." if not L else "", fg="#667085")
            self.reviews_badge([])                          # seen now
            if L:
                tv.selection_set(L[0]["id"])

        def pick(e=None):
            r = R.get((tv.selection() or [""])[0])
            box.delete("1.0", "end")
            if not r:
                full.configure(text="Click a review to read it.")
                return
            full.configure(text=f"{r['school']}   {'★' * int(r['stars'])}{'☆' * (5 - int(r['stars']))}\n{r['text']}")
            box.insert("1.0", r.get("reply") or "")
            box.focus_set()

        def reply():
            r = R.get((tv.selection() or [""])[0])
            t = box.get("1.0", "end").strip()[:600]
            if not r:
                say.configure(text="Click a review first.", fg="#B5463A")
                return

            def done(_):
                r["reply"], r["fresh"] = t, False
                tv.item(r["id"], tags=(), values=tv.item(r["id"], "values")[:4] + ("✓ replied" if t else "—",))
                say.configure(text="✓ Reply sent. The school sees it in the app." if t else "✓ Reply removed.", fg="#1E7F5C")
            call("reviewReply", done, id=r["id"], text=t)

        def delete():
            r = R.get((tv.selection() or [""])[0])
            if not r or not messagebox.askyesno("Delete review", f"Delete this review from {r['school']}?\n\nNobody will see it any more. "
                                                "It cannot be brought back.", parent=w):
                return

            def done(_):
                R.pop(r["id"], None)
                tv.delete(r["id"])
                head.configure(text=f"Teachers' reviews: {len(R)}")
                pick()
                say.configure(text="✓ Deleted.", fg="#1E7F5C")
            call("reviewDel", done, id=r["id"])
        send = ttk.Button(b, text="Send reply", style="Accent.TButton", command=reply)
        send.pack(side="left")
        gone = ttk.Button(b, text="🗑  Delete review…", command=delete)
        gone.pack(side="left", padx=8)
        say.pack(side="left", padx=8)
        tv.bind("<<TreeviewSelect>>", pick)
        call("reviews", fill, mark=1)
        w.focus_force()

    def _live_tick(self):
        self.reviews_check()
        try:
            busy = self.run.busy or getattr(self, "_live_busy", False) or not self.pub.ready
            hidden = self.root.state() == "iconic"
        except Exception:
            busy, hidden = True, False
        if not busy and not hidden:
            self._live_busy = True

            def work():
                try:
                    d = self.pub.remote_directory()
                    self.pub._merge_register(d.get("register") or d.get("schools", []))
                    try:                                       # suspended / restored / renewed on the owner page:
                        for name, on in self.pub.adopt_web(d):  # taken over here (a restore puts the timetables back)
                            self.run.log(("🔄 " + name + " was renewed") if on == "renewed" else
                                         (("⏸ " if on else "▶ ") + name + (" was suspended" if on else " was restored"))
                                         + " on your owner page.")
                    except Exception:
                        pass
                    try:                                       # what you asked from your PHONE: done here now
                        res = self.pub.phone_jobs(d)
                        for txt, ok in res:
                            self.run.log(("✔ " if ok else "⚠ ") + txt)
                        if res:
                            d = self.pub.remote_directory()
                            self.run.ui(lambda: self._safe_ui(lambda: (self.reload_schools(), self.apply_edition())))
                    except Exception:
                        pass
                    wm = {}
                    for sc in self.pub.schools():
                        try:
                            m = self.pub.remote_json(f"s/{sc['code']}/meta.json")
                            if m:
                                wm[sc["code"]] = m
                        except Exception:
                            pass
                    try:
                        self.count_phones()
                    except Exception:
                        pass
                    try:
                        h = self.pub.checkins()
                        if h:
                            self.health = h
                    except Exception:
                        pass
                    self.web_meta = wm or getattr(self, "web_meta", {})
                    self._live_at = datetime.now().strftime("%H:%M")
                    act = d.get("activity", [])

                    def fill():
                        try:
                            self.fill_schools_local(act)
                        except Exception:
                            pass
                    self.run.ui(fill)
                except Exception:
                    pass                                       # no internet for now: try again next time
                finally:
                    self._live_busy = False
            threading.Thread(target=work, daemon=True).start()
        self.root.after(self.LIVE_MS, self._live_tick)

    def bg_sync_register(self):
        d = self.pub.remote_directory()
        try:                                               # registered and finished on your phone: taken over first
            for name, _ok in ([] if self.pub.is_school else self.pub.adopt_phone_schools(d, copies=True)):
                own = any(s["name"] == name and s.get("self") for s in self.pub.schools())
                self.run.log(f"🧪 NEW TRIAL: {name} started its free 14 days on your website." if own else
                             f"✔ 📱 {name} was registered on your phone — now on this computer too.")
        except Exception:
            pass
        added = self.pub._merge_register(d.get("register") or d.get("schools", []))
        if added:
            self.run.log(f"✔ {added} registered school(s) loaded from the website.")
        for name, on in (self.pub.adopt_web(d) if not self.pub.is_school else []):
            self.run.log(("🔄 " + name + " was renewed") if on == "renewed" else
                         (("⏸ " if on else "▶ ") + name + (" was suspended" if on else " was restored")) + " on your owner page.")
        locked = self.pub.ensure_locks()               # V1: every school is locked to the teachers it registers
        if locked:
            self.run.log(f"🔒 {locked} school(s) now open only for the teachers they register. Give them their "
                         "updated copy (FOR_SCHOOLS).")
        try:                                               # your phone gets what it needs for owner controls
            if self.pub.ensure_owner_keys():
                self.run.log("📱 Owner controls on your phone are ready (open the app → My schools).")
        except Exception:
            pass
        try:                                               # requests made from the owner phone while this PC was off
            for txt, ok in self.pub.phone_jobs():
                self.run.log(("✔ " if ok else "⚠ ") + txt)
        except Exception:
            pass
        made = self.pub.ensure_school_copies()
        if made:
            self.run.log(f"✔ {made} school cop{'y' if made == 1 else 'ies'} made in FOR_SCHOOLS (one for every "
                         "registered school).")
            self.run.ui(self.fill_schools_local)
        self.run.ui(lambda: (self.reload_schools(), self.apply_edition(), self.live_start()))
        if self.pub.sheet_link_website():                # at every start: schools publish through the Google Sheet
            self.run.log("✔ Timetable service ready: school copies can publish.")
            try:
                if self.pub.phone_ready():
                    self.run.log("📱 Your phone can now register and finish a school by itself, even with this computer off.")
            except Exception:
                pass                                         # an older timetable service: nothing changes
        elif not self.pub.is_school:
            self.run.log("⚠ The timetable service is not ready - school copies cannot publish until it is: "
                         + (getattr(self.pub, "sheet_link_note", "") or "unknown reason"))
        self.warn_token()
        try:
            for s, dl in self.pub.trials_ending(3):
                self.run.log(f"🧪 Trial: {s['name']} — " + ("trial ENDED " + core.nice_day(core.sub_until(s)) if dl < 0 else
                             "ends TODAY" if dl == 0 else f"{dl} day{'s' if dl != 1 else ''} left") +
                             ". Call them: Renew = paid; or leave it to end.")
        except Exception:
            pass
        try:
            n = self.pub.sheet_backup_all()                   # timetables not yet in the Google Sheet go there now
            if n:
                self.run.log(f"☁ {n} timetable(s) saved in your Google Sheet (backup).")
        except Exception:
            pass

    def warn_token(self):
        """The website key has a last day. From 30 days before it, say so at every start (and in the log)."""
        exp = self.pub.check_token_expiry()
        if not exp:
            return
        dl = core.token_days_left()
        if dl is None:
            return
        try:
            SEC.note_token_expiry(str(exp)[:10])
        except Exception:
            pass
        day = core.nice_day(exp)
        if dl < 0:
            msg = (f"Your website key ENDED on {day}. Publishing and everything online has stopped.\n\n"
                   "Make a new key on the website host (Settings → Developer settings → Personal access tokens → "
                   "Fine-grained tokens) and paste it in Setup.")
        elif dl <= 30:
            msg = (f"Your website key stops working on {day} - {dl} day{'s' if dl != 1 else ''} from today.\n\n"
                   "Before then, make a new key on the website host (Settings → Developer settings → Personal access "
                   "tokens → Fine-grained tokens → PrepFix Publisher → Regenerate) and paste it in Setup. "
                   "If it runs out, publishing stops.")
        else:
            self.run.log(f"🔑 Website key good until {day} ({dl} days).")
            return
        self.run.log("⚠ " + msg.split("\n")[0])
        self.run.ui(lambda: messagebox.showwarning("Website key", msg))

    def import_folder(self):
        if not self.setup_guard("Import your backup." if self.pub.is_school else
                                "Import a saved folder (this replaces the set-up on this computer)."):
            return
        d = filedialog.askdirectory(title="Choose the folder that has your PREPFIX backup" if self.pub.is_school else
                                    "Choose your saved folder (the one with prepfix-setup.json and 'site', "
                                    "or an older 'timetable-site' folder)")
        if not d:
            return

        def go():
            res = self.pub.import_folder(d)

            def after():
                self.refresh_header()
                self.fill_schools_local()
                self.reload_schools()
                self.folder_var.set(self.pub.s.get("save_folder", ""))
                if self.pub.is_school:
                    self._protect_setup_now()
                    if res["schools"] and messagebox.askyesno(
                            "Backup brought back", "Your timetables, teachers' list and notes are back on this computer.\n\n"
                                                   "Send the timetables to teachers' phones again too?"):
                        self.run.run(lambda: (self.pub.upload_everything(self.run.progress),
                                              self.run.log("✅ Teachers' phones have your timetables.")))
                    self.nb.select(self.tab_imp)
                elif self.pub.ready:
                    self._protect_setup_now()
                    if res["schools"] and messagebox.askyesno(
                            "Imported", f"Imported {res['schools']} school(s) with all their timetables.\n\n"
                                        "Make sure the website has all of them too? (Nothing is deleted; a timetable "
                                        "with the same name is replaced.)"):
                        self.run.run(lambda: (self.pub.upload_everything(self.run.progress), self.pub.autosave(),
                                              self.run.log("✅ Website and saved folder are complete.")))
                    self.nb.select(self.tab_imp)
                else:
                    messagebox.showinfo("Almost there", f"Imported {res['schools']} school(s).\n\nThis folder has no "
                                        "set-up file yet. Do the 'Very first time' part below once (website key); "
                                        "after that, your saved folder will hold everything and setting up is just "
                                        "importing.")
            self.run.ui(after)
        self.run.run(go)

    def make_copy(self):
        if not self.pub.ready:
            messagebox.showinfo("Setup", "Finish the Setup first.")
            return
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("School copy", "First click the school in the list above.")
            return
        extra = messagebox.askyesnocancel(
            "Update school copy", f"{sch['name']}\n\nThe school's copy in FOR_SCHOOLS is UPDATED (written over) with this "
            "version of PREPFIX - no second copy is made. The school's teachers, password and settings in it are kept.\n\n"
            "Also update the copy on a flash disk?\n\nYes = choose the flash disk (or the copy's folder on it): the copy "
            "there is written over too\nNo = FOR_SCHOOLS only")
        if extra is None:
            return
        d = filedialog.askdirectory(title="Choose the flash disk (or the school's copy folder on it)") if extra else ""

        def go():
            root = self.pub.make_school_copy(code, sch.get("github", ""))
            disk = self.pub.make_school_copy(code, sch.get("github", ""), d) if d else None
            self.run.ui(lambda: (self.fill_schools_local(), messagebox.showinfo(
                "School copy updated", f"{sch['name']}:\n{root}" + (f"\n\nFlash disk copy updated:\n{disk}" if disk else "") +
                "\n\nThe copy was written over (no new copy). A school whose PREPFIX is already installed gets these "
                "improvements by itself when you press 4 Send to schools.")))
        self.run.run(go)

    def make_zip(self):
        """The school's PREPFIX as one small .zip to send on WhatsApp, like the phone makes."""
        if not self.pub.ready:
            messagebox.showinfo("Setup", "Finish the Setup first.")
            return
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("Zip to share", "First click the school in the list.")
            return

        def go():
            f = self.pub.make_school_zip(code)
            self.run.ui(lambda: (self.fill_schools_local(), self.zip_ready(sch["name"], f)))
        self.run.run(go)

    def zip_ready(self, name, f):
        w = tk.Toplevel(self.root)
        w.title(f"Zip to share — {name}")
        w.configure(bg=U.CREAM)
        w.resizable(False, False)
        w.transient(self.root)
        tk.Label(w, text=f"✓ Ready: {f.name}   ({f.stat().st_size / 1048576:.1f} MB)", bg=U.CREAM, fg=U.GREEN, font=("Segoe UI Semibold", 13),
                 wraplength=560, justify="left").pack(anchor="w", padx=18, pady=(16, 8))
        note = tk.Label(w, text="Give it only to this school: it carries the school's own licence.", bg=U.CREAM, fg="#667085", font=("Segoe UI", 10),
                        wraplength=560, justify="left")
        text = (f"*{name}*\nThis is your school's own PREPFIX Timetable Toolkit (the file comes next).\n\n1. Save the file on the school's computer "
                "(Windows).\n2. Right-click it → Extract All.\n3. Open the folder → double-click *Start PREPFIX*. The first start needs internet.\n\n"
                f"Please do not share it: it carries your school's own licence.\n\nCyrus Ireri, {core.LOCKED_CONTACT}")

        def whatsapp():
            from urllib.parse import quote
            webbrowser.open("https://wa.me/?text=" + quote(text))
            note.configure(text="Choose the school and send the message. Then come back for step 2.", fg="#1E7F5C")

        def copy():
            import subprocess
            try:                                         # the FILE itself goes on the clipboard, like Ctrl+C in a folder
                subprocess.run(["powershell", "-NoProfile", "-Command", "Set-Clipboard -LiteralPath $env:PREPFIX_ZIP"], check=True, timeout=20,
                               env={**os.environ, "PREPFIX_ZIP": str(f)}, creationflags=0x08000000 if os.name == "nt" else 0)
                note.configure(text="Copied. Click in the school's chat and press Ctrl + V, then send.", fg="#1E7F5C")
            except Exception:
                note.configure(text="Could not copy it. Press “Show the file” and drag it into the chat.", fg="#B5463A")

        def show():
            import subprocess
            try:
                subprocess.Popen(f'explorer /select,"{f}"')
            except Exception:
                self.open_for_schools()
        for t, c, st in (("1.  💬  Open WhatsApp with the message", whatsapp, "TButton"), ("2.  📋  Copy the zip, then paste it in the chat (Ctrl + V)", copy, "Accent.TButton"),
                         ("📂  Show the file (flash disk, Google Drive…)", show, "TButton")):
            ttk.Button(w, text=t, command=c, style=st).pack(fill="x", padx=18, pady=4)
        note.pack(anchor="w", padx=18, pady=(8, 4))
        ttk.Button(w, text="Close", command=w.destroy).pack(anchor="e", padx=18, pady=(4, 14))
        w.bind("<Escape>", lambda e: w.destroy())
        w.focus_force()

    def free_old_copies(self):
        """Copies in FOR_SCHOOLS whose school is no longer registered: their protection is lifted, so they can be deleted."""
        mine = {self.pub.copy_folder_name(s["name"]) for s in self.pub.schools()} | {(s.get("copy") or {}).get("folder") for s in self.pub.schools()}
        for d in core.FOR_SCHOOLS_DIR.iterdir() if core.FOR_SCHOOLS_DIR.is_dir() else []:
            if d.is_dir() and d.name.startswith("PREPFIX - ") and d.name not in mine and core.folder_locked(d / "program"):
                core.unlock_folder(d / "program")
                self.run.log(f"🔓 {d.name}: no longer a registered school - its folder can be deleted now.")

    def open_for_schools(self):
        core.FOR_SCHOOLS_DIR.mkdir(exist_ok=True)
        threading.Thread(target=self.free_old_copies, daemon=True).start()
        try:
            os.startfile(str(core.FOR_SCHOOLS_DIR))          # Windows: open the folder
        except Exception:
            webbrowser.open(core.FOR_SCHOOLS_DIR.as_uri())

    def rename_school(self):
        """Edit a school's name (Cyrus Ireri only, password first). Its link stays the same."""
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("Edit name", "First click the school in the list above.")
            return
        if not self.need_pw("Edit a school's name."):
            return
        new = simpledialog.askstring("Edit school's name", f"New name for:\n{sch['name']}\n\nType it exactly as it is "
                                     "written in the school's timetable files - PREPFIX only imports files that show "
                                     "this name.\nThe teachers' link stays the same; phones, posters and printed pages "
                                     "show the new name.", initialvalue=sch["name"], parent=self.root)
        new = core.clean_name(new or "")
        if not new or new.upper() == sch["name"]:
            return
        if not messagebox.askyesno("Edit school's name", f"Change\n\n{sch['name']}\n\nto\n\n{new.upper()}?"):
            return

        def go():
            try:
                nm = self.pub.rename_school(code, new)
            except core.PublishError as e:
                self.run.log(f"✖ {e}")
                self.run.ui(lambda e=e: messagebox.showerror("Edit school's name", str(e)))
                return
            self.run.log(f"✔ Name changed: {sch['name']} → {nm}")
            self.run.ui(lambda: (self.fill_schools_local(), self.reload_schools(select=nm), messagebox.showinfo(
                "Renamed", f"Now: {nm}\n\nThe website and its copy in FOR_SCHOOLS show the new name." +
                ("\n\nThis school publishes from its own computer: give it the updated folder from FOR_SCHOOLS."
                 if self.pub.own_account(self.pub.school(code)) else ""))))
        self.run.run(go)

    def edit_fet_features(self):
        """Owner: what the FET Timetable Program does, shown to teachers (menu → FET Timetable Program) and on the
        website. One feature per line; a line ending with ':' is a heading."""
        w = tk.Toplevel(self.root)
        w.title("Ultimate Timetabling Solution — FET features")
        w.geometry("640x660")
        w.configure(bg=U.CREAM)
        U.title_label(w, text="Ultimate Timetabling Solution — FET Timetable features", style="H.TLabel", background=U.CREAM).pack(anchor="w", padx=14, pady=(12, 0))
        ttk.Label(w, text="One feature per line. A line ending with a colon ( : ) becomes a heading, e.g. \"Saves time:\". "
                          "Teachers see this in the app (menu → Ultimate Timetabling Solution). "
                          "Save, then send it to phones.", background=U.CREAM, wraplength=600, justify="left"
                  ).pack(anchor="w", padx=14, pady=(2, 6))
        box = tk.Text(w, font=("Segoe UI", 11), wrap="word", height=16, undo=True)
        box.pack(fill="both", expand=True, padx=14)
        cur = self.pub.fet_features()
        box.insert("1.0", "\n".join(cur) if cur else
                   "Makes the whole school timetable - every class, teacher and room - with no clashes\n"
                   "Respects each teacher's free days and preferred times\n"
                   "Single and double lessons placed where they should be\n"
                   "Changes made quickly when a teacher leaves or joins\n"
                   "Works with PREPFIX: printed beautifully and on every teacher's phone")
        cnt = ttk.Label(w, text="", background=U.CREAM)
        cnt.pack(anchor="w", padx=14, pady=(4, 0))

        def count(_=None):
            L = [x.strip() for x in box.get("1.0", "end").splitlines() if x.strip()]
            n, h = len([x for x in L if not x.endswith(":")]), len([x for x in L if x.endswith(":")])
            cnt.configure(text=f"{n} feature{'s' if n != 1 else ''}" + (f" · {h} heading{'s' if h != 1 else ''}" if h else "")
                          + ("" if cur else "   (sample lines - change them to your own)"))
        box.bind("<KeyRelease>", count)
        count()
        box.focus_set()

        def save(send):
            try:
                n = self.pub.set_fet_features(box.get("1.0", "end").splitlines())
            except core.PublishError as e:
                messagebox.showerror("FET features", str(e), parent=w)
                return
            w.destroy()
            self.run.log(f"✔ FET features: {n} saved.")
            if hasattr(self, "refresh_send_state"):
                self.refresh_send_state()
            if send:
                self.push_app()
        b = ttk.Frame(w, style="Card.TFrame", padding=(14, 8))
        b.pack(fill="x", side="bottom")
        ttk.Button(b, text="💾  Save, then what next?", style="Accent.TButton", command=lambda: save(True)).pack(side="right")
        ttk.Button(b, text="Save only", command=lambda: save(False)).pack(side="right", padx=6)
        ttk.Button(b, text="Cancel", command=w.destroy).pack(side="left")

    def open_online_backup(self):
        """Owner: the automatic backup of PREPFIX in his own Google Drive."""
        import online_backup
        online_backup.window(self)

    def open_demo_school(self):
        """Owner: which timetables the demo app on the website shows."""
        if not self.pub.ready:
            return messagebox.showinfo("DEMO school", "Finish the one-time Setup first.")
        import demo_school
        demo_school.window(self)

    def edit_fet_schools(self):
        """Owner: the list of schools using FET, shown to teachers in the app. One school per line."""
        w = tk.Toplevel(self.root)
        w.title("Schools using FET Timetable Program")
        w.geometry("560x620")
        w.configure(bg=U.CREAM)
        U.title_label(w, text="Schools using FET Timetable Program", style="H.TLabel", background=U.CREAM).pack(anchor="w", padx=14, pady=(12, 0))
        ttk.Label(w, text="One school per line. Teachers see this list in the app (menu → Schools using FET). "
                          "Save, then send it to phones.", background=U.CREAM, wraplength=520, justify="left"
                  ).pack(anchor="w", padx=14, pady=(2, 6))
        box = tk.Text(w, font=("Segoe UI", 11), wrap="none", height=22)
        box.pack(fill="both", expand=True, padx=14)
        box.insert("1.0", "\n".join(self.pub.fet_schools()))
        cnt = ttk.Label(w, text="", background=U.CREAM)
        cnt.pack(anchor="w", padx=14, pady=(4, 0))

        def count(_=None):
            n = len([x for x in box.get("1.0", "end").splitlines() if x.strip()])
            cnt.configure(text=f"{n} school{'s' if n != 1 else ''}")
        box.bind("<KeyRelease>", count)
        count()

        def save(send):
            try:
                n = self.pub.set_fet_schools(box.get("1.0", "end").splitlines())
            except core.PublishError as e:
                messagebox.showerror("Schools using FET", str(e), parent=w)
                return
            w.destroy()
            self.run.log(f"✔ Schools using FET: {n} saved.")
            if send:
                self.push_app()
        b = ttk.Frame(w, style="Card.TFrame", padding=(14, 8))
        b.pack(fill="x", side="bottom")
        ttk.Button(b, text="💾  Save, then what next?", style="Accent.TButton", command=lambda: save(True)).pack(side="right")
        ttk.Button(b, text="Save only", command=lambda: save(False)).pack(side="right", padx=6)
        ttk.Button(b, text="Cancel", command=w.destroy).pack(side="left")

    def _self_update(self, later=False):
        """School copy: takes the newest PREPFIX from Cyrus Ireri's website by itself - nothing to press.
        At opening it restarts into the new version at once; while open it checks again every 3 hours and the new
        version starts the next time PREPFIX is opened (work in progress is never interrupted)."""
        if self.pub.is_test_copy():
            return self._test_update_look()
        try:
            n = self.pub.update_program(lambda m: None)     # behind the scenes: nothing is shown
        except Exception:
            n = 0
        def again():                                      # keep checking every 3 hours while PREPFIX stays open
            threading.Thread(target=self._self_update, args=(True,), daemon=True).start()
        self.run.ui(lambda: self.root.after(3 * 3600 * 1000, again))
        if later:                                         # also: the teachers' app on the school's own website
            try:
                self.pub.sync_app_update()
            except Exception:
                pass
        if not n:
            return
        if later:
            return                                        # the new version starts the next time PREPFIX is opened

        self._restart_new()

    # ---- TEST SCHOOL's toolkit: it TELLS that there is an update, takes it when Update now is pressed, then lists what to check
    def _test_update_look(self):
        """Looks at opening and every 2 minutes. Nothing changes until Update now is pressed."""
        try:
            n = self.pub.update_program(look=True)
        except Exception:
            n = 0

        def show():
            self.root.after(2 * 60 * 1000, lambda: threading.Thread(target=self._test_update_look, daemon=True).start())
            notes = getattr(self.pub, "new_notes", None) or []
            mark = repr(notes) + str(n)
            if n and getattr(self, "_test_asked", None) != mark and self.root.grab_current() is None:
                self._test_asked = mark
                self._test_box("🧪  New update to test", "Only TEST SCHOOL has it. Schools keep what they have.", notes, ask=True)
        self.run.ui(show)

    def _test_box(self, title, line, notes, ask=False):
        w = tk.Toplevel(self.root, bg="#FFFFFF")
        w.title("TEST SCHOOL")
        w.transient(self.root)
        tk.Label(w, text=title, bg="#FFFFFF", fg="#12284C", font=("Segoe UI", 16, "bold")).pack(anchor="w", padx=22, pady=(18, 2))
        tk.Label(w, text=line, bg="#FFFFFF", fg="#475467", font=("Segoe UI", 11)).pack(anchor="w", padx=22, pady=(0, 10))
        b = tk.Frame(w, bg="#FFFFFF")
        b.pack(side="bottom", fill="x", padx=22, pady=16)
        if notes:
            f = tk.Frame(w, bg="#FFFFFF")
            f.pack(fill="both", expand=True, padx=22)
            sb = ttk.Scrollbar(f)
            sb.pack(side="right", fill="y")
            x = tk.Text(f, width=70, height=min(20, 4 + 5 * len(notes)), wrap="word", bg="#F7F8FB", fg="#12284C", relief="flat", padx=12, pady=10,
                        font=("Segoe UI", 11), yscrollcommand=sb.set)
            sb.config(command=x.yview)
            x.tag_configure("b", font=("Segoe UI", 12, "bold"), spacing1=8)
            for i, q in enumerate(notes, 1):
                x.insert("end", f"{i}. {q.get('t', '')}\n", "b")
                for p in q.get("p") or []:
                    x.insert("end", f"{p}\n")
            x.config(state="disabled")
            x.pack(side="left", fill="both", expand=True)
        if ask:
            def go():
                up.state(["disabled"])
                up.config(text="Updating…")

                import json

                def job():
                    try:
                        n = self.pub.update_program(lambda m: None)
                    except Exception:
                        n = 0

                    def done():
                        if not n:
                            up.state(["!disabled"])
                            up.config(text="Update now")
                            messagebox.showinfo("TEST SCHOOL", "It could not be downloaded. Check the internet and try again.", parent=w)
                            return
                        try:
                            (core.DATA_DIR / "test_notes.json").write_text(json.dumps(notes), encoding="utf-8")
                        except Exception:
                            pass
                        w.destroy()
                        self._restart_new()
                    self.run.ui(done)
                threading.Thread(target=job, daemon=True).start()
            up = ttk.Button(b, text="Update now", style="Accent.TButton", command=go)
            up.pack(side="right")
            ttk.Button(b, text="Later", command=w.destroy).pack(side="right", padx=8)
        else:
            ttk.Button(b, text="Start checking", style="Accent.TButton", command=w.destroy).pack(side="right")
        w.update_idletasks()
        w.geometry(f"+{max(0, self.root.winfo_rootx() + (self.root.winfo_width() - w.winfo_width()) // 2)}+{max(0, self.root.winfo_rooty() + 60)}")
        w.lift()
        return w

    def _test_after(self):
        """TEST SCHOOL's toolkit has just updated itself: what to check, once."""
        import json
        fp = core.DATA_DIR / "test_notes.json"
        try:
            notes = json.loads(fp.read_text("utf-8"))
            fp.unlink()
        except Exception:
            return
        self._test_box("✓  Updated. What to check", "Try these here and in the TEST app. If all is right, press 4 in your own PREPFIX.", notes)

    def _restart_new(self):
        def restart():                                    # at opening: reopens once into the new version
            try:                                          # the new copy knows it was an update, not a fault
                (core.DATA_DIR / "just_updated.txt").write_text(str(time.time()), encoding="utf-8")
            except Exception:
                pass
            self._notice("⟳  Updating PREPFIX to the newest version…",
                         "PREPFIX will close and open again by itself in a few seconds.\nNothing is wrong - please wait.",
                         3200)

            def go():
                try:
                    import subprocess
                    import sys
                    core._SKIP_LOCK["v"] = True              # the new version (opening now) keeps the folder open
                    subprocess.Popen([sys.executable] + sys.argv, cwd=str(core.APP_DIR), close_fds=True)
                finally:
                    self.root.destroy()
            self.root.after(3000, go)
        self.run.ui(restart)

    def _notice(self, title, text, ms=6000, ok=False):
        """A calm box in the middle of PREPFIX that closes by itself (no button to press)."""
        try:
            w = tk.Toplevel(self.root)
            w.overrideredirect(True)
            w.attributes("-topmost", True)
            bg = "#E8F5E9" if ok else "#12284C"
            fg = "#1B5E20" if ok else "#FFFFFF"
            f = tk.Frame(w, bg=bg, highlightthickness=2, highlightbackground="#2E7D32" if ok else "#C9A227")
            f.pack(fill="both", expand=True)
            tk.Label(f, text=title, bg=bg, fg=fg, font=("Segoe UI", 14, "bold")).pack(padx=28, pady=(18, 6))
            tk.Label(f, text=text, bg=bg, fg=fg, font=("Segoe UI", 11), justify="center").pack(padx=28, pady=(0, 18))
            w.update_idletasks()
            rw, rh = max(self.root.winfo_width(), 400), max(self.root.winfo_height(), 300)
            x = self.root.winfo_rootx() + (rw - w.winfo_width()) // 2
            y = self.root.winfo_rooty() + (rh - w.winfo_height()) // 2
            if self.root.winfo_rootx() <= 0 and self.root.winfo_rooty() <= 0 and not self.root.winfo_viewable():
                x = (w.winfo_screenwidth() - w.winfo_width()) // 2
                y = (w.winfo_screenheight() - w.winfo_height()) // 2
            w.geometry(f"+{max(0, x)}+{max(0, y)}")
            w.after(ms, w.destroy)
        except Exception:
            pass

    def push_test(self):
        """Step 1, owner: what changed goes to the TEST area only: the toolkit (only TEST SCHOOL's copy takes it) and the teachers' app (opens
        only on a school's --test address). Schools and teachers keep what they have until step 5."""
        if not self.need_pw("Send the newest toolkit and teachers' app to TEST (schools and teachers do not see it)."):
            return
        ver, fp, both, g = self.pub.program_version(), self._app_fp(), self.pub.both_mark(), self.pub.s.get
        kit, app = g("prog_tested") != ver, g("app_tested") != fp or g("app_both") != both
        if not kit and not app:
            kit = app = True                             # pressed again on purpose: both are sent again

        def go():
            if kit:                                      # the toolkit first: the TEST app shows what the TEST toolkit publishes
                self.pub.publish_program(test=True)
                self.pub.s.set("prog_tested", ver)
                self.pub.s.set("prog_tested_at", self._now_short())
            if app:
                sha = self.pub.deploy_shell_test()
                self.pub._wait_live(sha, test=True)
                self.pub.s.set("app_tested", fp)
                self.pub.s.set("app_tested_at", self._now_short())
                self.pub.s.set("app_both", both)
                ts = self._test_school()
                if ts:
                    self.pub.notify_test(ts["code"])
            self.run.ui(self.refresh_send_state)
            self.run.log("🧪 On TEST: " + " and ".join(n for n, x in (("the toolkit", kit), ("the teachers' app", app)) if x) + ". Schools and teachers do not see it.")
            self.run.ui(lambda: messagebox.askyesno(
                "It is on TEST", "Done. Schools and teachers keep what they have.\n\nNext is  2  Open TEST toolkit.  If TEST SCHOOL's toolkit is open now, "
                "press Update now in it.\n\nOn your phone, TEST SCHOOL also says there is an update to test.\n\nOpen the TEST toolkit now?") and self.open_test_toolkit())
        self.run.run(go)

    def _app_fp(self):
        """A fingerprint of the teachers' app files as they are now (any change = a new fingerprint)."""
        import hashlib
        h = hashlib.sha256()
        for n in core.LIVE_FILES:
            fp = core.TEACHER_APP_DIR / n
            if fp.is_file():
                h.update(n.encode() + b"\0" + fp.read_bytes())
        return h.hexdigest()[:16]

    def _live_app_fp(self):
        """The fingerprint of the app teachers HAVE (the copy kept at the last "Send app to phones")."""
        import hashlib
        h, d = hashlib.sha256(), core.live_app_dir()
        for n in core.LIVE_FILES:
            fp = d / n
            if fp.is_file():
                h.update(n.encode() + b"\0" + fp.read_bytes())
        return h.hexdigest()[:16]

    def refresh_send_state(self):
        """Show, under the send buttons, what has been sent: TEST, phones, schools - and lock what is not ready."""
        if not hasattr(self, "send_app_lbl") or self.pub.is_school:
            return
        g = self.pub.s.get
        try:
            fp = self._app_fp()
            live = self._live_app_fp()
        except Exception:
            fp = live = ""
        at = lambda k: f" ({g(k)})" if g(k) else ""
        # what is changed: a = the teachers' app, p = the toolkit (0 = sent to everyone, 1 = not on TEST, 3 = on TEST, 4 = you said it is OK)
        a = 0 if fp and fp == live else 1 if not fp or g("app_tested") != fp else 4 if g("app_ok") == fp else 3
        try:
            ver = self.pub.program_version()
        except Exception:
            ver = ""
        p = 0 if ver and g("prog_live") == ver else 1 if not ver or g("prog_tested") != ver else 4 if g("prog_ok") == ver else 3
        # the step to do now, 0 = nothing. The TEST app comes after the TEST toolkit: it shows what that toolkit publishes
        seen = g("test_seen") == f"{ver}|{fp}"
        now = 0 if not a and not p else 1 if 1 in (a, p) else 5 if a in (0, 4) and p in (0, 4) else 2 if p and not self.test_has_newest(ver) else 4 if seen else 3
        self.send_now = now
        what = " and ".join(n for n, x in (("the toolkit", p), ("the teachers' app", a)) if x)
        for i, b in self.send_btn.items():               # green = done, strong colour = press now, orange = not yet; plain when all is sent
            b.configure(style="TestApp.TButton" if i == now else "TButton" if not now else "StepDone.TButton" if i < now else "StepWait.TButton")
            b.state(["!disabled"] if i < 4 or i == now or (i == 4 and now == 3) else ["disabled"])       # (4 also at 3: the TEST app may have been tried on your phone)
        self.send_app_lbl.configure(fg={0: "#1E7F5C", 1: "#B5463A"}.get(now, "#6A1B9A"), text={
            0: f"✓ Everything is sent{at('prog_live_at') or at('app_live_at')}. Schools and teachers have the newest. Nothing to do.",
            1: f"✏ Changed: {what}. Not tested yet. Press 1.",
            2: f"🧪 On TEST{at('prog_tested_at')}. Press 2: TEST SCHOOL's toolkit opens. Press Update now in it (internet needed). It restarts once.",
            3: "💻 The TEST toolkit has the change. In it: Import, Preview and Publish a timetable. Then press 3 to see it in the TEST app.",
            4: "📱 Try the TEST app: the phone and the computer. Is everything right in the toolkit AND in the app? Press 4.",
            5: f"✓ You confirmed all is OK{at('prog_ok_at') or at('app_ok_at')}. Still to send: {what}. Press 5 when you are ready."}[now])
        try:
            t = self.nb.tab(self.tab_sch, "text").split("(")[0].strip()
            self.nb.tab(self.tab_sch, text=f"  {t}" + ("  (not yet sent)  " if now else "  "),
                        image=self.not_yet_dot if now else "", compound="right")
        except tk.TclError:
            pass

    # ---- THE TEST TOOLKIT: TEST SCHOOL's own copy on this computer. It is a real school copy, so what works there works in schools.
    def _test_school(self):
        L = [s for s in self.pub.schools() if str(s.get("name", "")).upper().split() == ["TEST", "SCHOOL"] or str(s.get("code", "")).lower().startswith("test")]
        return next((s for s in L if self.pub.has_copy(s)), L[0] if L else None)

    def test_has_newest(self, ver) -> bool:
        """Has TEST SCHOOL's toolkit really taken these exact files (or, on another computer, said so at its last check-in)?"""
        sch = self._test_school()
        if not sch:
            return False
        if ((getattr(self, "health", None) or {}).get(sch["code"]) or {}).get("pv") == ver:
            return True
        d = self.pub.copy_path(sch) / "program"
        try:
            return d.is_dir() and all((d / rel).is_file() and (d / rel).read_bytes() == data for rel, data in self.pub._program_files().items()
                                      if rel != "HOW TO USE.html")
        except Exception:
            return False

    def open_test_toolkit(self):
        """Open TEST SCHOOL's PREPFIX from here. It says that there is an update; Update now takes it, then it restarts once."""
        sch = self._test_school()
        if not sch:
            messagebox.showinfo("TEST toolkit", "There is no TEST SCHOOL yet.\n\nRegister a school with the name TEST SCHOOL (+ Register a school…). "
                                "Its toolkit is then your test toolkit.")
            return
        ver = self.pub.program_version()
        if self.pub.s.get("prog_tested") != ver and self.pub.s.get("prog_live") != ver and not messagebox.askyesno(
                "TEST toolkit", "The newest changes are not on TEST yet, so the test toolkit opens WITHOUT them.\n\nTo test them: press No, then "
                "1  Send to TEST.\n\nOpen it as it is now?", default="no"):
            return
        bat = self.pub.copy_path(sch) / "Start PREPFIX.bat"

        def start():
            try:
                os.startfile(str(bat))                    # Windows: the same file a school double-clicks
            except Exception as e:
                messagebox.showerror("TEST toolkit", f"It could not be opened: {e}\n\nOpen it yourself: {bat}")
                return
            self.run.log(f"🔎 TEST toolkit opening: {sch['name']}. If it says there is an update, press Update now.")
            self._watch_test(40)
        if bat.is_file():
            return start()

        def go():
            self.run.log("Making TEST SCHOOL's toolkit…")
            self.pub.make_school_copy(sch["code"], sch.get("github", ""))
            self.run.ui(start)

        def when_free():                                 # (sending to TEST may still be finishing)
            if self.run.busy:
                self.root.after(500, when_free)
            else:
                self.run.run(go)
        when_free()

    def _watch_test(self, n):
        """While the test toolkit starts: the line under the buttons follows it (every 15 seconds, 10 minutes)."""
        if n > 0:
            was = getattr(self, "send_now", 0)
            self.refresh_send_state()
            if was == 2 and self.send_now == 3:
                self.run.log("💻 The TEST toolkit has the change now. In it: Import, Preview and Publish. Then press  3  Open TEST app.")
                return
            self.root.after(15000, lambda: self._watch_test(n - 1))

    def all_is_ok(self):
        """Step 4: the toolkit and the app were tried on TEST and work. Only this unlocks step 5, and only for these exact files."""
        ver, fp = self.pub.program_version(), self._app_fp()
        self.refresh_send_state()
        if self.send_now not in (3, 4):
            messagebox.showinfo("Test first", "Follow the coloured button first: " + self.send_app_lbl.cget("text"))
            return
        if messagebox.askyesno("Is everything OK?", "Did you try both, and does everything work?\n\nTEST toolkit:\n•  it opens with its password\n"
                               "•  Import, Preview and Publish work\n\nTEST app:\n•  the timetable you published shows\n•  the new things you asked for work\n"
                               "•  it is right on the phone and on the computer\n\nYes = step 5 is unlocked. Nothing is sent yet.", default="no"):
            self.pub.s.set("app_ok", fp)
            self.pub.s.set("app_ok_at", self._now_short())
            self.pub.s.set("prog_ok", ver)
            self.pub.s.set("prog_ok_at", self._now_short())
            self.run.log("✓ You confirmed all is OK. Press  5  to send it to phones and toolkits.")
        self.refresh_send_state()

    @staticmethod
    def _now_short():
        return datetime.now().strftime("%d %b %H:%M")

    SLOGAN = "Success Is Mindset"

    def _sig_build(self, root):
        """The very bottom of the window: the signature, with 'Success Is Mindset' typed gently, letter by letter."""
        bg = "#0B1B36"
        bar = tk.Frame(root, bg=bg)
        bar.pack(side="bottom", fill="x")
        row = tk.Frame(bar, bg=bg)
        row.pack(pady=3)
        f = ("Segoe UI Semibold", 9)
        tk.Label(row, text=core.LOCKED_BRAND, bg=bg, fg="#C3CDE0", font=f).pack(side="left")
        tk.Label(row, text="   ©Cyrus Ireri   ", bg=bg, fg="#C3CDE0", font=f).pack(side="left")
        tk.Label(row, text="||", bg=bg, fg="#C9A227", font=f).pack(side="left")
        # The slogan is typed letter by letter: the letters still to come are already there, drawn in the bar's own
        # colour (invisible), so the line always has the full width - nothing is cut, it never jumps, and the
        # closing || sits right after "Mindset".
        fb = ("Segoe UI Semibold", 9, "bold")
        self._sig_lbl = tk.Label(row, text="", bg=bg, fg="#FFD86B", font=fb, padx=0, bd=0)
        self._sig_lbl.pack(side="left")
        self._sig_rest = tk.Label(row, text=self.SLOGAN, bg=bg, fg=bg, font=fb, padx=0, bd=0)
        self._sig_rest.pack(side="left")
        tk.Label(row, text="||", bg=bg, fg="#C9A227", font=f, padx=0, bd=0).pack(side="left")
        self._sig_k = 0
        self.root.after(900, self._sig_step)

    def _sig_step(self):
        try:
            self._sig_k += 1
            txt = self.SLOGAN[:self._sig_k]
            self._sig_lbl.configure(text=txt)
            self._sig_rest.configure(text=self.SLOGAN[self._sig_k:])
            if self._sig_k < len(self.SLOGAN):
                self.root.after(140, self._sig_step)
            else:                                        # it stays a while, then is typed again
                self._sig_k = 0
                self.root.after(7000, lambda: (self._sig_lbl.configure(text=""), self._sig_rest.configure(text=self.SLOGAN),
                                               self.root.after(600, self._sig_step)))
        except tk.TclError:
            pass                                         # PREPFIX is closing

    @staticmethod
    def open_app_window(url):
        """Open a link as an APP window (no browser tabs or address bar) with Chrome or Edge, like the installed app.
        Falls back to the normal browser only if neither is found."""
        import subprocess
        cands = []
        for base in (os.environ.get("PROGRAMFILES"), os.environ.get("PROGRAMFILES(X86)"), os.environ.get("LOCALAPPDATA")):
            if base:
                cands += [Path(base) / "Google" / "Chrome" / "Application" / "chrome.exe",
                          Path(base) / "Microsoft" / "Edge" / "Application" / "msedge.exe"]
        for exe in cands:
            try:
                if exe.is_file():
                    subprocess.Popen([str(exe), f"--app={url}"], close_fds=True)
                    return True
            except Exception:
                continue
        webbrowser.open(url)
        return False

    def _test_code(self):
        """TEST SCHOOL's code; without one, the school clicked in the list, or the first."""
        t = self._test_school()
        if t:
            return t["code"]
        try:
            code = self.selected_code()
        except Exception:
            code = None
        L = self.pub.schools()
        return code if code and self.pub.school(code) else L[0]["code"] if L else None

    def open_test_app(self):
        """The TEST app of TEST SCHOOL, as an Android phone and a computer side by side: the real TEST app, with its published
        timetables. Teachers never see it. (On a phone: the test address itself.)"""
        code = self._test_code()
        link = self.pub.test_link(code) if code else ""
        if not link:
            messagebox.showinfo("Open TEST app", "Register TEST SCHOOL first.")
            return
        fp, both = self._app_fp(), self.pub.both_mark()
        self.refresh_send_state()
        if getattr(self, "send_now", 0) in (1, 2) and not messagebox.askyesno(
                "Open TEST app", ("The newest changes are not on TEST yet. Press  1  Send to TEST  first." if self.send_now == 1 else
                                  "Open the TEST toolkit first (press 2): the TEST app shows what the TEST toolkit publishes.")
                + "\n\nOpen the TEST app as it is now?", default="no"):
            return

        def show():
            self.open_app_window(f"{link}both.html?u=/&c={code}&t={int(time.time())}")     # (?u: the app's saved copy never answers for this page)
            if self.pub.s.get("app_tested") == fp:
                self.pub.s.set("test_seen", f"{self.pub.program_version()}|{fp}" if self.send_now not in (1, 2) else "")
            self.refresh_send_state()
            self.run.log(f"🔎 TEST app opened, phone and computer: {(self.pub.school(code) or {}).get('name', '')}. On your own phone: {link}")

        def ready():                                         # asked at the very address that opens: just after a send it can still say "not here"
            try:
                a = core.requests.get(link + "both.json", params={"t": int(time.time() * 1000)}, timeout=15)
                return a.status_code == 200 and a.json().get("v") == both
            except Exception:
                return False

        def go():
            if self.pub.s.get("app_both") != both:           # the page itself is not online yet: put it there once
                self.run.log("Preparing the phone & computer view (once, about a minute)…")
                sha = self.pub.deploy_both()
                self.pub._wait_live(sha, test=True)
                self.pub.s.set("app_both", both)
            t0 = time.time()
            while not ready():
                if time.time() - t0 > 180:
                    self.run.log("⏳ The TEST app is not ready yet. Check the internet, wait two minutes and press 3 again.")
                    return
                if time.time() - t0 < 1.5 or int(time.time() - t0) % 30 < 5:
                    self.run.log("⏳ The website is still changing over. The TEST app opens by itself when it is ready…")
                time.sleep(5)
            self.run.ui(show)
        self.run.run(go)

    def push_app(self):
        """After saving a list for the app (schools using FET, features): it goes the same tested way as every other change."""
        self.refresh_send_state()
        messagebox.showinfo("Saved", "Saved here. It reaches teachers with the steps in the Schools tab:\n\n" + self.send_app_lbl.cget("text"))

    def push_all(self):
        """Step 5: the tested teachers' app goes to phones (with the website's front page) and the tested toolkit to schools' computers. Each
        one takes it the next time it is opened with internet. LOCKED until these exact files were tried on TEST and confirmed (step 4)."""
        self.refresh_send_state()
        if self.send_now != 5:
            messagebox.showwarning("Test first", "🔒 Not confirmed yet.\n\n" + self.send_app_lbl.cget("text"))
            return
        g, ver = self.pub.s.get, self.pub.program_version()
        app, kit = self._live_app_fp() != self._app_fp(), g("prog_live") != ver
        if not messagebox.askyesno("Send to everyone", "You confirmed all is OK.\n\nYes = send it now to:\n" + ("•  teachers' PHONES and the website\n" if app else "")
                                   + ("•  SCHOOLS' toolkits (each one restarts once)\n" if kit else "") + "\nThey take it the next time they are opened with internet. "
                                   "Best done in the holidays or at a weekend.", icon="warning", default="no"):
            return
        if not self.need_pw("Send the newest to teachers' phones and schools' toolkits."):
            return

        def go():
            if app:
                core.save_live_app()                      # the newest app becomes the one teachers have
                sha = self.pub.deploy_shell()
                self.pub._wait_live(sha)
                self.pub.s.set("app_live_at", self._now_short())
                self.run.ui(self.refresh_send_state)
            if kit:
                self.pub.publish_program()
                self.pub.s.set("prog_live", self.pub.program_version())
                self.pub.s.set("prog_live_at", self._now_short())
            self.pub.s.set("notes_sent", self.pub.notes_mark())       # the next test lists only what is newer
            self.run.ui(self.refresh_send_state)
            self.run.ui(lambda: messagebox.showinfo(
                "Sent to everyone", "Done. Phones and schools' toolkits take it the next time they are opened with internet."))
        self.run.run(go)

    def mobile_school(self, on):
        code = self.selected_code()
        if not code:
            messagebox.showinfo("Schools", "Click a school in the list first.")
            return
        sch = self.pub.school(code)
        if bool(self.pub.mobile_on(sch)) == bool(on):
            messagebox.showinfo("Mobile app", f"{sch['name']} is already " + ("on the mobile app." if on else "PC only."))
            return
        if not messagebox.askyesno(
                "Mobile app", (f"ALLOW the mobile app for {sch['name']}?\n\nIt can then publish timetables to teachers' "
                               "phones (teachers' link and QR poster)." if on else
                               f"STOP the mobile app for {sch['name']}?\n\nTeachers' phones stop showing its timetables "
                               "(the saved copy on each phone is cleared). The school keeps PREPFIX on its computer "
                               "(preview, print, all features). You can allow it again at any time.")):
            return

        gh = ""
        if on and not sch.get("github"):
            gh = simpledialog.askstring(
                "Who publishes to phones?", f"{sch['name']}\n\nLeave this EMPTY if YOU publish this school's timetables "
                "(on your website).\n\nIf the school publishes from its own PREPFIX copy, type the school's GitHub "
                "username:", parent=self.root)
            if gh is None:
                return

        def go():
            self.pub.set_mobile(code, on, gh)
            self.run.ui(lambda: (self.fill_schools_local(), self.reload_schools(), self.school_changed()))
        self.run.run(go)

    def suspend_school(self, on):
        if not self.need_pw("Suspend a school." if on else "Restore a school."):
            return
        code = self.selected_code()
        if not code:
            messagebox.showinfo("Schools", "Click a school in the list first.")
            return
        sch = self.pub.school(code)
        if on and sch.get("suspended"):
            messagebox.showinfo("Suspend", f"{sch['name']} is already suspended.")
            return
        if not on and not sch.get("suspended"):
            messagebox.showinfo("Restore", f"{sch['name']} is not suspended.")
            return
        if on:
            reason = simpledialog.askstring(
                "Suspend school", f"SUSPEND {sch['name']}?\n\nTeachers' phones stop showing its timetables (and the "
                "saved copy on each phone is cleared). Publishing is blocked. Nothing is deleted: “Restore” brings "
                "everything back.\n\nReason (for your records, optional):", parent=self.root)
            if reason is None:
                return
        else:
            if not messagebox.askyesno("Restore school", f"Restore {sch['name']}?\n\nTeachers see its timetables "
                                                         "again the next time they open the app, and it can publish again."):
                return
            reason = ""

        def go():
            self.pub.set_suspended(code, on, reason)
            self.run.ui(lambda: (self.fill_schools_local(), self.reload_schools()))
        self.run.run(go)

    def who_on_trial(self):
        """Every school on a free trial - started here or by the school itself on the website - soonest to end first."""
        w = tk.Toplevel(self.root)
        w.title("PREPFIX — schools on trial")
        w.geometry("980x460")
        w.configure(bg=U.CREAM)
        L = sorted((s for s in self.pub.schools() if s.get("trial")), key=lambda s: core.sub_until(s) or "")
        run = [s for s in L if (core.days_left(core.sub_until(s)) or 0) >= 0]
        U.title_label(w, text=f"On trial: {len(run)}     Ended: {len(L) - len(run)}", style="H.TLabel", background=U.CREAM).pack(anchor="w", padx=14, pady=(12, 6))
        tv = ttk.Treeview(w, columns=("name", "from", "start", "end", "left", "used"), show="headings", selectmode="browse")
        for c, t, n in (("name", "School", 290), ("from", "Started", 120), ("start", "On", 110), ("end", "Last day", 110), ("left", "Left", 110),
                        ("used", "PREPFIX opened", 200)):
            tv.heading(c, text=t)
            tv.column(c, width=n, anchor="w")
        tv.tag_configure("end", foreground="#B5463A")
        for s in L:
            u = core.sub_until(s)
            dl = core.days_left(u)
            tv.insert("", "end", iid=s["code"], tags=("end",) if dl is not None and dl < 0 else (), values=(
                s["name"], "on the website" if s.get("self") else "by you", core.nice_day(str(s.get("registered") or "")[:10]), core.nice_day(u),
                "ended" if dl is not None and dl < 0 else "last day" if dl == 0 else f"{(dl or 0) + 1} days",
                self._health_text(s)[0] if s["code"] in (getattr(self, "health", {}) or {}) else "not yet"))
        b = tk.Frame(w, bg=U.CREAM)
        b.pack(side="bottom", fill="x", padx=14, pady=10)
        tv.pack(fill="both", expand=True, padx=14)

        def paid():
            if not tv.selection():
                messagebox.showinfo("On trial", "Click a school in the list first.", parent=w)
                return
            code = tv.selection()[0]
            w.destroy()
            self._select_school_row(code)
            self.renew_school()
        ttk.Button(b, text="🔄  It paid: 1 year…", style="Accent.TButton", command=paid).pack(side="left")
        tk.Label(b, text="When it pays, also send it its new copy (📨 Zip to share).", bg=U.CREAM, fg="#667085", font=("Segoe UI", 10)).pack(side="left", padx=12)
        ttk.Button(b, text="Close", command=w.destroy).pack(side="right")
        w.focus_force()

    def trial_school(self):
        """Owner: let the selected school TRY the app for some days (free). It ends by itself; Renew makes it paid."""
        code = self.selected_code()
        if not code:
            messagebox.showinfo("Start trial", "Register the school first (+ Register a school…), then click it in the list.")
            return
        sch = self.pub.school(code)
        days = simpledialog.askinteger("Start trial", f"{sch['name']}\n\nHow many days may the school TRY the app for free?\n"
                                       "Everything works; pages and the app say TRIAL. On the last day it ends by itself\n"
                                       "(the app locks, publishing is refused) unless you press 🔄 Renew (= paid).",
                                       initialvalue=14, minvalue=1, maxvalue=60, parent=self.root)
        if not days:
            return
        if not self.need_pw("Start a school's trial."):
            return

        if not messagebox.askyesno("Start trial", f"Put  {sch['name']}  on a {days}-day FREE TRIAL?\n\n"
                                   "(Check it is the right school — the one highlighted in the list.)"):
            return

        def go():
            until = self.pub.start_trial(code, days)
            self.run.ui(lambda: (self.fill_schools_local(), self._select_school_row(code), messagebox.showinfo(
                "Trial started", f"{sch['name']} can try PREPFIX for {days} days, until {core.nice_day(until)}.\n\n"
                "Add their teachers' names and phone numbers (Teachers & phones): only they open the timetables.\n"
                "When they pay: 🔄 Renew 1 year… (the TRIAL marks go away).")))
        self.run.run(go)

    def renew_school(self):
        code = self.selected_code()
        if not code:
            messagebox.showinfo("Renew", "Click a school in the list first.")
            return
        sch = self.pub.school(code)
        u = core.sub_until(sch)
        dl = core.days_left(u)
        today = datetime.now().strftime("%Y-%m-%d")
        d = tk.Toplevel(self.root)
        d.title("Renew subscription")
        d.configure(bg=U.CREAM)
        d.resizable(False, False)
        now_txt = ("ended on " + core.nice_day(u)) if dl is not None and dl < 0 else \
            f"paid until {core.nice_day(u)} ({dl} days left)"
        tk.Label(d, text=f"{sch['name']}\nNow: {now_txt}", bg=U.CREAM, font=("Segoe UI Semibold", 11),
                 justify="left").pack(anchor="w", padx=18, pady=(16, 10))
        how = tk.StringVar(value="end")
        new_end = core.plus_years(u or today)
        for val, txt in (("end", f"One more year from the day it was due to end ({core.nice_day(u)})  →  paid until "
                                 f"{core.nice_day(new_end)}"),
                         ("today", f"One more year from today  →  paid until {core.nice_day(core.plus_years(today))}"),
                         ("date", "Set the last paid day myself:")):
            tk.Radiobutton(d, text=txt, variable=how, value=val, bg=U.CREAM, anchor="w", justify="left",
                           font=("Segoe UI", 10)).pack(anchor="w", padx=18)
        ent = ttk.Entry(d, width=14)
        ent.insert(0, new_end)
        ent.pack(anchor="w", padx=44, pady=(2, 6))
        tk.Label(d, text="(year-month-day, e.g. 2027-11-16)", bg=U.CREAM, fg="#667085").pack(anchor="w", padx=44)
        res = {}
        bar = tk.Frame(d, bg=U.CREAM)
        bar.pack(fill="x", padx=18, pady=(10, 14))

        def ok():
            res["how"], res["date"] = how.get(), ent.get().strip()
            d.destroy()
        ttk.Button(bar, text="Renew", style="Accent.TButton", command=ok).pack(side="right")
        ttk.Button(bar, text="Cancel", command=d.destroy).pack(side="right", padx=8)
        d.grab_set()
        self.front(d)
        self.root.wait_window(d)
        if not res:
            return
        if not self.need_pw("Renew a school's subscription."):
            return

        def go():
            until = self.pub.renew_school(code, start="today" if res["how"] == "today" else "end",
                                          until=res["date"] if res["how"] == "date" else "")
            self.run.ui(lambda: (self.fill_schools_local(), messagebox.showinfo(
                "Renewed", f"{sch['name']} is now paid until {core.nice_day(until)}.")))
        self.run.run(go)

    def _sub_check(self):
        """School copies: how long this school's subscription still runs (a reminder in the last 30 days).
        Suspended by Cyrus Ireri, or the subscription has ended: PREPFIX closes down (nothing works - not even the
        preview) until it is restored or renewed."""
        self.run.ui(lambda: self.root.after(20 * 60 * 1000, lambda: threading.Thread(
            target=self._sub_check, daemon=True).start()))          # checked again every 20 minutes
        try:
            u, dl, online, susp = self.pub.my_subscription(online=True)
        except Exception:
            return
        if susp or (dl is not None and dl < 0):
            self.run.ui(lambda: self.lock_closed(u, susp))
            return
        self.run.ui(self.unlock_closed)
        self.run.ui(lambda: (self.show_sub(u, dl), self.show_days_left()))
        if dl is None or getattr(self, "_sub_told", False):
            return
        self._sub_told = True
        msg = f"Subscription: paid until {core.nice_day(u)} — {dl} day{'s' if dl != 1 else ''} left."
        self.run.log("📅 " + msg)
        if dl <= 30:
            msg += f"\n\nTo renew for another year, contact Cyrus Ireri, {core.LOCKED_CONTACT}."
            self.run.ui(lambda: messagebox.showwarning("PREPFIX subscription", msg))

    def show_sub(self, until, dl):
        """The strip at the top of a school's PREPFIX: paid until … — N days left (amber in the last 30 days,
        red in the last 7)."""
        b = getattr(self, "sub_bar", None)
        if b is None or dl is None:
            return
        if dl < 0:
            t, bg, fg = f"⛔  Subscription ended on {core.nice_day(until)}.", "#FDE7E4", "#B5463A"
        elif self.pub.s.get("sub_trial"):                 # counted like the days next to the school (today included)
            n = dl + 1
            t = f"🧪  Free trial until {core.nice_day(until)} — " + ("last day." if dl == 0 else f"{n} days left.")
            dl = n
        else:
            t = f"📅  Subscription: paid until {core.nice_day(until)} — {dl} day{'s' if dl != 1 else ''} left."
        if dl >= 0:
            bg, fg = (("#FDE7E4", "#B5463A") if dl <= 7 else ("#FFF3D6", "#8A5A12") if dl <= 30 else ("#E7F5EC", "#1E7F5C"))
        if dl <= 30:
            t += f"   To renew for another year, contact Cyrus Ireri, {core.LOCKED_CONTACT}."
        b.configure(text=t, bg=bg, fg=fg)

    def lock_closed(self, until, suspended=False):
        """Suspended / subscription over: a closed screen covers the whole window and the preview stops.
        Only “Check again” and “Close” work."""
        name = self.pub.bound_school["name"]
        if suspended:
            head, text = "PREPFIX is suspended", f"{name}'s PREPFIX service has been suspended by Cyrus Ireri."
        else:
            tr = bool(self.pub.s.get("sub_trial"))
            head, text = ("Your free trial has ended" if tr else "PREPFIX subscription has ended",
                          f"{name}'s " + ("free trial" if tr else "subscription") + f" ended on {core.nice_day(until)}.")
        PS.CLOSED["msg"] = text + f" Contact Cyrus Ireri, {core.LOCKED_CONTACT}."
        try:
            PS.close_window()                              # an open preview closes too
        except Exception:
            pass
        sp = getattr(getattr(self.root, "_splash", None), "w", None)
        for w in self.root.winfo_children():               # other PREPFIX windows (Preview, rules, phones…) close
            if isinstance(w, tk.Toplevel) and w is not sp:
                try:
                    w.destroy()
                except tk.TclError:
                    pass
        old = getattr(self, "_closed_box", None)
        if old:
            old.destroy()
        bg = "#1D2A44"
        box = tk.Frame(self.root, bg=bg)
        box.place(relx=0, rely=0, relwidth=1, relheight=1)
        inner = tk.Frame(box, bg=bg)
        inner.place(relx=0.5, rely=0.45, anchor="center")
        tk.Label(inner, text="⛔", bg=bg, fg="#F2C14E", font=("Segoe UI", 40)).pack()
        tk.Label(inner, text=head, bg=bg, fg="white", font=("Segoe UI", 20, "bold")).pack(pady=(4, 8))
        tk.Label(inner, text=text + "\nPREPFIX, the preview and the teachers' phones stay closed until it is "
                 + ("switched back on" if suspended else "paid for" if self.pub.s.get("sub_trial") else "renewed") + ".\n"
                 "Your timetables and teachers' list are kept safely.\n\n"
                 f"Contact Cyrus Ireri, {core.LOCKED_CONTACT}.", bg=bg, fg="#D7DEEA",
                 font=("Segoe UI", 12), justify="center").pack()
        self._closed_msg = tk.Label(inner, text="", bg=bg, fg="#F2C14E", font=("Segoe UI", 11))
        self._closed_msg.pack(pady=(10, 0))
        btns = tk.Frame(inner, bg=bg)
        btns.pack(pady=14)
        ttk.Button(btns, text="↻  Check again", style="Accent.TButton",
                   command=self._recheck_closed).pack(side="left", padx=6)
        ttk.Button(btns, text="Close PREPFIX", command=self.root.destroy).pack(side="left", padx=6)
        box.lift()
        self._closed_box = box
        if not getattr(self, "_closed_bound", False):
            self._closed_bound = True
            for seq in ("<Key>", "<Button>"):
                self.root.bind_all(seq, self._swallow_when_closed, add="+")

    def _swallow_when_closed(self, e):
        box = getattr(self, "_closed_box", None)
        if box and not str(e.widget).startswith(str(box)):
            return "break"

    def unlock_closed(self):
        PS.CLOSED["msg"] = ""
        box = getattr(self, "_closed_box", None)
        if box:
            box.destroy()
            self._closed_box = None
            self.run.log("✔ PREPFIX is open again.")

    def _recheck_closed(self):
        self._closed_msg.configure(text="Checking…")

        def go():
            try:
                u, dl, online, susp = self.pub.my_subscription(online=True)
            except Exception:
                u, dl, online, susp = None, None, False, True
            if not online:
                self.run.ui(lambda: self._closed_msg.configure(text="No internet - connect and try again."))
            elif not susp and dl is not None and dl >= 0:
                self.run.ui(self.unlock_closed)
            else:
                self.run.ui(lambda: self._closed_msg.configure(
                    text="Still suspended." if susp else "Not renewed yet."))
        threading.Thread(target=go, daemon=True).start()

    def delete_school(self):
        if not self.need_pw("Delete a school."):
            return
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("Delete school", "First click the school in the list above.")
            return
        if not messagebox.askyesno(
                "Delete school?", f"Delete {sch['name']} completely?\n\n• it disappears from the list of schools\n"
                "• its timetables are removed from the website — teachers will no longer see them\n"
                "• this CANNOT be undone\n\nUse this only for test schools or mistakes.", icon="warning"):
            return
        try:
            SEC.backup_now("before-delete")            # a safety copy first, so a mistake can be undone
        except Exception:
            pass
        typed = sch["name"]                            # one Yes is enough: no typing the name

        def go():
            name = self.pub.delete_school(code, typed)
            self.free_old_copies()
            self.run.ui(lambda: (self.fill_schools_local(), self.reload_schools(),
                                 messagebox.showinfo("Deleted", f"{name} has been deleted.\n\nIts PREPFIX folder is still in FOR_SCHOOLS; "
                                                                "you can delete it there.")))
        self.run.run(go)

    def choose_save_folder(self, ask=True):
        if ask and not self.setup_guard("Change where your backup is kept."):
            return
        d = filedialog.askdirectory(title="Where should your backup be kept? (e.g. Documents or a flash disk)")
        if not d:
            return
        target = Path(d)
        if self.pub.is_school:
            if not (target / core.SCHOOL_BACKUP).exists() and not (target / core.SETUP_FILE).exists():
                target = target / ("PREPFIX backup - " + (re.sub(r"[^A-Za-z0-9 .-]+", "", self.pub.bound_school["name"]).strip(" .")[:60] or "school"))
        elif not (target / core.SETUP_FILE).exists() and not (target / core.OLD_SETUP_FILE).exists() and not (target / core.SITE_DIR).exists():
            target = target / "PREPFIX saved folder"
        self.pub.s.set("save_folder", str(target))
        self.folder_var.set(str(target))
        if self.pub.ready:
            self.save_now()

    def save_now(self):
        if not self.pub.s.get("save_folder"):
            self.choose_save_folder()
            return

        def go():
            self.pub.save_folder()
            self.run.ui(self.show_backup)
        self.run.run(go)

    def selected_code(self):
        sel = self.sch_tree.selection()
        if not sel:
            return None
        return self.sch_tree.parent(sel[0]) or sel[0]      # a timetable line belongs to its school

    def open_phones(self):
        code = self.selected_code()
        if not code and self.pub.is_school:
            sch = next(iter(self.pub.schools()), None)       # a school copy holds just its own school
            code = sch["code"] if sch else None
        if not code:
            messagebox.showinfo("Teachers & phones", "Click the school in the list first.")
            return
        if not self.need_pw("See the teachers' list and their phone numbers."):
            return
        if self.pub.is_school:
            if not self.pub.school_manages(code):
                messagebox.showinfo("Teachers & phones", "The teachers' list of this school is kept by Cyrus Ireri, "
                                    + core.LOCKED_CONTACT + ".")
                return
            PH.Phones(self, code)
            return
        if self.pub.school_manages(code):
            PH.SchoolList(self, code)                       # the school types its own teachers in its copy
            return
        PH.Phones(self, code)

    def open_selected_school(self):
        code = self.selected_code()
        if code and self.pub.ready:
            self.open_app_window(self.pub.school_link(code))   # as an app window, like the installed app

    def unlock_with_code(self):
        """School copy: Cyrus's code of the day lifts the folder protection until PREPFIX is next opened."""
        k = self._pw_box("Unlock the folder", "Type today's code from Cyrus Ireri (" + core.LOCKED_CONTACT + "). The folder "
                         "can then be moved or removed until PREPFIX is opened again.")
        if k is None:
            return
        if not self.pub.reset_code_ok(k):
            messagebox.showerror("Unlock the folder", "That code is not right. Call Cyrus Ireri, " + core.LOCKED_CONTACT + ".")
            return
        try:
            (core.DATA_DIR / core.UNLOCK_FLAG).write_text(time.ctime(), encoding="utf-8")
        except OSError:
            pass
        core.unlock_folder()
        self.run.log("🔓 Folder unlocked with Cyrus's code (until PREPFIX is opened again).")
        messagebox.showinfo("Unlock the folder", "Unlocked. Close PREPFIX, then the folder can be moved or removed.\n\n"
                            "It is protected again the next time PREPFIX is opened and closed.")

    def goto_publish(self):
        code = self.selected_code()
        s = self.pub.school(code) if code else None
        if s:
            self.reload_schools(select=s["name"])
            self.nb.select(self.tab_imp)

    # ------------------------------------------------------------------ Setup tab
    def build_setup(self):
        f = ttk.Frame(self.scrollable(self.tab_set), style="Card.TFrame", padding=18)   # scrolls on a small screen
        f.pack(fill="both", expand=True)
        U.title_label(f, text=("Back up everything / move to another laptop" if self.pub.relay else
                           "Set up by importing your saved folder"), style="Big.TLabel").pack(anchor="w")
        ttk.Label(f, text="Your saved folder holds everything: your website details, every registered school and every "
                          "timetable. On any computer, setting up is just importing it.",
                  style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w", pady=(4, 10))
        g = ttk.Frame(f, style="Card.TFrame")
        g.pack(fill="x", pady=(2, 4))
        ttk.Button(g, text="📂  Import my saved folder…", style="Accent.TButton", command=self.import_folder).pack(side="left")
        self.setup_state = ttk.Label(g, text="", style="Card.TLabel")
        self.setup_state.pack(side="left", padx=14)

        k = ttk.Frame(f, style="Card.TFrame")
        k.pack(fill="x", pady=(8, 2))
        U.title_label(k, text="My saved folder:", style="H.TLabel", width=18).pack(side="left")
        self.folder_var = tk.StringVar(value=self.pub.s.get("save_folder", ""))
        ttk.Entry(k, textvariable=self.folder_var, state="readonly", width=58).pack(side="left", padx=6)
        ttk.Button(k, text="Change…", command=self.choose_save_folder).pack(side="left")
        ttk.Button(k, text="Save now", command=self.save_now).pack(side="left", padx=6)
        ttk.Label(f, text="It is updated automatically after every registration and every publish. Keep a copy on a "
                          "flash disk too. prepfix-setup.json inside it is private — never upload or share it.",
                  style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w")

        h = ttk.Frame(f, style="Card.TFrame")
        h.pack(fill="x", pady=(12, 0))
        if self.pub.is_school and self.pub.relay:
            L = self.pub.licence
            U.title_label(h, text=f"{L['name']}", style="H.TLabel").pack(anchor="w")
            ttk.Label(h, text="Nothing else to set up. Publish sends this school's timetables to teachers' phones."
                              "\n\nBACK UP EVERYTHING: “Save now” above keeps "
                              "every timetable, the teachers' list and the notes in your saved folder (choose a flash disk "
                              "or Google Drive folder with “Change…”). On a new laptop: install PREPFIX, then “Import my "
                              "saved folder” — everything comes back.", style="CardMuted.TLabel", wraplength=900,
                      justify="left").pack(anchor="w", pady=(2, 6))
            ttk.Button(h, text="🔑 Change PREPFIX password", command=self.change_tk_password).pack(anchor="w", pady=(0, 6))
            if getattr(SEC, "ENABLED", True):
                ttk.Button(h, text="🛡 Security Centre", command=self.open_security).pack(anchor="w", pady=(0, 6))
            if os.name == "nt":
                ttk.Label(h, text="🔒 FOLDER PROTECTION: when PREPFIX is closed, nothing in its folder can be deleted. "
                                  "Your timetables are also kept safely online. To move or remove this copy, call Cyrus "
                                  "Ireri, " + core.LOCKED_CONTACT + ", for today's code.", style="CardMuted.TLabel",
                          wraplength=900, justify="left").pack(anchor="w", pady=(6, 2))
                ttk.Button(h, text="🔓 Unlock the folder (Cyrus's code)…", command=self.unlock_with_code).pack(anchor="w", pady=(0, 6))
        elif self.pub.is_school:
            L = self.pub.licence
            U.title_label(h, text=f"{L['name']}", style="H.TLabel").pack(anchor="w")
            ttk.Label(h, text="Very first time only: sign in to the school's website account, open the token page, "
                              "create the token and paste it here. PREPFIX remembers it on this computer — it is never asked for again, "
                              "even when you put a new version of PREPFIX in place.", style="CardMuted.TLabel", wraplength=900,
                      justify="left").pack(anchor="w", pady=(2, 6))
        else:
            U.title_label(h, text="Very first time only (no saved folder yet)", style="H.TLabel").pack(anchor="w")
            ttk.Label(h, text="Only needed once ever. Paste your website key, then choose where to keep your saved "
                              "folder. PREPFIX then remembers it on this computer and never asks for it again (a new version of PREPFIX "
                              "keeps it too). On another computer, use Import.", style="CardMuted.TLabel",
                      wraplength=900).pack(anchor="w", pady=(2, 6))
        c = ttk.Frame(h, style="Card.TFrame")
        if not self.pub.relay:
            c.pack(fill="x", pady=2)
        ttk.Button(c, text="Open token page", command=lambda: webbrowser.open(TOKEN_URL)).pack(side="left")
        self.token_var = tk.StringVar()
        ttk.Entry(c, textvariable=self.token_var, show="•", width=44, font=("Consolas", 10)).pack(side="left", padx=8, ipady=3)
        ttk.Button(c, text="⚙  Connect my website", command=self.do_setup).pack(side="left")
        if not self.pub.is_school:                       # the website key: on this laptop, or only in the Google Sheet
            ks = ttk.Frame(f, style="Card.TFrame")
            ks.pack(fill="x", pady=(10, 0))
            U.title_label(ks, text="🔐 Where your website key is kept", style="H.TLabel").pack(anchor="w")
            if self.pub.key_in_sheet:
                ttk.Label(ks, text="Only in your Google Sheet — NOT on this laptop. Publishing goes through the Sheet, like "
                                   "the schools. When the key ends, make a new one, paste it in the box above and press "
                                   "“Connect my website”: it goes straight to the Sheet and is not kept here.",
                          style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w", pady=(2, 6))
            else:
                ttk.Label(ks, text="Right now it is kept (locked) on this laptop. Safer: keep it ONLY in your Google Sheet, "
                                   "so a stolen laptop or copied folder cannot change your website. PREPFIX checks the Sheet "
                                   "works first, then removes the key from here.",
                          style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w", pady=(2, 6))
                ttk.Button(ks, text="🔐 Keep website key only in Google", command=self.key_to_sheet).pack(anchor="w")
        if not self.pub.is_school:                       # lesson reminders that reach phones when the app is closed
            rr = ttk.Frame(f, style="Card.TFrame")
            rr.pack(fill="x", pady=(10, 0))
            U.title_label(rr, text="🔔 Alerts and sign-in service (Cloudflare, free)", style="H.TLabel").pack(anchor="w")
            ttk.Label(rr, text="Paste the link of your reminder service once (see SETUP GUIDE.html, Part E). Teachers then get "
                               "an alert when a new timetable is published, even when the app is closed. New school copies carry it too.",
                      style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w", pady=(2, 6))
            r2 = ttk.Frame(rr, style="Card.TFrame")
            r2.pack(fill="x")
            ttk.Button(r2, text="Open Cloudflare", command=lambda: webbrowser.open("https://dash.cloudflare.com/sign-up")).pack(side="left")
            self.push_var = tk.StringVar(value=self.pub.s.get("push_url", ""))
            ttk.Entry(r2, textvariable=self.push_var, width=52).pack(side="left", padx=8, ipady=3)
            ttk.Button(r2, text="✔ Save & check", command=self.save_push).pack(side="left")

            ow = ttk.Frame(f, style="Card.TFrame")
            ow.pack(fill="x", pady=(10, 0))
            U.title_label(ow, text="🔑 Owner password (see every school inside the app)", style="H.TLabel").pack(anchor="w")
            ttk.Label(ow, text="Choose a private password (6+ characters). In the app, open the menu and tap the line ‘Version V1’ "
                               "5 times, type the password, and the Schools page lets you open any school. Only a scrambled copy "
                               "is put on the website. Leave the box empty and save to switch it off.",
                      style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w", pady=(2, 6))
            ok_ = ttk.Frame(f, style="Card.TFrame")
            ok_.pack(fill="x", pady=(10, 0))
            U.title_label(ok_, text="🔒 Owner key for the PREPFIX service (school lock & who has the app)", style="H.TLabel"
                      ).pack(anchor="w")
            ttk.Label(ok_, text="The same private password you typed as OWNER_KEY in Cloudflare (SETUP GUIDE.html, Part E). "
                               "Needed to lock schools so that only their teachers open the timetables.",
                      style="CardMuted.TLabel", wraplength=900, justify="left").pack(anchor="w", pady=(2, 6))
            k2 = ttk.Frame(ok_, style="Card.TFrame")
            k2.pack(fill="x")
            self.ownkey_var = tk.StringVar(value=self.pub.s.get("owner_key", ""))
            ttk.Entry(k2, textvariable=self.ownkey_var, show="•", width=30).pack(side="left", padx=(0, 8), ipady=3)
            ttk.Button(k2, text="✔ Save owner key", command=self.save_owner_key).pack(side="left")
            o2 = ttk.Frame(ow, style="Card.TFrame")
            o2.pack(fill="x")
            self.ownpw_var = tk.StringVar()
            ttk.Entry(o2, textvariable=self.ownpw_var, show="•", width=30).pack(side="left", padx=(0, 8), ipady=3)
            ttk.Button(o2, text="✔ Save owner password", command=self.save_owner_pw).pack(side="left")
            ttk.Button(o2, text="🔑 Change PREPFIX password", command=self.change_tk_password).pack(side="left", padx=8)
            if getattr(SEC, "ENABLED", True):
                ttk.Button(o2, text="🛡 Security Centre", command=self.open_security).pack(side="left", padx=8)

    def save_push(self):
        if not self.setup_guard("Change the lesson reminders service link."):
            return
        url = self.push_var.get()

        def go():
            u = self.pub.set_push_url(url)
            if u and self.pub.ready:
                self.run.log("Updating the app on your website so phones know the reminder service…")
                self.pub.deploy_shell()
            self.pub.autosave()
            self.run.log("✔ Reminder service saved: " + (u or "(none)"))
            self.run.ui(lambda: messagebox.showinfo("Alerts service", "Saved. Teachers who allow alerts "
                                                   "are told of each new timetable, even when the app is closed." if u else "Reminder service removed."))
        self.run.run(go)

    def save_owner_key(self):
        if not self.setup_guard("Change the owner key for the PREPFIX service."):
            self.ownkey_var.set(self.pub.s.get("owner_key", ""))
            return
        self.pub.s.set("owner_key", self.ownkey_var.get().strip())
        self.run.log("✔ Owner key saved.")

    def save_owner_pw(self):
        if not self.setup_guard("Change the owner password (see every school in the app)."):
            return
        pw = self.ownpw_var.get()

        def go():
            on = self.pub.set_owner_password(pw)
            if self.pub.ready:
                self.run.log("Updating the app on your website with the owner password…")
                self.pub.deploy_shell()
            self.pub.autosave()
            self.run.log("✔ Owner password " + ("saved." if on else "removed."))
            self.run.ui(lambda: (self.ownpw_var.set(""), messagebox.showinfo(
                "Owner password", "Saved. On your phone: menu → tap ‘App version’ 5 times → type the password." if on
                else "Owner password removed.")))
        self.run.run(go)

    # ------------------------------------------------------------------ helpers
    def apply_edition(self):
        """School copies: the one licensed school; nothing else to choose."""
        if not self.pub.is_school:
            return
        b = self.pub.bound_school
        self.btn_reg.pack_forget()
        self.school_box.configure(state="disabled")
        self.reload_schools(select=b["name"])
        self.refresh_header()

    def refresh_header(self):
        b = self.pub.bound_school if self.pub.is_school else None
        if self.pub.ready and b:
            self.head_right.configure(text=f"{b['name']}", fg="#F2D37A")
            self.setup_state.configure(text=f"✔ {b['name']} · website {self.pub.site_url}", style="Ok.TLabel")
        elif self.pub.is_school:
            b = self.pub.bound_school
            self.head_right.configure(text=f"{b['name']} · on this computer", fg="#F2D37A")
            self.setup_state.configure(text="", style="Card.TLabel")
        elif self.pub.ready:
            self.head_right.configure(text=f"● Ready · {self.pub.site_url.replace('https://', '')}", fg="#9BE3C2")
            self.setup_state.configure(text=f"✔ Connected. Website: {self.pub.site_url}", style="Ok.TLabel")
        else:
            self.head_right.configure(text="Setup needed", fg="#F2D37A")
            self.setup_state.configure(text="", style="Card.TLabel")

    def reload_schools(self, select=None):
        names = [s["name"] for s in self.pub.schools()]
        self.school_box["values"] = names
        if select and select in names:
            self.school_var.set(select)
        elif names and self.school_var.get() not in names:
            self.school_var.set(names[0])
        self.school_changed()

    def current_school(self):
        return next((s for s in self.pub.schools() if s["name"] == self.school_var.get()), None)

    def show_days_left(self, s=None):
        """Next to the school: how many days its subscription (or trial) still runs — a reminder every day."""
        if not hasattr(self, "days_lbl"):
            return
        s = s or self.current_school()
        if not s:
            self.days_lbl.configure(text="", bg=U.CREAM)
            return
        u = core.sub_until(s)
        trial = bool(s.get("trial"))
        if self.pub.is_school:                     # a school's copy: the SAME date as the strip at the top (Cyrus's list)
            u = self.pub.s.get("sub_until") or u
            trial = bool(self.pub.s.get("sub_trial", trial))
        dl = core.days_left(u)
        if dl is None:
            self.days_lbl.configure(text="", bg=U.CREAM)
            return
        n = dl + 1 if trial else dl
        txt = ("⛔ " + ("TRIAL ENDED" if trial else "SUBSCRIPTION ENDED") + " " + core.nice_day(u)) if dl < 0 else \
              (("🧪 TRIAL · " if trial else "📅 ") + ("last day" if (trial and dl == 0) or (not trial and dl == 0) else f"{n} days left"))
        bg, fg = (("#FDECEA", "#8A1F14") if dl < 0 or n <= 7 else ("#FFF4E0", "#7A4A00") if n <= 30 or trial else ("#E7F6EE", "#0F4D36"))
        self.days_lbl.configure(text=txt, bg=bg, fg=fg)

    def school_changed(self):
        s = self.current_school()
        self.show_days_left(s)
        self.link_var.set((self.pub.school_link(s["code"]) if self.mobile_ok() else "— mobile app not switched on for this school —")
                          if s and self.pub.ready else "")
        names = [t["name"] for t in self.pub.timetables(s["code"])] if s else []
        self.tt_box["values"] = names
        if hasattr(self, "tt_box2"):
            self.tt_box2["values"] = names
        self.fill_published(s)
        if s and not self.tt_var.get():
            self.set_tt(names[0] if names else core.suggest_lock_words(s["name"]).split(" ")[0])
        elif s and names and core.tt_name(self.tt_var.get()) not in names and getattr(self, "_last_school", None) != s["code"]:
            self.set_tt(names[0])
        self._last_school = s["code"] if s else None
        self.tt_changed()
        if hasattr(self, "note_tree"):
            self.refresh_tt_notes()
        if hasattr(self, "con"):
            self.con.refresh()

    # ------------------------------------------------------------------ notes under the timetables
    def tt_notes(self):
        sch = self.current_school()
        return notes_word.one_per_target(list((self.pub.s.get("tt_notes", {}) or {}).get(sch["code"], []))) if sch else []

    def _save_tt_notes(self, notes):
        sch = self.current_school()
        if not sch:
            return
        allm = dict(self.pub.s.get("tt_notes", {}) or {})
        allm[sch["code"]] = notes_word.one_per_target(notes)       # one statement per class / teacher
        self.pub.s.set("tt_notes", allm)

    @staticmethod
    def _note_label(n):
        return {"classes": "Every class", "teachers": "Every teacher"}.get(n["to"]) or \
            (f"Class: {n['name']}" if n["to"] == "class" else f"Teacher: {n.get('label') or n['name']}")

    def open_notes(self):
        if not self.current_school():
            messagebox.showinfo("Notes", "Choose the school first.")
            return
        self.refresh_tt_notes()
        self.front(self.notes_win)
        try:
            self.notes_win.state("zoomed")
        except tk.TclError:
            pass

    def close_notes(self):
        self.notes_win.withdraw()
        self.refresh_tt_notes()

    def refresh_tt_notes(self):
        vals = ["Auto — PREPFIX finds who it is for", "Every class", "Every teacher"]
        if self.data:
            vals += [f"Class: {c['name']}" for c in self.data.get("classes", [])]
            vals += [f"Teacher: {t['code']} · {t.get('name') or t['code']}" for t in self.data.get("teachers", [])]
        self.note_to_box["values"] = vals
        self.note_tree.delete(*self.note_tree.get_children())
        for i, n in enumerate(self.tt_notes()):
            self.note_tree.insert("", "end", iid=str(i), values=(self._note_label(n), " ".join(n["text"].split())[:160]))
        if hasattr(self, "notes_count"):
            k = len(self.tt_notes())
            self.notes_count.configure(text=(f"{k} note(s) saved — they show in the previews of A and B" if k else
                                             "none yet — add them first, then check them in the preview"))

    def add_tt_note(self):
        if not self.current_school():
            messagebox.showinfo("Notes", "Choose the school first (Import & Run).")
            return
        text = self.note_text.get("1.0", "end").strip()
        if not text:
            messagebox.showinfo("Notes", "Type or paste the note in the box first.")
            return
        to = self.note_to.get()
        if to.startswith("Auto"):                                # PREPFIX reads who it is for from the note
            classes, teachers = self._targets()
            who, body = notes_word.find_targets(text, classes, teachers)
            if not who:
                messagebox.showinfo("Notes", "PREPFIX could not tell who this note is for.\n\nStart it with the class or "
                                             "teacher and a colon (e.g. “9N: …”, “All classes: …”, “All teachers: …”), "
                                             "or name the class in the note — or choose “For” yourself.")
                return
            new = [dict(w, text=body) for w in who]
            self._save_tt_notes(self.tt_notes() + new)
            self.note_text.delete("1.0", "end")
            self.refresh_tt_notes()
            self.run.log("📌 Note added for " + ", ".join(self._note_label(n) for n in new) +
                         " — it goes out with the next Publish.")
            return
        if to == "Every class":
            n = {"to": "classes", "name": "", "text": text}
        elif to == "Every teacher":
            n = {"to": "teachers", "name": "", "text": text}
        elif to.startswith("Class: "):
            n = {"to": "class", "name": to[7:], "text": text}
        elif to.startswith("Teacher: "):
            code, _, nm = to[9:].partition(" · ")
            n = {"to": "teacher", "name": code, "label": f"{code} · {nm}", "text": text}
        else:
            return
        self._save_tt_notes(self.tt_notes() + [n])
        self.note_text.delete("1.0", "end")
        self.refresh_tt_notes()
        self.run.log(f"📌 Note added for {self._note_label(n)} — it goes out with the next Publish.")

    def _targets(self):
        d = self.data or {}
        return ([c["name"] for c in d.get("classes", [])],
                [(t["code"], t.get("name") or t["code"]) for t in d.get("teachers", [])])

    def notes_template(self):
        sch = self.current_school()
        name = U.file_name("PREPFIX notes template", sch["name"] if sch else "", ".docx")
        f = filedialog.asksaveasfilename(title="Save the notes template (Word)", defaultextension=".docx", initialfile=name,
                                         filetypes=[("Word document", "*.docx")])
        if not f:
            return
        try:
            notes_word.make_template(f, sch["name"] if sch else "", *self._targets())
        except Exception as e:
            messagebox.showerror("Notes template", f"The template could not be made: {e}")
            return
        self.run.log(f"✔ Notes template (Word) saved: {f}")
        if messagebox.askyesno("Notes template", f"Saved:\n{f}\n\nWrite each note as a paragraph, starting with who it "
                                                 "is for (“9N: …”, “All teachers: …”) or just naming the class. Save, then "
                                                 "“Import notes from file”.\n\nOpen it in Word now?"):
            try:
                os.startfile(f)
            except Exception:
                pass

    def import_tt_notes(self):
        if not self.current_school():
            messagebox.showinfo("Notes", "Choose the school first (Import & Run).")
            return
        f = filedialog.askopenfilename(title="Choose the notes file", filetypes=[("Word document", "*.docx"),
                                                                                 ("Excel (older template)", "*.xlsx *.xlsm *.csv")])
        if not f:
            return
        try:
            notes, problems = notes_word.read_notes(f, *self._targets())
        except Exception as e:
            messagebox.showerror("Notes", f"The file could not be read: {e}")
            return
        msg = f"{len(notes)} note(s) ready to add:\n" + "\n".join(
            f"  • {self._note_label(n)}: {' '.join(n['text'].split())[:60]}" for n in notes[:14]) + \
            (f"\n  …and {len(notes) - 14} more" if len(notes) > 14 else "")
        if problems:
            msg += ("\n\nNOT added (correct them in the file and import again):\n" +
                    "\n".join(f"  paragraph {r}: “{w}” — {why}" for r, w, why in problems[:15]) +
                    (f"\n  …and {len(problems) - 15} more" if len(problems) > 15 else ""))
        if not notes:
            messagebox.showwarning("Notes", msg if problems else "No notes were found in that file.")
            return
        if not messagebox.askyesno("Import notes", msg + "\n\nAdd them now? (One note per class or teacher: a class that "
                                                        "already has a note gets this one instead.)"):
            return
        self._save_tt_notes(self.tt_notes() + notes)
        self.refresh_tt_notes()
        self.run.log(f"📌 {len(notes)} note(s) imported" + (f", {len(problems)} row(s) not matched" if problems else "") +
                     " — they go out with the next Publish.")

    def remove_tt_note(self):
        sel = self.note_tree.selection()
        if not sel:
            messagebox.showinfo("Notes", "Click a note in the list first.")
            return
        notes = [n for i, n in enumerate(self.tt_notes()) if str(i) not in sel]
        self._save_tt_notes(notes)
        self.refresh_tt_notes()
        self.run.log("Note removed — teachers stop seeing it after the next Publish.")

    def set_tt(self, value):
        """Set the timetable name from the program (no pop-up)."""
        self._auto_tt = True
        try:
            self.tt_var.set(value)
        finally:
            self._auto_tt = False
        self._warned = core.tt_name(value)

    def warn_replace(self, now=False):
        """Pop up as soon as the name matches a timetable that is already published."""
        if getattr(self, "_warn_job", None):
            self.root.after_cancel(self._warn_job)
            self._warn_job = None
        if not now:                                  # wait until typing pauses
            self._warn_job = self.root.after(900, lambda: self.warn_replace(now=True))
            return
        s = self.current_school()
        name = core.tt_name(self.tt_var.get())
        old = self.pub.existing_timetable(s["code"], name) if s and len(name) >= 2 else None
        if not old:
            self._warned = None
            return
        if getattr(self, "_warned", None) == name:
            return
        self._warned = name
        messagebox.showwarning(
            "This name is already published",
            f"“{old['name']}” is already published for {s['name']}\n(last published {when(old.get('updated', ''))}).\n\n"
            f"If you publish with this name, it will REPLACE that timetable on teachers' phones.\n\n"
            "To ADD a new timetable instead, type a different name.")

    def fill_published(self, s=None):
        if not hasattr(self, "pub_tree"):
            return
        s = s if s is not None else self.current_school()
        self.pub_tree.delete(*self.pub_tree.get_children())
        lst = sorted(self.pub.timetables(s["code"]) if s else [], key=lambda t: (t.get("created") or t.get("updated") or ""))
        if getattr(self, "_tick_code", None) != (s or {}).get("code"):       # another school: never the last one's ticks
            self._tick_code, self._ticks = (s or {}).get("code"), set()
        self._ticks &= {t["id"] for t in lst}
        for n, t in enumerate(lst, 1):                    # first published at the top, the newest at the bottom
            self.pub_tree.insert("", "end", iid=t["id"], values=("☐", n, t["name"], "👁 Preview", when(t.get("created") or t.get("updated", "")),
                                                                  when(t.get("updated", "")), t.get("count", 1),
                                                                  f"{t.get('teachers', '?')} · {t.get('classes', '?')}"))
        self.show_ticks()
        self.fill_record(s)

    def tick_click(self, e):
        """A click anywhere on a row ticks / unticks it; on the box at the top: all of them."""
        tv = self.pub_tree
        if tv.identify_region(e.x, e.y) == "heading":
            return self.tick_all() if tv.identify_column(e.x) == "#1" else None
        row = tv.identify_row(e.y)
        if row and tv.column(tv.identify_column(e.x), "id") == "see":
            sch = self.current_school()
            return self.preview_published(sch["code"], row, tv.set(row, "name")) if sch else None
        if row:
            self._ticks ^= {row}
            self.show_ticks()

    def tick_all(self):
        rows = set(self.pub_tree.get_children())
        self._ticks = set() if rows and self._ticks >= rows else rows
        self.show_ticks()

    def show_ticks(self):
        tv, rows = self.pub_tree, self.pub_tree.get_children()
        for i in rows:
            on = i in self._ticks
            tv.set(i, "tick", "☑" if on else "☐")
            tv.item(i, tags=("on",) if on else ())
        n, every = len(self._ticks), bool(rows) and self._ticks >= set(rows)
        tv.heading("tick", text="☑" if every else "☐")
        self.btn_pall.configure(text="☐  Untick all" if every else "☑  Tick all", state="normal" if rows else "disabled")
        k = f" ({n})" if n else ""
        self.btn_poff.configure(text=f"⛔  Take off phones{k}…")
        self.btn_pdel.configure(text=f"🗑  Delete{k}…" if n > 1 else f"🗑  Delete timetable{k}…")

    def ticked(self, title):
        """The ticked timetables of the school, in the order of the list."""
        sch = self.current_school()
        by = {t["id"]: t for t in (self.pub.timetables(sch["code"]) if sch else [])}
        got = [by[i] for i in self.pub_tree.get_children() if i in self._ticks and i in by]
        if not got:
            messagebox.showinfo(title, "Tick the timetable (or several) in the list first.")
        return got

    @staticmethod
    def tt_lines(L):
        return "\n".join(f"   {k}.  {t['name']}" for k, t in enumerate(L[:20], 1)) + (f"\n   … and {len(L) - 20} more" if len(L) > 20 else "")

    def fill_record(self, s=None):
        """Every upload: this computer's record AND everything kept in the Google Sheet (uploads made from the
        school's own copy too). Nothing is hidden or trimmed - Cyrus decides what to delete."""
        if not hasattr(self, "rec_tree"):
            return
        s = s if s is not None else self.current_school()
        allsch = bool(getattr(self, "rec_all", None) and self.rec_all.get())
        codes = [x["code"] for x in self.pub.schools()] if allsch else ([s["code"]] if s else [])
        local = self.pub.upload_record(None if allsch else (s["code"] if s else "\0"))
        self._rec_local, self._rec_sheet = local, []
        self._render_record()
        if not codes or not self.pub.ready:
            return
        self.rec_note.configure(text="☁ looking for earlier uploads…")
        token = object()
        self._rec_token = token

        def fetch():
            got, bad = [], 0
            for c in codes:
                try:
                    got.extend(self.pub.sheet_record(c))
                except Exception:
                    bad += 1

            def show():
                if getattr(self, "_rec_token", None) is not token:
                    return                                   # another school / view was chosen meanwhile
                try:
                    if not self.rec_tree.winfo_exists():
                        return                               # PREPFIX is closing (e.g. restarting after an update)
                except tk.TclError:
                    return
                self._rec_sheet = got
                self._render_record()
                self.rec_note.configure(text=("⚠ earlier uploads not reached - only this computer's uploads shown" if bad and not got
                                              else f"☁ + {len(got)} earlier upload{'' if len(got) == 1 else 's'}" if got else ""))
            self.run.ui(show)
        threading.Thread(target=fetch, daemon=True).start()

    @staticmethod
    def _t(iso):
        try:
            return datetime.fromisoformat(str(iso)).timestamp()
        except ValueError:
            return 0

    def _render_record(self):
        local = list(getattr(self, "_rec_local", []))
        sheet = []
        for e in getattr(self, "_rec_sheet", []):             # skip what this computer already shows
            dup = any(l["code"] == e["code"] and l["tid"] == e["tid"] and (
                (l.get("version") and l.get("version") == e.get("version")) or abs(self._t(l["when"]) - self._t(e["when"])) < 300)
                for l in local)
            if not dup:
                sheet.append(e)
        self._rec = sorted(local + sheet, key=lambda e: self._t(e["when"]), reverse=True)
        self.rec_tree.delete(*self.rec_tree.get_children())
        seen = set()                                          # the newest line of each timetable says if it is on phones
        for i, e in enumerate(self._rec):
            k = (e["code"], e["tid"])
            first = k not in seen
            seen.add(k)
            now = ("✔ On phones" if e["live"] else "— not on phones") if first else ""
            size = f"{e.get('teachers', '')} · {e.get('classes', '')}" if e.get("teachers") not in ("", None) else ""
            tag = ("wd",) if e["action"] == "withdrawn" else () if e["live"] else ("off",)
            src = (f"☁ Earlier upload{(' · ' + e['by']) if e.get('by') else ''}" if e.get("src") == "sheet" else "This computer")
            self.rec_tree.insert("", "end", iid=str(i), tags=tag, values=(
                "☐", when(e["when"]), e.get("school", ""), e["name"], "👁 Preview", {"published": "Published", "replaced": "Published again (replaced)",
                                                 "withdrawn": "⛔ Taken off phones", "republished": "↻ Put on phones again",
                                                 "restored": "↶ Put back"}.get(e["action"], str(e["action"]).capitalize()),
                src, size, now))
        self._rticks &= {self._rkey(e) for e in self._rec}
        self.show_rticks()

    @staticmethod
    def _rkey(e):
        return e["code"], e["tid"], str(e["when"]), e.get("src") or ""

    def rtick_click(self, ev):
        """A click anywhere on an upload ticks / unticks it; on the box at the top: all of them."""
        tv = self.rec_tree
        if tv.identify_region(ev.x, ev.y) == "heading":
            return self.rtick_all() if tv.identify_column(ev.x) == "#1" else None
        row = tv.identify_row(ev.y)
        if row and tv.column(tv.identify_column(ev.x), "id") == "see":
            x = self._rec[int(row)]
            return self.preview_published(x["code"], x["tid"], x["name"], x)
        if row:
            self._rticks ^= {self._rkey(self._rec[int(row)])}
            self.show_rticks()

    def rtick_all(self):
        every = {self._rkey(e) for e in getattr(self, "_rec", [])}
        self._rticks = set() if every and self._rticks >= every else every
        self.show_rticks()

    def show_rticks(self):
        tv, rec = self.rec_tree, getattr(self, "_rec", [])
        for i in tv.get_children():
            on = self._rkey(rec[int(i)]) in self._rticks
            tv.set(i, "tick", "☑" if on else "☐")
            tv.item(i, tags=tuple(t for t in tv.item(i, "tags") if t != "on") + (("on",) if on else ()))
        n, every = len(self._rticks), bool(rec) and len(self._rticks) >= len(rec)
        tv.heading("tick", text="☑" if every else "☐")
        self.btn_rall.configure(text="☐  Untick all" if every else "☑  Tick all", state="normal" if rec else "disabled")
        k = f" ({n})" if n else ""
        self.btn_ron.configure(text=f"↻  Put on phones{k}…")
        self.btn_del_up.configure(text=f"🗑  Delete{k}…" if n > 1 else f"🗑  Delete upload{k}…")

    def rticked(self, title):
        """The ticked uploads, newest first (a message when there is none)."""
        got = [e for e in getattr(self, "_rec", []) if self._rkey(e) in self._rticks]
        if not got:
            messagebox.showinfo(title, "Tick the upload (or several) in the list first.")
        return got

    def delete_uploads(self, L):
        """Several uploads out of "All uploads" at once. Teachers' phones do not change."""
        kept = [e for e in L if e.get("src") == "sheet" and (self.pub.is_school or not e.get("version"))]
        L = [e for e in L if e not in kept]
        safe = "The ones marked “Earlier upload” are safety copies kept by Cyrus Ireri. Only he can delete them, in his own PREPFIX."
        if not L:
            messagebox.showinfo("Delete uploads", safe if self.pub.is_school else "These cannot be deleted one by one. Tick only one of "
                                "them, press Delete, and choose “Every upload”.")
            return
        rows = [{"name": f"{e['name']}   ({when(e['when'])})"} for e in L]
        if not messagebox.askyesno("Delete uploads?", f"DELETE these {len(L)} uploads from “All uploads”?\n\n{self.tt_lines(rows)}\n\n"
                                   "They cannot be put back afterwards. Teachers' phones do not change."
                                   + (f"\n\n{len(kept)} more will stay. {safe}" if kept and self.pub.is_school else
                                      f"\n\n{len(kept)} more will stay (they cannot be deleted one by one)." if kept else ""), icon="warning", default="no"):
            return
        if not self.need_pw("Delete uploads from the record."):
            return
        cloud = list(getattr(self, "_rec_sheet", []))

        def go():
            done = 0
            for k, e in enumerate(L, 1):
                self.run.progress(100 * k / (len(L) + 1))
                if e.get("src") == "sheet":
                    self.pub.sheet_delete(e["code"], e["tid"], e["version"])
                else:
                    self.pub.record_forget(e["code"], e["tid"], e["when"])
                    if not self.pub.is_school and e.get("version") and any(
                            c["code"] == e["code"] and c["tid"] == e["tid"] and c.get("version") == e["version"] for c in cloud):
                        self.pub.sheet_delete(e["code"], e["tid"], e["version"])     # its safety copy too, or it would come back in the list
                done += 1
                self.run.log(f"🗑 Upload deleted: {e['name']} ({when(e['when'])}).")
            self.run.log(f"✔ {done} upload(s) deleted. Teachers' phones did not change.")
        self.run.run(go, after=self.fill_record)
        self._rticks = set()
        self.show_rticks()

    def republish_many(self, L):
        """Several uploads on phones again, one after another, in the list window (Pause, Cancel, reasons)."""
        if self.batch_window_busy() or getattr(self.run, "busy", False):
            return
        if not self.pub.ready:
            messagebox.showinfo("Put on phones", "Do the one-time Setup first.")
            return
        use, seen = [], set()
        for e in L:                                      # newest first: of one timetable, only its newest ticked upload goes
            if (e["code"], e["tid"]) not in seen and self.pub.school(e["code"]):
                seen.add((e["code"], e["tid"]))
                use.append(e)
        if not use:
            return
        use.reverse()
        live = {(e["code"], t["id"]) for e in use for t in self.pub.timetables(e["code"])}
        many = len({e["code"] for e in use}) > 1
        rows = [{"name": e["name"] + (f"  ·  {e.get('school', '')}" if many else "") + f"   ({when(e['when'])})"
                 + ("  - replaces the one on phones now" if (e["code"], e["tid"]) in live else "")} for e in use]
        if not messagebox.askyesno("Put on phones", f"Put these {len(use)} timetables on teachers' phones again?\n\n{self.tt_lines(rows)}"
                                   + ("\n\nWhere you ticked several uploads of the same timetable, the newest one is used." if len(use) < len(L) else ""),
                                   default="yes"):
            return
        if not self.need_pw("Put uploads on teachers' phones."):
            return
        self._rticks = set()
        self.show_rticks()
        self.batch_rows = [{"item": (e["name"], e, "again"), "name": core.tt_name(e["name"]), "st": "wait", "why": "", "fix": ""} for e in use]
        self.batch_go(self.batch_rows)

    def _batch_republish(self, e):
        self._batch_name = None
        self.batch_mark("send")

        def go():
            try:
                self.pub.republish(e, progress=self.run.progress)
            except Exception as ex:
                msg = "The internet dropped." if isinstance(ex, (core.NetError, core.requests.RequestException)) else str(ex) or repr(ex)
                if "no longer on this computer" in msg:
                    msg = "Its copy could not be opened."
                self.run.log(f"✖ “{e['name']}” was NOT put on phones: {ex}")
                self.run.ui(lambda: (self.batch_mark("bad", msg), self.batch_after_publish()))
                return
            self.run.log(f"✅ “{e['name']}” is on teachers' phones again.")
            self.run.ui(lambda: (self.batch_mark("ok"), self.school_changed(), self.batch_after_publish()))
        self.run.run(go)

    def delete_published(self):
        """The timetables ticked in "On teachers' phones now": off phones and out of the uploads."""
        L = self.ticked("Delete timetable")
        if L:
            self.delete_forever(self.current_school(), L)

    def delete_upload(self):
        """The upload clicked in "All uploads": just that one - or, if it is not on phones, all of that timetable's."""
        L = self.rticked("Delete upload")
        if len(L) > 1:
            return self.delete_uploads(L)
        if not L:
            return
        e = L[0]
        can = not (self.pub.is_school and e.get("src") == "sheet")       # kept by Cyrus Ireri: a school cannot delete it
        m = tk.Menu(self.root, tearoff=0, font=("Segoe UI", 11))
        m.add_command(label=f"Only this upload ({when(e['when'])})…", command=lambda: self.forget_upload(e), state="normal" if can else "disabled")
        if not e["live"]:                                # (on phones now: its own button in the list above)
            m.add_command(label=f"Every upload of “{e['name']}”…", command=lambda: self.delete_forever(self.pub.school(e["code"]), [{"id": e["tid"], "name": e["name"]}]))
        b = self.btn_del_up
        try:
            m.tk_popup(b.winfo_rootx(), b.winfo_rooty() + b.winfo_height())
        finally:
            m.grab_release()

    def forget_upload(self, e):
        if e.get("src") == "sheet":                           # kept in the Google Sheet (published from the school's copy)
            if not messagebox.askyesno("Delete from the Google Sheet", f"Delete this upload of “{e['name']}” of "
                                       f"{e.get('school', '')} ({when(e['when'])}) from the Google Sheet?\n\nIt cannot be put "
                                       "back afterwards. Teachers' phones do not change.", icon="warning", default="no"):
                return
            if not self.need_pw("Delete an upload from the record."):
                return

            def go():
                n = self.pub.sheet_delete(e["code"], e["tid"], e.get("version"))
                self.run.log(f"🗑 {n} upload(s) of “{e['name']}” deleted from the Google Sheet.")
                self.run.ui(self.fill_record)
            self.run.run(go)
            return
        if not messagebox.askyesno("Delete from the record", f"Delete this upload of “{e['name']}” ({when(e['when'])}) "
                                   "from “All uploads”?\n\nIts kept copy is deleted too. Teachers' phones do not change.",
                                   icon="warning", default="no"):
            return
        if not self.need_pw("Delete an upload from the record."):
            return
        self.pub.record_forget(e["code"], e["tid"], e["when"])
        self.run.log(f"🗑 One upload of “{e['name']}” deleted from the record.")
        self.fill_record()

    def delete_forever(self, sch, L):
        """Take timetables off teachers' phones AND out of the upload record (they cannot be republished from here)."""
        if not sch or not L:
            return
        one = len(L) == 1
        name = L[0]["name"] if one else f"{len(L)} timetables"
        it = "It is" if one else "They are"
        if not messagebox.askyesno("Delete completely?", (f"DELETE “{name}” of {sch['name']} COMPLETELY?" if one else
                                   f"DELETE these {name} of {sch['name']} COMPLETELY?\n\n{self.tt_lines(L)}") + "\n\n"
                                   f"• {it} taken off the website and teachers' phones.\n"
                                   f"• Every upload of {'it' if one else 'them'} is deleted from “All uploads”.\n\n"
                                   f"{'It' if one else 'They'} cannot be republished from PREPFIX afterwards (the Google Sheet backup stays).\n\n"
                                   f"To only take {'it' if one else 'them'} off phones, choose “Take off phones” instead.", icon="warning", default="no"):
            return
        if not self.need_pw("Delete a timetable completely."):
            return
        now = {x["id"] for x in self.pub.timetables(sch["code"])}
        live = [t["id"] for t in L if t["id"] in now]
        also_sheet = (not self.pub.is_school) and messagebox.askyesno(
            "Google Sheet copies", f"Also delete every copy of “{name}” kept in the Google Sheet?\n\n"
            "Yes = gone everywhere.   No = the Google Sheet copies stay (you can still put one back).", default="no")

        def go():
            if live:
                self.pub.delete_timetable(sch["code"], live, progress=self.run.progress)
            if also_sheet:
                try:
                    k = sum(self.pub.sheet_delete(sch["code"], t["id"]) for t in L)
                    self.run.log(f"🗑 {k} Google Sheet cop{'y' if k == 1 else 'ies'} of “{name}” deleted.")
                except Exception as ex:
                    self.run.log(f"⚠ Google Sheet copies not deleted: {ex}")
            n = sum(self.pub.record_forget(sch["code"], t["id"]) for t in L)
            self.run.log(f"🗑 “{name}” deleted for {sch['name']}" + (" (off phones)" if live else "") + f"; {n} upload(s) removed from the record.")
            self.run.ui(lambda: (self.school_changed(), self.fill_schools_local() if hasattr(self, "sch_tree") else None))
        self.run.run(go)

    def _rec_selected(self, what):
        L = self.rticked(what)
        if len(L) > 1:
            messagebox.showinfo(what, "Only one can be opened at a time. Tick just one upload.")
            return None
        return L[0] if L else None

    def republish_selected(self, e=None):
        if not e:
            L = self.rticked("Put on phones")
            if len(L) > 1:
                return self.republish_many(L)
            e = L[0] if L else None
        if not e:
            return
        sch = self.pub.school(e["code"])
        if not sch or not self.pub.ready:
            messagebox.showinfo("Put on phones", "Do the one-time Setup first.")
            return
        if not self.pub.record_doc(e):
            messagebox.showerror("Put on phones", "The copy of this timetable is no longer on this computer.")
            return
        live = next((t for t in self.pub.timetables(e["code"]) if t["id"] == e["tid"]), None)
        if not messagebox.askyesno("Put on phones", f"Put “{e['name']}” of {when(e['when'])} on teachers' phones again?\n\n"
                                   + (f"It REPLACES the “{live['name']}” teachers see now." if live else
                                      "It comes back as one of the school's timetables."), default="yes"):
            return
        if not self.need_pw("Put an upload on teachers' phones."):
            return

        def go():
            res = self.pub.republish(e, progress=self.run.progress)
            self.run.log(f"✅ “{res['timetable']}” republished for {sch['name']}. Link: {res['link']}")
            self.run.ui(lambda: (self.school_changed(), messagebox.showinfo(
                "On phones again", f"“{res['timetable']}” is on the website for {sch['name']} again.\n\nTeachers see it "
                               "the next time they open the app.")))
        self.run.run(go)

    def open_recorded(self, e=None, quiet=False):
        """Load an upload from the record into PREPFIX (to preview, print, change or publish again)."""
        e = e or self._rec_selected("Open")
        if not e:
            return False
        doc = self.pub.record_doc(e)
        sch = self.pub.school(e["code"])
        if not doc or not sch:
            if not quiet:
                messagebox.showerror("Open in PREPFIX", "The copy of this timetable is no longer on this computer.")
            return False
        data = dict(doc.get("bundle", {}))
        what = {"withdrawn": "withdrawn", "republished": "republished"}.get(e["action"], "uploaded")
        lines = [f"School: {sch['name']}", f"Timetable: {e['name']}",
                 f"From “All uploads”: {what} on {when(e['when'])}" + (" — on teachers' phones now." if e["live"]
                                                                          else " — not on teachers' phones now."),
                 "", "You can preview, print, change it, or publish it again."]
        self.folder = None
        self.after_scan(data, lines, [sch["name"], e["name"]], school=sch, alerts=not quiet, names=False)
        self.set_tt(e["name"])
        if not quiet and self.data is not None:              # opened by the person: go to Import & Run and show the preview at once
            try:
                self.nb.select(self.tab_imp)
            except Exception:
                pass
            self.root.after(250, self.browser_preview)       # preview opens full screen; print from there
        return True

    def _safe_ui(self, fn):
        try:
            fn()
        except Exception:
            pass

    def _safe(self, fn, tries=3):
        try:
            fn()
        except Exception as e:                                # never stop PREPFIX opening
            if "invalid command name" in str(e) and tries > 1:  # a window it touched had just closed (e.g. the
                self.root.after(2000, lambda: self._safe(fn, tries - 1))   # sign-in box): simply try again, quietly
                return
            if "invalid command name" not in str(e):
                self.run.log(f"(Could not show the last upload: {e})")

    def load_last_upload(self):
        """On opening PREPFIX: the last upload of the school is loaded, so it can be seen (and republished) at once."""
        if self.data is not None:
            return
        s = self.current_school()
        if not s:
            return
        e = self.pub.last_upload(s["code"])
        if e and self.open_recorded(e, quiet=True):
            self.run.log(f"📂 Last upload loaded: “{e['name']}” ({when(e['when'])}). Preview it, or see every upload on "
                         "the Publish tab (All uploads).")

    def delete_timetable(self, sch=None, tid=None):
        """Remove published timetables from the website (teachers' phones): the ticked ones, or the one named. The others stay."""
        sch = sch or self.current_school()
        if not sch:
            messagebox.showinfo("Take off phones", "Choose the school first.")
            return
        L = self.ticked("Take off phones") if tid is None else [x for x in self.pub.timetables(sch["code"]) if x["id"] == tid]
        if not L:
            return
        t, one = L[0], len(L) == 1
        them = "It is" if one else "They are"
        if not self.pub.ready:
            messagebox.showinfo("Setup", "Do the one-time Setup first.")
            return
        if not messagebox.askyesno(
                "Take off phones?",
                (f"TAKE OFF PHONES “{t['name']}” of {sch['name']}?\n(last published {when(t.get('updated', ''))})" if one else
                 f"TAKE OFF PHONES these {len(L)} timetables of {sch['name']}?\n\n{self.tt_lines(L)}") + "\n\n"
                f"{them} taken off the website and teachers' phones (teachers see the school's other timetables, if any; with "
                f"none, the app says no timetable is published now).\n\n{'It stays' if one else 'They stay'} in “All uploads”, so you can "
                f"put {'it' if one else 'them'} back any time.\n\nTake {'it' if one else 'them'} off phones?", icon="warning", default="no"):
            return
        if not self.need_pw("Take a timetable off teachers' phones."):
            return

        def go():
            self.pub.delete_timetable(sch["code"], [x["id"] for x in L], progress=self.run.progress)
            what = f"“{t['name']}”" if one else f"{len(L)} timetables"
            self.run.log(f"⛔ {', '.join(x['name'] for x in L)}: taken off phones for {sch['name']} (kept in “All uploads”).")
            self.run.ui(lambda: (self.school_changed(), self.fill_schools_local() if hasattr(self, "sch_tree") else None,
                                 messagebox.showinfo("Taken off phones", f"{what} {'is' if one else 'are'} no longer on teachers' phones.\n\n"
                                                     f"To bring {'it' if one else 'one'} back: click it in “All uploads”, then “Put on phones”.")))
        self.run.run(go)

    def delete_timetable_picker(self):
        if not self.need_pw("Delete a timetable."):
            return
        """Schools tab: choose one of the selected school's published timetables to delete."""
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("Delete a timetable", "First click the school in the list above.")
            return
        tts = sorted(self.pub.timetables(code), key=lambda t: t.get("updated", ""), reverse=True)
        if not tts:
            messagebox.showinfo("Delete a timetable", f"{sch['name']} has no published timetable.")
            return
        w = tk.Toplevel(self.root)
        w.title(f"Delete a timetable — {sch['name']}")
        w.configure(bg=U.CREAM)
        w.transient(self.root)
        f = ttk.Frame(w, style="Card.TFrame", padding=14)
        f.pack(fill="both", expand=True, padx=10, pady=10)
        U.title_label(f, text=f"Published timetables of {sch['name']}", style="H.TLabel").pack(anchor="w")
        lb = tk.Listbox(f, height=min(10, len(tts)), width=60, font=("Segoe UI", 11), exportselection=False)
        for t in tts:
            lb.insert("end", f"{t['name']}   —   {when(t.get('updated', ''))}")
        lb.pack(fill="both", expand=True, pady=6)
        lb.selection_set(0)
        bb = ttk.Frame(f, style="Card.TFrame")
        bb.pack(fill="x")

        def do():
            i = lb.curselection()
            if i:
                w.destroy()
                self.delete_timetable(sch, tts[i[0]]["id"])
        ttk.Button(bb, text="🗑  Delete", style="Accent.TButton", command=do).pack(side="right")
        ttk.Button(bb, text="Cancel", command=w.destroy).pack(side="right", padx=6)

    def tt_changed(self, typed=False):
        if typed:
            self.warn_replace()
        s = self.current_school()
        name = core.tt_name(self.tt_var.get())
        labels = [self.tt_state] + ([self.tt_state2] if hasattr(self, "tt_state2") else [])
        if not s or len(name) < 2:
            for lb in labels:
                lb.configure(text="")
            return
        old = self.pub.existing_timetable(s["code"], name)
        for lb in labels:
            if old:
                lb.configure(text=f"⟳ REPLACES the one from {when(old.get('updated', ''))}", style="Bad.TLabel")
            else:
                lb.configure(text="＋ NEW timetable (added)", style="Ok.TLabel")

    def new_school(self, name=None):
        if not self.pub.can_register():
            messagebox.showinfo("Registered", "This copy is already registered to its school. A school registers "
                                              "only once.")
            return
        name = name or simpledialog.askstring("Register a school", "School name (as teachers know it):", parent=self.root)
        name = core.clean_name(name or "")
        if not name:
            return
        if not messagebox.askyesno(
                "Register a school",
                f"Register “{name.upper()}”?\n\n• no timetable is needed now\n• its own PREPFIX copy is made in "
                "FOR_SCHOOLS at once\n• it starts as PC only (you allow the mobile app later)\n• it gets its own link "
                "for teachers"
                + ("\n• this copy can never register another school" if self.pub.is_school else "")
                + "\n\nCheck the spelling (you can still rename it later)."):
            return
        trial = 0
        if not self.pub.is_school:
            ans = messagebox.askyesnocancel(
                "Paid or free trial?", f"{name.upper()}\n\nIs this a FREE TRIAL?\n\n"
                "YES  = free trial: you choose the number of days; the app says TRIAL and it ends by itself.\n"
                "NO   = paid: one year from today.", icon="question", default="no")
            if ans is None:
                return
            if ans:
                trial = simpledialog.askinteger("Free trial", f"{name.upper()}\n\nHow many days may the school try PREPFIX "
                                                "for free?", initialvalue=14, minvalue=1, maxvalue=60, parent=self.root)
                if not trial:
                    return

        def go():
            s = self.pub.register_school(name)
            if trial:
                self.pub.start_trial(s["code"], trial)
                s = self.pub.school(s["code"]) or s
            self.run.ui(lambda: (self.reload_schools(select=s["name"]), self.fill_schools_local(), self._select_school_row(s["code"]),
                                 self.apply_edition(),
                                 messagebox.showinfo("Registered", f"{s['name']} is registered.\n\n{self._sub_line(s)}\n\nIts own PREPFIX copy:\n"
                                                     f"{self.pub.copy_path(s)}" if self.pub.has_copy(s) else
                                                     f"{s['name']} is registered.\n\n{self._sub_line(s)}")))
        self.run.run(go)

    def _select_school_row(self, code):
        """The school just registered / changed is the one highlighted, so the next button acts on IT."""
        try:
            if self.sch_tree.exists(code):
                self.sch_tree.selection_set(code)
                self.sch_tree.focus(code)
                self.sch_tree.see(code)
        except Exception:
            pass

    @staticmethod
    def _sub_line(s):
        u = core.sub_until(s)
        dl = core.days_left(u)
        if dl is None:
            return ""
        last = core.nice_day(u)
        return (f"FREE TRIAL until {last} — {dl + 1} day{'s' if dl + 1 != 1 else ''} left (today included)." if s.get("trial") else
                f"Paid until {last} — {dl} day{'s' if dl != 1 else ''} left.")

    def open_link(self, extra):
        if self.link_var.get().startswith("http"):
            webbrowser.open(self.link_var.get() + extra)

    def copy_link(self):
        if self.link_var.get().startswith("http"):
            self.root.clipboard_clear()
            self.root.clipboard_append(self.link_var.get())
            self.run.log("Copied: " + self.link_var.get())

    def set_summary(self, text):
        self.summary.configure(state="normal")
        self.summary.delete("1.0", "end")
        self.summary.insert("1.0", U.hide_private(text))
        self.summary.configure(state="disabled")

    # ------------------------------------------------------------------ actions
    def do_setup(self):
        if not self.setup_guard("Connect the website / give a new website key."):
            return
        token = self.token_var.get()

        def go():
            url = self.pub.setup(token)

            def done():
                self.token_var.set("")
                self.refresh_header()
                self.reload_schools()
                self.fill_schools_local()
                self._protect_setup_now()
                if not self.pub.s.get("save_folder"):
                    messagebox.showinfo("Your saved folder", "Now choose where to keep your saved folder (e.g. "
                                        "Documents). It will hold everything, so next time setting up is just importing.")
                    self.choose_save_folder(ask=False)          # part of the set-up just allowed
                messagebox.showinfo("Setup complete", f"Your timetable website is:\n\n{url}\n\nIt can take up to "
                                                      "10 minutes to switch on the very first time.")
                self.nb.select(self.tab_imp)
            self.run.ui(done)
        self.run.run(go)

    def key_to_sheet(self):
        if not self.setup_guard("Keep the website key only in your Google Sheet."):
            return
        if not messagebox.askyesno("Website key", "Keep your website key ONLY in your Google Sheet?\n\nPREPFIX first checks "
                                   "that the Sheet can publish for you. Only then is the key removed from this laptop."):
            return

        def go():
            msg = self.pub.move_key_to_sheet()

            def done():
                messagebox.showinfo("Website key", msg + "\n\nThe Setup tab shows the new place next time PREPFIX opens.")
                self.refresh_header()
            self.run.ui(done)
        self.run.run(go)

    def match_school(self, data):
        """The registered school whose name matches the FET institution name, if any."""
        best = None
        for sch in self.pub.schools():
            lock = core.suggest_lock_words(sch["name"])
            if all(fet_reader.institution_matches(v, lock) for v in data["institutions"].values()):
                score = len(lock.split())
                if not best or score > best[0]:
                    best = (score, sch)
        return best[1] if best else None

    def import_timetable(self):
        """ONE button for every kind of timetable: it looks at what was chosen and reads it the right way.
        It asks: a FET folder, or files (aSc PDFs, or PDF / Excel / Word)."""
        if self.batch_window_busy():
            return
        win = tk.Toplevel(self.root)
        win.title("Import timetable")
        win.configure(bg=U.CREAM)
        win.transient(self.root)
        win.resizable(False, False)
        box = ttk.Frame(win, style="Card.TFrame", padding=18)
        box.pack(fill="both", expand=True)
        U.title_label(box, text="What are you importing?", style="H.TLabel").pack(anchor="w", pady=(0, 10))
        pick = {"v": None}

        def choose(v):
            pick["v"] = v
            win.destroy()
        ttk.Button(box, text="📁   A FET folder", style="Gold.TButton", width=40,
                   command=lambda: choose("folder")).pack(fill="x", ipady=6)
        ttk.Label(box, text="The folder FET made (or a folder holding the timetable files)",
                  style="CardMuted.TLabel").pack(anchor="w", pady=(2, 12))
        ttk.Button(box, text="📄   aSc PDF  ·  PDF  ·  Excel  ·  Word", style="Gold.TButton", width=40,
                   command=lambda: choose("files")).pack(fill="x", ipady=6)
        ttk.Label(box, text="One file or several together (class, teachers, master)",
                  style="CardMuted.TLabel").pack(anchor="w", pady=(2, 12))
        ttk.Button(box, text="🗂   Several timetables  ·  one folder each", style="Gold.TButton", width=40,
                   command=lambda: choose("many")).pack(fill="x", ipady=6)
        ttk.Label(box, text="A folder holding folders such as Normal Timetables, Saturday Sessions, Remedial Sessions:\n"
                            "each folder is one timetable (FET folder, or PDF / Excel / Word files) and its name\n"
                            "becomes the timetable's name.", style="CardMuted.TLabel", justify="left").pack(anchor="w", pady=(2, 12))
        ttk.Button(box, text="Cancel", command=win.destroy).pack(anchor="e")
        win.bind("<Escape>", lambda e: win.destroy())
        win.update_idletasks()
        x = self.root.winfo_rootx() + (self.root.winfo_width() - win.winfo_width()) // 2
        y = self.root.winfo_rooty() + (self.root.winfo_height() - win.winfo_height()) // 3
        win.geometry(f"+{max(x, 0)}+{max(y, 0)}")
        win.grab_set()
        self.root.wait_window(win)
        if pick["v"] in ("folder", "files", "many"):
            self.batch, self._batch_name = [], None          # a new import: any earlier "several timetables" list is over
        if pick["v"] == "many":
            d = filedialog.askdirectory(title="Choose the folder that holds the timetable folders "
                                              "(e.g. Normal Timetables, Saturday Sessions …)")
            if d:
                self.batch_start(Path(d))
            return
        if pick["v"] == "folder":
            d = filedialog.askdirectory(title="Choose the FET timetables folder")
            if not d:
                return
            folder = Path(d)
            if not self._fet_here(folder) and len(self._batch_items(folder)) >= 2:
                return self.batch_start(folder)          # a folder of timetable folders: several timetables
            if any(n.lower().endswith(("_days_vertical.html", "_days_vertical.htm"))
                   for n in (q.name for q in folder.rglob("*.htm*"))):
                return self.add_folder(d)
            got = sorted(q for q in folder.iterdir() if q.is_file() and q.suffix.lower() in
                         (".pdf", ".xlsx", ".xlsm", ".xls", ".docx", ".doc") and not self.is_names_list(q))
            if not got:
                messagebox.showinfo("Import timetable", "This folder is not a FET folder and has no timetable files in "
                                    "it.\n\nChoose the folder FET made (it holds files ending in _days_vertical.html).")
                return
            return self._import_files(got)
        if pick["v"] == "files":
            return self._import_files()

    # ---- SEVERAL TIMETABLES AT ONCE: one folder each; the folder's name is the timetable's name ----------------------
    _TT_EXT = (".pdf", ".xlsx", ".xlsm", ".xls", ".docx", ".doc")
    _LIST_RX = re.compile(r"(?i)(teach|staff|tutor|mwalimu|walimu).*(list|names?|codes?)|(list|names?|codes?).*(teach|staff)|"
                          r"^\s*(names?|codes?(\s*(and|&)\s*names?)?|list)\s*$")

    @classmethod
    def is_names_list(cls, p: Path) -> bool:
        """A teachers' names list put with the timetable, e.g. "Teachers list.xlsx", "Teacher names.docx", "Names.csv"."""
        return p.suffix.lower() in (".xlsx", ".xlsm", ".xls", ".docx", ".doc", ".csv", ".txt", ".pdf") and \
            bool(cls._LIST_RX.search(p.stem))

    @staticmethod
    def _fet_here(folder: Path) -> bool:
        """A FET export directly in this folder (not only in folders inside it)."""
        try:
            return any(q.is_file() and q.name.lower().endswith(("_days_vertical.html", "_days_vertical.htm"))
                       for q in folder.iterdir())
        except OSError:
            return False

    def _batch_items(self, parent: Path) -> list:
        """[(name, path, 'fet' | [files])]: every folder inside 'parent' that holds one timetable."""
        out = []
        try:
            subs = sorted((q for q in parent.iterdir() if q.is_dir() and not q.name.startswith(".")),
                          key=lambda q: q.name.lower())
        except OSError:
            return out
        for q in subs:
            fet = any(n.name.lower().endswith(("_days_vertical.html", "_days_vertical.htm")) for n in q.rglob("*.htm*"))
            if fet:
                out.append((q.name, q, "fet"))
                continue
            files = sorted(f for f in q.iterdir() if f.is_file() and f.suffix.lower() in self._TT_EXT
                           and not self.is_names_list(f))
            if files:
                out.append((q.name, q, files))
        return out

    def batch_start(self, parent: Path):
        items = self._batch_items(parent)
        if not items:
            messagebox.showinfo("Several timetables", "No timetable folders were found in this folder.\n\nPut each "
                                "timetable in its own folder, named as the timetable should be called (e.g. Normal "
                                "Timetables, Saturday Sessions, Remedial Sessions), then choose the folder holding them.")
            return
        lines = "\n".join(f"   {k + 1}.  {core.tt_name(n)}   ({'FET folder' if kind == 'fet' else f'{len(kind)} file(s)'})"
                          for k, (n, _, kind) in enumerate(items))
        ans = messagebox.askyesnocancel(
            "Several timetables", f"{len(items)} timetable(s) found - each folder's name becomes the timetable's name:\n\n"
            f"{lines}\n\nYES  =  publish them ALL by themselves, one after another (no preview, no questions). "
            f"You can leave the computer and come back to find them done.\n\nNO  =  one at a time: you look at each "
            f"one (👁 Preview) and Publish it, then the next one opens.\n\nCancel  =  do nothing.")
        if ans is None:
            return
        if not self.teachers_first():
            return
        self.batch = list(items)
        self.batch_total = len(items)
        self.batch_auto = bool(ans)
        self.batch_rows = [{"item": it, "name": core.tt_name(it[0]), "st": "wait", "why": "", "fix": ""} for it in items]
        if self.batch_auto:
            return self.batch_go(self.batch_rows)
        self.batch_next()

    # ---- the window of "publish them all": every timetable with what happened to it, Pause, Cancel, Publish those left
    _B_ICON = {"wait": "○", "read": "📖", "send": "📤", "ok": "✔", "bad": "✖", "stop": "■"}
    _B_TEXT = {"wait": "waiting", "read": "reading the files…", "send": "publishing…", "ok": "published", "bad": "NOT PUBLISHED",
               "stop": "not published (you cancelled)"}

    def batch_go(self, rows):
        """Publish these rows of the list by themselves, one after another."""
        for w in rows:
            w.update(st="wait", why="", fix="")
        self.batch = [w["item"] for w in rows]
        self.batch_total, self.batch_auto = len(rows), True
        self.batch_paused = self.batch_stop = False
        self.pub.stop_wait = False
        self._b_say = []
        U.QUIET = self._b_say.append
        self.run.log(f"🗂 Publishing {len(rows)} timetables by themselves - you can leave the computer.")
        self._bw_open()
        self.batch_next()

    @staticmethod
    def batch_why(msg):
        """(why it was not published, what to do) in plain words."""
        m = str(msg or "").strip().lstrip("✖⚠ ").strip()
        m = m.replace(" Register it, or correct the name in the file, to publish.", "")
        low = m.lower()
        again = "press “Publish those left”."
        if any(x in low for x in ("winerror 5", "winerror 32", "access is denied", "permission denied", "being used by another")):
            return ("Windows did not let PREPFIX save on this computer.",
                    "Close any other PREPFIX window of this school, then " + again)
        if "no space left" in low or "winerror 112" in low:
            return "This computer's disk is full.", "Make some space, then " + again
        if any(x in low for x in ("internet", "connection", "timed out", "timeout", "max retries", "getaddrinfo")):
            return "The internet dropped.", "Check the internet, then " + again
        if low.startswith("its copy could not be opened"):
            return "The kept copy of this one could not be opened.", "Check the internet, then " + again + " If it still fails, import the timetable's file again."
        if not m:
            return "PREPFIX could not read a timetable in this folder.", "Import it alone with 📥 Import timetable to see it."
        why = re.sub(r"\s+", " ", m)
        if len(why) > 420:
            why = why[:417].rsplit(" ", 1)[0] + " …"
        if low.startswith("the file could not be read") or "scan" in low or "photo" in low:
            return why, "Use the Word or Excel file, or a PDF saved from it, then " + again
        if "folder is not a fet" in low or "_days_vertical" in low:
            return why, "Export it from FET again into this folder, then " + again
        if "not registered" in low or "registered school" in low or "school" in low and ("name" in low or "shows" in low or "says" in low):
            return why, "Write the school's name in the file exactly as it is registered, then " + again
        return why, "Correct it, then " + again

    def _brow(self):
        it = getattr(self, "_batch_item", None)
        return next((w for w in getattr(self, "batch_rows", []) if w["item"] is it), None)

    def batch_mark(self, st, msg=""):
        w = self._brow()
        if w:
            w["st"] = st
            w["why"], w["fix"] = self.batch_why(msg) if st == "bad" else ("", "")
            if st == "bad":
                self.run.log(f"⚠ {w['name']}: not published. {w['why']} {w['fix']}")
        self._bw_draw()

    def batch_window_busy(self) -> bool:
        """The list is still being published (or paused): its window comes to the front, nothing else is started."""
        if not getattr(self, "batch_auto", False):
            return False
        w = getattr(self, "_bw", None)
        if w is not None and w.winfo_exists():
            w.deiconify()
            w.lift()
        self._bw_head.configure(text="These are still being published. Press Cancel here first, or wait.")
        return True

    def _bw_open(self):
        w = getattr(self, "_bw", None)
        if w is None or not w.winfo_exists():
            w = self._bw = tk.Toplevel(self.root)
            w.title("PREPFIX — publishing several timetables")
            w.configure(bg=U.CREAM)
            w.transient(self.root)
            w.geometry(f"760x540+{max(self.root.winfo_rootx() + (self.root.winfo_width() - 760) // 2, 0)}"
                       f"+{max(self.root.winfo_rooty() + (self.root.winfo_height() - 540) // 3, 0)}")
            w.minsize(620, 380)
            self._bw_head = tk.Label(w, bg=U.CREAM, fg=U.NAVY, font=("Segoe UI Semibold", 14), anchor="w", justify="left", wraplength=720)
            self._bw_head.pack(fill="x", padx=16, pady=(14, 2))
            self._bw_sub = tk.Label(w, bg=U.CREAM, fg="#4A5A73", font=("Segoe UI", 10), anchor="w", justify="left", wraplength=720)
            self._bw_sub.pack(fill="x", padx=16, pady=(0, 8))
            bar = tk.Frame(w, bg=U.CREAM)
            bar.pack(side="bottom", fill="x", padx=16, pady=12)
            self._bw_b = {
                "pause": ttk.Button(bar, text="⏸  Pause", command=self.batch_pause),
                "stop": ttk.Button(bar, text="✖  Cancel", command=self.batch_cancel),
                "again": ttk.Button(bar, text="↻  Publish those left", style="Accent.TButton", command=self.batch_again),
                "copy": ttk.Button(bar, text="📋  Copy the list", command=self.batch_copy),
                "close": ttk.Button(bar, text="Close", command=self._bw_close)}
            box = tk.Frame(w, bg="white", highlightthickness=1, highlightbackground="#C3CCDD")
            box.pack(fill="both", expand=True, padx=16)
            sb = ttk.Scrollbar(box)
            sb.pack(side="right", fill="y")
            t = self._bw_txt = tk.Text(box, wrap="word", font=("Segoe UI", 11), bg="white", relief="flat", padx=12, pady=8,
                                       yscrollcommand=sb.set, cursor="arrow", height=10)
            t.pack(fill="both", expand=True)
            sb.config(command=t.yview)
            t.tag_configure("wait", foreground="#6B778C", spacing1=5)
            t.tag_configure("now", foreground="#0B4FA8", font=("Segoe UI Semibold", 11), spacing1=5)
            t.tag_configure("ok", foreground=U.GREEN, spacing1=5)
            t.tag_configure("bad", foreground=U.RED, font=("Segoe UI Semibold", 11), spacing1=5)
            t.tag_configure("why", foreground="#33435C", lmargin1=40, lmargin2=40)
            t.tag_configure("fix", foreground="#0B4FA8", lmargin1=40, lmargin2=40, spacing3=4)
            w.protocol("WM_DELETE_WINDOW", self._bw_close)
        w.deiconify()
        w.lift()
        self._bw_draw()

    def _bw_draw(self):
        w = getattr(self, "_bw", None)
        if w is None or not w.winfo_exists():
            return
        R, run = self.batch_rows, bool(getattr(self, "batch_auto", False))
        n = {k: sum(1 for x in R if x["st"] == k) for k in self._B_ICON}
        ok, left = n["ok"], len(R) - n["ok"]
        busy = n["read"] + n["send"]
        if not run:
            head = f"✔  All {len(R)} timetables are published" if not left else f"{ok} of {len(R)} published  ·  {left} not published"
            sub = "" if not left else "The reason is under each one. “Publish those left” sends only the ones without ✔."
        elif self.batch_stop:
            head, sub = "Stopping…", "The timetable being sent now is finished first, so that none is left half-sent."
        elif self.batch_paused:
            head = f"⏸  Paused  ·  {ok} of {len(R)} published" if not busy else "Pausing…"
            sub = "Press Continue to go on, or Cancel to stop." if not busy else "It pauses when the present timetable is finished."
        else:
            head = f"Publishing…  {ok} of {len(R)} published" + (f"  ·  {n['bad']} not published" if n["bad"] else "")
            sub = "You can leave the computer. A problem with one never stops the others."
        self._bw_head.configure(text=head, fg=U.NAVY if run else U.GREEN if not left else U.RED)
        self._bw_sub.configure(text=sub)
        t = self._bw_txt
        top = t.yview()[0]
        t.configure(state="normal")
        t.delete("1.0", "end")
        at = None
        for k, x in enumerate(R, 1):
            tag = {"read": "now", "send": "now", "stop": "wait"}.get(x["st"], x["st"])
            if tag == "now":
                at = t.index("end-1c")
            t.insert("end", f"{self._B_ICON[x['st']]}  {k}.  {x['name']}  —  {self._B_TEXT[x['st']]}\n", tag)
            if x["why"]:
                t.insert("end", f"Why: {x['why']}\n", "why")
                t.insert("end", f"What to do: {x['fix']}\n", "fix")
        t.configure(state="disabled")
        t.yview_moveto(top)
        if at:
            t.see(at)
        B = self._bw_b
        for b in B.values():
            b.pack_forget()
        if run:
            B["pause"].configure(text="▶  Continue" if self.batch_paused else "⏸  Pause", state="disabled" if self.batch_stop else "normal")
            B["stop"].configure(state="disabled" if self.batch_stop else "normal")
            B["pause"].pack(side="left")
            B["stop"].pack(side="left", padx=8)
        else:
            if left:
                B["again"].configure(text=f"↻  Publish those left ({left})")
                B["again"].pack(side="left")
                B["copy"].pack(side="left", padx=8)
            B["close"].pack(side="right")

    def _bw_close(self):
        if getattr(self, "batch_auto", False):           # still publishing: the window stays (Pause and Cancel are in it)
            self._bw_sub.configure(text="Still publishing. Press Cancel to stop, then close this window.")
            return
        self._bw.destroy()

    def batch_pause(self):
        self.batch_paused = not self.batch_paused
        self.run.log("⏸ Paused." if self.batch_paused else "▶ Going on.")
        U.QUIET = self._b_say.append
        self._bw_draw()
        if not self.batch_paused and not any(x["st"] in ("read", "send") for x in self.batch_rows):
            self.batch_next()

    def batch_cancel(self):
        self.batch_stop = True
        self.pub.stop_wait = True                        # already sent and only waiting for the website: no need to wait
        self.run.log("✖ Cancel pressed: stopping.")
        self._bw_draw()
        if not any(x["st"] in ("read", "send") for x in self.batch_rows):
            self.batch_finish()

    def batch_again(self):
        if getattr(self.run, "busy", False):
            return self.root.after(300, self.batch_again)
        self.batch_go([x for x in self.batch_rows if x["st"] != "ok"])

    def batch_copy(self):
        sch = self.current_school() or {}
        L = [f"PREPFIX - {sch.get('name', '')} - {datetime.now():%d %b %Y, %H:%M}"]
        for k, x in enumerate(self.batch_rows, 1):
            L.append(f"{k}. {x['name']} - {self._B_TEXT[x['st']]}" + (f"\n   Why: {x['why']}\n   What to do: {x['fix']}" if x["why"] else ""))
        self.root.clipboard_clear()
        self.root.clipboard_append("\n".join(L))
        self._bw_sub.configure(text="✔ Copied. Paste it on WhatsApp or in a message.")

    def batch_finish(self):
        for x in self.batch_rows:
            if x["st"] in ("wait", "read", "send"):
                x["st"] = "stop"
        self.batch, self._batch_name, self._batch_item = [], None, None
        self.batch_total, self.batch_auto = 0, False
        self.batch_paused = self.batch_stop = False
        self.pub.stop_wait = False
        U.QUIET = None
        ok = [x["name"] for x in self.batch_rows if x["st"] == "ok"]
        no = [x["name"] for x in self.batch_rows if x["st"] != "ok"]
        self.run.log(f"✅ DONE: {len(ok)} of {len(self.batch_rows)} published" + (f".  ⚠ Not published ({len(no)}): " + ", ".join(no) if no else "."))
        self._bw_open()

    def batch_next(self):
        q = getattr(self, "batch", None) or []
        auto = getattr(self, "batch_auto", False)
        if auto and self.batch_stop:
            return self.batch_finish()
        if auto and self.batch_paused:                   # Continue starts it again (boxes are shown as usual meanwhile)
            U.QUIET = None
            return self._bw_draw()
        if not q:
            return
        if getattr(self.run, "busy", False):            # still finishing something: start as soon as it is done
            self.root.after(200, self.batch_next)
            return
        self._batch_item = q.pop(0)
        name, path, kind = self._batch_item
        k = getattr(self, "batch_total", 1) - len(q)
        self._batch_name = name
        if kind == "again":                              # an upload from "All uploads": nothing to read, straight to the phones
            self.run.log(f"🗂 Timetable {k} of {self.batch_total}: {core.tt_name(name)}")
            return self._batch_republish(path)
        self.run.log(f"🗂 Timetable {k} of {self.batch_total}: {core.tt_name(name)}  ({path})")
        if q and q[0][2] == "fet":                       # read the NEXT one quietly now, so it opens at once later
            self._start_prefetch(q[0][1])
        self._batch_cur = core.tt_name(name)
        if getattr(self, "batch_auto", False):
            self.data = None
            del self._b_say[:]
            self.check_lbl.configure(text="", style="Card.TLabel")
            self.batch_mark("read")
            self.root.after(800, lambda: self._batch_watch(self._batch_cur, 0))
        if kind == "fet":
            return self.add_folder(str(path))
        return self._route_files(list(kind))

    def _batch_watch(self, name, waited):
        """Publishing by themselves: when the timetable has been read, publish it; if it could not be read, go on."""
        if not getattr(self, "batch_auto", False) or getattr(self, "_batch_cur", None) != name:
            return
        if getattr(self.run, "busy", False):
            return self.root.after(400, lambda: self._batch_watch(name, waited))
        if self.batch_stop:                              # Cancel while it was being read: nothing was sent
            return self.batch_finish()
        if self.data is not None and not getattr(self, "_batch_name", None) and core.tt_name(self.tt_var.get()) == name:
            self.batch_mark("send")
            return self.publish(auto=True)
        said = str(self.check_lbl.cget("text"))
        if not said.startswith(("✖", "⚠")):
            said = (self._b_say or [""])[-1]
        if waited < (3 if said else 15):                 # reading finished a moment ago: give the window time to settle
            return self.root.after(400, lambda: self._batch_watch(name, waited + 1))
        self._batch_name = None
        self.batch_mark("bad", said)
        self.batch_after_publish()

    def _start_prefetch(self, path):
        """Read a FET folder in the background (several timetables): ready when its turn comes."""
        import threading
        key = str(Path(path).resolve())
        box = {"done": threading.Event(), "data": None}
        self._prefetch = {key: box}

        def work():
            try:
                box["data"] = fet_reader.scan_fet(Path(path), log=lambda m: None)
            except Exception:
                box["data"] = None
            box["done"].set()
        threading.Thread(target=work, daemon=True).start()

    def _take_prefetch(self, path):
        box = (getattr(self, "_prefetch", None) or {}).pop(str(Path(path).resolve()), None)
        if not box:
            return None
        box["done"].wait(600)                            # still reading: wait for it (faster than starting again)
        return box["data"]

    def batch_active(self) -> bool:
        return bool(getattr(self, "batch_total", 0))

    def batch_after_publish(self):
        """After a timetable of the list is published: the next one opens straight away (no questions)."""
        q = getattr(self, "batch", None) or []
        if not q:
            if getattr(self, "batch_auto", False):
                return self.batch_finish()
            if getattr(self, "batch_total", 0) > 1:
                self.run.log(f"✅ All {self.batch_total} timetables of the list are done.")
                self._notice("✅  All done", f"All {self.batch_total} timetables of the list are published.", 4000, ok=True)
            self.batch_total, self.batch_auto = 0, False
            return
        k = self.batch_total - len(q) + 1
        if not getattr(self, "batch_auto", False):       # (by themselves: the list window shows it)
            self._notice("✅  Published", f"Next: {core.tt_name(q[0][0])}  ({k} of {self.batch_total}) - opening now…", 2500, ok=True)

        def when_free():                                 # the publishing job must finish first, then the next one starts
            if getattr(self.run, "busy", False):
                self.root.after(200, when_free)
            else:
                self.batch_next()
        self.root.after(200, when_free)

    def _import_files(self, paths=None):
        if paths:
            return self._route_files([Path(p) for p in paths])
        fs = filedialog.askopenfilenames(
            title="Choose the timetable file(s): aSc PDF, PDF, Excel or Word",
            filetypes=[("Timetables (aSc PDF, PDF, Excel, Word)", "*.pdf *.xlsx *.xlsm *.xls *.docx *.doc"),
                       ("PDF", "*.pdf"),
                       ("Excel", "*.xlsx *.xlsm *.xls"), ("Word", "*.docx *.doc")])
        if not fs:
            return
        return self._route_files([Path(f) for f in fs])

    def _route_files(self, paths):
        fet = [p for p in paths if p.suffix.lower() in (".html", ".htm", ".fet")]
        if fet:
            if len(fet) != len(paths):
                messagebox.showinfo("Import timetable", "Choose either a file in a FET folder, or the PDF / Excel / "
                                                        "Word files - not both at once.")
                return
            self.run.log(f"FET folder: {fet[0].parent}")
            return self.add_folder(str(fet[0].parent))
        pdfs = [p for p in paths if p.suffix.lower() == ".pdf"]
        if pdfs and len(pdfs) == len(paths):
            by = [asc_pdf.printed_by(p) for p in pdfs]
            if "fet" in by:
                messagebox.showinfo("Import timetable", "This PDF was printed from FET. PREPFIX reads FET timetables "
                                    "from the FET folder itself: press 📥 Import timetable again and choose "
                                    "“📁 A FET folder”.")
                return
            asc = [b == "asc" for b in by]
            if all(asc):
                self.run.log("aSc Timetables PDF(s).")
                return self.import_sheet(paths)
            if any(asc):
                messagebox.showinfo("Import timetable", "Some of these PDFs were printed from aSc and some were not:\n\n"
                                    + "\n".join(("aSc:   " if a else "other: ") + p.name for p, a in zip(pdfs, asc))
                                    + "\n\nImport the aSc PDFs on their own, and the others on their own.")
                return
        return self.import_any(paths)

    def school_in_file(self, found, others=(), kind="timetable"):
        """The registered school whose name is the one written INSIDE the file(s) - exactly (spaces, dots and SCH.
        aside), never a near name.  others: more names from the files; they must all be the same school.
        Shows why on the screen and returns None when it is not so."""
        def bad(msg, summary=None):
            self.check_lbl.configure(text=msg, style="Bad.TLabel")
            if summary:
                self.set_summary(summary)
            return None
        found = core.clean_name(found or "").upper()
        if found and not core.school_named(found, self.pub.schools()):
            found = core.clean_name(re.split(r"[,|;]|\s[-\u2013\u2014]\s", found)[0]) or found   # "X SCHOOL, P.O BOX 1"
        schools = self.pub.schools()
        test = None if self.pub.is_school else next(
            (x for x in schools if core.school_words(x["name"]) == ["TEST", "SCHOOL"]), None)
        bs = self.pub.bound_school if self.pub.is_school else None
        if bs and (core.school_words(bs.get("name", "")) == ["TEST", "SCHOOL"] or
                   str(bs.get("code", "")).lower().startswith("test")):     # TEST SCHOOL's own copy: any timetable goes in
            self.run.log("🧪 TEST SCHOOL copy: the timetable is imported whatever name is in the file"
                         + (f" (the file shows {found})." if found else " (no school's name in it)."))
            return bs

        def try_test(why):
            """Cyrus Ireri only: any file whose school is not registered (or names no school) can be tried under
            TEST SCHOOL - to troubleshoot a file before the school is registered. Never a registered school's file."""
            if not test:
                return False
            if not messagebox.askyesno("Try it under TEST SCHOOL?", why + "\n\nTry this timetable under TEST SCHOOL "
                                       "to check how PREPFIX reads it?\n(Only TEST SCHOOL's timetables change. "
                                       "Choose No to stop.)"):
                return False
            self.run.log(f"🧪 Trying under TEST SCHOOL" + (f" - the file shows {found}." if found else
                                                           " - the file shows no school's name."))
            return True
        cur = self.current_school()
        if test and cur and cur["code"] == test["code"]:          # TEST SCHOOL chosen at the top: anything goes in
            self.run.log("🧪 TEST SCHOOL is chosen at the top: the timetable is imported into TEST SCHOOL whatever "
                         "name is in the file" + (f" (the file shows {found})." if found else " (no school's name in it)."))
            return test
        if not found:
            if try_test(f"The school's name is not written inside this {kind}."):
                return test
            return bad(f"✖  The school's name is not written inside this {kind}. It must be there, exactly as the "
                       "school is registered (e.g. MAKINI SEN. SCHOOL). The file's own name does not count.")
        sch = core.school_named(found, schools)
        if sch:
            odd = [x for x in others if x and not core.name_in_file(x, sch["name"]) and
                   core.school_words(x)[:len(core.school_words(sch["name"]))] != core.school_words(sch["name"])]
            if odd:
                return bad(f"✖  The files do not all show the same school: {sch['name']} and "
                           f"{core.clean_name(odd[0]).upper()}. Every file must show the registered name.",
                           "School in the files:  " + found + "  ·  " + core.clean_name(odd[0]).upper())
        if self.pub.is_school and self.pub.bound_school:
            if not sch or sch["code"] != self.pub.bound_school["code"]:
                return bad(f"✖  This timetable shows {found}, not {self.pub.bound_school['name']}. This copy publishes "
                           "only its own school's timetables, and the name inside the files must be exactly its "
                           "registered name. Correct the name in the file and import again.",
                           "School in the file:  " + found)
            return sch
        if sch:
            return sch
        near = core.near_school(found, schools)
        hint = (f"\n\nA registered school has a similar name: {near['name']}. The names must be exactly the same - "
                "correct the name in the file (or use ✏ Edit name on the Schools tab) and import again.") if near else ""
        if test:
            ans = messagebox.askyesnocancel(
                "School not registered",
                f"The name inside the file is:\n\n{found}\n\nNo registered school has exactly this name." + hint +
                "\n\nYes  =  try it under TEST SCHOOL (to check how PREPFIX reads it)\n"
                "No  =  register it as a NEW school, with exactly this name\nCancel  =  stop")
            if ans is None:
                return bad(f"⚠  {found} is not registered. Register it, or correct the name in the file, to publish.",
                           "School in the file:  " + found)
            if ans:
                self.run.log(f"🧪 Trying under TEST SCHOOL - the file shows {found}.")
                return test
        if not self.pub.can_register():
            return bad(f"⚠  {found} is not a registered school. The name inside the files must be exactly the "
                       "registered name." + hint.replace("\n\n", "  "), "School in the file:  " + found)
        if not test and not messagebox.askyesno(
                "New school",
                f"The name inside the file is:\n\n{found}\n\nNo registered school has exactly this name." + hint +
                "\n\nRegister it as a NEW school, with exactly this name?\n(Its own PREPFIX copy is made in "
                "FOR_SCHOOLS.)\n\nIf the name in the file is wrong, choose No, correct it in the file, and import again."):
            return bad(f"⚠  {found} is not registered. Register it, or correct the name in the file, to publish.",
                       "School in the file:  " + found)
        try:
            sch = self.pub.register_school(found)
            self.apply_edition()
            self.fill_schools_local()
        except core.PublishError as e:
            messagebox.showerror("Problem", str(e))
            return None
        return sch

    def add_folder(self, d=None):
        d = d or filedialog.askdirectory(title="Choose the FET timetables folder")
        if not d:
            return
        self.folder = Path(d)
        self.folder_lbl.configure(text=f"Folder: {d}")
        self.data = None
        self.reset_run()
        self.check_lbl.configure(text="", style="Card.TLabel")

        def go():
            self.run.log(f"Reading {d} … (the bar below shows how far it has got)")
            self.run.progress(5)
            pre = self._take_prefetch(self.folder)
            if pre is not None:                          # several timetables: this one was read while the last was checked
                data = pre
                self.run.log("  ✔ ready (it was read in advance)")
            else:
                data = fet_reader.scan_fet(self.folder, log=self.run.log)
            self.run.progress(90)
            P = data["periods"]
            lessons = [p for p in P if not p["brk"]]
            breaks = [p["label"] for p in P if p["brk"]]
            il = data.get("institution_lines") or [data["institution"]]
            lines = [
                "School (from FET):   " + il[0],
                "Timetable (from FET):  " + (" ".join(il[1:]) or "—"),
                "",
                f"Teachers: {len(data['teachers'])}   ·   Classes: {len(data['classes'])}   ·   "
                f"Master: {len(data['master'])} (day by day)   ·   Labs & Fields: {len(data['rooms'])}",
                f"Days: {', '.join(x['label'] for x in data['days'])}    ·    Lessons a day: {len(lessons)}"
                + (f"  ({lessons[0]['time'].split('-')[0]} – {lessons[-1]['time'].split('-')[-1]})"
                   if lessons and lessons[0]['time'] else ""),
                f"Breaks: {', '.join(breaks) or 'none'}",
                "FET stamp:  " + ((f"FET {data['fet']['version']}  ·  {data['fet']['when'] or 'time not found'}")
                                  if data.get("fet", {}).get("version") else "not found in these files (the app will still say the timetable was made with FET)"),
                f"Teacher names: {sum(1 for t in data['teachers'] if t['name'])} of {len(data['teachers'])}"
                + ("  (names replace codes on class & master timetables)" if all(t['name'] for t in data['teachers'])
                   else "  ⚠ some teachers have only a code — add their names in FET (Long name) and export again"),
            ]
            self.run.ui(lambda: self.after_scan(data, lines, il))
        self.run.run(go)

    def changed_teachers(self):
        return MV.affected_teachers(self.orig_data, self.data) if self.data is not None else []

    def review_changes(self, ask=False):
        """Final preview: BEFORE and AFTER for the affected teachers only. ask=True: returns True if the user chose to publish."""
        if self.data is None or self.orig_data is None:
            messagebox.showinfo("Final preview", "Load a timetable first (“Import & Run”).")
            return False
        if not self.changed_teachers():
            if not ask:
                messagebox.showinfo("Final preview", "No lessons were moved, so no teacher's timetable is affected.\n\n"
                                                     "What teachers get is exactly what was imported.")
            return True if ask else False
        w = MV.ReviewWindow(self, self.orig_data, self.data, ask=ask)
        self.root.wait_window(w.win)
        if ask and w.result:
            self._reviewed = self.data
        return w.result

    def apply_moves(self, data, n, extra="", stay=False):
        """The Move lessons tab hands back the changed timetable; Publish now uses it."""
        self.data = data
        self.ran = True
        self.update_pub_state()
        old = self.summary.get("1.0", "end").rstrip()
        old = old.split("\n\n✎")[0]
        self.set_summary(old + f"\n\n✎ {n} change(s) made in “Move lessons”" + (f" — {extra}" if extra else "") +
                         ". Press Publish to send the changed timetable "
                               "to teachers' phones. (Your own file is not changed.)")
        self.run.log(f"✔ {n} lesson move(s) applied" + (f" ({extra})" if extra else "") +
                     ". Press Publish to send them to teachers.")
        if not stay:
            self.nb.select(self.tab_pub)

    def reset_run(self):
        """A new timetable was loaded: Run (then Publish) must be done again."""
        self.ran = False
        self.applied_con = False
        self.btn_pub.configure(state="disabled")
        for nm in ("btn_run", "btn_run2"):
            if hasattr(self, nm):
                getattr(self, nm).configure(state="disabled")

    def rerun_needed(self):
        """(Old: rules switched on / off.) The rules in operation are always kept now, so never."""
        return False

    def rules_active(self):
        """Moves always keep the rules in operation."""
        return True

    def mobile_ok(self):
        """May this school send timetables to phones? (owner: the school's switch; school copy: as Cyrus set it)"""
        sch = self.current_school()
        if not sch:
            return False
        if self.pub.is_school:
            return getattr(self, "_mobile_here", None) is not False
        return bool(self.pub.mobile_on(self.pub.school(sch["code"])) and not self.pub.is_suspended(sch["code"]))

    def update_pub_state(self):
        self.update_path_steps()
        self._update_pub_state()

    def _update_pub_state(self):
        if self.current_school() and not self.mobile_ok():
            self.btn_pub.configure(state="disabled")
            self.pub_status.configure(text=(
                "🖥 PC ONLY — the mobile app is not switched on for this school, so nothing is sent to phones. "
                "Use “Import & Run” to preview and print every timetable on this computer. " +
                ("To use phones, contact Cyrus Ireri, " + core.LOCKED_CONTACT + "." if self.pub.is_school else
                 "To allow phones: Schools tab → click the school → 📱 Allow mobile app.")))
            return
        loaded = bool(self.data is not None and self.current_school())
        ok = loaded and self.ran                              # a new timetable is published only after the preview
        again = bool(not loaded and self.current_school() and self.pub.ready and self.pub.timetables(self.current_school()["code"]))
        self.btn_pub.configure(state="normal" if ok or again else "disabled")
        if hasattr(self, "pub_status"):
            self.pub_status.configure(text=(
                f"Ready — {(self.current_school() or {}).get('name', '')}." if ok else
                "Locked: press 👁 Preview first (step 2 on “Import & Run”). Publish opens once you have looked at "
                "the timetable." if loaded else
                f"Ready to publish AGAIN — {(self.current_school() or {}).get('name', '')}'s last timetable (no import or "
                "preview needed). To publish a new one, add it on “Import & Run”." if again else
                "Locked: on “Import & Run”, press 📥 Import timetable first." if self.data is None else
                "Locked: choose the school on “Import & Run”."))
        if hasattr(self, "btn_run2"):
            self.btn_run2.configure(state="normal" if self.ran else "disabled")

    def run_once(self, again=False, mode="preview"):
        """Step 2 (again=False): the timetable exactly as loaded, no rules, preview.
        Step 4 (again=True): apply the rules if ticked, preview again (move lessons from there if need be)."""
        if not self.data:
            messagebox.showinfo("Run", "Add a folder or import a timetable first.")
            return
        mv = self.move
        if mv.board is not None and mv.board.moves:                  # changes waiting? keep them before the rules change
            mv.use_changes(stay=True)
        use = bool(again)
        self.applied_con = use
        mv.src = None                                                # the screen is rebuilt with the rules in force
        if use:
            line = self.ops_line()
        else:
            line = "The timetable exactly as imported."
        old = self.summary.get("1.0", "end").rstrip().split("\n\n▶")[0]
        if again:
            tail = "\nLook it over, then follow the next numbered button."
        else:
            tail = "\nLook it over, then follow the next numbered button."
        self.set_summary(old + "\n\n▶ " + line + tail)
        self.ran = True
        self.update_pub_state()
        self.run.log("Preview open — the timetable exactly as FET or aSc made it.")
        self.move.open_preview(first=not again, mode="preview")       # PREPFIX never moves lessons

    def con_toggled(self):
        self.con.save_on()
        self.update_pub_state()
        if self.rerun_needed():
            self.run.log("Rules switched " + ("on" if self.use_con.get() else "off") +
                         " — press “✔ Check the timetable with these rules” before publishing.")

    def current_rules(self):
        """What may never happen when a lesson is moved: a clash (teacher, class, lab in two places) or a break lesson."""
        return self.mandatory_rules()

    def advice_rules(self):
        """The rules FET made the timetable with: they never block a move, they only point at the best places."""
        return list(self.rules_op)

    def _old_current_rules(self):
        """The rules every move keeps: no clashes, no lessons in breaks + the RULES IN OPERATION (from FET).
        Rules at 100 % may never be broken; preferred ones only rank the places (★ = fewest warnings)."""
        return self.mandatory_rules()

    def mandatory_rules(self):
        # moving only checks what is physically impossible: nobody in two places at once, no lesson in a break
        return [r for r in K.defaults() if r["type"] in ("teacher_clash", "class_clash", "room_clash", "break_lessons")]

    def extra_rules(self):
        sch = self.current_school()
        rules = self.con.rules if (sch and self.con.code == sch["code"]) else (self.con.rules_for(sch["code"]) if sch else [])
        return [r for r in rules if r.get("enabled", True)]

    def check_constraints(self, data=None):
        data = data or self.data
        self.report = K.run(data, self.current_rules()) if data else None
        return self.report

    # ------------------------------------------------------------------ RULES IN OPERATION (from FET)
    def _ops_file(self, code):
        return core.DATA_DIR / "rules_in_operation" / f"{code}.fet"

    def load_ops(self, data, sch):
        """A timetable was read: its rules in operation - from the folder's .fet file, else the ones pasted before for
        this school. Returns the timetable with each lesson's FET activity (needed by some FET rules)."""
        self.rules_op, self.ops_src, self.ops_notes = [], "", []
        self._ops_cache = (None, None)
        folder = self.folder if (self.folder is not None and Path(self.folder).is_dir()) else None
        try:
            fet = FR.find_fet(folder) if folder else None
            if fet:
                text = fet.read_text("utf-8", errors="replace")
                data, rules, notes = FR.read_text(text, data, source=fet.name)
                src = fet.name
                if sch:
                    self._save_ops_text(sch["code"], text)
            elif sch and self._ops_file(sch["code"]).exists():
                data, rules, notes = FR.read_text(self._ops_file(sch["code"]).read_text("utf-8", errors="replace"), data,
                                                  source="the rules pasted before")
                src = "the rules pasted before"
            else:
                return data
        except Exception as e:
            self.run.log(f"⚠ The rules in operation could not be read: {e}")
            return data
        self._set_ops(rules, src, notes)
        return data

    def _save_ops_text(self, code, text):
        try:
            f = self._ops_file(code)
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(text, encoding="utf-8")
        except OSError:
            pass

    def _set_ops(self, rules, src, notes):
        self.rules_op = [r for r in rules if r.get("type") != "break_lessons"]     # breaks are always kept anyway
        self.ops_src, self.ops_notes = src, list(notes)
        self._ops_cache = (None, None)
        self.move.src = None                                     # the moving screen is rebuilt with these rules
        for line in notes:
            self.run.log("📋 " + line)
        self.update_path_steps()
        self.refresh_ops()

    def ops_counts(self):
        must = sum(1 for r in self.rules_op if r.get("severity") == K.ERR)
        return must, len(self.rules_op) - must

    def ops_report(self):
        """The rules in operation checked against the timetable as it is now (kept while the timetable is the same)."""
        if self.data is None:
            return None
        if self._ops_cache[0] is not self.data:
            try:
                self._ops_cache = (self.data, K.run(self.data, self.mandatory_rules()))
            except Exception:
                self._ops_cache = (self.data, None)
        return self._ops_cache[1]

    def ops_line(self):
        n = self.my.count() if hasattr(self, "my") else 0
        obs = hasattr(self, "my") and self.my.observe()
        return (f"My rules: {n} written — " + ("🔒 the timetable OBSERVES them: moves keep them." if obs else
                                               "press 📝 My rules to run them on the timetable.") if n else
                "My rules: none written yet (optional).")

    def refresh_ops(self):
        if hasattr(self, "ops_lbl"):
            self.ops_lbl.configure(text=self.ops_line())

    def paste_ops(self):
        if self.data is None:
            messagebox.showinfo("Rules", "Add the timetable first (📥 Import timetable), then paste its rules.",
                                parent=self.rules_win)
            return
        w = tk.Toplevel(self.rules_win)
        w.title("Paste the rules in operation")
        w.geometry("820x520")
        w.configure(bg=U.CREAM)
        w.transient(self.rules_win)
        tk.Label(w, bg=U.CREAM, fg=U.NAVY, font=("Segoe UI Semibold", 10), wraplength=780, justify="left",
                 text="Open the FET file of this timetable (…_data_and_timetable.fet) with Notepad, press Ctrl+A, Ctrl+C, "
                      "then click below and press Ctrl+V. A part of the file (the constraints only) also works."
                 ).pack(anchor="w", padx=12, pady=(10, 6))
        box = tk.Text(w, wrap="none", font=("Consolas", 9), relief="solid", bd=1)
        box.pack(fill="both", expand=True, padx=12)
        bar = tk.Frame(w, bg=U.CREAM)
        bar.pack(fill="x", padx=12, pady=8)

        def use():
            self._use_ops_text(box.get("1.0", "end"), "the pasted rules", parent=w)
        ttk.Button(bar, text="Use these rules", style="Accent.TButton", command=use).pack(side="right")
        ttk.Button(bar, text="Cancel", command=w.destroy).pack(side="right", padx=8)
        self.front(w)
        box.focus_set()

    def read_ops_file(self):
        if self.data is None:
            messagebox.showinfo("Rules", "Add the timetable first.", parent=self.rules_win)
            return
        f = filedialog.askopenfilename(parent=self.rules_win, title="Choose the FET file (.fet)",
                                       filetypes=[("FET file", "*.fet"), ("All files", "*.*")])
        if f:
            self._use_ops_text(Path(f).read_text("utf-8", errors="replace"), Path(f).name)

    def _use_ops_text(self, text, src, parent=None):
        parent = parent or self.rules_win
        moved = self.orig_data is not None and self.data is not self.orig_data and PS.moved_cells(self.orig_data, self.data)
        if moved and not messagebox.askyesno("Rules", "New rules start again from the timetable as imported — the "
                                             "lessons moved so far are undone.\n\nContinue?", parent=parent):
            return
        try:
            data, rules, notes = FR.read_text(text, self.orig_data or self.data, source=src)
        except ValueError as e:
            messagebox.showerror("Rules", str(e), parent=parent)
            return
        if not rules:
            messagebox.showinfo("Rules", "No FET rules were found in that text.", parent=parent)
            return
        sch = self.current_school()
        if sch:
            self._save_ops_text(sch["code"], text)
        self.data = self.orig_data = data
        self._set_ops(rules, src, notes)
        if parent is not self.rules_win:
            parent.destroy()
        must, pref = self.ops_counts()
        messagebox.showinfo("Rules in operation", f"{len(self.rules_op)} rules read: {must} at 100 % (never broken by "
                            f"a move) and {pref} preferred.\n\n" + "\n".join(notes), parent=self.rules_win)

    def clear_ops(self):
        if not self.rules_op:
            return
        if not messagebox.askyesno("Rules", "Remove the rules in operation for this timetable? Moves will then keep "
                                   "only the basics (no clashes, no lessons in breaks).", parent=self.rules_win):
            return
        sch = self.current_school()
        if sch:
            try:
                self._ops_file(sch["code"]).unlink()
            except OSError:
                pass
        self._set_ops([], "", [])

    def check_ops(self):
        if self.data is None:
            messagebox.showinfo("Rules", "Add the timetable first.", parent=self.rules_win)
            return
        rep = self.ops_report() or K.run(self.data, self.mandatory_rules())
        self.run.log(K.summary_line(rep).replace("  Click “View constraint report”.", ""))
        CU.show_report(self.rules_win, rep, title="Rules in operation — this timetable", info=True,
                       on_fix=None)

    def list_ops(self):
        w = tk.Toplevel(self.rules_win)
        w.title("Rules in operation")
        w.geometry("900x560")
        w.transient(self.rules_win)
        tv = ttk.Treeview(w, columns=("lvl", "rule"), show="headings")
        tv.heading("lvl", text="In FET")
        tv.heading("rule", text="Rule")
        tv.column("lvl", width=150, stretch=False)
        tv.column("rule", width=720)
        sb = ttk.Scrollbar(w, command=tv.yview)
        tv.configure(yscrollcommand=sb.set)
        sb.pack(side="right", fill="y")
        tv.pack(fill="both", expand=True)
        for r in self.mandatory_rules():
            lvl = ("100 % — never broken" if r.get("severity") == K.ERR else f"{r.get('weight', '')} % — preferred"
                   ) if r.get("src") == "FET" else ("always" if r.get("severity") == K.ERR else "preferred")
            tv.insert("", "end", values=(lvl, K.describe(r)))
        self.front(w)

    def run_extra(self):
        """The optional extra checks: for information. They never block moving or publishing."""
        if self.data is None:
            messagebox.showinfo("Extra checks", "Add the timetable first.", parent=self.rules_win)
            return
        rules = self.extra_rules()
        if not rules:
            messagebox.showinfo("Extra checks", "Tick at least one rule first.", parent=self.rules_win)
            return
        rep = K.run(self.data, rules)
        self.run.log("Extra checks: " + ("✔ the timetable passes them." if not rep["issues"] else
                     f"{rep['errors']} problem(s), {rep['warnings']} warning(s) — correcting is up to you; "
                     "publishing is allowed."))
        CU.show_report(self.rules_win, rep, title="Extra checks — for your information", info=True,
                       on_fix=None)

    def view_constraint_report(self):
        if not self.data:
            messagebox.showinfo("Constraints", "Load a timetable first (📥 Import timetable).")
            return
        CU.show_report(self.root, self.check_constraints())

    def import_sheet(self, paths=None):
        if not paths:
            fs = filedialog.askopenfilenames(title="Choose the aSc PDFs: the class timetables and the teacher timetables",
                                             filetypes=[("aSc Timetables PDF", "*.pdf")])
            if not fs:
                return
            paths = [Path(f) for f in fs]
        pdfs = [p for p in paths if p.suffix.lower() == ".pdf"]
        if not pdfs or len(pdfs) != len(paths):
            messagebox.showinfo("aSc timetable", "Choose the PDFs printed from aSc Timetables: the class timetables and "
                                                 "the teacher timetables, both together.")
            return
        path = paths[0]
        self.folder = path
        self.folder_lbl.configure(text="File: " + "  +  ".join(str(p) for p in paths))
        self.data = None
        self.reset_run()
        self.check_lbl.configure(text="", style="Card.TLabel")
        typed = core.tt_name(self.tt_var.get())
        tname = typed or core.tt_name(path.stem.replace("_", " ").replace("-", " "))

        def go():
            nonlocal tname
            self.run.log("Reading " + ", ".join(p.name for p in paths) + " …")
            try:
                data = asc_pdf.scan_pdfs(pdfs, school="", timetable="", log=self.run.log)
                tname = core.tt_name(data.get("pdf_title", "")) or typed or tname   # the name printed on the PDF
            except asc_pdf.PdfError as e:
                self.run.log(f"✖ {e}")
                self.run.ui(lambda e=e: messagebox.showerror("aSc timetable", str(e)))
                return
            self.run.ui(lambda: self._after_asc(data, paths, tname))
        self.run.run(go)

    def _after_asc(self, data, paths, tname):
        """aSc prints the school's name on every page (3rd line). It must be the registered name, on every page."""
        names = data.get("pdf_schools") or []
        bs = self.pub.bound_school if self.pub.is_school else None
        test_copy = bool(bs) and (core.school_words(bs.get("name", "")) == ["TEST", "SCHOOL"] or
                                  str(bs.get("code", "")).lower().startswith("test"))
        if data.get("pdf_no_school") and not names and self.pub.is_school and not test_copy:
            self.check_lbl.configure(text="✖  The aSc PDFs do not show the school's name (the 3rd line at the top of "
                                          "each page). Put the school's name in aSc, exactly as it is registered, and "
                                          "print the PDFs again.", style="Bad.TLabel")
            return
        if data.get("pdf_no_school"):
            self.run.log(f"⚠ {data['pdf_no_school']} page(s) show no school's name.")
        sch = self.school_in_file(names[0] if names else "", names[1:],
                                  kind="aSc timetable (the 3rd line at the top of each page)")
        if not sch:
            return
        il = [x for x in (sch["name"].upper(), (tname or "").upper()) if x]
        data.update(institution=" ".join(il), institution_lines=il, institutions={"classes": " ".join(il)})
        P = data["periods"]
        lessons = [p for p in P if not p["brk"]]
        lines = [
            "School:   " + sch["name"],
            "Timetable:  " + (tname or "-"),
            "Source:  " + ", ".join(p.name for p in paths) + "  (aSc Timetables PDF)",
            "",
            f"Teachers: {len(data['teachers'])}   ·   Classes: {len(data['classes'])}   ·   "
            f"Labs & Fields: {len(data['rooms'])}",
            f"Days: {', '.join(x['label'] for x in data['days'])}    ·    Lessons a day: {len(lessons)}",
            f"Breaks: {', '.join(p['label'] for p in P if p['brk']) or 'none'}",
            "",
            "Check these numbers against your file before you publish.",
        ]
        self.after_scan(data, lines, [sch["name"], tname], school=sch)

    def school_by_name(self, name):
        """The registered school with exactly this name (spaces and dots aside): MAKINI PRI. SCHOOL == Makini Pri School.
        Not a near name: MAKINI PRI. SCHOOL is not MAKINI SEN. SCHOOL."""
        key = lambda n: re.sub(r"[^A-Z0-9]", "", (n or "").upper())
        for s in self.pub.schools():
            if key(s["name"]) == key(name):
                return s
        return None

    def import_any(self, paths=None):
        """Any timetable not made with FET or aSc: PDF, Excel or Word. It must show the school's name; that name is the
        school's registered name."""
        if not paths:
            fs = filedialog.askopenfilenames(
                title="Choose the timetable file(s): PDF, Excel or Word (class timetables, master, teachers - all together)",
                filetypes=[("Timetables (PDF, Excel, Word)", "*.pdf *.xlsx *.xlsm *.docx *.xls *.doc"),
                           ("PDF", "*.pdf"), ("Excel", "*.xlsx *.xlsm *.xls"), ("Word", "*.docx *.doc")])
            if not fs:
                return
            paths = [Path(f) for f in fs]
        self.folder = paths[0]
        self.folder_lbl.configure(text="File: " + "  +  ".join(str(p) for p in paths))
        self.data = None
        self.reset_run()
        self.check_lbl.configure(text="", style="Card.TLabel")
        typed = core.tt_name(self.tt_var.get())

        def go():
            self.run.log("Reading " + ", ".join(p.name for p in paths) + " … (the bar below shows how far it has got)")
            try:
                data = any_timetable.read_files(paths, log=self.run.log, progress=self.run.progress)
            except any_timetable.ReadError as e:
                self.run.log(f"✖ {e}")
                self.run.ui(lambda e=e: messagebox.showerror("Timetable", str(e)))
                return
            except Exception as e:
                self.run.log(f"✖ {e}")
                self.run.ui(lambda e=e: messagebox.showerror(
                    "Timetable", f"The file could not be read: {e}\n\nIf it is a scan or a photo, ask the school "
                                 "for the Word or Excel file."))
                return
            self.run.ui(lambda: self._after_any(data, paths, typed))
        self.run.run(go)

    def _after_any(self, data, paths, typed):
        found = data.get("schools_found") or [data["school_found"]]
        hit = next((n for n in found if core.school_named(n, self.pub.schools())), None)
        name = hit or found[0]
        sch = self.school_in_file(name)
        if not sch:
            return
        tname = typed or core.tt_name(data.get("title_found") or "") or core.tt_name(paths[0].stem.replace("_", " "))
        il = [sch["name"].upper()] + ([tname] if tname else [])
        data.update(institution=" ".join(il), institution_lines=il, institutions={"classes": " ".join(il)})
        rep = data.get("_report", {})
        P = data["periods"]
        lessons = [p for p in P if not p["brk"]]
        lines = [
            "School:   " + sch["name"] + ("" if core.clean_name(name).upper() == sch["name"].upper()
                                          else f"   (in the file: {name})"),
            "Timetable:  " + (tname or "-"),
            "Source:  " + ", ".join(p.name for p in paths),
            "",
            f"Teachers: {len(data['teachers'])}   ·   Classes: {len(data['classes'])}   ·   "
            f"Lessons: {len(data['_lessons'])}",
            f"Days: {', '.join(x['label'] for x in data['days'])}    ·    Lessons a day: {len(lessons)}"
            + (f"  ({lessons[0]['time'].split('-')[0]} – {lessons[-1]['time'].split('-')[-1]})"
               if lessons and lessons[0]['time'] else ""),
            f"Breaks: {', '.join(p['label'] for p in P if p['brk']) or 'none'}",
            "Times: " + ("✔ found" if rep.get("timed") else "⚠ not found in the file - lesson numbers only"),
            "Teacher names: " + (f"✔ all {len(data['teachers'])}" if not rep.get("unnamed") else
                                 f"⚠ {len(rep['unnamed'])} number(s) without a name: {', '.join(rep['unnamed'][:10])}"
                                 " (a list like “12 - MR. KAMAU J” in the file gives the names)"),
        ] + ([f"⚠ {rep['no_teacher']} lesson(s) have no teacher's number in their box."] if rep.get("no_teacher") else []) + \
            ([f"Days: numbered in the file ({', '.join(rep['counted_days'][:7])}) - read as "
              + ", ".join(x['label'] for x in data['days'])] if rep.get("counted_days") else [])
        lines += ["", "Check these numbers against the school's file before you publish."]
        self.after_scan(data, lines, il, school=sch)

    def show_collisions(self, clashes, subj=()):
        """Collisions (a teacher or class in two places at once) and subject errors: shown, never blocking."""
        subj = list(subj or [])
        win = tk.Toplevel(self.root)
        win.title(f"Problems found: {len(clashes) + len(subj)}")
        win.geometry("860x480")
        win.configure(bg=U.CREAM)
        win.transient(self.root)
        tk.Label(win, text="⚠  " + "   ·   ".join(x for x in (
                     f"{len(clashes)} collision(s): a teacher or a class in two places at the same time" if clashes else "",
                     f"{len(subj)} subject error(s): double + single of a subject on one day, or a subject with more than "
                     "5 lessons a week not 1–2 every day" if subj else "") if x),
                 bg=U.CREAM, fg=U.RED, font=("Segoe UI Semibold", 11), wraplength=820, justify="left"
                 ).pack(anchor="w", padx=14, pady=(12, 2))
        tk.Label(win, text="This does NOT stop you. You can preview and publish as it is, or correct these in the "
                           "school's timetable (FET, aSc, PDF / Word / Excel) and import it again. The preview marks them too.",
                 bg=U.CREAM, fg=U.NAVY, wraplength=820, justify="left").pack(anchor="w", padx=14, pady=(0, 8))
        bb = tk.Frame(win, bg=U.CREAM)                    # the buttons first, at the bottom: the list never squeezes them
        bb.pack(side="bottom", fill="x", padx=14, pady=10)
        box = tk.Frame(win)
        box.pack(fill="both", expand=True, padx=14)
        sb = ttk.Scrollbar(box)
        sb.pack(side="right", fill="y")
        txt = tk.Text(box, wrap="word", font=("Consolas", 10), bg="white", relief="flat", padx=10, pady=8,
                      yscrollcommand=sb.set, height=12)
        txt.pack(fill="both", expand=True)
        sb.config(command=txt.yview)
        items = ([("COLLISIONS", clashes)] if clashes else []) + ([("SUBJECT ERRORS", subj)] if subj else [])
        text = "\n\n".join(f"{h}\n" + "\n".join(f"{i + 1}.  {c['msg']}" for i, c in enumerate(L)) for h, L in items)
        txt.insert("1.0", text)
        txt.configure(state="disabled")

        def save():
            f = filedialog.asksaveasfilename(parent=win, defaultextension=".txt", initialfile=U.file_name("PREPFIX problems", (self.current_school() or {}).get("name", "")),
                                             filetypes=[("Text", "*.txt")])
            if f:
                sch = self.current_school() or {}
                Path(f).write_text(f"PROBLEMS - {sch.get('name', '')}\n\n{text}\n\n"
                                   f"{core.LOCKED_BRAND} {core.LOCKED_CONTACT}\n", encoding="utf-8")
        ttk.Button(bb, text="Save list as text…", command=save).pack(side="left")
        ttk.Button(bb, text="Continue", command=win.destroy).pack(side="right")

    @staticmethod
    def made_lines(data):
        """What PREPFIX made from what was given: master and teacher timetables come from the class timetables (and the
        other way round), so a school that gives only some of them still gets all three."""
        g = data.get("_given")
        if not g:
            return []
        made = []
        if not g.get("master") and data.get("master"):
            made.append("the master timetable")
        if not g.get("teachers") and data.get("teachers"):
            made.append("the teachers' timetables")
        if not g.get("classes") and data.get("classes"):
            made.append("the class timetables")
        return ["", "Made by PREPFIX from what was given: " + ", ".join(made) + "."] if made else []

    def _saved_lists(self):
        return dict(self.pub.s.get("teacher_lists", {}) or {})

    def _keep_list(self, sch, by_key):
        """The names are kept for the school: {code: name}, used for its next timetables that come without names."""
        saved = self._saved_lists()
        saved[sch["code"]] = {**(saved.get(sch["code"]) or {}), **by_key}
        self.pub.s.set("teacher_lists", saved)

    def apply_saved_list(self, data, sch):
        """The school's saved teachers' list names ONLY the teachers this timetable left without a name. If the names the
        timetable does have say its codes belong to other people, the list is of another numbering: not used at all."""
        lst = self._saved_lists().get(sch["code"]) or {}
        if not lst:
            return 0
        teachers = data.get("teachers", [])
        test = any_timetable.put_names([dict(t, nl=0) for t in teachers], lst, by_key=True)
        if len(test["differ"]) > test["same"]:
            c, mine, theirs = test["differ"][0]
            self.run.log(f"⚠ The saved teachers' list was NOT used: its codes are of other teachers here (e.g. {c} is {mine} in "
                         f"this timetable, {theirs} in the list). Use 👥 Teachers' names to add the right list.")
            return 0
        n = len(any_timetable.put_names(teachers, lst, by_key=True)["filled"])
        if n:
            self.run.log(f"✔ {n} teacher name(s) from {sch['name']}'s saved teachers' list.")
        return n

    def apply_folder_list(self, data, sch) -> int:
        """A teachers' names list put in the timetable's folder (e.g. "Teachers list.xlsx" next to the FET files) gives
        names to the teachers who came without one. It is also kept for the school, like 👥 Teachers' names."""
        try:
            f = Path(self.folder) if getattr(self, "folder", None) else None
            if f is None:
                return 0
            f = f if f.is_dir() else f.parent
            lists = sorted(q for q in f.iterdir() if q.is_file() and self.is_names_list(q))
            if not lists:
                return 0
            codes = [t["code"] for t in data.get("teachers", [])]
            names, rep = any_timetable.teacher_list(lists, codes=codes, log=lambda m: None)
        except Exception as e:
            self.run.log(f"  (teachers' list in the folder not read: {e})")
            return 0
        if not names:
            self.run.log(f"  ⚠ {lists[0].name}: none of its codes are in this timetable.")
            return 0
        r = any_timetable.put_names(data.get("teachers", []), names)
        ix, _c = any_timetable.code_index(codes)
        own = {t["code"]: t["name"] for t in data.get("teachers", []) if not any_timetable.nameless(t) and not t.get("nl")}
        self._keep_list(sch, {**rep["all"], **{k: own[c] for k, c in ix.items() if c in own}})
        still = [t["code"] for t in data.get("teachers", []) if any_timetable.nameless(t)]
        self.run.log(f"✔ Teachers' list in the folder ({lists[0].name}): {len(r['filled'])} name(s) added"
                     + (f"; still without a name: {', '.join(still[:12])}" if still else "") + ".")
        for c, mine, theirs in r["differ"][:5]:
            self.run.log(f"  ⚠ Code {c}: the timetable says {mine}, the list says {theirs}. The timetable's name is kept.")
        for c, v in list(rep["twice"].items())[:5]:
            self.run.log(f"  ⚠ Code {c} is in the list for {' and for '.join(v)}: not used.")
        return len(r["filled"])

    # ---- TEACHERS' NAMES: every code of the timetable beside its name ------------------------------------------------
    @staticmethod
    def _teaches(t, most=4):
        """'MAT 4K, PHY 3E …' - what this code teaches in the timetable, to see that the name is the right one."""
        out = []
        for row in t.get("grid") or []:
            for c in row:
                if isinstance(c, dict) and (c.get("s") or c.get("c")):
                    x = f"{c.get('s') or ''} {c.get('c') or ''}".strip()
                    if x and x not in out:
                        out.append(x)
        return ", ".join(out[:most]) + (" …" if len(out) > most else "")

    def import_teacher_list(self):
        """👥 Teachers' names, for ANY imported timetable (FET, aSc, PDF, Excel, Word): each code beside its teacher. Names
        the timetable has are shown and never changed; the missing ones come from a file, a pasted list, or typing."""
        if self.data is None:
            messagebox.showinfo("Teachers' names", "Add the timetable first (📥 Import timetable). "
                                                   "The names are matched to the teachers' codes in it.")
            return
        sch = self.current_school()
        if not sch:
            messagebox.showinfo("Teachers' names", "Choose the school at the top first.")
            return
        data = self.data
        T = data.get("teachers", [])
        locked = {t["code"]: t["name"] for t in T if not any_timetable.nameless(t) and not t.get("nl")}
        names = {t["code"]: t["name"] for t in T if t.get("nl") and not any_timetable.nameless(t)}
        extra = {}                                         # in the list, not in this timetable: kept for the next one
        codes = [t["code"] for t in T]
        w = tk.Toplevel(self.root)
        w.title(f"Teachers' names — {sch['name']}")
        w.configure(bg=U.CREAM)
        w.geometry("900x620")
        w.minsize(700, 460)
        w.transient(self.root)
        head = tk.Label(w, bg=U.CREAM, font=("Segoe UI Semibold", 13), anchor="w", justify="left")
        head.pack(fill="x", padx=16, pady=(14, 0))
        tk.Label(w, text="Names already in the timetable stay exactly as they are. Add only the missing ones.",
                 bg=U.CREAM, fg="#667085", font=("Segoe UI", 10), anchor="w", justify="left", wraplength=850).pack(fill="x", padx=16)
        foot = tk.Frame(w, bg=U.CREAM)                     # the buttons first, at the bottom: always seen
        foot.pack(side="bottom", fill="x", padx=16, pady=12)
        note = tk.Label(w, text="", bg=U.CREAM, fg="#B5463A", font=("Segoe UI", 10), anchor="w", justify="left", wraplength=850)
        note.pack(side="bottom", fill="x", padx=16)
        bar = tk.Frame(w, bg=U.CREAM)
        bar.pack(fill="x", padx=16, pady=8)
        one = tk.Frame(w, bg=U.CREAM)
        one.pack(fill="x", padx=16, pady=(0, 8))
        cv, nv = tk.StringVar(master=w), tk.StringVar(master=w)
        mid = tk.Frame(w, bg=U.CREAM)
        mid.pack(fill="both", expand=True, padx=16)
        tv = ttk.Treeview(mid, columns=("code", "name", "from", "teaches"), show="headings", selectmode="browse")
        for c, tx, wd in (("code", "Code", 80), ("name", "Teacher's name", 280), ("from", "Name from", 130), ("teaches", "Teaches", 340)):
            tv.heading(c, text=tx)
            tv.column(c, width=wd, anchor="w", stretch=c in ("name", "teaches"))
        sb = ttk.Scrollbar(mid, command=tv.yview)
        tv.configure(yscrollcommand=sb.set)
        sb.pack(side="right", fill="y")
        tv.pack(side="left", fill="both", expand=True)
        tv.tag_configure("none", background="#FDECEA")
        tv.tag_configure("list", background="#E8F5EC")

        def fill():
            tv.delete(*tv.get_children())
            for i, t in enumerate(T):
                c = t["code"]
                nm, src, tag = (locked[c], "the timetable", "") if c in locked else (names[c], "your list", "list") if names.get(c) \
                    else ("", "— no name —", "none")
                tv.insert("", "end", iid=str(i), values=(c, nm, src, self._teaches(t)), tags=(tag,))
            k = len(locked) + sum(1 for c in codes if c not in locked and names.get(c))
            head.configure(text=f"{k} of {len(T)} teachers have a name" + ("  ✔" if k == len(T) else f"  ·  {len(T) - k} without"),
                           fg="#1E7F5C" if k == len(T) else "#12284C")

        def take(got, rep):
            """What a file or a pasted list gave: only for codes the timetable left without a name."""
            msg, n = [], 0
            for c, nm in got.items():
                if c in locked:
                    if not any_timetable.same_person(locked[c], nm):
                        msg.append(f"Code {c}: the timetable says {locked[c]}, the list says {nm}. The timetable's name is kept.")
                elif names.get(c) != nm:
                    names[c] = nm
                    n += 1
            extra.update(rep["all"])
            many = len(msg)
            msg = msg[:3] + ([f"… and {many - 3} more like this. Is it the right list for this timetable?"] if many > 3 else [])
            for c, v in list(rep["twice"].items())[:3]:
                msg.append(f"Code {c} is in the list for {' and for '.join(v)}: not used. Type the right name.")
            if rep["clash"]:
                msg.append("Codes too alike to match by themselves: " + ", ".join(rep["clash"][:8]) + ". Type their names.")
            if rep["not_in_timetable"]:
                msg.append("In the list but not in this timetable: " + ", ".join(rep["not_in_timetable"][:12]) + ".")
            if not got and not rep["twice"]:
                msg.insert(0, "None of this list's codes are in the timetable. Each line needs the teacher's code as it is in the lesson boxes, and the name.")
            fill()
            note.configure(text=(f"✔ {n} name(s) added. " if n else "") + ("⚠ " + "\n⚠ ".join(msg) if msg else ""),
                           fg="#B5463A" if msg else "#1E7F5C")

        def from_file():
            fs = filedialog.askopenfilenames(parent=w, title="Choose the list: teachers' codes and names",
                                             filetypes=[("Teachers' list", "*.pdf *.xlsx *.xlsm *.docx *.csv *.txt"), ("All files", "*.*")])
            if not fs:
                return
            note.configure(text="Reading the list…", fg="#667085")
            w.update_idletasks()
            try:
                take(*any_timetable.teacher_list([Path(f) for f in fs], codes=codes, log=lambda m: None))
            except Exception as e:
                note.configure(text=f"⚠ That file could not be read: {e}", fg="#B5463A")

        def paste():
            d = tk.Toplevel(w)
            d.title("Paste a list")
            d.configure(bg=U.CREAM)
            d.geometry("560x420")
            d.transient(w)
            tk.Label(d, text="One teacher per line: code and name (from Excel, Word or WhatsApp).\nExample:   12  MR. KAMAU JOHN", bg=U.CREAM,
                     justify="left", font=("Segoe UI", 10)).pack(anchor="w", padx=14, pady=(12, 6))
            b2 = tk.Frame(d, bg=U.CREAM)
            b2.pack(side="bottom", fill="x", padx=14, pady=10)
            box = tk.Text(d, font=("Segoe UI", 11), height=10)
            box.pack(fill="both", expand=True, padx=14)

            def use():
                got = any_timetable.teacher_list(rows=any_timetable.text_rows(box.get("1.0", "end")), codes=codes)
                d.destroy()
                take(*got)
            ttk.Button(b2, text="Use this list", style="Accent.TButton", command=use).pack(side="right")
            ttk.Button(b2, text="Cancel", command=d.destroy).pack(side="right", padx=8)
            d.grab_set()
            box.focus_set()
            w.wait_window(d)
            if w.winfo_exists():
                w.grab_set()

        def say(tx, bad=False):
            note.configure(text=tx, fg="#B5463A" if bad else "#1E7F5C")

        def pick(_=None):
            """A teacher clicked in the table: the code goes into the line at the top, ready for the name."""
            if not tv.selection():
                return
            c = codes[int(tv.selection()[0])]
            cv.set(c)
            nv.set(locked.get(c) or names.get(c, ""))
            if c in locked:
                note.configure(text=f"{c} is {locked[c]} in the timetable itself. PREPFIX does not change it.", fg="#667085")
            else:
                note.configure(text="")
                en.focus_set()
                en.select_range(0, "end")

        def add_one(_=None):
            """ONE teacher: code + name -> Add (or Enter). Then the next code without a name is ready."""
            typed, v = cv.get().strip(), " ".join(nv.get().split()).upper()
            if not typed:
                ec.focus_set()
                return say("Type the teacher's code.", True)
            ix, _cl = any_timetable.code_index(codes)
            c = next((x for x in codes if x.strip().upper() == typed.upper()), None) or ix.get(any_timetable.code_key(typed))
            if c in locked:
                return say(f"{c} is {locked[c]} in the timetable itself. PREPFIX does not change it.", True)
            if not v:
                if c and names.pop(c, None):
                    fill()
                    return say(f"The name of {c} was removed.")
                en.focus_set()
                return say("Type the teacher's name.", True)
            if c is None:                                  # not teaching in this timetable: only kept in the school's list
                extra[any_timetable.code_key(typed)] = v
                cv.set("")
                nv.set("")
                ec.focus_set()
                return say(f"Code {typed} has no lessons in this timetable, so {v} is kept in the school's list only.", True)
            names[c] = v
            fill()
            i = codes.index(c)
            tv.see(str(i))
            say(f"✔ {c} is {v}.")
            nxt = next((x for x in codes[i + 1:] + codes[:i] if x not in locked and not names.get(x)), None)
            cv.set(nxt or "")
            nv.set("")
            (en if nxt else ec).focus_set()

        def save():
            if nv.get().strip() and cv.get().strip() and names.get(cv.get().strip()) != " ".join(nv.get().split()).upper() \
                    and cv.get().strip() not in locked:
                add_one()                                   # typed but "Add" not pressed: not lost
            changed = False
            for d in {id(self.data): self.data, id(self.orig_data): self.orig_data}.values():
                for t in (d or {}).get("teachers", []):
                    c = t["code"]
                    if c in locked:
                        continue
                    if names.get(c):
                        changed |= t.get("name") != names[c]
                        t["name"], t["nl"] = names[c], 1
                    elif t.get("nl"):
                        t["name"] = ""
                        t.pop("nl", None)
                        changed = True
            ix, _c = any_timetable.code_index(codes)
            mine = {k: names[c] for k, c in ix.items() if names.get(c)}
            saved = self._saved_lists()
            own = {**(saved.get(sch["code"]) or {}), **extra, **mine,       # where the two disagree: what the timetable says
                   **{k: locked[c] for k, c in ix.items() if c in locked}}
            for k, c in ix.items():
                if c not in locked and not names.get(c):
                    own.pop(k, None)                        # emptied here: not brought back by the saved list
            saved[sch["code"]] = own
            self.pub.s.set("teacher_lists", saved)
            left = sum(1 for c in codes if c not in locked and not names.get(c))
            w.destroy()
            if changed:
                self.run.log(f"✔ Teachers' names saved" + (f"; {left} still without a name" if left else "") + ". Now Preview, then Publish.")
                self.reset_run()                            # the preview must show the names before Publish
                self.btn_run.configure(state="normal")
                self.after_import_check()

        ttk.Button(bar, text="📂  Add a list from a file…", style="Gold.TButton", command=from_file).pack(side="left")
        ttk.Button(bar, text="📋  Paste a list…", command=paste).pack(side="left", padx=8)
        ttk.Button(foot, text="Save the names", style="Accent.TButton", command=save).pack(side="right")
        ttk.Button(foot, text="Cancel", command=w.destroy).pack(side="right", padx=8)
        tk.Label(one, text="One teacher:", bg=U.CREAM, font=("Segoe UI Semibold", 11)).pack(side="left")
        tk.Label(one, text="Code", bg=U.CREAM, font=("Segoe UI", 10)).pack(side="left", padx=(10, 4))
        ec = ttk.Combobox(one, textvariable=cv, width=9, font=("Segoe UI", 12), values=codes)
        ec.pack(side="left")
        tk.Label(one, text="Name", bg=U.CREAM, font=("Segoe UI", 10)).pack(side="left", padx=(12, 4))
        en = ttk.Entry(one, textvariable=nv, width=34, font=("Segoe UI", 12))
        en.pack(side="left")
        ttk.Button(one, text="＋  Add", style="Accent.TButton", command=add_one).pack(side="left", padx=8)
        en.bind("<Return>", add_one)
        ec.bind("<Return>", lambda e: en.focus_set())
        tv.bind("<<TreeviewSelect>>", pick)
        fill()
        cv.set(next((c for c in codes if c not in locked and not names.get(c)), ""))
        (en if cv.get() else ec).focus_set()
        w.grab_set()
        w.focus_force()
        self._names_win = w

    def ask_names(self):
        """Right after an import: teachers came without names - offer to add them (never in a bulk import)."""
        miss = [t["code"] for t in (self.data or {}).get("teachers", []) if any_timetable.nameless(t)
                and not any_timetable.code_is_name(t.get("code"))]      # FET teachers entered as "MR KAMAU" need nothing
        if miss and messagebox.askyesno(
                "Teachers' names", f"This timetable has no name for {len(miss)} teacher(s): {', '.join(miss[:14])}{' …' if len(miss) > 14 else ''}\n\n"
                "Add the names now? (one by one, from a file, or pasted)\n\nYou can also do it later with 👥 Teachers' names."):
            self.import_teacher_list()

    def ask_ui(self, fn):
        """Run a dialog on the window thread from the worker thread and return its answer."""
        import threading
        box, ev = [], threading.Event()
        self.run.ui(lambda: (box.append(fn()), ev.set()))
        ev.wait()
        return box[0]

    def after_scan(self, data, lines, il, school=None, alerts=True, names=True):
        lines = list(lines) + self.made_lines(data)
        # Collisions and subject errors are not looked for any more: PREPFIX shows what was imported, as it is.
        self.set_summary("\n".join(lines))
        if school is not None:
            sch = school
        else:                                                     # FET: the institution name, in every FET file
            sch = self.school_in_file(il[0] if il else "", list((data.get("institutions") or {}).values()),
                                      kind="FET timetable")
            if not sch:
                return
            if il and not core.name_in_file(il[0], sch["name"]):             # tried under TEST SCHOOL
                il = [sch["name"].upper()] + list(il[1:])
                data.update(institution=" ".join(il), institution_lines=il, institutions={"classes": " ".join(il)})
        self.run.log(f"✔ Recognised {sch['name']}.")
        self.reload_schools(select=sch["name"])
        n = self.apply_folder_list(data, sch)                    # a names list in the timetable's folder (newest) …
        n += self.apply_saved_list(data, sch)                    # … then the school's saved list
        if n:
            self.set_summary("\n".join(lines + [f"Teacher names: {n} from the school's saved teachers' list "
                                                 "— check them in 👥 Teachers' names."]))
        given = core.tt_name(" ".join(il[1:]))                      # the name FET / aSc gave it (can be changed)
        if given or not self.pub.timetables(sch["code"]):
            self.set_tt(given or core.tt_name(sch["name"]))
        bn, self._batch_name = getattr(self, "_batch_name", None), None
        if bn:                                                    # several timetables: the folder's name is the name
            self.set_tt(core.tt_name(bn))
            self.run.log(f"✔ Timetable name (from its folder): {core.tt_name(bn)}")
        self.tt_changed()
        self.rules_op = []                                        # FET's rules: used only to SUGGEST good places
        if self.folder is not None and Path(self.folder).is_dir():
            try:
                fet = FR.find_fet(self.folder)
                if fet:
                    data, rules, _notes = FR.read_text(fet.read_text("utf-8", errors="replace"), data, source=fet.name)
                    self.rules_op = [r for r in rules if r.get("type") != "break_lessons"]
            except Exception as e:
                self.rules_op = []
                pass
        self.data = data
        self.orig_data = data                                     # as imported: the "before" of the final preview
        self._reviewed = None
        self.reset_run()
        self.btn_run.configure(state="normal")
        self.check_lbl.configure(text=f"✔  School: {sch['name']}.  Now press 👁 Preview.", style="Ok.TLabel")
        self.refresh_tt_notes()
        self.after_import_check()
        if not self.move.after_load():                             # loaded from "Move lessons"? that screen opens instead
            self.run.log("Now: check the timetable name, then Preview → Publish.")
            if names and not bn:
                self.root.after(300, lambda d=data: self.data is d and self.ask_names())

    # ------------------------------------------------------------------ the two paths (A: preview & print, B: check & move)
    def after_import_check(self):
        try:
            self.check_rep = CH.report(self.data)
            line = self.check_rep["line"]
        except Exception as e:                                       # the check must never stop the import
            self.check_rep, line = None, f"Check could not run: {e}"
        self.check_line.configure(text=line, style="Ok.TLabel" if self.check_rep and not self.check_rep["problems"]
                                  else "Card.TLabel")
        self.btn_fullcheck.configure(state="normal")
        self.path = None
        self.mark_path()
        self.update_path_steps()

    def update_path_steps(self):
        """Every button always answers a click: it runs, or says to add the timetable first."""
        if not hasattr(self, "steps"):
            return
        loaded = self.data is not None
        if not hasattr(self, "_step_text"):
            self._step_text = [b.cget("text") for b in self.steps]
        for b, txt in zip(self.steps, self._step_text):
            b.configure(state="normal", text=("" if loaded else "🔒 ") + txt)
        tab = self.nb.tab(self.tab_pub, "text").strip()
        if loaded and self.ran:
            self.go_pub.configure(text=f"✔  Now open  “{tab}”  at the top.", style="Ok.TLabel")
        else:
            self.go_pub.configure(text=f"Then open  “{tab}”  at the top.", style="CardMuted.TLabel")
        if hasattr(self, "rules_state"):
            self.rules_state.configure(text="", fg=U.NAVY)          # rules are kept in FET / aSc, not here
        self.refresh_ops()

    def mark_path(self):
        pass

    def teacher_change(self):
        """Removed: it could move lessons. Changes are made in the timetable program."""
        self.path_fix()
        return
        if self.data is None:
            return
        mv = self.move
        if mv.board is not None and mv.board.moves:
            mv.use_changes(stay=True)
        TU.TeacherChange(self)

    def step(self, fn):
        if self.data is None:
            messagebox.showinfo("Timetable", "First add the timetable: step 1 at the top — "
                                             "“📥 Import timetable”.")
            return
        fn()

    def path_step(self, key, fn):                   # kept for older callers
        self.step(fn)

    def origin(self, data=None):
        """The line printed on every timetable: the program that created it, with its date and time."""
        data = self.data if data is None else data
        src, st = str(data.get("source") or ""), data.get("fet") or {}
        if src.startswith("aSc"):
            text = "Created with aSc Timetables"
        elif src.startswith("School file"):
            return {"path": "A", "text": ""}                     # made by the school: no program is named
        else:
            text = "Created with FET" + (f" {st['version']}" if st.get("version") else "")
        if st.get("when"):
            text += f" on {st['when']}"
        return {"path": "A", "text": text}

    def browser_preview(self, final=False, start="teachers"):
        """The teachers' app on this computer (http://127.0.0.1), full screen, with the timetable as it is now:
        a phone and a computer side by side and linked, in every school's PREPFIX."""
        if PS.CLOSED["msg"]:
            messagebox.showerror("Preview", PS.CLOSED["msg"])
            return
        sch = self.current_school()
        if self.data is None or not sch:
            messagebox.showinfo("Preview", "Press 📥 Import timetable first.")
            return
        marks = {"moved": PS.moved_cells(self.orig_data, self.data)} if final and self.orig_data is not None else {}
        if self.rules_op and (self.ops_report() or {}).get("errors"):
            try:                                             # what breaks a rule in operation: red, with the rule
                marks["bad"] = AF.bad_marks(AF.fix(self.data, self.current_rules(), max_moves=0)["left"])
            except Exception:
                pass
        try:
            url = self.pv.show(sch["code"], sch["name"], dict(self.data, origin=self.origin(), notes=self.tt_notes()),
                               self.tt_var.get() or "PREVIEW", marks, desktop=not self.mobile_ok())
        except Exception as e:
            messagebox.showerror("Preview", f"The preview could not start: {e}")
            return
        devices = self.mobile_ok()                           # a school without the mobile app: the computer view only
        if devices:                                          # phone frame + computer, side by side
            from urllib.parse import quote, urlsplit
            sp = urlsplit(url)
            url = f"{sp.scheme}://{sp.netloc}/__prepfix/devices?u=" + quote(sp.path + f"#pages/{start}", safe="")
            full = PS.open_full_screen(url, core.DATA_DIR)
        else:
            full = PS.open_full_screen(url + f"#pages/{start}", core.DATA_DIR)
        n = len((marks or {}).get("moved", []))
        self.run.log(("Preview final (" + (f"{n} moved lesson box(es) marked MOVED" if n else "no lessons moved") + ")"
                      if final else "Preview") + f" open on this computer: {url}  — nothing is published."
                     + ("" if full else "  (Press F11 in the browser for full screen.)"))
        if not self.ran:                                         # looking at it counts as the Run (Publish unlocks)
            self.ran = True
            self.applied_con = False
            self.update_pub_state()

    def preview_published(self, code, tid, name, entry=None):
        """A published timetable (or an earlier upload), clicked: shown like the app, phone and computer. What is open in PREPFIX does not change."""
        if PS.CLOSED["msg"]:
            messagebox.showerror("Preview", PS.CLOSED["msg"])
            return
        sch = self.pub.school(code)
        if not sch or getattr(self, "_pv_busy", False):
            return
        self._pv_busy = True
        self.run.log(f"👁 Opening “{name}” of {sch['name']}…")

        def show(doc):
            self._pv_busy = False
            if not doc or not doc.get("bundle"):
                messagebox.showinfo("Preview", f"“{name}” could not be opened. Check the internet and try again.")
                return
            live = not entry
            words = ("What teachers see now" if doc.get("web") else "The copy on this computer") if live else f"Upload of {when(entry['when'])}"
            phones = self.pub.mobile_on(sch)
            try:
                url = self.pv.show(sch["code"], sch["name"], doc["bundle"], name, None, desktop=not phones, published=words,
                                   head="PUBLISHED" if live else "UPLOAD")
            except Exception as e:
                messagebox.showerror("Preview", f"The preview could not start: {e}")
                return
            if phones:
                from urllib.parse import quote, urlsplit
                sp = urlsplit(url)
                url = f"{sp.scheme}://{sp.netloc}/__prepfix/devices?u=" + quote(sp.path, safe="")
            PS.open_full_screen(url, core.DATA_DIR)
            self.run.log(f"👁 “{name}” of {sch['name']} is open ({words}). Nothing was changed.")

        def job():
            try:
                doc = self.pub.record_doc(entry) if entry else self.pub.published_doc(code, tid)
            except Exception:
                doc = None
            self.run.ui(lambda: show(doc))
        threading.Thread(target=job, daemon=True).start()

    # ---- TOOLKIT PASSWORD: Cyrus's PREPFIX opens only with it; delete / suspend / restore / send ask for it again ----
    def _pw_box(self, title, lines, fields=1, forgot=False, err="", phone_field=False, plain=False):
        """A small password window. Returns the typed password(s), "FORGOT", or None (cancel).
        A mistake is shown in red inside the window itself (a separate message could open behind the opening
        screen and PREPFIX would look stuck)."""
        sp = getattr(self.root, "_splash", None)
        if sp is not None and getattr(sp, "w", None) is not None:
            try:
                sp.w.withdraw()                       # the opening screen steps aside while the password is asked
            except tk.TclError:
                pass
        d = tk.Toplevel(self.root)
        d.title(title)
        d.configure(bg=U.CREAM)
        d.resizable(False, False)
        res = {"v": None}
        school = U.school_name()
        if school:                                       # a school's copy says whose it is before the password too
            tk.Label(d, text=school, bg=U.CREAM, fg=U.GREEN, font=("Segoe UI Black", 15), justify="left", wraplength=380).pack(
                anchor="w", padx=18, pady=(16, 0))
        tk.Label(d, text=lines, bg=U.CREAM, font=("Segoe UI", 11), justify="left", wraplength=380).pack(
            anchor="w", padx=18, pady=(16, 8))
        if err:
            tk.Label(d, text="✖ " + err, bg=U.CREAM, fg="#B5463A", font=("Segoe UI Semibold", 11), justify="left",
                     wraplength=380).pack(anchor="w", padx=18, pady=(0, 8))
        es = []
        for i in range(fields):
            if fields > 1:
                tk.Label(d, text=("Password" if i == 0 else "Type it again"), bg=U.CREAM, fg="#667085").pack(
                    anchor="w", padx=18)
            e = ttk.Entry(d, show="" if plain else "•", width=32, font=("Segoe UI", 12))
            e.pack(padx=18, pady=(0, 8), anchor="w")
            es.append(e)
        if not plain:                                    # many "forgotten" passwords are only typing mistakes: let them be seen
            see = tk.BooleanVar(value=False)
            boxes = list(es)
            tk.Checkbutton(d, text="👁  Show what I type", variable=see, bg=U.CREAM, activebackground=U.CREAM, font=("Segoe UI", 10),
                           command=lambda: [b.configure(show="" if see.get() else "•") for b in boxes]).pack(anchor="w", padx=14, pady=(0, 6))
        if phone_field:                                  # the admin's number: used if the password is forgotten
            tk.Label(d, text="Your phone number (if you forget the password, type this number to make a new one)",
                     bg=U.CREAM, fg="#667085", wraplength=380, justify="left").pack(anchor="w", padx=18)
            e = ttk.Entry(d, width=32, font=("Segoe UI", 12))
            e.pack(padx=18, pady=(0, 8), anchor="w")
            es.append(e)
        bar = tk.Frame(d, bg=U.CREAM)
        bar.pack(fill="x", padx=18, pady=(4, 14))

        def ok(_=None):
            res["v"] = [e.get() for e in es] if len(es) > 1 else es[0].get()
            d.destroy()

        def fg():
            res["v"] = "FORGOT"
            d.destroy()
        ttk.Button(bar, text="OK", style="Accent.TButton", command=ok).pack(side="right")
        ttk.Button(bar, text="Cancel", command=d.destroy).pack(side="right", padx=8)
        if forgot:
            ttk.Button(bar, text=forgot if isinstance(forgot, str) else "Forgot password?", command=fg).pack(side="left")
        for e in es:
            e.bind("<Return>", ok)
        d.bind("<Escape>", lambda e: d.destroy())
        try:
            d.attributes("-topmost", True)
        except tk.TclError:
            pass
        d.grab_set()

        U.type_here(d, es[0], front="locked itself" not in lines)                            # the keyboard types straight into the box: no need to click it first
        self.root.wait_window(d)
        return res["v"]

    def _new_tk_password(self, why):
        err = ""
        ask_ph = False                                   # (an email is asked for after it instead)
        while True:
            v = self._pw_box("PREPFIX — password", why + "\n\nChoose a password (at least 4 characters). You will "
                             "type it to open PREPFIX and before deleting, suspending, restoring or sending to phones.", 2,
                             err=err, phone_field=ask_ph)
            if v is None:
                return False
            if v[0] != v[1]:
                err = "The two passwords are not the same. Try again."
                continue
            weak = SEC.password_weakness(v[0])
            if weak and not messagebox.askyesno("PREPFIX — weak password", f"This password is weak: {weak}.\n\n"
                                                "Choose a stronger one? (Yes = choose again, No = keep it anyway)"):
                weak = ""
            if weak:
                err = "Choose a stronger password (8+ characters, not a common word)."
                continue
            if ask_ph and not LOCK.normalize_phone(v[2]):
                err = "Type your phone number, e.g. 0712 345 678. You will need it if you forget the password."
                continue
            try:
                self.pub.set_tk_password(v[0])
                if self.pub.is_school:                   # the app's Cover list asks for the new one from now on
                    threading.Thread(target=self.pub.send_cover_pw, daemon=True).start()
                if ask_ph:
                    self.pub.set_tk_phone(v[2])
            except core.PublishError as e:
                err = str(e)
                continue
            try:
                self.pub.autosave()
            except Exception:
                pass
            if self.pub.is_school:
                self._offer_mail(True)
            return True

    def _idle_start(self):
        """Auto-lock (off unless set in the Security Centre): after N idle minutes PREPFIX hides and asks for the password."""
        import time as _t
        self._last_use = _t.time()
        self._idle_busy = False
        for ev in ("<Motion>", "<Key>", "<Button>", "<MouseWheel>"):
            self.root.bind_all(ev, lambda e: setattr(self, "_last_use", _t.time()), add="+")

        def tick():
            try:
                m = SEC.idle_minutes()
                if m and not self._idle_busy and _t.time() - self._last_use > m * 60:
                    self._idle_busy = True
                    self._idle_lock()
                    self._idle_busy = False
                    self._last_use = _t.time()
                self.root.after(10000, tick)
            except tk.TclError:
                pass
        self.root.after(10000, tick)
        self.root.after(5000, self._mfa_nudge)
        self.root.after(2500, self._start_checks)

    def _start_checks(self):
        """At every start: the sign-in report, then a check that PREPFIX's own files are still the trusted ones."""
        try:
            note = getattr(SEC, "recovery_note", lambda: "")()      # the security record had to be taken from its copy
            if note:
                self.run.log("⚠ " + note)
                messagebox.showwarning("PREPFIX — security record", note)
        except Exception:
            pass
        try:
            text, bad = SEC.signin_report()
            self.run.log(("⚠ " if bad else "🔒 ") + text)
            if bad:
                messagebox.showwarning("PREPFIX — sign-in report", text + "\n\nIf this was not you, someone has been trying to open PREPFIX "
                                       "on this computer. Open the Security Centre and read the audit log.")
        except Exception:
            pass
        try:
            first, ch, ad, rm = SEC.tamper_check()
            if ch or ad or rm:
                body = "\n".join([*(f"changed:  {x}" for x in ch[:12]), *(f"new:  {x}" for x in ad[:12]), *(f"missing:  {x}" for x in rm[:12])])
                if messagebox.askyesno("PREPFIX — program files changed", "These program files are different from the last time:\n\n" + body +
                                       "\n\nDid YOU just update PREPFIX (for example with a new version from Cyrus or from this chat)?\n\n"
                                       "Yes = trust these files from now on.\nNo = keep the warning; do not publish until you know why."):
                    if self.need_pw("Trust the changed program files."):   # nobody else can quietly accept changed files
                        SEC.tamper_accept()
                    else:
                        SEC.audit("ALERT", "changed program files NOT accepted (no password)")
        except Exception:
            pass

    def _mfa_nudge(self):
        """Once a day, while 2-step is still off: offer to switch it on (No = carry on as before)."""
        try:
            if not SEC.mfa_enabled() and SEC.nudge_due():
                if messagebox.askyesno("PREPFIX — extra protection", "Your PREPFIX only needs a password. Add a second step "
                                       "(a 6-digit code from your phone) for signing in and for sensitive actions such as "
                                       "deleting a school or publishing?\n\nSwitch it on now?"):
                    self.open_security()                      # the password is asked, as everywhere in security
        except tk.TclError:
            pass

    def _idle_lock(self):
        SEC.audit("auth", "auto-locked (idle)")
        self.root.withdraw()
        err = ""
        while True:
            if SEC.lockout_left():
                messagebox.showwarning("PREPFIX", "Too many wrong passwords. PREPFIX will close.")
                self.root.destroy()
                return
            if SEC.mfa_enabled():
                if self._code_only("PREPFIX — locked", "PREPFIX locked itself after a while without use. "
                                                       "Type the 6-digit code from your authenticator app."):
                    SEC.login_ok()
                    self.root.deiconify()
                    return
                self.root.destroy()
                return
            v = self._pw_box("PREPFIX — locked", "PREPFIX locked itself after a while without use. Type your password.", err=err, forgot=True)
            if v is None:
                self.root.destroy()
                return
            if v == "FORGOT":
                if self._forgot():
                    SEC.login_ok()
                    self.root.deiconify()
                    return
                err = ""
                continue
            if v != "FORGOT" and self.pub.check_tk_password(v):
                if SEC.mfa_enabled():
                    c = self._pw_box("PREPFIX — 2-step check", "Type the 6-digit code from your authenticator app.", plain=True)
                    if c is None or not SEC.mfa_verify(c):
                        SEC.login_failed()
                        err = "That code is not right."
                        continue
                SEC.login_ok()
                self.root.deiconify()
                return
            SEC.login_failed()
            err = "Wrong password."

    def open_security(self):
        """The Security Centre: opening it, and EVERY switch, check or page inside it, asks for the password."""
        if self.pub.has_tk_password() or self.pub.ready:
            if not self.need_pw("Open the Security Centre."):
                SEC.audit("ALERT", "Security Centre: opening refused (no password)")
                return
        SEC.audit("auth", "Security Centre opened")
        try:
            SECUI.open_centre(self.root, self.pub, gate=self.need_pw)
        except TypeError:                                  # a school copy's stand-in takes no gate
            SECUI.open_centre(self.root, self.pub)

    def _code_only(self, title, msg):
        """2FA is ON: the 6-digit code from the authenticator app (or a recovery code) is the only thing asked - no password.
        Returns True / False(cancelled or failed). A code already accepted in this 30-second window is not asked again."""
        import time as _t
        if getattr(self, "_mfa_step", None) == int(_t.time()) // 30:
            return True
        err = ""
        can = bool(not self.pub.is_school and self.pub.owner_key() and hasattr(SEC, "mfa_new_recovery"))
        help_now = can and SEC.recent_fails()               # wrong codes last time too: the way out shows at once
        for _m in range(4 if can else 3):
            c = self._pw_box(title, msg, plain=True, err=err, forgot="Can't get a code?" if help_now or (can and _m == 3) else False)
            if c is None:
                return False
            if c == "FORGOT":
                return self._lost_code()
            if SEC.mfa_verify(c):
                self._mfa_step = int(_t.time()) // 30
                return True
            err = "That code is not right, or was already used. Wait for the new code on your phone and try again."
            if can and _m == 2:
                err += " If the codes keep failing, set this computer's clock to automatic, or press “Can't get a code?”."
        SEC.login_failed()
        return False

    def _lost_code(self):
        """The phone is lost or its codes keep failing: the PREPFIX password AND the owner key, both right, give 8 new
        recovery codes and open PREPFIX. Nothing is ever shown for wrong tries alone, and wrong ones count to the lockout."""
        import time as _t
        err = ""
        for _m in range(3):
            p = self._pw_box("PREPFIX — can't get a code", "Prove it is you. First type your PREPFIX password.", err=err)
            if p is None:
                return False
            k = self._pw_box("PREPFIX — can't get a code", "Now type your OWNER KEY (the same key as in Setup).")
            if k is None:
                return False
            good = self.pub.check_tk_password(p)
            if hmac.compare_digest(k.strip().encode("utf-8"), self.pub.owner_key().encode("utf-8")) and good:
                codes = SEC.mfa_new_recovery()
                if not codes:
                    return False
                self._show_codes(codes)
                self._mfa_step = int(_t.time()) // 30
                return True
            SEC.login_failed()
            if SEC.lockout_left():
                messagebox.showwarning("PREPFIX", "Too many wrong tries. PREPFIX is locked for a while.")
                return False
            err = "The password or the owner key is not right."          # never says which one
        return False

    def _show_codes(self, codes):
        d = tk.Toplevel(self.root)
        d.title("PREPFIX — your new recovery codes")
        d.configure(bg=U.CREAM)
        d.resizable(False, False)
        tk.Label(d, text="Write these 8 codes on paper now. They are shown only once, and your old ones no longer work.\n"
                         "Each one opens PREPFIX once, in place of the 6-digit code.", bg=U.CREAM, font=("Segoe UI", 11),
                 justify="left", wraplength=420).pack(anchor="w", padx=18, pady=(16, 8))
        t = tk.Text(d, width=24, height=4, font=("Consolas", 16), relief="solid", bd=1, padx=12, pady=8)
        t.insert("1.0", "\n".join(f"{codes[i]}    {codes[i + 4]}" for i in range(4)))
        t.config(state="disabled")
        t.pack(padx=18, pady=4)
        tk.Label(d, text="New phone? Open the Security Centre, switch 2FA off and on again (use a recovery code when it asks), "
                         "and scan the new QR code.", bg=U.CREAM, fg="#667085", justify="left", wraplength=420).pack(
            anchor="w", padx=18, pady=(8, 4))
        ttk.Button(d, text="I have written them down", style="Accent.TButton", command=d.destroy).pack(pady=(6, 16))
        try:
            d.attributes("-topmost", True)
        except tk.TclError:
            pass
        d.grab_set()
        for ms in (60, 250, 600):
            d.after(ms, lambda: d.winfo_exists() and d.lift())
        self.root.wait_window(d)

    def owner_login(self):
        if not self.pub.has_tk_password():
            return self._new_tk_password("Protect your PREPFIX with a password.")
        if SEC.mfa_enabled() and not SEC.lockout_left():     # 2FA on: just the code from the authenticator app
            if self._code_only("PREPFIX — sign in", "Type the 6-digit code shown in your authenticator app "
                                                   "(or one recovery code)."):
                SEC.login_ok()
                SEC.startup()
                self._offer_mail()
                return True
            return False
        err = ""
        wait = SEC.lockout_left()
        if wait:                                       # too many wrong tries earlier: wait, even after closing PREPFIX
            if SEC.mfa_enabled():
                messagebox.showwarning("PREPFIX", f"Too many wrong tries. Try again in {wait // 60 + 1} minute(s).")
                return False
            return self._forgot_in(f"Too many wrong passwords: wait {wait // 60 + 1} minute(s), or make a new one here now.")
        for tries in range(6):
            if tries == 5:                               # 5 wrong ones: not the end, a new password can be made here
                return self._forgot_in("5 wrong passwords. Make a new one here.")
            v = self._pw_box("PREPFIX — sign in",
                             ("✓ PREPFIX has just updated itself to the newest version. Nothing is wrong.\n"
                              "Type your PREPFIX password to continue.") if getattr(self, "just_updated", False)
                             else "Type your PREPFIX password.", forgot=True, err=err)
            if v is None:
                return False
            if v == "FORGOT":
                if self._forgot_in(""):
                    return True
                err = ""
                continue
            if self.pub.check_tk_password(v):
                if SEC.mfa_enabled():                  # second step: the 6-digit code from the phone (or a recovery code)
                    merr = ""
                    for _m in range(3):
                        c = self._pw_box("PREPFIX — 2-step check", "Type the 6-digit code from your authenticator app "
                                         "(or one recovery code).", plain=True, err=merr)
                        if c is None:
                            return False
                        if SEC.mfa_verify(c):
                            import time as _t
                            self._mfa_step = int(_t.time()) // 30
                            break
                        merr = "That code is not right."
                    else:
                        SEC.login_failed()
                        return False
                SEC.login_ok()
                SEC.startup()
                self._offer_mail()
                return True
            SEC.login_failed()
            if SEC.lockout_left():
                return self._forgot_in("5 wrong passwords. Make a new one here.")
            left = 4 - tries
            err = f"Wrong password. {left} more tr{'ies' if left != 1 else 'y'}." + self.pub.pw_changed() + (" Forgotten it? Press “Forgot password?”." if tries else "") if left else ""
        return False

    def _forgot_in(self, why):
        """The same at sign-in: a new password made here opens PREPFIX."""
        if not self._forgot(why):
            return False
        SEC.login_ok()
        SEC.startup()
        return True

    def _forgot(self, why=""):
        """FORGOT PASSWORD, all in one window: prove who you are, type the new password twice, done. Returns True when it is made.
        A school: the phone number saved with the password (or Cyrus's code of the day). Cyrus: the code on his phone, or the owner key."""
        school = self.pub.is_school
        d = tk.Toplevel(self.root)
        d.title("PREPFIX — make a new password")
        d.configure(bg=U.CREAM)
        d.resizable(False, False)
        res = {"ok": False, "code": False}
        P = dict(anchor="w", padx=18)
        lab = lambda t, **k: tk.Label(d, text=t, bg=U.CREAM, justify="left", wraplength=430, **k)
        lab("Make a new password", fg=U.GREEN, font=("Segoe UI Black", 15)).pack(pady=(14, 2), **P)
        if why:
            lab(why, fg="#B5463A", font=("Segoe UI Semibold", 11)).pack(pady=(0, 6), **P)
        mail = {"to": self.pub.s.get("tk_mail") or ""} if school else {}
        if school:
            q = "1.  The code sent to your email"
            tip = f"No email, or it does not come? Call Cyrus Ireri, {core.LOCKED_CONTACT}, and type his code here."
            line = lab("", fg="#176548", font=("Segoe UI Semibold", 11))
            send = ttk.Button(d, text="", style="Accent.TButton")

            def shown():
                if mail["to"]:
                    send.configure(text=f"📧  Send a code to {mail['to']}")
                    send.pack(pady=(6, 4), before=line, **P)
                    line.configure(text="Press the button, then open that email. Look in Spam too.", fg="#667085")
                else:
                    send.pack_forget()
                    line.configure(text=f"No email was saved for this school.\nCall Cyrus Ireri, {core.LOCKED_CONTACT}, for today's code.", fg=U.NAVY)

            def sent(ok, j):
                send.configure(state="normal", text="📧  Send another code")
                line.configure(text=f"✓ Code sent to {j.get('to') or mail['to']}. Look in Spam too. It works for 15 minutes." if ok else "✖ " + str(j),
                               fg="#176548" if ok else "#B5463A")
                if ok:
                    who.focus_force()

            def go_send():
                send.configure(state="disabled")
                line.configure(text="Sending…", fg="#667085")
                self._mail_bg(d, lambda: self.pub.tk_mail("forgot"), sent)
            send.configure(command=go_send)
            line.pack(pady=(4, 4), **P)
            shown()
            if not mail["to"]:                            # another computer: the service knows whether there is one
                self._mail_bg(d, lambda: self.pub.tk_mail("status"), lambda ok, j: ok and j.get("email") and (mail.update(to=j["email"]), shown()))
        else:
            q, tip = "1.  The code on your phone", "On your phone: My schools  →  🔑 New password for my PC.  Or type your owner key here."
        lab(q, font=("Segoe UI Semibold", 11)).pack(pady=(6, 0), **P)
        who = ttk.Entry(d, width=36, font=("Segoe UI", 13))
        who.pack(pady=(2, 0), **P)
        if tip:
            lab(tip, fg="#667085", font=("Segoe UI", 10)).pack(pady=(2, 0), **P)
        lab("2.  Your new password (at least 4 characters)", font=("Segoe UI Semibold", 11)).pack(pady=(12, 0), **P)
        p1 = ttk.Entry(d, width=36, show="•", font=("Segoe UI", 13))
        p1.pack(pady=(2, 0), **P)
        lab("3.  Type it again", font=("Segoe UI Semibold", 11)).pack(pady=(10, 0), **P)
        p2 = ttk.Entry(d, width=36, show="•", font=("Segoe UI", 13))
        p2.pack(pady=(2, 2), **P)
        see = tk.BooleanVar(value=False)
        tk.Checkbutton(d, text="👁  Show what I type", variable=see, bg=U.CREAM, activebackground=U.CREAM, font=("Segoe UI", 10),
                       command=lambda: [b.configure(show="" if see.get() else "•") for b in (p1, p2)]).pack(anchor="w", padx=14)
        msg = lab("", fg="#B5463A", font=("Segoe UI Semibold", 11))
        msg.pack(pady=(2, 0), **P)

        def bad(t, box):
            msg.configure(text="✖ " + t)
            box.focus_force()
            box.selection_range(0, "end")

        def ok(_=None):                                  # what is typed stays: only the wrong box is asked again
            a, b = p1.get(), p2.get()
            whole = re.search(r"password:\s*([0-9A-Fa-f]{6})\b", who.get()) if school else None
            if whole:                                    # the whole WhatsApp message was pasted: only its code is kept
                who.delete(0, "end")
                who.insert(0, whole.group(1))
            if not who.get().strip():
                return bad("Type the code from your email first (number 1)." if school else "Fill in number 1 first.", who)
            if len(a) < 4:
                return bad("The new password needs at least 4 characters.", p1)
            if a != b:
                return bad("The two passwords are not the same. Type it again.", p2)
            weak = SEC.password_weakness(a)
            if weak and res.get("weak") != a:
                res["weak"] = a
                return bad(f"This password is weak: {weak}. Choose a stronger one, or press Save again to keep it.", p1)
            if self.pub.forgot_wait():
                return bad(f"Too many wrong tries. Wait {self.pub.forgot_wait()} minute(s), then try again.", who)
            msg.configure(text="Checking…")
            d.update_idletasks()
            try:
                right = self.pub.forgot_ok(who.get())
            except core.PublishError as e:               # no internet: not a wrong try
                return bad(str(e), who)
            if not right:
                w = self.pub.forgot_wait()
                SEC.audit("ALERT", "Forgot password: wrong proof")
                return bad((f"Too many wrong tries. Wait {w} minute(s), then try again." if w else
                            "That code is not right. Check it and try again." + ("" if school else " This computer's time must be right too.")), who)
            res["code"] = school and self.pub.reset_code_ok(who.get())
            self.pub.set_tk_password(a)
            res["ok"] = True
            d.destroy()
        bar = tk.Frame(d, bg=U.CREAM)
        bar.pack(fill="x", padx=18, pady=(8, 14))
        ttk.Button(bar, text="Save the new password", style="Accent.TButton", command=ok).pack(side="right")
        ttk.Button(bar, text="Cancel", command=d.destroy).pack(side="right", padx=8)
        for e in (who, p1, p2):
            e.bind("<Return>", lambda _e, n={who: p1, p1: p2}.get(e): n.focus_set() if n else ok())
        d.bind("<Escape>", lambda e: d.destroy())
        sp = getattr(self.root, "_splash", None)
        try:
            if sp is not None and getattr(sp, "w", None) is not None:
                sp.w.withdraw()                          # (the opening screen steps aside)
            d.attributes("-topmost", True)
        except tk.TclError:
            pass
        d.update_idletasks()
        d.geometry(f"+{max(0, (d.winfo_screenwidth() - d.winfo_reqwidth()) // 2)}+{max(0, (d.winfo_screenheight() - d.winfo_reqheight()) // 3)}")
        d.grab_set()
        U.type_here(d, who)
        self.root.wait_window(d)
        if not res["ok"]:
            return False
        SEC.audit("ALERT", "a new PREPFIX password was made with Forgot password")
        self.pub.s.set("tk_pw_forgot_at", datetime.now().isoformat(timespec="minutes"))     # told to anyone whose old password then fails
        if school:                                       # the app's Cover list asks for the new one from now on
            threading.Thread(target=self.pub.send_cover_pw, daemon=True).start()
        try:
            self.pub.autosave()
        except Exception:
            pass
        if res["code"]:                                  # no email, or it was lost: save one now, so that next time no call is needed
            self._add_tk_mail("You had to call this time. Add an email, and next time a code comes there.")
        return True

    def _mail_bg(self, d, work, done):
        """Ask the service without freezing the window d. done(ok, answer or the reason in plain words)."""
        box = []

        def run():
            try:
                box.append((True, work()))
            except core.PublishError as e:
                box.append((False, str(e)))
            except Exception:
                box.append((False, "It did not work just now. Check the internet and try again."))

        def look():
            try:
                if not d.winfo_exists():
                    return
                if box:
                    return done(*box[0])
                d.after(150, look)
            except tk.TclError:
                pass
        threading.Thread(target=run, daemon=True).start()
        d.after(150, look)

    def _offer_mail(self, now=False):
        """A school's copy with no email for a forgotten password: offered after signing in, once a week, three times at most."""
        s = self.pub.s
        if not self.pub.is_school or s.get("tk_mail"):
            return
        try:
            n, at = int(s.get("tk_mail_n") or 0), float(s.get("tk_mail_at") or 0)
        except (TypeError, ValueError):
            n, at = 0, 0
        if not now and (n >= 3 or datetime.now().timestamp() - at < 7 * 86400):
            return
        s.set("tk_mail_n", n + 1)
        s.set("tk_mail_at", datetime.now().timestamp())
        self._add_tk_mail("", later=True)

    def change_tk_mail(self):
        if self.need_pw("Change the email for a forgotten password."):
            self._add_tk_mail("")

    def _add_tk_mail(self, why="", later=False):
        """The email for a forgotten password, all in one window: type it, press Send, type the code that came. Returns True when it is saved."""
        d = tk.Toplevel(self.root)
        d.title("PREPFIX — your email")
        d.configure(bg=U.CREAM)
        d.resizable(False, False)
        res = {"ok": False}
        P = dict(anchor="w", padx=18)
        lab = lambda x, **k: tk.Label(d, text=x, bg=U.CREAM, justify="left", wraplength=430, **k)
        lab("Your email for a forgotten password", fg=U.GREEN, font=("Segoe UI Black", 15)).pack(pady=(14, 2), **P)
        have = self.pub.s.get("tk_mail") or ""
        lab((why + "\n\n" if why else "") + "If you ever forget the PREPFIX password, a code is sent to this email and you make a new one yourself."
            + (f"\n\nSaved now: {have}" if have else ""), font=("Segoe UI", 11)).pack(pady=(0, 6), **P)
        lab("1.  Your email", font=("Segoe UI Semibold", 11)).pack(pady=(6, 0), **P)
        e1 = ttk.Entry(d, width=36, font=("Segoe UI", 13))
        e1.pack(pady=(2, 4), **P)
        b1 = ttk.Button(d, text="📧  Send me a code", style="Accent.TButton")
        b1.pack(**P)
        lab("2.  The code in that email (6 numbers)", font=("Segoe UI Semibold", 11)).pack(pady=(12, 0), **P)
        e2 = ttk.Entry(d, width=14, font=("Segoe UI", 13))
        e2.pack(pady=(2, 0), **P)
        msg = lab("", fg="#B5463A", font=("Segoe UI Semibold", 11))
        msg.pack(pady=(6, 0), **P)
        say = lambda x, good=False: msg.configure(text=x, fg="#176548" if good else "#B5463A")

        def sent(ok, j):
            b1.configure(state="normal", text="📧  Send another code")
            if ok:
                say(f"✓ Code sent to {e1.get().strip()}. Look in Spam too.", True)
                e2.focus_force()
            else:
                say("✖ " + str(j))

        def send(_=None):
            m = e1.get().strip()
            if not re.match(r"^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$", m):
                say("✖ " + self.pub.MAIL_SAY["bad-email"])
                return e1.focus_force()
            b1.configure(state="disabled")
            say("Sending…", True)
            self._mail_bg(d, lambda: self.pub.tk_mail("start", email=m), sent)

        def saved(ok, j):
            b2.configure(state="normal")
            if not ok:
                return say("✖ " + str(j))
            res["ok"] = True
            d.destroy()

        def save(_=None):
            c = re.sub(r"\D", "", e2.get())
            if len(c) != 6:
                say("✖ Press Send first, then type the 6 numbers in the email.")
                return (e2 if e1.get().strip() else e1).focus_force()
            b2.configure(state="disabled")
            say("Checking…", True)
            self._mail_bg(d, lambda: self.pub.tk_mail("verify", code=c), saved)
        b1.configure(command=send)
        bar = tk.Frame(d, bg=U.CREAM)
        bar.pack(fill="x", padx=18, pady=(10, 14))
        b2 = ttk.Button(bar, text="Save my email", style="Accent.TButton", command=save)
        b2.pack(side="right")
        ttk.Button(bar, text="Later" if later else "Cancel", command=d.destroy).pack(side="right", padx=8)
        if later:
            tk.Label(bar, text="Later: Backup & password → Email", bg=U.CREAM, fg="#667085", font=("Segoe UI", 9)).pack(side="left")
        e1.bind("<Return>", send)
        e2.bind("<Return>", save)
        d.bind("<Escape>", lambda e: d.destroy())
        sp = getattr(self.root, "_splash", None)
        try:
            if sp is not None and getattr(sp, "w", None) is not None:
                sp.w.withdraw()
            d.attributes("-topmost", True)
        except tk.TclError:
            pass
        d.update_idletasks()
        d.geometry(f"+{max(0, (d.winfo_screenwidth() - d.winfo_reqwidth()) // 2)}+{max(0, (d.winfo_screenheight() - d.winfo_reqheight()) // 3)}")
        d.grab_set()
        U.type_here(d, e1)
        self.root.wait_window(d)
        if res["ok"]:
            SEC.audit("info", "an email for a forgotten password was saved")
            try:
                self.pub.autosave()
            except Exception:
                pass
        return res["ok"]

    def setup_guard(self, what):
        """Setup (once) is locked: EVERY change in it asks for the owner's PREPFIX password (and the 6-digit code when
        2-step is on), every time. Every change is written to the Security record, and a refused one is marked ALERT."""
        if not self.pub.has_tk_password() and not self.pub.ready:
            return True                                    # a brand-new copy: nothing to protect yet
        if self.need_pw(f"Setup is locked.\n\n{what}"):
            SEC.audit("setup", f"Setup change allowed: {what[:60]}")
            return True
        SEC.audit("ALERT", f"Setup change refused (no password): {what[:60]}")
        return False

    def _protect_setup_now(self):
        """Right after a first set-up / import: no password yet -> make one now, so Setup is locked from here on."""
        if not self.pub.has_tk_password():
            messagebox.showinfo("Lock Setup", "Now make your PREPFIX password. From now on, nothing in Setup can be "
                                              "changed without it.")
            self._new_tk_password("Protect Setup with a password.")

    def need_pw(self, what):
        """Actions that change what teachers see (publish changes, teachers' list…) ask for the password, on every copy."""
        if not self.pub.has_tk_password():
            messagebox.showinfo("Password needed", f"{what}\n\nThis needs a PREPFIX password, so nobody else can do it. "
                                                   "Make one now.")
            return bool(self._new_tk_password("Protect PREPFIX with a password."))
        if SEC.mfa_enabled():                              # 2FA on: the authenticator code replaces the password
            if self._code_only("PREPFIX — 2-step check", f"{what}\n\nType the 6-digit code from your authenticator app."):
                return True
            SEC.audit("ALERT", f"2-step check failed for: {what[:50]}")
            messagebox.showerror("2-step check", "The code was not right. Nothing was done.")
            return False
        v = self._pw_box("Password needed", f"{what}\n\nType your PREPFIX password to continue.", forgot=True)
        if v is None:
            return False
        if v == "FORGOT":
            return self._forgot()                          # who he is was proved there, and the new password typed twice
        if self.pub.check_tk_password(v):
            if SEC.mfa_enabled():                              # password AND a 6-digit code; a code covers actions until it changes
                import time as _t
                if getattr(self, "_mfa_step", None) == int(_t.time()) // 30:
                    return True                                # the code just accepted is still the current one
                err = ""
                for _m in range(3):
                    c = self._pw_box("PREPFIX — 2-step check", f"{what}\n\nType the 6-digit code from your authenticator app. "
                                     "A code you give covers your actions until it changes on your phone (30 seconds).",
                                     plain=True, err=err)
                    if c is None:
                        return False
                    if SEC.mfa_verify(c):
                        self._mfa_step = int(_t.time()) // 30
                        return True
                    err = "That code is not right, or was already used. Wait for the new code and try again."
                SEC.audit("ALERT", f"2-step check failed 3 times for: {what[:50]}")
                messagebox.showerror("2-step check", "The code was not right. Nothing was done.")
                return False
            return True
        SEC.audit("auth", f"wrong password for action: {what[:50]}")
        messagebox.showerror("Password", "Wrong password. Nothing was done.")
        return False

    def show_reset_code(self):
        code = self.selected_code()
        sch = self.pub.school(code) if code else None
        if not sch:
            messagebox.showinfo("Password reset code", "First click the school in the list.")
            return
        if not self.need_pw("Show a password reset code for a school."):
            return
        c = self.pub.reset_code(code)
        if messagebox.askyesno("Password reset code", f"{sch['name']}\n\nToday's reset code:   {c}\n\nThe school presses “Forgot "
                               "password?” in its PREPFIX and types this code (it works today and tomorrow).\n\nCopy a message with the code, to paste in WhatsApp?"):
            self.root.clipboard_clear()
            self.root.clipboard_append(f"{sch['name']}\nCode for a new PREPFIX password: {c}\nIn PREPFIX press Forgot password?, type this code, then "
                                       "your new password twice. It works today and tomorrow.")

    def change_tk_password(self):
        if self.need_pw("Change the PREPFIX password."):
            if self._new_tk_password("New password."):
                self.run.log("✔ PREPFIX password changed.")

    def front(self, w):
        """Bring a window in front of the full-screen PREPFIX window (on Windows it can open behind it)."""
        w.deiconify()
        try:
            w.attributes("-topmost", True)
            w.after(400, lambda: w.attributes("-topmost", False))
        except tk.TclError:
            pass
        w.lift()
        w.focus_force()

    def open_rules(self):
        self.my.open()
        return
        self.con.refresh()
        self.refresh_ops()
        try:
            self.rules_win.state("zoomed")
        except tk.TclError:
            pass
        self.front(self.rules_win)

    def path_constraints(self):                      # kept for older callers
        self.check_ops()

    def path_fix(self):
        """PREPFIX does not move lessons (removed). Changes are made in FET / aSc / the school's file."""
        messagebox.showinfo("PREPFIX", "PREPFIX does not move lessons.\n\nMake the change in the timetable program "
                                       "(FET, aSc or the school's file), then import it again.")
        return
        if self.data is None:
            messagebox.showinfo("Fix", "Load a timetable first.")
            return
        mv = self.move
        if mv.board is not None and mv.board.moves:                  # moves waiting in "Move by hand": keep them first
            mv.use_changes(stay=True)
        rules, before = self.current_rules(), self.data
        self.run.log("🛠 Streamlining: PREPFIX moves lessons so the timetable keeps your rules (no clashes, no breaks)…")

        def go():
            last = [time.time()]

            def prog(done, total, text):
                if time.time() - last[0] > 3:
                    last[0] = time.time()
                    self.run.log("   🛠 " + text)
            res = AF.fix(before, rules, prog)
            self.run.ui(lambda: self.show_fix(res, before))
        self.run.run(go)

    def show_fix(self, res, before):
        sch = self.current_school() or {}
        if res["moves"]:
            self.apply_moves(res["data"], len(res["moves"]), extra="made by 🛠 Fix", stay=True)
        self.fix_left = res["left"]
        errs = [x for x in res["left"] if x["sev"] == K.ERR]
        b, a = res["before"], res["after"]
        self.run.log(f"🛠 Fix: {len(res['moves'])} move(s). Must-fix problems {b[0]} → {a[0]}"
                     + (f" ({a[0]} could not be fixed — marked in red on the preview)." if a[0] else " — every rule obeyed."))
        win = tk.Toplevel(self.root)
        win.title("Fix — what PREPFIX did")
        win.geometry("900x620")
        win.configure(bg=U.CREAM)
        win.transient(self.root)
        head = (f"✔ Fixed. {len(res['moves'])} lesson move(s); every must-pass rule is now obeyed." if not a[0] else
                f"{len(res['moves'])} lesson move(s). {b[0] - a[0]} of {b[0]} must-fix problem(s) fixed — "
                f"{a[0]} could NOT be fixed (listed in red with the rule, and marked in red on the preview).")
        if not res["moves"] and not b[0]:
            head = "Nothing to fix: the timetable already obeys every must-pass rule."
        tk.Label(win, text=head, bg=U.CREAM, fg=U.GREEN if not a[0] else U.RED, wraplength=860, justify="left",
                 font=("Segoe UI Semibold", 11)).pack(anchor="w", padx=14, pady=(12, 6))
        box = tk.Frame(win)
        box.pack(fill="both", expand=True, padx=14)
        sb = ttk.Scrollbar(box)
        sb.pack(side="right", fill="y")
        txt = tk.Text(box, wrap="word", font=("Segoe UI", 10), bg="white", relief="flat", padx=10, pady=8,
                      yscrollcommand=sb.set)
        txt.pack(fill="both", expand=True)
        sb.config(command=txt.yview)
        txt.tag_configure("h", font=("Segoe UI Semibold", 11), foreground=U.NAVY)
        txt.tag_configure("bad", foreground=U.RED, font=("Segoe UI Semibold", 10))
        txt.tag_configure("why", foreground="#7A5A00")
        txt.tag_configure("ok", foreground=U.GREEN)
        if errs:
            txt.insert("end", "COULD NOT BE FIXED — the rule each one breaks\n", "h")
            for num in sorted({x["num"] for x in errs}):
                its = [x for x in errs if x["num"] == num]
                txt.insert("end", f"\n● Rule {num}: {its[0]['rule']}\n", "bad")
                whys = {x["why"] for x in its}
                for x in its:
                    txt.insert("end", f"     – {x['msg']}.\n")
                    if len(whys) > 1:
                        txt.insert("end", f"        Why: {x['why']}\n", "why")
                if len(whys) == 1:
                    txt.insert("end", f"     Why: {its[0]['why']}\n", "why")
            txt.insert("end", "\n")
        if res["moves"]:
            txt.insert("end", f"MOVES MADE ({len(res['moves'])})\n", "h")
            for i, m in enumerate(res["moves"], 1):
                txt.insert("end", f"  {i}. {m}\n", "ok")
        warns = [x for x in res["left"] if x["sev"] != K.ERR]
        if warns:
            txt.insert("end", f"\nWARNINGS LEFT ({len(warns)}) — publishing is allowed\n", "h")
            for x in warns[:60]:
                txt.insert("end", f"  – Rule {x['num']}: {x['msg']}.\n")
        txt.configure(state="disabled")
        bar = tk.Frame(win, bg=U.CREAM)
        bar.pack(fill="x", padx=14, pady=10)

        def undo():
            self.data = before
            self.fix_left = None
            self.update_pub_state()
            self.run.log("↶ The fixes were undone — the timetable is as it was before 🛠 Fix.")
            win.destroy()

        def save():
            f = filedialog.asksaveasfilename(parent=win, defaultextension=".txt", initialfile=U.file_name("PREPFIX fix report", sch.get("name", "")),
                                             filetypes=[("Text", "*.txt")])
            if f:
                Path(f).write_text(AF.report_text(res, sch.get("name", "")) + f"\n\n{core.LOCKED_BRAND} · "
                                   f"{core.LOCKED_CONTACT}\n", encoding="utf-8")
        ttk.Button(bar, text="Save report…", command=save).pack(side="left")
        if res["moves"]:
            ttk.Button(bar, text="↶  Undo the fixes", command=undo).pack(side="left", padx=8)
        ttk.Button(bar, text="Close", command=win.destroy).pack(side="right")
        ttk.Button(bar, text="👁  Preview as printed" + (" (problems in red)" if errs else ""), style="Accent.TButton",
                   command=lambda: (win.destroy(), self.browser_preview(True))).pack(side="right", padx=8)

    def show_check_report(self, final=False):
        if self.data is None:
            return
        rep = CH.report(self.data)
        sch = self.current_school() or {}
        text = CH.report_text(rep, sch.get("name", ""))
        if final:
            n = len(PS.moved_cells(self.orig_data, self.data)) if self.orig_data is not None else 0
            con = "\n\nRULES IN OPERATION\n" + K.report_text(self.check_constraints())
            text = (f"FINAL CHECK — the timetable as it will be published"
                    f"{f' ({n} moved lesson box(es))' if n else ' (no lessons moved)'}\n\n") + text + con
        win = tk.Toplevel(self.root)
        win.title("Final check" if final else "Check report")
        win.geometry("860x600")
        win.configure(bg=U.CREAM)
        win.transient(self.root)
        tk.Label(win, text=rep["line"], bg=U.CREAM, fg=U.GREEN if not rep["problems"] else U.RED, wraplength=820,
                 justify="left", font=("Segoe UI Semibold", 11)).pack(anchor="w", padx=14, pady=(12, 6))
        box = tk.Frame(win)
        box.pack(fill="both", expand=True, padx=14)
        sb = ttk.Scrollbar(box)
        sb.pack(side="right", fill="y")
        txt = tk.Text(box, wrap="word", font=("Consolas", 10), bg="white", relief="flat", padx=10, pady=8,
                      yscrollcommand=sb.set)
        txt.pack(fill="both", expand=True)
        sb.config(command=txt.yview)
        txt.insert("1.0", text)
        txt.configure(state="disabled")
        bb = tk.Frame(win, bg=U.CREAM)
        bb.pack(fill="x", padx=14, pady=10)

        def save():
            f = filedialog.asksaveasfilename(parent=win, defaultextension=".txt", initialfile=U.file_name("PREPFIX check report", (self.current_school() or {}).get("name", "")),
                                             filetypes=[("Text", "*.txt")])
            if f:
                Path(f).write_text(text + f"\n\n{core.LOCKED_BRAND} {core.LOCKED_CONTACT}\n", encoding="utf-8")
        ttk.Button(bb, text="Save as text…", command=save).pack(side="left")
        ttk.Button(bb, text="Close", command=win.destroy).pack(side="right")

    def publish(self, auto=False):
        sch = self.current_school()
        if not auto and self.batch_window_busy():
            return
        if auto and (not self.data or not sch or not self.pub.ready):      # publishing by themselves: nothing to publish here - go on
            self.batch_mark("bad", "" if self.pub.ready else "The one-time Setup is not done yet.")
            return self.batch_after_publish()
        if sch and not self.data:                            # nothing imported now: publish the school's last timetable again
            return self.publish_again(sch)
        if not self.data or not sch:
            return
        if not self.ran and not auto:                        # preview first (except when publishing several by themselves)
            messagebox.showinfo("Preview first", "Look at the timetable before it goes to teachers:\n\n"
                                "press 👁 Preview (step 2 on “Import & Run”). Publish opens as soon as the preview has "
                                "opened.")
            return
        if not self.pub.ready:
            messagebox.showinfo("Setup", "Do the one-time Setup first.")
            if not getattr(self, "no_setup", False):
                self.nb.select(self.tab_set)
            return
        if not auto and not self.teachers_first():
            return
        # (the before / after look at moved lessons is optional now: it is no longer forced before publishing)
        tname = core.tt_name(self.tt_var.get())
        if len(tname) < 2:
            messagebox.showinfo("Timetable name", "Type a name for this timetable first.")
            return
        old = self.pub.existing_timetable(sch["code"], tname)
        d = self.data
        head = (f"REPLACE the timetable “{old['name']}” of {sch['name']}?\n(last published {when(old.get('updated', ''))})"
                if old else f"ADD a new timetable “{tname}” to {sch['name']}?\n(the school's other timetables stay as they are)")
        msg = (f"{head}\n\nTeachers: {len(d['teachers'])}   Classes: {len(d['classes'])}\n"
               f"Master: {len(d['days'])} days   Labs & Fields: {len(d['rooms'])}")
        lock = core.suggest_lock_words(sch["name"])
        if any(not fet_reader.institution_matches(v, lock) for v in d.get("institutions", {}).values()):
            if auto:
                self.batch_mark("bad", f"The timetable shows the school's name “{d['institution']}”, not {sch['name']}.")
                return self.batch_after_publish()
            messagebox.showerror("Wrong school", f"The FET timetable says “{d['institution']}”.\n\nIt cannot be "
                                 f"published to {sch['name']}. Choose the right school, or add that school's folder.")
            return
        if False and self.rules_op:                      # rules belong to FET / aSc now
            rep = self.ops_report()
            if rep is not None:
                msg += ("\n\n✔ Every rule in operation is kept." if not rep["errors"] else
                        f"\n\n⚠ {rep['errors']} rule(s) in operation broken (📋 Rules → Check). Publishing is allowed.")
        if not auto and not messagebox.askyesno("Publish", msg):
            return
        if auto:
            self.run.log(f"📤 Publishing “{tname}” ({'replaces the one of that name' if old else 'new'}) …")
        note = self.note_var.get().strip()

        rules_now = [r for r in self.current_rules() if r.get("type") in PHONE_RULES]
        org = self.origin(d)
        notes_now = self.tt_notes()

        def go():
            d["origin"] = org                                # the note on every timetable: FET as imported (A) / checked (B)
            d["notes"] = [{k: v for k, v in n.items() if k != "label"} for n in notes_now]
            d["rules"] = [dict(r) for r in rules_now]       # the phone's "Move / swap this lesson" screen keeps these
            d.pop("_fet_acts", None)
            if auto:                                     # by themselves: a problem with one never stops the others
                try:
                    res = self.pub.publish(sch["code"], tname, d, note, progress=self.run.progress)
                except Exception as e:
                    msg = "The internet dropped." if isinstance(e, (core.NetError, core.requests.RequestException)) else str(e) or repr(e)
                    self.run.log(f"✖ “{tname}” was NOT published: {e}")
                    self.run.ui(lambda: (self.batch_mark("bad", msg), self.batch_after_publish()))
                    return
                self.run.ui(lambda: self.batch_mark("ok"))
            else:
                res = self.pub.publish(sch["code"], tname, d, note, progress=self.run.progress)
            self._guide_done = d                                 # (the guide: this one is with the teachers now)
            self.run.log(f"✅ DONE — {'replaced' if res['replaced'] else 'added'} “{tname}” for {sch['name']}.  "
                         f"Link: {res['link']}")
            if self.batch_active():                      # several timetables: no box to click - straight to the next one
                self.run.ui(lambda: (self.school_changed(), self.batch_after_publish()))
            else:
                self.run.ui(lambda: (self.school_changed(), messagebox.showinfo(
                    "Published", f"“{tname}” is on the website for {sch['name']}.\n\nTeachers see it the next time they "
                                 f"open the app.\n\nLink: {res['link']}")))
        self.run.run(go)

    def publish_again(self, sch):
        """Publish WITHOUT importing or previewing: the timetable this computer last published for the school, as it was
        (e.g. after adding teachers' phones, or to send it out again). Preview stays available, never a must."""
        if not self.pub.ready:
            messagebox.showinfo("Setup", "Do the one-time Setup first.")
            return
        if not self.teachers_first():
            return
        last = self.pub.last_published(sch["code"])
        if not last:
            messagebox.showinfo("Publish", f"{sch['name']} has no timetable published from this computer yet.\n\n"
                                "Press 📥 Import timetable on “Import & Run” first, then 👁 Preview.")
            return
        entry, bundle = last[0]
        if len(last) > 1:
            names = "\n".join(f"  {i + 1}. {t['name']}  (published {when(t.get('updated', ''))})" for i, (t, _) in enumerate(last))
            k = simpledialog.askinteger("Publish again", f"{sch['name']} — which timetable?\n\n{names}\n\nType its number:",
                                        initialvalue=1, minvalue=1, maxvalue=len(last), parent=self.root)
            if not k:
                return
            entry, bundle = last[k - 1]
        if not messagebox.askyesno("Publish again", f"Publish “{entry['name']}” of {sch['name']} again, exactly as last "
                                   f"published ({when(entry.get('updated', ''))})?\n\nNo import or preview is needed. "
                                   f"Teachers get it (and an alert) at once."):
            return
        note = self.note_var.get().strip() if hasattr(self, "note_var") else ""

        def go():
            res = self.pub.publish(sch["code"], entry["name"], dict(bundle), note or entry.get("note", ""),
                                   progress=self.run.progress, action="published again")
            self.run.log(f"✅ DONE — published “{entry['name']}” again for {sch['name']}.  Link: {res['link']}")
            self.run.ui(lambda: (self.school_changed(), messagebox.showinfo(
                "Published", f"“{entry['name']}” is on the website again for {sch['name']}.\n\nLink: {res['link']}")))
        self.run.run(go)

    def undo(self):
        sch = self.current_school()
        if not sch:
            return
        old = self.pub.existing_timetable(sch["code"], self.tt_var.get())
        if not old or not self.pub.can_undo(sch["code"], old["id"]):
            messagebox.showinfo("Undo", "There is no earlier version of this timetable yet.")
            return
        if not messagebox.askyesno("Undo last publish", f"Put back the PREVIOUS version of “{old['name']}”?\n\n"
                                                         "(Pressing Undo again switches back to the newer one.)"):
            return
        if not self.need_pw("Restore the previous version of a timetable."):
            return

        def go():
            self.pub.undo(sch["code"], old["id"], progress=self.run.progress)
            self.run.log(f"✅ Previous version of “{old['name']}” restored.")
            self.run.ui(self.school_changed)
        self.run.run(go)

    def export_site(self):
        d = filedialog.askdirectory(title="Choose where to save the site folder (back-up)")
        if not d:
            return
        dest = Path(d) / f"timetable-site {datetime.now().strftime('%Y-%m-%d %H%M')}"

        def go():
            n = self.pub.export_site(dest)
            self.run.log(f"✔ Saved {n} school(s) with all their timetables to {dest}")
        self.run.run(go)


def tidy_folder() -> bool:
    """Cyrus's own PREPFIX folder: only "Start PREPFIX" (+ its icon) on top, everything else inside "program".
    Done once; then PREPFIX starts again from "program". Returns True when it restarted."""
    import shutil
    import subprocess
    import sys
    here = core.APP_DIR
    if here.name.lower() == "program" or not (here / "prepfix_core.py").is_file() or \
            (here / core.LICENCE_FILE).is_file() or (here / core.OLD_LICENCE_FILE).is_file():
        return False                                  # already tidy, or a school copy (tidied by Cyrus's PREPFIX)
    prog = here / "program"
    prog.mkdir(exist_ok=True)
    keep = {"program", "Start PREPFIX.bat", "Start PREPFIX.lnk", "PREPFIX Timetable Toolkit.lnk"}
    for item in list(here.iterdir()):
        if item.name in keep:
            continue
        try:
            shutil.move(str(item), str(prog / item.name))
        except OSError:
            pass
    try:
        if (here / "Start PREPFIX.bat").is_file():
            shutil.copyfile(here / "Start PREPFIX.bat", prog / "Start PREPFIX.bat")
        (here / "Start PREPFIX.bat").write_bytes(
            b'@echo off\r\nrem PREPFIX Timetable Toolkit - double-click this file (or the PREPFIX icon on the desktop).\r\n'
            b'rem The program itself is in the "program" folder.\r\n'
            b'call "%~dp0program\\Start PREPFIX.bat"\r\n')
    except OSError:
        pass
    subprocess.Popen([sys.executable, str(prog / "prepfix_timetable.py")], cwd=str(prog), close_fds=True)
    return True


def main():
    try:                                               # school copy: lift the folder protection while PREPFIX runs …
        if (core.APP_DIR / core.LICENCE_FILE).is_file():
            core.mark_open()                           # (two windows of one school: the first to close must not lock the other out)
            core.unlock_folder()
            try:
                (core.DATA_DIR / core.UNLOCK_FLAG).unlink()     # an unlock with Cyrus's code lasts until this opening
            except OSError:
                pass
            import atexit
            atexit.register(core.lock_folder)          # … and put it back when PREPFIX closes
            core.guard_open_folder()                   # from the very first opening: the folder itself cannot be deleted
    except Exception:
        pass
    try:
        if tidy_folder():
            return
    except Exception:
        pass
    U.dpi_aware()
    root = tk.Tk()
    try:                                               # data locked by another computer's key: ask, never overwrite
        root.withdraw()
        if not SECUI.key_gate(root):
            root.destroy()
            return
        root.deiconify()
    except tk.TclError:
        return
    sp = U.Splash(root)                     # full-screen opening: logo, TIMETABLE TOOLKIT, slogan - in motion
    root._splash = sp                       # (steps aside while the password is asked)
    App(root)
    try:
        if not root.winfo_exists():
            return
        sp.keep_alive()
        sp.close(300)
        root.mainloop()
    except tk.TclError:                     # closed before it opened (wrong password, cancelled)
        pass


_CRASH = {"log": None, "shown": False}         # the App puts its log here, so small problems show as a line, not a box


def _crash_report(exc_type, exc, tb, fatal=True):
    """PREPFIX runs without a black window, so a problem would be silent: write it down (for Cyrus) and say so calmly.
    A problem inside a window that is still open never closes PREPFIX: the school just carries on."""
    import traceback
    if not fatal and issubclass(exc_type, tk.TclError) and ("invalid command name" in str(exc) or "has been destroyed" in str(exc)):
        return                                       # a window that had already closed - nothing to tell anyone
    text = "".join(traceback.format_exception(exc_type, exc, tb))
    try:                                             # keep the last few, newest first
        f = core.DATA_DIR / "crash.txt"
        old = f.read_text(encoding="utf-8") if f.is_file() else ""
        f.write_text(f"{datetime.now():%Y-%m-%d %H:%M:%S}\n{text}\n" + old[:20000], encoding="utf-8")
    except Exception:
        pass
    if not fatal:
        log = _CRASH.get("log")
        if log:
            try:
                log("⚠ Something did not work as expected. PREPFIX is still open - carry on. "
                    "(Details kept in prepfix_data\\crash.txt for Cyrus Ireri, 0720872582.)")
                return
            except Exception:
                pass
        if _CRASH["shown"]:
            return
        _CRASH["shown"] = True
        try:
            messagebox.showwarning("PREPFIX", "Something did not work as expected, but PREPFIX is still open - you can carry on.\n\n"
                                   "If it happens again, call Cyrus Ireri, 0720872582 "
                                   "(the details are kept in prepfix_data\\crash.txt).")
        except Exception:
            pass
        return
    try:
        messagebox.showerror("PREPFIX", "PREPFIX could not open this time.\n\nPlease open it again. If it keeps happening, call "
                             "Cyrus Ireri, 0720872582 (the details are kept in prepfix_data\\crash.txt).")
    except Exception:
        pass


if __name__ == "__main__":
    import sys
    sys.excepthook = _crash_report
    tk.Tk.report_callback_exception = lambda self, *a: _crash_report(*a, fatal=False)
    try:
        main()
    except Exception:
        _crash_report(*sys.exc_info())
