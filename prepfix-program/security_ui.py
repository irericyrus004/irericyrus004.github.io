"""Security Centre window - one place for the nine controls."""
import tkinter as tk
from tkinter import ttk, messagebox, filedialog, simpledialog
import os
import prepfix_security as S


def _setup_dialog(parent, sec):
    """QR code to scan (no typing); the short key is shown as a backup. Returns the typed 6-digit code or None."""
    d = tk.Toplevel(parent)
    d.title("Switch on 2FA")
    d.transient(parent)
    d.resizable(False, False)
    tk.Label(d, text="1. Install Google Authenticator / Microsoft Authenticator on your phone.\n"
                     "2. In the app tap  +  \u2192  Scan a QR code  and scan this picture:",
             justify="left").pack(anchor="w", padx=14, pady=(12, 6))
    try:
        import sys
        _here = os.path.dirname(os.path.abspath(__file__))
        if _here not in sys.path:
            sys.path.insert(0, _here)
        import segno
        m = [list(r) for r in segno.make(S.mfa_uri(sec), error="m").matrix]
        n, px, q = len(m), 6, 4
        c = tk.Canvas(d, width=(n + 2 * q) * px, height=(n + 2 * q) * px, bg="white", highlightthickness=0)
        for y, row in enumerate(m):
            for x, v in enumerate(row):
                if v:
                    c.create_rectangle((x + q) * px, (y + q) * px, (x + q + 1) * px, (y + q + 1) * px, fill="black", outline="black")
        c.pack(pady=4)
    except Exception as ex:
        tk.Label(d, text="QR picture could not be drawn:\n" + str(ex)[:150] + "\nCopy the 'segno' folder next to security_ui.py, "
                         "or use the setup key below.", fg="#b00", justify="center").pack(pady=4)
    tk.Label(d, text="Cannot scan? In the app choose 'Enter a setup key' and type:", fg="#555").pack(pady=(6, 0))
    e0 = tk.Entry(d, justify="center", font=("Consolas", 12), width=24)
    e0.insert(0, S.mfa_pretty(sec))
    e0.config(state="readonly")
    e0.pack(pady=2)
    tk.Label(d, text="3. Type the 6-digit code the app shows now:").pack(anchor="w", padx=14, pady=(10, 2))
    var = tk.StringVar()
    e = tk.Entry(d, textvariable=var, font=("Consolas", 16), width=10, justify="center")
    e.pack(pady=2)
    out = {"v": None}

    def ok(_=None):
        out["v"] = var.get()
        d.destroy()
    bf = tk.Frame(d)
    bf.pack(pady=10)
    tk.Button(bf, text="OK", width=10, command=ok).pack(side="left", padx=6)
    tk.Button(bf, text="Cancel", width=10, command=d.destroy).pack(side="left", padx=6)
    d.bind("<Return>", ok)
    e.focus_set()
    d.grab_set()
    parent.wait_window(d)
    return out["v"]


def _text(win_title, body, parent, w=95, h=28):
    t = tk.Toplevel(parent)
    t.title(win_title)
    box = tk.Text(t, width=w, height=h, wrap="word", font=("Consolas", 10))
    box.pack(fill="both", expand=True, padx=8, pady=8)
    box.insert("1.0", body)
    box.config(state="disabled")
    return t


def _table(rows):
    return "\n".join("  ".join(str(c).ljust(w) for c, w in zip(r, (34, 12, 70))) for r in rows)


def _make_actions(win, parent, pub, refresh):
    """All the buttons' work, shared by the dashboard and the plain fallback window."""
    A = {}

    def mfa():
        if S.mfa_enabled():
            if messagebox.askyesno("2FA", "2FA is ON. Switch it off?", parent=win):
                S.mfa_disable()
        else:
            sec = S.mfa_new_secret()
            try:                                   # copy the key so it can be pasted into the authenticator app
                win.clipboard_clear()
                win.clipboard_append(sec)
            except Exception:
                pass
            code = _setup_dialog(win, sec)
            if code is not None:
                rc = S.mfa_enable(sec, code)
                if rc:
                    messagebox.showinfo("Recovery codes",
                                        "2FA is ON.\n\nWrite these 8 one-time recovery codes on paper and keep them safe "
                                        "(shown only once):\n\n" + "\n".join(rc), parent=win)
                else:
                    messagebox.showerror("2FA", "That code was not right. 2FA was not switched on.", parent=win)
        refresh()

    def backup():
        d = S.backup_now("manual")
        messagebox.showinfo("Backup", "Saved:\n" + str(d), parent=win)
        refresh()

    def restore():
        f = filedialog.askopenfilename(initialdir=str(S.BACKUP_DIR), filetypes=[("Backup", "*.pfbak *.zip")], parent=win)
        if f and messagebox.askyesno("Restore", "Replace the current data with this backup?\n(The current data is saved first.)", parent=win):
            try:
                S.restore(f)
                messagebox.showinfo("Restore", "Done. Close and open PREPFIX again.", parent=win)
            except Exception as e:
                messagebox.showerror("Restore", str(e), parent=win)

    def patches():
        win.config(cursor="watch"); win.update()
        rows = S.patch_report()
        win.config(cursor="")
        _text("Patch check", _table(rows) + "\n\nUpdate: replace the newer .whl files in the helpers folder, keep Python current (python.org).", win)
        refresh()

    def fw():
        _text("Firewall & intrusion", _table(S.firewall_status()) + "\n\nAlerts (7 days):\n" + ("\n".join(S.recent_alerts()) or "none"), win)

    def scan():
        f = S.secure_scan()
        _text("Secure code scan", "\n".join(f"{a}:{b}  {c}" for a, b, c in f) or "No risky patterns found.", win)

    def klass():
        _text("Data classification", _table(S.classification_report()), win, 120)

    def audit():
        ok, msg = S.audit_verify()
        body = msg + "\n\n" + (S.AUDIT.read_text("utf-8")[-6000:] if S.AUDIT.exists() else "")
        _text("Audit log", body, win)

    def plan():
        _text("Incident response plan", S.INCIDENT_STEPS, win, 110)

    def lock():
        if messagebox.askyesno("LOCKDOWN", "Back up, lock sign-in for 15 minutes and close PREPFIX?\n\nThen follow the incident plan (revoke the website key).", parent=win):
            p = S.lockdown()
            messagebox.showinfo("LOCKDOWN", "Done. Evidence pack:\n" + str(p) + "\n\nNow revoke the website key (see the plan).", parent=win)
            parent.destroy()

    def second():
        d = filedialog.askdirectory(title="Second backup folder (USB / OneDrive)", parent=win)
        if d:
            S.backup_now("manual", d)
            messagebox.showinfo("Backup", "Copy saved in " + d, parent=win)

    def key_out():
        pw = simpledialog.askstring("Move to a new computer", "Choose a passphrase (10+ characters). You will need it on the new computer:", show="*", parent=win)
        if not pw or len(pw) < 10:
            if pw is not None:
                messagebox.showerror("Key", "The passphrase must be 10 or more characters.", parent=win)
            return
        f = filedialog.asksaveasfilename(defaultextension=".pfkey", initialfile="PREPFIX-key.pfkey", parent=win)
        if f:
            S.passphrase_export(f, pw)
            S.audit("ALERT", "key exported with passphrase")
            messagebox.showinfo("Key", "Saved. Keep this file AND the passphrase, but not together.", parent=win)

    def key_in():
        f = filedialog.askopenfilename(filetypes=[("PREPFIX key", "*.pfkey")], parent=win)
        pw = simpledialog.askstring("Key", "Passphrase:", show="*", parent=win) if f else None
        if f and pw:
            try:
                S.passphrase_import(f, pw)
                S.audit("ALERT", "key imported from passphrase file")
                messagebox.showinfo("Key", "Done. Close and open PREPFIX again.", parent=win)
            except Exception:
                messagebox.showerror("Key", "Wrong passphrase or damaged file.", parent=win)

    def verify():
        ok, msg = S.backup_verify()
        (messagebox.showinfo if ok else messagebox.showerror)("Backup check", msg, parent=win)
        refresh()

    def idle():
        m = simpledialog.askinteger("Auto-lock", "Lock PREPFIX after how many minutes without use?\n(0 = off, up to 240)",
                                    initialvalue=S.idle_minutes(), minvalue=0, maxvalue=240, parent=win)
        if m is not None:
            S.set_idle_minutes(m)
            refresh()

    def report():
        p = S.save_report()
        try:
            os.startfile(str(p))
        except Exception:
            _text("Security report", p.read_text("utf-8"), win, 100)
        refresh()

    def _keys():
        try:
            return pub.s.get("token"), pub.s.get("owner"), pub.repo, pub.branch
        except Exception:
            return None, None, None, "main"

    def watch():
        tk_, ow, rp, br = _keys()
        win.config(cursor="watch"); win.update()
        ok, msg, lines = S.publish_watch(tk_, ow, rp, br)
        win.config(cursor="")
        body = msg + "\n\n" + "\n".join(lines)
        if lines:
            body += ("\n\nIf these are from schools publishing through the PREPFIX service, or from you on another computer, they are fine.\n"
                     "If you do not recognise one: press LOCKDOWN, revoke the website key and follow the incident plan.")
        t = _text("Publish watch", body, win, 110, 18)
        if lines:
            ttk.Button(t, text="These are all known - mark as reviewed", command=lambda: (S.watch_mark_reviewed(), t.destroy())).pack(pady=6)
        refresh()

    def tokcheck():
        tk_, ow, rp, br = _keys()
        win.config(cursor="watch"); win.update()
        res = S.token_check(tk_, ow, rp)
        win.config(cursor="")
        mark = {"ok": "✔", "warn": "⚠", "BAD": "✖"}
        _text("Website key check", "\n\n".join(f"{mark.get(a, '?')}  {b}" for a, b in res) +
              "\n\nTo fix: github.com → Settings → Developer settings → Fine-grained tokens. (This check only reads; it changes nothing.)", win, 100, 14)

    def fingerprints():
        win.config(cursor="watch"); win.update()
        rows = S.verify_helpers()
        win.config(cursor="")
        bad = [r for r in rows if r[1] == "CHANGED"]
        _text("Download check", ("⚠ " + str(len(bad)) + " FILE(S) DIFFER FROM THE ORIGINAL - do not use them.\n\n" if bad else "") + _table(rows), win, 120, 22)

    def auto_copy():
        cur = S.second_backup_dir()
        d = filedialog.askdirectory(title="Folder for the automatic second copy (USB / OneDrive). Cancel = leave as it is",
                                    initialdir=cur or None, parent=win)
        if d:
            S.set_second_backup_dir(d)
            S.backup_now("manual")
            messagebox.showinfo("Second copy", "Every backup is now also copied to:\n" + d + "\n\nA backup was just made there.", parent=win)
        elif cur and messagebox.askyesno("Second copy", "Stop the automatic second copy?\n(" + cur + ")", parent=win):
            S.set_second_backup_dir("")
        refresh()

    def files_check():
        first, ch, ad, rm = S.tamper_check()
        if not (ch or ad or rm):
            messagebox.showinfo("Program files", "All program files are exactly as trusted.", parent=win)
        else:
            body = "\n".join([*(f"CHANGED  {x}" for x in ch), *(f"NEW      {x}" for x in ad), *(f"MISSING  {x}" for x in rm)])
            if messagebox.askyesno("Program files differ", body + "\n\nDid YOU just update PREPFIX?\nYes = trust these files now.  No = leave the warning.", parent=win):
                S.tamper_accept()
        refresh()

    A.update(mfa=mfa, backup=backup, restore=restore, patches=patches, fw=fw, scan=scan, klass=klass, audit=audit, plan=plan,
             lock=lock, second=second, key_out=key_out, key_in=key_in, verify=verify, idle=idle, report=report, watch=watch,
             tokcheck=tokcheck, fingerprints=fingerprints, auto_copy=auto_copy, files_check=files_check)
    return A


def open_centre_classic(parent, pub=None):
    """Plain button window - used only if the dashboard cannot be drawn."""
    win = tk.Toplevel(parent)
    win.title("PREPFIX Security Centre")
    win.geometry("820x820")
    box = tk.Text(win, height=14, font=("Consolas", 10), wrap="none")
    box.pack(fill="x", padx=8, pady=8)

    def refresh():
        box.config(state="normal")
        box.delete("1.0", "end")
        box.insert("1.0", _table(S.status()))
        box.config(state="disabled")

    A = _make_actions(win, parent, pub, refresh)
    g = ttk.Frame(win)
    g.pack(fill="x", padx=8)
    items = [("📲 2FA on/off", "mfa"), ("💾 Backup now", "backup"), ("♻ Restore…", "restore"), ("📁 Copy to USB/OneDrive…", "second"),
             ("🩹 Check updates", "patches"), ("🛡 Firewall & alerts", "fw"), ("🔎 Code scan", "scan"), ("🏷 Data classes", "klass"),
             ("📜 Audit log", "audit"), ("📋 Incident plan", "plan"), ("🚨 LOCKDOWN", "lock"), ("🔑 Export key (new PC)…", "key_out"),
             ("🔑 Import key…", "key_in"), ("✅ Test last backup", "verify"), ("⏱ Auto-lock…", "idle"), ("🖨 Security report", "report"),
             ("👁 Publish watch", "watch"), ("🔐 Website key check", "tokcheck"), ("🧪 Download check", "fingerprints"),
             ("📁 Automatic 2nd copy…", "auto_copy"), ("🧬 Check program files", "files_check")]
    for i, (t, k) in enumerate(items):
        ttk.Button(g, text=t, command=A[k]).grid(row=i // 3, column=i % 3, sticky="ew", padx=3, pady=3)
        g.columnconfigure(i % 3, weight=1)
    refresh()


# =============================================================================================== THE DASHBOARD
NAVY, NAVY2, GOLD = "#12284C", "#0B1B36", "#C9A227"
GREEN, AMBER, RED, BLUE = "#1E7F5C", "#B7791F", "#B3261E", "#2B5FA5"
BG, CARD, EDGE, INK, MUTED = "#F3F5F9", "#FFFFFF", "#E2E6EE", "#1B2433", "#6B7588"
FONT = "Segoe UI"
ICON = {"1": "🔒", "2": "🚪", "3": "📲", "4": "💾", "5": "🩹", "6": "🧱", "7": "🔎", "8": "🏷", "9": "🚨"}
# most crucial first: protect the key, prove who is signing in, limit access, be able to recover, contain, detect, keep current
ORDER = ["1", "3", "2", "4", "9", "6", "5", "7", "8"]
LEVEL = {"ok": 0, "info": 1, "OFF": 2, "CHECK": 2, "FIX": 2, "ALERT": 3}
LOOK = {0: (GREEN, "#E3F4EC", "PROTECTED"), 1: (BLUE, "#E4ECF8", "INFO"), 2: (AMBER, "#FBF0DA", "NEEDS ATTENTION"), 3: (RED, "#FBE4E2", "ALERT")}
POINTS = {0: 1.0, 1: 0.8, 2: 0.4, 3: 0.0}


def _btn(parent, text, cmd, kind="soft"):
    bg, fg, hov = {"primary": (NAVY, "white", "#1D3A6B"), "soft": ("#E8ECF4", NAVY, "#D8DFEC"),
                   "danger": (RED, "white", "#8E1E18"), "gold": (GOLD, NAVY2, "#B58F1E")}[kind]
    b = tk.Button(parent, text=text, command=cmd, bg=bg, fg=fg, activebackground=hov, activeforeground=fg, relief="flat", bd=0,
                  cursor="hand2", font=(FONT, 9, "bold"), padx=11, pady=5)
    b.bind("<Enter>", lambda e: b.config(bg=hov))
    b.bind("<Leave>", lambda e: b.config(bg=bg))
    return b


def _groups():
    """[(number, name, level, [(subname, level, detail)], main_detail)] from the status list."""
    out = []
    for name, state, detail in S.status():
        lv = LEVEL.get(state, 2)
        if name[:1].isdigit():
            out.append({"n": name[:1], "name": name[2:].strip(), "lv": lv, "detail": detail, "subs": []})
        elif out:
            out[-1]["subs"].append((name.strip(), lv, detail))
            out[-1]["lv"] = max(out[-1]["lv"], lv)
    return out


def open_centre(parent, pub=None):
    try:
        _dashboard(parent, pub)
    except Exception as e:                                   # never leave the owner without a Security Centre
        try:
            S.audit("code", f"dashboard fell back to plain window ({type(e).__name__})")
        except Exception:
            pass
        open_centre_classic(parent, pub)


def _dashboard(parent, pub):
    import time
    win = tk.Toplevel(parent)
    win.title("PREPFIX Security Centre")
    win.geometry("1040x800")
    win.minsize(820, 560)
    win.configure(bg=BG)

    # ---- banner with score gauge
    ban = tk.Frame(win, bg=NAVY)
    ban.pack(fill="x")
    gauge = tk.Canvas(ban, width=104, height=104, bg=NAVY, highlightthickness=0)
    gauge.pack(side="left", padx=(22, 14), pady=14)
    tx = tk.Frame(ban, bg=NAVY)
    tx.pack(side="left", pady=14)
    tk.Label(tx, text="Security Centre", bg=NAVY, fg="white", font=(FONT, 21, "bold")).pack(anchor="w")
    verdict = tk.Label(tx, text="", bg=NAVY, fg="#C9D3E6", font=(FONT, 10))
    verdict.pack(anchor="w", pady=(2, 0))
    tk.Frame(win, bg=GOLD, height=3).pack(fill="x")
    bar = tk.Frame(ban, bg=NAVY)
    bar.pack(side="right", padx=22)

    # ---- scrolling body
    wrap = tk.Frame(win, bg=BG)
    wrap.pack(fill="both", expand=True)
    cv = tk.Canvas(wrap, bg=BG, highlightthickness=0)
    sb = ttk.Scrollbar(wrap, orient="vertical", command=cv.yview)
    cv.configure(yscrollcommand=sb.set)
    sb.pack(side="right", fill="y")
    cv.pack(side="left", fill="both", expand=True)
    body = tk.Frame(cv, bg=BG)
    wid = cv.create_window((0, 0), window=body, anchor="nw")
    body.bind("<Configure>", lambda e: cv.configure(scrollregion=cv.bbox("all")))
    cv.bind("<Configure>", lambda e: cv.itemconfigure(wid, width=e.width))
    win.bind("<MouseWheel>", lambda e: cv.yview_scroll(int(-e.delta / 120), "units"))

    A = {}

    def draw_gauge(pct, color):
        gauge.delete("all")
        gauge.create_oval(10, 10, 94, 94, outline="#2C4373", width=9)
        gauge.create_arc(10, 10, 94, 94, start=90, extent=-3.599 * pct, style="arc", outline=color, width=9)
        gauge.create_text(52, 47, text=f"{pct}%", fill="white", font=(FONT, 19, "bold"))
        gauge.create_text(52, 70, text="PROTECTED", fill="#9FB0D0", font=(FONT, 7, "bold"))

    def card(parent_, g, col, row, rank):
        color, tint, label = LOOK[g["lv"]]
        c = tk.Frame(parent_, bg=CARD, highlightbackground=EDGE, highlightthickness=1)
        c.grid(row=row, column=col, sticky="nsew", padx=8, pady=8)
        tk.Frame(c, bg=color, width=6).pack(side="left", fill="y")
        inner = tk.Frame(c, bg=CARD)
        inner.pack(side="left", fill="both", expand=True, padx=14, pady=12)
        top = tk.Frame(inner, bg=CARD)
        top.pack(fill="x")
        tk.Label(top, text=f"{rank}", bg=NAVY, fg="white", font=(FONT, 8, "bold"), width=2).pack(side="left", padx=(0, 7))
        tk.Label(top, text=ICON.get(g["n"], "•") + "  " + g["name"], bg=CARD, fg=INK, font=(FONT, 12, "bold")).pack(side="left")
        tk.Label(top, text="● " + label, bg=tint, fg=color, font=(FONT, 7, "bold"), padx=7, pady=2).pack(side="right")
        tk.Label(inner, text=g["detail"], bg=CARD, fg=MUTED, font=(FONT, 9), wraplength=270, justify="left").pack(anchor="w", pady=(6, 0))
        for sname, slv, sdet in g["subs"]:
            tk.Label(inner, text=f"•  {sname}: {sdet}", bg=CARD, fg=(MUTED if slv < 2 else LOOK[slv][0]), font=(FONT, 8),
                     wraplength=270, justify="left").pack(anchor="w", pady=(2, 0))
        btns = tk.Frame(inner, bg=CARD)
        btns.pack(anchor="w", pady=(10, 0))
        for i, (t, k) in enumerate(ACTIONS(g)):
            _btn(btns, t, lambda k=k: A[k](), "primary" if i == 0 else "soft").pack(side="left", padx=(0, 6), pady=2)

    def ACTIONS(g):
        n = g["n"]
        on2 = S.mfa_enabled()
        return {
            "1": [("🔑 Export key", "key_out"), ("🏷 Data classes", "klass")],
            "2": [("⏱ Auto-lock…", "idle")],
            "3": [("Switch 2FA off" if on2 else "Switch 2FA on", "mfa")],
            "4": [("💾 Backup now", "backup"), ("✅ Test", "verify"), ("📁 2nd copy…", "auto_copy")],
            "5": [("🩹 Check updates", "patches"), ("🧪 Downloads", "fingerprints"), ("🔐 Website key", "tokcheck")],
            "6": [("🧱 Firewall & alerts", "fw"), ("👁 Publish watch", "watch")],
            "7": [("🔎 Code scan", "scan"), ("🧬 Program files", "files_check")],
            "8": [("🏷 View data classes", "klass")],
            "9": [("📋 Incident plan", "plan"), ("📜 Audit log", "audit")],
        }.get(n, [])

    def section(text, sub=""):
        f = tk.Frame(body, bg=BG)
        f.pack(fill="x", padx=22, pady=(18, 0))
        tk.Label(f, text=text, bg=BG, fg=INK, font=(FONT, 13, "bold")).pack(side="left")
        if sub:
            tk.Label(f, text="   " + sub, bg=BG, fg=MUTED, font=(FONT, 9)).pack(side="left")

    def refresh():
        try:
            for w in body.winfo_children():
                w.destroy()
            groups = sorted(_groups(), key=lambda g: ORDER.index(g["n"]) if g["n"] in ORDER else 99)
            worst = max((g["lv"] for g in groups), default=0)
            pct = round(100 * sum(POINTS[g["lv"]] for g in groups) / max(1, len(groups)))
            gcol = "#4CD08F" if pct >= 80 and worst < 3 else ("#F2D37A" if pct >= 55 and worst < 3 else "#FF8A80")
            draw_gauge(pct, gcol)
            todo = [g for g in groups if g["lv"] >= 2]
            verdict.config(text=("All nine protections are active." if not todo and worst < 3 else
                                 f"{len(todo)} thing(s) need your attention - see the amber and red cards.") +
                           f"     Updated {time.strftime('%H:%M')}")

            section("Your 9 protections", "most crucial first · tap a button to act")
            grid = tk.Frame(body, bg=BG)
            grid.pack(fill="x", padx=14)
            for c in range(3):
                grid.grid_columnconfigure(c, weight=1, uniform="cards")
            for i, g in enumerate(groups):
                card(grid, g, i % 3, i // 3, i + 1)

            section("Toolbox", "recover · move · report")
            tb = tk.Frame(body, bg=BG)
            tb.pack(fill="x", padx=22, pady=(8, 26))
            for t, k, kind in [("♻ Restore a backup…", "restore", "soft"), ("📁 One-off copy to USB/OneDrive…", "second", "soft"),
                               ("🔑 Import key…", "key_in", "soft"), ("🖨 Security report", "report", "gold")]:
                _btn(tb, t, lambda k=k: A[k](), kind).pack(side="left", padx=(0, 8))
        except tk.TclError:
            pass

    A.update(_make_actions(win, parent, pub, refresh))
    _btn(bar, "🚨  LOCKDOWN", lambda: A["lock"](), "danger").pack(side="top", pady=(6, 6), anchor="e")
    _btn(bar, "⟳  Refresh", refresh, "gold").pack(side="top", anchor="e")
    refresh()


def key_gate(root):
    """Before anything else: if the data folder was locked by another computer, ask for the key file instead of
    letting PREPFIX overwrite it. Returns True to carry on, False to quit."""
    if not S.key_problem():
        return True
    res = {"go": False}
    w = tk.Toplevel(root)
    w.title("PREPFIX — this data was locked on another computer")
    w.geometry("560x330")
    w.attributes("-topmost", True)
    tk.Label(w, justify="left", wraplength=520, font=("Segoe UI", 10),
             text="The settings in this folder are locked with a key that belongs to another computer (or another Windows user).\n\n"
                  "• IMPORT KEY: choose the PREPFIX-key.pfkey file you exported on the old computer and type its passphrase.\n"
                  "• START FRESH: the locked files are kept aside (not deleted) and you set PREPFIX up again with a new website key. "
                  "Then use “Import my saved folder” on the Setup tab to bring schools back from your saved folder.\n").pack(padx=16, pady=14, anchor="w")

    def imp():
        f = filedialog.askopenfilename(parent=w, title="PREPFIX key file", filetypes=[("PREPFIX key", "*.pfkey")])
        if not f:
            return
        pw = simpledialog.askstring("Key", "Passphrase for this key file:", show="*", parent=w)
        if not pw:
            return
        try:
            S.passphrase_import(f, pw)
            S.audit("ALERT", "key imported at start-up (new computer)")
        except Exception:
            messagebox.showerror("Key", "Wrong passphrase or damaged file.", parent=w)
            return
        if S.key_problem():
            messagebox.showerror("Key", "That key does not open these files. Choose the key from the computer they came from.", parent=w)
            return
        res["go"] = True
        w.destroy()

    def fresh():
        if messagebox.askyesno("Start fresh", "Keep the locked files aside and set PREPFIX up again?", parent=w):
            S.set_aside_locked()
            res["go"] = True
            w.destroy()

    bar = tk.Frame(w)
    bar.pack(pady=6)
    ttk.Button(bar, text="🔑 Import key…", command=imp).pack(side="left", padx=6)
    ttk.Button(bar, text="Start fresh", command=fresh).pack(side="left", padx=6)
    ttk.Button(bar, text="Quit", command=w.destroy).pack(side="left", padx=6)
    root.wait_window(w)
    return res["go"]
