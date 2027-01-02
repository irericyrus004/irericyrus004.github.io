"""
PREPFIX Timetable Toolkit V1 - engine.

Reads a FET export (fet_reader.py), turns it into one data file, and puts it on a free web
page (GitHub Pages). Teachers open the page on their phones; the app shows the newest
timetable every time it is opened.

V1
  * "DEVELOPED BY CYRUS IRERI" and the contact number are built in and cannot be changed.
  * Registered schools are permanent: they cannot be deleted or renamed. The register is
    kept on the website itself, so any computer can load it again.
  * A school can have several named timetables (e.g. KIANDERI, KIANDERI WEEKDAY,
    KIANDERI SATURDAY TTS, END TERM EXAM, TUITION). Publishing with a name that already
    exists replaces that one timetable; a new name adds a new timetable.
  * Every publish is kept on this computer as a dated copy, so progress can be traced.

Extra Python packages: requests, beautifulsoup4, openpyxl.
"""
from __future__ import annotations

import base64
import gzip
import platform
import hashlib
import hmac
import html
import json
import os
import re
import secrets
import shutil
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

import prepfix_licence as ireri_licence
import prepfix_lock as LOCK

APP_DIR = Path(__file__).resolve().parent
FOR_SCHOOLS_DIR = APP_DIR / "FOR_SCHOOLS"            # every registered school's own PREPFIX copy
import prepfix_security as SEC
DATA_DIR = APP_DIR / "prepfix_data"
_OLD_DATA_DIR = APP_DIR / "publisher_data"          # name used by earlier versions
if _OLD_DATA_DIR.is_dir() and not DATA_DIR.exists():
    try:
        _OLD_DATA_DIR.rename(DATA_DIR)
    except OSError:                                   # in use (e.g. a preview window open): keep using it this time
        DATA_DIR = _OLD_DATA_DIR
TEACHER_APP_DIR = APP_DIR / "teacher_app"
API = "https://api.github.com"

# ---- built in, not editable from the program ------------------------------------------
LOCKED_BRAND = "DEVELOPED BY CYRUS IRERI"
LOCKED_CONTACT = "0720872582"

# What a SCHOOL sees never names the tools behind PREPFIX (Cyrus Ireri's Google Sheet, his GitHub): those are his alone.
_PRIVATE_WORDS = [("in your Google Sheet", "in the PREPFIX backup"), ("in the PREPFIX Google Sheet", "in the PREPFIX backup"),
                  ("from the Google Sheet", "from the PREPFIX backup"), ("in the Google Sheet", "in the PREPFIX backup"),
                  ("the Google Sheet", "the PREPFIX service"), ("your Google Sheet", "the PREPFIX backup"),
                  ("Google Sheet", "PREPFIX backup"), ("GitHub", "the website"), ("github.io", "website")]


_GITHUB_WORDS = [("GitHub Pages", "the website"), ("your GitHub account", "your website account"),
                 ("own GitHub", "own website account"), ("GitHub token", "website key"), ("GitHub", "the website"),
                 ("github.io", "website")]


def public_text(s, school=True):
    """school=True: a school copy (no Google Sheet, no GitHub). False: Cyrus's own copy (no GitHub)."""
    s = str(s)
    for a, b in (_PRIVATE_WORDS if school else _GITHUB_WORDS):
        s = s.replace(a, b)
    return s.replace("the the website", "the website").replace("The the website", "The website")
LOCKED_WATERMARK = "© Cyrus Ireri"
# PREPFIX is the brand; each product is a toolkit under it (Timetable Toolkit now; Lyrics, Display ... later)
BRAND_NAME = "PREPFIX"
PRODUCT_NAME = "Timetable Toolkit"
PRODUCT_VERSION = "V1"
SLOGAN = "Prepare. Perfect. Present."
# The program only works with Cyrus's own GitHub account(s). Empty = the first account set up becomes the
# only one this copy will ever accept (kept in the saved folder and on the website).
LOCKED_GITHUB_OWNERS: list = ["irericyrus004"]
# Cyrus's Google Sheet (the same one the church toolkits use): every published timetable is also kept there,
# with its last 25 versions - a safe backup the website does not need. Setup can point it elsewhere ("sheet_url").
# (14 Dec 2026: the "PREPFIX Timetable Service" sheet in Cyrus's main Google account; the earlier one stopped answering)
SHEET_URL = "https://script.google.com/macros/s/AKfycbz4z0AErsZPVRB7z9XPRZL23x2MxJ5Z45wI6Ye347ZeTPYkACW-b-YZUYI6lag60GQVeA/exec"
SETUP_FILE = "prepfix-setup.json"        # private: goes in the saved folder, never on the website
SCHOOL_BACKUP = "prepfix-school-backup.json"   # a SCHOOL's backup: its own things only (nothing of Cyrus's toolkit or website)
SCHOOL_TTS = "Timetables"
OLD_SETUP_FILE = "ireri-setup.json"      # name used by earlier versions (still read)
LICENCE_FILE = "prepfix-licence.json"    # in a school copy: the school's signed licence
OLD_LICENCE_FILE = "ireri-licence.json"  # name used by earlier copies (still read)

# ---- FOLDER PROTECTION (school copies, Windows): while PREPFIX is closed, Windows itself refuses to delete anything in
# the copy's "program" folder ("Access denied"). PREPFIX lifts it while it runs (it saves and updates its own files),
# and puts it back when it closes. Cyrus's code of the day lifts it until PREPFIX is next opened (to move or remove the
# copy). No program can stop a determined administrator; this stops accidents and casual deleting.
_EVERYONE = "*S-1-1-0"
UNLOCK_FLAG = "unlocked-by-code.txt"
_SKIP_LOCK = {"v": False}


def _icacls(*args) -> bool:
    if os.name != "nt":
        return False
    try:
        import subprocess
        r = subprocess.run(["icacls", *args], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return r.returncode == 0
    except Exception:
        return False


def copy_top(folder=None) -> Path:
    """The whole folder the school was given ("PREPFIX - MAKINI SCHOOL"), when `folder` is its "program" folder.
    Only when it surely is that folder - never e.g. Downloads or the desktop, if "program" was moved on its own."""
    p = Path(folder or APP_DIR)
    top = p.parent
    try:
        if p.name.lower() == "program" and top.name.startswith("PREPFIX - ") and (top / "Start PREPFIX.bat").is_file() \
                and (p / LICENCE_FILE).is_file():
            return top
    except OSError:
        pass
    return p


def unlock_folder(folder=None) -> bool:
    """Lift the protection (PREPFIX opening, Cyrus's code, or Cyrus's PREPFIX updating a copy on his computer)."""
    return _icacls(str(copy_top(folder)), "/remove:d", _EVERYONE, "/T", "/C", "/Q")


def guard_open_folder(folder=None) -> bool:
    """While PREPFIX is OPEN it must save and update its own files, so the full protection is off. This lighter one
    stays on: the folder itself, its "program" folder, the start file and the guide cannot be deleted. Copying is free."""
    prog = Path(folder or APP_DIR)
    if not (prog / LICENCE_FILE).is_file():             # only school copies, never Cyrus's own PREPFIX
        return False
    top = copy_top(prog)
    ok = _icacls(str(prog), "/deny", f"{_EVERYONE}:(DE)", "/C", "/Q")
    if top != prog:
        ok = _icacls(str(top), "/deny", f"{_EVERYONE}:(DE,DC)", "/C", "/Q") and ok
        for n in ("Start PREPFIX.bat", "HOW TO USE.html"):
            if (top / n).is_file():
                _icacls(str(top / n), "/deny", f"{_EVERYONE}:(DE)", "/C", "/Q")
    return ok


_OPEN = {"f": None, "slot": -1}


def _slot(i, on) -> bool:
    """Hold / let go one byte of open.lck. Windows frees it by itself when that PREPFIX closes, even after a crash."""
    f = _OPEN["f"]
    try:
        f.seek(i)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK if on else msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            fcntl.lockf(f, (fcntl.LOCK_EX | fcntl.LOCK_NB) if on else fcntl.LOCK_UN, 1, i)
        return True
    except OSError:
        return False


def mark_open():
    """This PREPFIX is open (each open window of the same school holds its own place)."""
    try:
        DATA_DIR.mkdir(exist_ok=True)
        _OPEN["f"] = open(DATA_DIR / "open.lck", "a+b")
        _OPEN["slot"] = next((i for i in range(20) if _slot(i, True)), -1)
    except OSError:
        _OPEN["f"] = None


def other_open() -> bool:
    """Is another PREPFIX window of this same school still open?"""
    if not _OPEN["f"]:
        return False
    for i in range(20):
        if i != _OPEN["slot"]:
            if not _slot(i, True):
                return True
            _slot(i, False)
    return False


def heal_folder():
    """The protection was put back while this PREPFIX is still open: lift it, so it can save."""
    if (APP_DIR / LICENCE_FILE).is_file():
        unlock_folder()
        guard_open_folder()


SEC.HEAL = heal_folder


def lock_folder(folder=None) -> bool:
    """Protect the copy: nothing inside can be deleted while PREPFIX is closed."""
    if folder is None and other_open():                  # another window of this school is still working: the last one protects it
        return False
    folder = Path(folder or APP_DIR)
    if _SKIP_LOCK["v"]:                                  # PREPFIX is restarting into its new version: the new one runs on
        return False
    if not (folder / LICENCE_FILE).is_file():           # only school copies, never Cyrus's own PREPFIX
        return False
    try:
        if (folder / "prepfix_data" / UNLOCK_FLAG).is_file():
            return False                                 # unlocked with Cyrus's code: stays open until next opening
    except OSError:
        pass
    try:
        import subprocess
        subprocess.run(["attrib", "+h", str(folder / "prepfix_data")], capture_output=True, timeout=20,
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except Exception:
        pass
    return _icacls(str(copy_top(folder)), "/deny", f"{_EVERYONE}:(OI)(CI)(DE,DC)", "/C", "/Q")      # the whole folder, all in it


def folder_locked(folder=None) -> bool:
    if os.name != "nt":
        return False
    try:
        import subprocess
        r = subprocess.run(["icacls", str(Path(folder or APP_DIR))], capture_output=True, timeout=20, text=True,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return "(DENY)" in (r.stdout or "").upper()
    except Exception:
        return False


def licence_path() -> Path:
    """This copy's licence file (new name, or the name earlier copies used)."""
    p = APP_DIR / LICENCE_FILE
    return p if p.is_file() or not (APP_DIR / OLD_LICENCE_FILE).is_file() else APP_DIR / OLD_LICENCE_FILE
OWNER_GITHUB = f"https://{LOCKED_GITHUB_OWNERS[0]}.github.io" if LOCKED_GITHUB_OWNERS else ""
# Cyrus Ireri's own web address. The website is still kept on GitHub, but every link, QR poster, school list and
# licence check uses this address, so github.io is never shown. (Old github.io links still work: GitHub forwards them.)
OWNER_DOMAIN = "https://cbcrevisionhub.co.ke"
# the earlier address: copies made with it (their licence names it) now use OWNER_DOMAIN
OLD_DOMAINS = {"https://prepfix.co.ke", "https://www.prepfix.co.ke"}
OWNER_SITE = OWNER_DOMAIN or OWNER_GITHUB
LICENCE_KEY_PATH = "licence-key.json"
DIRECTORY_URL = OWNER_SITE + "/schools.json" if OWNER_SITE else "/schools.json"
SITE_DIR = "site"

COMMON_WORDS = {"ST", "SAINT", "THE", "OF", "AND", "SCHOOL", "SCH", "SCHOOLS", "HIGH", "GIRLS", "BOYS", "SEC",
                "SECONDARY", "SENIOR", "SEN", "JUNIOR", "MIXED", "DAY", "BOARDING", "ACADEMY", "PRIMARY",
                "COMPREHENSIVE", "NATIONAL", "COUNTY", "SUB", "EXTRA", "TERM", "TIMETABLE", "GIRL", "BOY",
                "SNR", "SS", "HS", "COLLEGE"}


class PublishError(Exception):
    """A problem with a plain-English message that can be shown to the user."""


# ---------------------------------------------------------------------------
# small helpers
# ---------------------------------------------------------------------------

def slugify(name: str, limit=30) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    return s[:limit].strip("-") or "school"


def make_code(name: str, existing=()) -> str:
    """st-barbara-kianderi-sen-school-8df5 : the school's name, then 4 random letters / digits, so the link
    (…/s/st-barbara-kianderi-sen-school-8df5/) shows the school and cannot be guessed. Schools registered earlier
    keep their links."""
    base = slugify(name, 50) or "school"
    taken = {nice_name(c) for c in existing if c}          # every school gets its OWN name address (…-2 if needed)
    first, n = base, 2
    while base in taken:
        base, n = f"{first[:46]}-{n}", n + 1
    while True:
        code = f"{base}-{secrets.token_hex(2)}"
        if code not in existing:
            return code


# School name addresses: kianderi-sen-school.cbcrevisionhub.co.ke opens that school's app (served by the reminder
# service from the website). The name is the school's code without its last 4 letters. Switched on 21 Dec 2026.
NAME_LINKS = True
OWNER_PW_ITER = 310000
NAME_DOMAIN = "cbcrevisionhub.co.ke"


def nice_name(code: str) -> str:
    return re.sub(r"-[0-9a-f]{4}$", "", code or "")


def clean_name(name: str) -> str:
    return re.sub(r"\s+", " ", name or "").strip()


# ---- the school's name INSIDE the timetable files must be its registered name (spaces, dots and "SCH." aside)
_NAME_TAIL = {"TERM", "TIMETABLE", "TIMETABLES", "TIME", "YEAR", "END", "MASTER", "CLASS", "CLASSES", "TEACHER",
              "TEACHERS", "REVISED", "REVISION", "DRAFT", "FINAL", "P", "PO", "BOX", "TEL", "EMAIL", "WEEKDAY",
              "WEEKEND", "SEMESTER", "ACADEMIC", "LESSON", "LESSONS", "SCHEDULE"}


def school_words(name: str) -> list:
    """'ST. MARY'S KIANDERI SEN. SCH.' -> ['ST', 'MARYS', 'KIANDERI', 'SEN', 'SCHOOL']"""
    s = (name or "").upper().replace("\u2019", "'").replace("'", "").replace("`", "").replace("&", " AND ")
    s = re.sub(r"\bSCH\b\.?", "SCHOOL", s)
    return [w for w in re.split(r"[^A-Z0-9]+", s) if w]


def name_in_file(found: str, registered: str) -> bool:
    """True when the school's name found in a file IS the registered name - not a near name:
    'MAKINI SEN. SCHOOL - TERM 1 2027' is MAKINI SEN. SCHOOL;  'MAKINI PRI. SCHOOL' and 'MAKINI SCHOOL' are not."""
    reg = school_words(registered)
    if not reg:
        return False
    parts = [found or ""] + [x for x in re.split(r"\s[-\u2013\u2014]\s|[,|;:]", found or "") if x.strip()][:1]
    for part in parts:
        w = school_words(part)
        if w[:len(reg)] != reg and "".join(w[:len(reg) + 2])[:len("".join(reg))] != "".join(reg):
            continue
        if "".join(w) == "".join(reg):
            return True
        if w[:len(reg)] == reg:
            rest = w[len(reg):]
            if not rest or rest[0] in _NAME_TAIL or re.fullmatch(r"(19|20)\d\d", rest[0]):
                return True
    return False


def school_named(found: str, schools: list):
    """The registered school whose name is the one in the file (the longest such name), else None."""
    hits = [s for s in schools if name_in_file(found, s.get("name", ""))]
    return max(hits, key=lambda s: len(school_words(s["name"]))) if hits else None


def near_school(found: str, schools: list):
    """A registered school with a SIMILAR name (shares its own words), to say 'did you mean …?'. Never used to match."""
    common = {"ST", "SAINT", "THE", "OF", "AND", "SCHOOL", "HIGH", "GIRLS", "BOYS", "SEC", "SECONDARY", "SENIOR", "SEN",
              "JUNIOR", "MIXED", "DAY", "BOARDING", "ACADEMY", "PRIMARY", "PRI", "COMPREHENSIVE", "NATIONAL", "COUNTY"}
    fw = {w for w in school_words(found) if w not in common and not w.isdigit()}
    best = None
    for s in schools:
        n = len(fw & {w for w in school_words(s.get("name", "")) if w not in common})
        if n and (not best or n > best[0]):
            best = (n, s)
    return best[1] if best else None


def tt_name(name: str) -> str:
    """Timetable names are compared in capitals with single spaces: 'Kianderi  weekday' == 'KIANDERI WEEKDAY'."""
    return clean_name(name).upper()


def tt_id(name: str) -> str:
    return slugify(tt_name(name), 40) or "main"


def suggest_lock_words(name: str) -> str:
    words = [w for w in re.sub(r"[^A-Z0-9 ]+", " ", (name or "").upper()).split() if w not in COMMON_WORDS]
    return " ".join(words) or (name or "").upper()


def make_version() -> str:
    return datetime.now().strftime("%Y%m%d%H%M%S") + "-" + secrets.token_hex(3)


SUB_DAYS = 365                       # a school's subscription: one year from the day it is registered


def plus_years(day: str, n: int = 1) -> str:
    """YYYY-MM-DD n calendar years later (29 Feb -> 28 Feb)."""
    d = datetime.strptime(str(day)[:10], "%Y-%m-%d")
    try:
        return d.replace(year=d.year + n).strftime("%Y-%m-%d")
    except ValueError:
        return d.replace(year=d.year + n, day=28).strftime("%Y-%m-%d")


def sub_until(sch) -> str:
    """The last day a school's subscription is paid for (YYYY-MM-DD): set when it is registered or renewed;
    schools registered before subscriptions existed: one year after their registration."""
    u = str((sch or {}).get("until") or "")[:10]
    if u:
        return u
    try:
        return plus_years(str((sch or {}).get("registered") or "")[:10])
    except ValueError:
        return ""


def days_left(until: str):
    """Days until the subscription ends (0 = ends today, negative = ended). None = unknown."""
    try:
        return (datetime.strptime(str(until)[:10], "%Y-%m-%d").date() - datetime.now().date()).days
    except ValueError:
        return None


def nice_day(d: str) -> str:
    try:
        return datetime.strptime(str(d)[:10], "%Y-%m-%d").strftime("%d %b %Y").lstrip("0")
    except ValueError:
        return str(d or "")


def now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def compact_json(obj) -> bytes:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def git_blob_sha(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def check_brand_files():
    """Refuse to work if the built-in name has been removed from the teachers' app."""
    try:
        js = (TEACHER_APP_DIR / "app.js").read_text("utf-8")
    except OSError:
        raise PublishError("This copy is incomplete (teacher_app\\app.js is missing). Contact Cyrus Ireri, "
                           f"{LOCKED_CONTACT}.")
    if LOCKED_BRAND not in js or LOCKED_CONTACT not in js or f"const WATERMARK = '{LOCKED_WATERMARK}'" not in js:
        raise PublishError("This copy of PREPFIX has been changed and cannot be used. Contact Cyrus Ireri, "
                           f"{LOCKED_CONTACT}, for a genuine copy.")


def _backup_file():
    """Where the set-up (token etc.) is ALSO kept: on this computer, outside the program folder, so that putting a new
    version of PREPFIX in place never asks for the token again. One file per owner / per school copy."""
    root = Path(os.environ.get("APPDATA") or (Path.home() / ".config")) / "PREPFIX"
    who, gh = "owner", ""
    try:
        lic = json.loads(licence_path().read_text("utf-8"))
        gh = str(lic.get("github", "")).lower()
        who = "school-" + (re.sub(r"[^a-z0-9_-]", "", gh) or                 # schools without their own account:
                           re.sub(r"[^a-z0-9_-]", "", str(lic.get("code", "")).lower()))   # one file per school
    except Exception:
        pass
    return root / (who + ".json"), gh


class Settings:
    def __init__(self, name="settings.json"):
        DATA_DIR.mkdir(exist_ok=True)
        self.path = DATA_DIR / name
        self.data = {}
        if self.path.exists():
            try:
                self.data = SEC.read_secure(self.path)          # encrypted on disk (old plain file is encrypted now)
            except Exception:
                self.data = {}
        self.backup, self._gh = _backup_file() if name == "settings.json" else (None, "")
        if self.backup:
            if not self.data.get("token") and not self.data.get("key_in_sheet"):
                self._restore()
            elif not self.backup.exists():
                self._mirror()

    def _restore(self):
        """The program folder was replaced / prepfix_data lost: take the token back from this computer's own copy."""
        try:
            d = SEC.read_secure(self.backup)
            if (d.get("token") or d.get("key_in_sheet")) and d.get("owner") and (not self._gh or str(d["owner"]).lower() == self._gh):
                self.data = d
                SEC.write_secure(self.path, d)
        except Exception:
            pass

    def _mirror(self):
        try:
            if (self.data.get("token") or self.data.get("key_in_sheet")) and self.data.get("owner"):
                self.backup.parent.mkdir(parents=True, exist_ok=True)
                SEC.write_secure(self.backup, self.data)
        except Exception:
            pass

    def get(self, k, default=None):
        v = self.data.get(k, default)
        return default if v is None else v

    def set(self, k, v):
        had, old = k in self.data, self.data.get(k)
        self.data[k] = v
        try:
            SEC.write_secure(self.path, self.data)
        except Exception:                                # not saved: the window must not show it as done
            if had:
                self.data[k] = old
            else:
                self.data.pop(k, None)
            raise
        if self.backup:
            self._mirror()


# ---------------------------------------------------------------------------
# GitHub (free hosting)
# ---------------------------------------------------------------------------

TOKEN_EXPIRES = ""                    # the website key's last day (YYYY-MM-DD), read from the website host's answers


def token_days_left():
    """Days until the website key stops working (None = unknown / never expires)."""
    return days_left(TOKEN_EXPIRES) if TOKEN_EXPIRES else None


class NetError(PublishError):
    """The internet dropped (or was too slow) - nothing was lost; the same job can simply be tried again."""


NET_MSG = ("The internet connection dropped (or is too slow), so this was not finished.\n\n"
           "Nothing was lost. Check the connection, then press Retry.")
NET_NOTE = None                  # PREPFIX's window sets this to its log: "Internet dropped - trying again (2 of 5)…"
NET_WAITS = (3, 6, 10, 15)       # seconds between tries: 5 tries over about half a minute (switching networks)


def _net_note(n):
    try:
        if NET_NOTE:
            NET_NOTE(f"⏳ The internet dropped - trying again ({n + 1} of {len(NET_WAITS) + 1})…")
    except Exception:
        pass


class GitHub:
    def __init__(self, token: str):
        self.token = (token or "").strip()
        self.s = requests.Session()
        self.s.headers.update({"Authorization": "Bearer " + self.token,
                               "Accept": "application/vnd.github+json",
                               "X-GitHub-Api-Version": "2022-11-28",
                               "User-Agent": "PREPFIX-Timetable-Toolkit"})

    def req(self, method, path, ok=(200,), **kw):
        url = path if path.startswith("http") else API + path
        for attempt in range(len(NET_WAITS) + 1):
            try:
                r = self.s.request(method, url, timeout=60, **kw)
            except requests.RequestException:
                if attempt == len(NET_WAITS):
                    raise NetError(NET_MSG)
                _net_note(attempt + 1)
                time.sleep(NET_WAITS[attempt])
                continue
            limited = r.status_code == 429 or (r.status_code == 403 and "rate limit" in r.text.lower())
            if (r.status_code in (500, 502, 503, 504) or limited) and attempt < 3:
                time.sleep(4 + attempt * 6)
                continue
            exp = r.headers.get("GitHub-Authentication-Token-Expiration")   # e.g. "2027-10-31 00:00:00 UTC"
            if exp:
                global TOKEN_EXPIRES
                TOKEN_EXPIRES = str(exp)[:10]
            if r.status_code == 401:
                raise PublishError("GitHub did not accept the token. Create a new one (see the Setup guide) "
                                   "and paste it again.")
            if r.status_code not in ok:
                try:
                    msg = r.json().get("message", r.text[:200])
                except Exception:
                    msg = r.text[:200]
                raise PublishError(f"GitHub said: {msg} ({r.status_code})")
            return r
        raise PublishError("GitHub did not respond. Try again in a minute.")

    def whoami(self) -> str:
        r = self.req("GET", "/user")
        scopes = r.headers.get("X-OAuth-Scopes")
        if scopes is not None and not ({"public_repo", "repo"} & {x.strip() for x in scopes.split(",")}):
            raise PublishError("The token is missing the 'public_repo' permission. Create a new token and tick "
                               "the box called public_repo.")
        return r.json()["login"]

    def ensure_repo(self, owner: str, repo: str) -> str:
        r = self.req("GET", f"/repos/{owner}/{repo}", ok=(200, 404))
        if r.status_code == 404:
            self.req("POST", "/user/repos", ok=(201,),
                     json={"name": repo, "description": "School timetables", "private": False,
                           "auto_init": True, "has_issues": False, "has_wiki": False, "has_projects": False})
            for _ in range(10):
                time.sleep(1.5)
                r = self.req("GET", f"/repos/{owner}/{repo}", ok=(200, 404))
                if r.status_code == 200 and self.req("GET", f"/repos/{owner}/{repo}/commits?per_page=1",
                                                     ok=(200, 409)).status_code == 200:
                    break
        return r.json().get("default_branch", "main")

    def enable_pages(self, owner: str, repo: str, branch: str):
        r = self.req("GET", f"/repos/{owner}/{repo}/pages", ok=(200, 404))
        if r.status_code == 404:
            self.req("POST", f"/repos/{owner}/{repo}/pages", ok=(201, 409),
                     json={"source": {"branch": branch, "path": "/"}})

    def tree(self, owner, repo, branch) -> dict:
        base = f"/repos/{owner}/{repo}"
        head = self.req("GET", f"{base}/git/ref/heads/{branch}").json()["object"]["sha"]
        tree_sha = self.req("GET", f"{base}/git/commits/{head}").json()["tree"]["sha"]
        tree = self.req("GET", f"{base}/git/trees/{tree_sha}?recursive=1").json()
        return {t["path"]: t["sha"] for t in tree.get("tree", []) if t["type"] == "blob"}

    def commit_files(self, owner, repo, branch, files: dict, message: str, delete_prefixes=()):
        """files: {path: bytes}. Only changed files are sent. Files are deleted only under delete_prefixes."""
        base = f"/repos/{owner}/{repo}"
        for attempt in range(3):
            head = self.req("GET", f"{base}/git/ref/heads/{branch}").json()["object"]["sha"]
            tree_sha = self.req("GET", f"{base}/git/commits/{head}").json()["tree"]["sha"]
            tree = self.req("GET", f"{base}/git/trees/{tree_sha}?recursive=1").json()
            have = {t["path"]: t["sha"] for t in tree.get("tree", []) if t["type"] == "blob"}
            entries = []
            for path, data in files.items():
                if have.get(path) == git_blob_sha(data):
                    continue
                b = self.req("POST", f"{base}/git/blobs", ok=(201,),
                             json={"content": base64.b64encode(data).decode(), "encoding": "base64"}).json()
                entries.append({"path": path, "mode": "100644", "type": "blob", "sha": b["sha"]})
            for pre in delete_prefixes:
                for path in have:
                    if path.startswith(pre) and path not in files:
                        entries.append({"path": path, "mode": "100644", "type": "blob", "sha": None})
            if not entries:
                return None
            new_tree = self.req("POST", f"{base}/git/trees", ok=(201,),
                                json={"base_tree": tree_sha, "tree": entries}).json()["sha"]
            commit = self.req("POST", f"{base}/git/commits", ok=(201,),
                              json={"message": message, "tree": new_tree, "parents": [head]}).json()["sha"]
            r = self.req("PATCH", f"{base}/git/refs/heads/{branch}", ok=(200, 422), json={"sha": commit})
            if r.status_code == 200:
                try:
                    SEC.note_commit(commit, message)         # remember: this PC made this publish
                except Exception:
                    pass
                return commit
            time.sleep(2)
        raise PublishError("Could not save to the website just now. Nothing was lost: try again in a minute.")

    def read_file(self, owner, repo, branch, path):
        r = self.req("GET", f"/repos/{owner}/{repo}/contents/{path}?ref={branch}", ok=(200, 404),
                     headers={"Accept": "application/vnd.github.raw"})
        return r.content if r.status_code == 200 else None

    def pages_status(self, owner, repo):
        r = self.req("GET", f"/repos/{owner}/{repo}/pages/builds/latest", ok=(200, 404))
        return r.json() if r.status_code == 200 else {}


class _Resp:
    """The few parts of a web answer PREPFIX looks at (an answer passed on by the Google Sheet)."""
    def __init__(self, code, headers=None, body=""):
        self.status_code, self.headers, self.text = code, {k: v for k, v in (headers or {}).items() if v is not None}, body or ""

    def json(self):
        return json.loads(self.text or "null")

    @property
    def content(self):
        return self.text.encode("utf-8")


class SheetGH:
    """Cyrus's own PREPFIX with the website key kept ONLY in his Google Sheet (not on this laptop): every website
    job goes through the Sheet, which holds the key. Same answers as GitHub, so the rest of PREPFIX is unchanged."""
    def __init__(self, pub):
        self.pub = pub

    def _call(self, op, timeout=120, **kw):
        body = {"action": "ttOwner", "key": self.pub.owner_key(), "op": op, **kw}
        try:
            j = self.pub._sheet(body, timeout=timeout)
        except requests.RequestException:
            raise NetError(NET_MSG)
        if j.get("error"):
            e = str(j["error"])
            if e == "key":
                raise PublishError("The Google Sheet did not accept your owner key (Setup tab).")
            raise PublishError("The Google Sheet could not do it: " + e[:200])
        return j

    def req(self, method, path, ok=(200,), params=None, **kw):
        url = path[len(API):] if path.startswith(API) else path
        if method.upper() == "PUT" and url.endswith("/pages") and (kw.get("json") or {}).get("cname"):
            self._call("cname", host=kw["json"]["cname"], timeout=60)
            return _Resp(204)
        if method.upper() != "GET":
            raise PublishError("This website job is done through the Google Sheet and is not available here.")
        r = (self._call("get", path=url, params=params or {}, timeout=60).get("res") or {})
        resp = _Resp(int(r.get("code") or 0), r.get("headers"), r.get("body"))
        exp = resp.headers.get("GitHub-Authentication-Token-Expiration")
        if exp:
            global TOKEN_EXPIRES
            TOKEN_EXPIRES = str(exp)[:10]
        if resp.status_code not in ok:
            raise PublishError(f"The website answered {resp.status_code}.")
        return resp

    def commit_files(self, owner, repo, branch, files: dict, message: str, delete_prefixes=()):
        for attempt in range(6):                        # schools publishing at the same moment: wait for the turn
            try:
                return self._commit_once(files, message, delete_prefixes)
            except PublishError as e:
                if "busy" not in str(e):
                    raise
                if attempt == 5:
                    raise PublishError("Publishing is taking longer than usual today. Nothing was lost: try again in a few minutes.")
                if attempt == 0:
                    self.pub.log("  Publishing… please wait (it can take a few minutes).")
                for k in range(12):
                    self.pub._step(32 + attempt * 6 + k * 0.5)
                    time.sleep(5)

    def _commit_once(self, files, message, delete_prefixes):
        j = self._call("commit", timeout=360, message=message[:120],
                       files={k: base64.b64encode(v).decode() for k, v in files.items()}, **{"del": list(delete_prefixes)})
        c = j.get("commit") or None
        if c:
            try:
                SEC.note_commit(c, message)              # remember: this PC asked for this publish
            except Exception:
                pass
        return c

    def read_file(self, owner, repo, branch, path):
        r = self.req("GET", f"/repos/{owner}/{repo}/contents/{path}", ok=(200, 404), params={"ref": branch})
        if r.status_code != 200:
            return None
        d = r.json() or {}
        if d.get("encoding") == "base64" and d.get("content"):
            return base64.b64decode(d["content"])
        if d.get("download_url"):                         # a big file: the contents answer has no content
            try:
                return requests.get(d["download_url"], timeout=60).content
            except Exception:
                return None
        return None

    def pages_status(self, owner, repo):
        r = self.req("GET", f"/repos/{owner}/{repo}/pages/builds/latest", ok=(200, 404))
        return r.json() if r.status_code == 200 else {}

    def get_raw(self, path, params=None):
        """For the Security Centre's read-only checks: (path, params) -> an answer like requests'."""
        url = path[len(API):] if path.startswith(API) else path
        r = (self._call("get", path=url, params=params or {}, timeout=60).get("res") or {})
        return _Resp(int(r.get("code") or 0), r.get("headers"), r.get("body"))


# ---------------------------------------------------------------------------
# The website that teachers open
# ---------------------------------------------------------------------------

REMOTE_SHELL: dict = {}   # school copies: the newest teachers' app, taken from Cyrus Ireri's website


# THE APP TEACHERS HAVE (Cyrus Ireri's PREPFIX only): a copy of the teachers' app exactly as it was last sent with
# "Send app to phones". Every other upload (Publish, owner password, reminder service, registering a school) puts
# THIS copy online, so changes still being made in teacher_app never reach teachers by accident. "Send app to TEST
# first" and the computer previews use the newest files in teacher_app.
LIVE_APP = {"on": False}                      # switched on by the owner's PREPFIX (never in school copies)
LIVE_FILES = ("app.css", "app.js", "sw.js", "qrcode.js", "manifest.webmanifest", "fet_schools.json", "index.html")


def live_app_dir() -> Path:
    return DATA_DIR / "live_app"


def save_live_app():
    """'Send app to phones': the newest teachers' app becomes the one teachers have."""
    d = live_app_dir()
    d.mkdir(parents=True, exist_ok=True)
    for name in LIVE_FILES:
        src = TEACHER_APP_DIR / name
        if src.is_file():
            tmp = d / (name + ".tmp")
            tmp.write_bytes(src.read_bytes())
            tmp.replace(d / name)


def ensure_live_app():
    """The first time: the app on the website is the one in teacher_app (it was put online with it)."""
    if not all((live_app_dir() / n).is_file() for n in LIVE_FILES if (TEACHER_APP_DIR / n).is_file()):
        save_live_app()


def _app_bytes(name: str, newest: bool = False) -> bytes:
    if name in REMOTE_SHELL:
        return REMOTE_SHELL[name]
    if LIVE_APP["on"] and not newest and name in LIVE_FILES:
        p = live_app_dir() / name
        if p.is_file():
            return p.read_bytes()
    return (TEACHER_APP_DIR / name).read_bytes()


OWNER_PW = {}          # owner password (salt + hash only) - lets the owner open every school inside the app
PUSH_URL = ""          # the reminder service (Cloudflare Worker) link; set by the Publisher from its settings


PC_ONLY_PICTURES = {"prepfix-logo-230.png", "prepfix-logo-760.png", "prepfix-logo-1000.png", "prepfix-logo-1300.png",
                    "prepfix-toolkit.ico", "prepfix-toolkit-icon-256.png", "prepfix-badge-64.png",
                    "prepfix-badge-84.png", "prepfix-badge-380.png", "prepfix-badge-520.png", "prepfix-badge-700.png"}


# what a wrong or old link shows (e.g. a school that was removed): PREPFIX's own page, never the web host's
NOT_FOUND_PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>PREPFIX Timetable Toolkit</title><link rel="icon" href="/icons/icon-192.png">
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;box-sizing:border-box;text-align:center;background:#FBF6EA;color:#12284C;font:500 17px/1.5 Poppins,"Segoe UI",Arial,sans-serif}
img{width:150px;height:150px;border-radius:50%}h1{margin:0;font-size:22px}p{margin:0;max-width:420px}a{display:inline-block;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:700;background:#1E7F5C;color:#fff}a.g{background:none;color:#12284C;border:1.5px solid #C3CCDD}small{color:#5B6478}</style></head>
<body><img src="/icons/icon-512.png" alt="PREPFIX Timetable Toolkit"><h1>These timetables are not here</h1>
<p>The link is old or not complete. Please ask your school for its timetable link.</p>
<a href="/">Go to the front page</a><a class="g" href="tel:+254720872582">Call Cyrus Ireri &middot; 0720872582</a>
<small>DEVELOPED BY CYRUS IRERI &copy;Cyrus Ireri</small></body></html>
"""


# WHAT A SHARED LINK SHOWS (WhatsApp, Facebook, SMS) before anyone opens it: a picture, a heading and a few words. One for the front
# page, one for a school's link (the demo has its own in demo_files).
def share_card(page: str, title: str, about: str, picture: str, alt: str) -> str:
    """Only the words and the picture of the link's card change; a tag that is not in the page is left out."""
    pic = f"https://{NAME_DOMAIN}/site/{picture}"
    for k, v in {"og:site_name": "PREPFIX Timetable Toolkit", "og:title": title, "og:description": about, "og:image": pic, "og:image:width": "1200",
                 "og:image:height": "630", "og:image:alt": alt, "twitter:card": "summary_large_image", "twitter:title": title,
                 "twitter:description": about, "twitter:image": pic}.items():
        page = re.sub(r'(<meta (?:property|name)="' + re.escape(k) + r'" content=")[^"]*(">)', lambda m, v=v: m.group(1) + html.escape(v) + m.group(2), page)
    return page


# five lines: where the app shows line ends they stay, elsewhere they become a space. \u00a0 = a space that never breaks, so a step or the
# phone number is never cut over two lines
SHARE_TITLE = "PREPFIX Timetable Toolkit"
SHARE_ABOUT = ("Ordinary timetables presented better.\n"
               "1.\u00a0Import\u00a0your\u00a0normal\u00a0timetable\n2.\u00a0Publish\n3.\u00a0View\u00a0on\u00a0phone\u00a0and\u00a0PC.\n"
               "\u2022\u00a0View\u00a0Demo\n"
               "\u2022\u00a0Do\u00a0Trial\n"
               "Call\u00a0Cyrus\u00a0Ireri\u00a00720872582")
# what Google shows for the website's front page
HOME_TITLE = "PREPFIX: school timetable app for teachers in Kenya"
HOME_ABOUT = ("PREPFIX turns your school timetable from FET, aSc, Excel, Word or PDF into an app on every teacher's phone: "
              "lessons now and next, reminders, free teachers, cover and swaps. Works offline. Free 14-day trial.")


def home_page(page: bytes) -> bytes:
    """The front page's own title and description. Only the words change; if they are not found the page stays as it was."""
    t = page.decode("utf-8")
    t = re.sub(r"<title>.*?</title>", lambda m: f"<title>{html.escape(HOME_TITLE)}</title>", t, count=1, flags=re.S)
    t = re.sub(r'<meta name="description" content="[^"]*">', lambda m: f'<meta name="description" content="{html.escape(HOME_ABOUT)}">', t, count=1)
    t = share_card(t, SHARE_TITLE, SHARE_ABOUT, "home-card.jpg?v=4", "Ordinary timetables presented better: PREPFIX on a computer and a phone")
    return t.encode("utf-8")


def shell_files(newest: bool = False) -> dict:
    """The app itself (same for every school). newest=True: the files in teacher_app (TEST area, previews);
    otherwise, in Cyrus Ireri's PREPFIX, the app as last sent with "Send app to phones"."""
    check_brand_files()
    files = {}
    for name in ("app.css", "app.js", "sw.js", "qrcode.js", "manifest.webmanifest", "fet_schools.json"):
        files[name] = _app_bytes(name, newest)
    for p in sorted((TEACHER_APP_DIR / "icons").glob("*.png")):
        files["icons/" + p.name] = p.read_bytes()
    for p in sorted([*(TEACHER_APP_DIR / "brand").glob("*.png"), *(TEACHER_APP_DIR / "brand").glob("*.jpg"),
                     *(TEACHER_APP_DIR / "brand").glob("*.woff2")]):      # .woff2 = the easy-read font (Inter)
        if p.name in PC_ONLY_PICTURES:                  # the big opening-screen logos stay on the computer
            continue
        files["brand/" + p.name] = p.read_bytes()
    for k, v in REMOTE_SHELL.items():                  # newest pictures / icons from Cyrus Ireri's website
        if k.startswith(("icons/", "brand/")):
            files[k] = v
    for p in sorted((TEACHER_APP_DIR / "site").glob("*.jpg")):   # the website's front-page pictures (Cyrus's copy only)
        files["site/" + p.name] = p.read_bytes()
    files["index.html"] = home_page(_app_bytes("index.html", newest).replace(b"__TITLE__", PRODUCT_NAME.encode()))
    build = hashlib.sha1(b"".join(files[k] for k in sorted(files))).hexdigest()[:8]
    raw = {k: (_app_bytes(k, newest) if k == "index.html" else files[k]) for k in files}
    files["shell.json"] = compact_json({"build": build, "files": sorted(raw), "by": LOCKED_BRAND})
    cfg = {"brand": LOCKED_BRAND, "contact": LOCKED_CONTACT, "build": build, "directory": DIRECTORY_URL,
           "fp": hashlib.sha1(b"".join(files[n] for n in ("app.css", "app.js", "qrcode.js", "sw.js"))).hexdigest()[:10]}      # the app itself, without the website's page
    if OWNER_PW:
        cfg["ownerPw"] = OWNER_PW                  # salt + scrambled password; the password itself is never stored
    if PUSH_URL:
        cfg["push"] = PUSH_URL                     # new-timetable alerts and sign-in
    files["config.js"] = ("self.IRERI_CONFIG = " + json.dumps(cfg, ensure_ascii=False) + ";\n").encode("utf-8")
    files[".nojekyll"] = b""
    files["404.html"] = NOT_FOUND_PAGE.encode("utf-8")
    return files


def owner_files() -> dict:
    """The PREPFIX Owner app (Cyrus Ireri's phone): /owner/ on his own website only, never on a school's."""
    d = TEACHER_APP_DIR / "owner"
    if not (d / "index.html").is_file():
        return {}
    page = (d / "index.html").read_bytes().replace(b"__PUSH__", (PUSH_URL or "__PUSH__").encode())
    return {"owner/index.html": page, "owner/manifest.webmanifest": (d / "manifest.webmanifest").read_bytes(),
            "owner/sw.js": (d / "sw.js").read_bytes()}


def school_page_files(code: str, name: str, newest: bool = False) -> dict:
    page = _app_bytes("index.html", newest).decode("utf-8").replace("__TITLE__", html.escape(name + " · " + PRODUCT_NAME))
    page = share_card(page, name + " · Timetables", "Class and teacher timetables. Open on your phone and sign in to see your lesson now, "
                      "the next one, who is free, cover and swap.", "school-card.jpg", "The school timetable on a teacher's phone")
    manifest = json.loads(_app_bytes("manifest.webmanifest", newest))
    manifest.update({"name": PRODUCT_NAME, "short_name": PRODUCT_NAME,
                     "description": f"{name} · {manifest.get('description', '')}",
                     "id": f"/s/{code}/", "start_url": f"/s/{code}/", "scope": "/"})
    base = f"s/{code}/"
    return {base + "index.html": page.encode("utf-8"),
            base + "manifest.webmanifest": json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")}


PC_ONLY_MESSAGE = ("This school uses PREPFIX on the school computer only. Timetables on phones are not switched on "
                   "for this school - ask the school office.")
SUSPENDED_MESSAGE = ("This school's timetable service is suspended. Please contact the school office or "
                     "Cyrus Ireri, " + LOCKED_CONTACT + ".")


def school_meta(sch: dict, timetables: list) -> dict:
    """s/<code>/meta.json - the school and the list of its timetables (newest first)."""
    tts = sorted(timetables, key=lambda t: (t.get("created") or t.get("updated") or ""))   # first published first
    latest = max(tts, key=lambda t: t.get("updated", "")) if tts else {}
    if sch.get("mobile") is False and not sch.get("suspended"):   # PC only: phones show a message, no timetable
        return {"code": sch["code"], "name": sch["name"], "suspended": True, "pc_only": True, "footer": LOCKED_BRAND,
                "contact": LOCKED_CONTACT, "message": PC_ONLY_MESSAGE, "timetables": []}
    if sch.get("suspended"):                         # suspended by Cyrus Ireri: phones show the message, no timetable
        keep = [{k: t.get(k) for k in ("id", "name", "version", "created", "updated", "note", "institution",
                                       "teachers", "classes", "count")} for t in tts]
        return {"code": sch["code"], "name": sch["name"], "suspended": True, "footer": LOCKED_BRAND,
                "contact": LOCKED_CONTACT, "message": SUSPENDED_MESSAGE, "timetables": [],
                "held": keep}                        # kept (not shown) so RESTORE brings every timetable back
    return {"code": sch["code"], "name": sch["name"], "registered": sch.get("registered", ""),
            "footer": LOCKED_BRAND, "contact": LOCKED_CONTACT, "locked": bool(sch.get("lock")),
            "updated": latest.get("updated", ""), "institution": latest.get("institution", ""),
            "note": latest.get("note", ""),
            "version": hashlib.sha1("|".join(f"{t['id']}:{t['version']}" for t in tts).encode()).hexdigest()[:16]
            if tts else "",
            "timetables": [{k: t.get(k) for k in ("id", "name", "version", "created", "updated", "note", "institution",
                                                  "teachers", "classes", "count")} for t in tts]}


# ---------------------------------------------------------------------------
# Publisher
# ---------------------------------------------------------------------------

# When this program was made. A school copy takes a program from the website only if it is THIS new or newer, so a
# website still holding an older PREPFIX can never turn a school's copy back. Move it forward with every new version.
PROGRAM_BUILD = "2026-12-20T18:30:00+03:00"


def _when(s):
    try:
        d = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=timezone(timedelta(hours=3)))
    except Exception:
        return None


PACKAGE_FILES = ["prepfix_timetable.py", "prepfix_core.py", "prepfix_ui.py", "prepfix_licence.py", "fet_reader.py",
                 "constraints.py", "constraints_ui.py", "move_logic.py", "move_ui.py", "checks.py", "subject_rules.py", "preview_server.py", "asc_reader.py", "asc_pdf.py", "any_timetable.py", "notes_file.py", "notes_word.py",
                 "rules_word.py", "rules_more.py", "autofix.py", "transfer.py", "transfer_ui.py", "fet_rules.py", "my_rules.py", "my_rules_ui.py", "prepfix_lock.py", "phones_ui.py", "sheet_reader.py", "pin_sheet.py",
                 "Start PREPFIX.bat", "README.txt", "SETUP GUIDE.html"]
SCHOOL_NO_SECURITY = {"prepfix_security.py": '"""PREPFIX school copy: NO Security Centre here. This stand-in keeps the program running exactly as before v116\n(plain settings, no 2-step, no lock). The real security belongs to Cyrus Ireri\'s own copy only."""\nimport json\nimport threading\nimport time\nfrom pathlib import Path\n\nENABLED = False\nSECURITY_HEADERS = {}\n\n\ndef read_secure(path):\n    return json.loads(Path(path).read_text("utf-8"))\n\n\nHEAL = None                       # prepfix_core puts here: lift the school copy\'s folder protection\n_WR = threading.Lock()\n\n\ndef put_file(tmp, path):\n    """tmp takes path\'s place. Windows may refuse for a moment (a virus check, another PREPFIX of the same school closing and\n    protecting the folder): lift the protection, try again, and at the very last write into the file itself."""\n    for k in range(5):\n        try:\n            Path(tmp).replace(path)\n            return\n        except PermissionError:\n            if k == 0 and HEAL:\n                try:\n                    HEAL()\n                except Exception:\n                    pass\n            time.sleep(0.15 * (k + 1))\n    Path(path).write_bytes(Path(tmp).read_bytes())\n\n\ndef write_secure(path, obj):\n    path = Path(path)\n    with _WR:\n        tmp = path.with_suffix(".tmp")\n        tmp.write_text(json.dumps(obj, indent=2, ensure_ascii=False), "utf-8")\n        put_file(tmp, path)\n\n\ndef guard_request(*a, **k):\n    return ""\n\n\ndef note_commit(*a, **k): pass\ndef audit(*a, **k): pass\ndef startup(*a, **k): pass\ndef login_ok(*a, **k): pass\ndef login_failed(*a, **k): pass\ndef tamper_accept(*a, **k): pass\ndef note_token_expiry(*a, **k): pass\ndef backup_now(*a, **k): return None\ndef lockout_left(*a, **k): return 0\ndef idle_minutes(*a, **k): return 0\ndef mfa_enabled(*a, **k): return False\ndef mfa_verify(*a, **k): return False\ndef nudge_due(*a, **k): return False\ndef password_weakness(*a, **k): return ""\ndef signin_report(*a, **k): return "", False\ndef tamper_check(*a, **k): return True, [], [], []\ndef key_problem(*a, **k): return False\n'.encode("utf-8"),
                      "security_ui.py": '"""PREPFIX school copy: no Security Centre (stand-in)."""\n\n\ndef key_gate(root):\n    return True\n\n\ndef open_centre(root, pub=None):\n    pass\n'.encode("utf-8")}
# every program file must be in a school copy, or the copy cannot start: check it here, once, when PREPFIX opens
_MISSING = sorted(p.name for p in APP_DIR.glob("*.py") if p.name not in PACKAGE_FILES)
GITHUB_NAME = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")


SCHOOL_GUIDE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><title>PREPFIX · How to use</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;max-width:760px;margin:30px auto;padding:0 16px;color:#1B2333;line-height:1.55}
h1{color:#12284C;margin:6px 0}h2{color:#12284C;margin-top:26px}.card{background:#fff;border:1px solid #E9E1CC;border-radius:12px;padding:12px 16px;margin:10px 0}
.n{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#12284C;color:#fff;font-weight:700;margin-right:8px}
body{background:#FBF6EA}code{background:#F3EEDF;padding:1px 6px;border-radius:6px}</style></head><body>
<p><img src="teacher_app/brand/prepfix-logo-600.png" alt="PREPFIX Timetable Toolkit" style="width:min(100%,380px)"></p>
<h1>__SCHOOL__</h1>
<p>This is the school's own copy of PREPFIX Timetable Toolkit V1. Make the timetable in FET or aSc Timetables as usual;
PREPFIX gives it a clean look, prints it and sends it to teachers' phones. It never changes the timetable.</p>
<h2>First time only</h2>
<div class="card"><span class="n">1</span><b>Install Python</b> from <code>python.org/downloads</code> — on the first screen tick <b>Add python.exe to PATH</b>, then <b>Install Now</b>.</div>
<div class="card"><span class="n">2</span>Copy this whole folder to a permanent place (e.g. Documents) and double-click <b>Start PREPFIX.bat</b>.
Nothing else to set up.</div>
<h2>Every time a timetable is ready</h2>
<div class="card"><span class="n">1</span>Open <b>Start PREPFIX.bat</b> → <b>Import &amp; Run</b>.</div>
<div class="card"><span class="n">2</span>Add the timetable: the folder FET made, the PDFs printed from aSc Timetables (the class and the teacher timetables, both together), or any other timetable in PDF, Excel or Word that shows the school's name, the classes, the teachers' numbers and the times.</div>
<div class="card"><span class="n">3</span>Add notes if you wish → <b>Preview</b> → print. Press <b>Publish</b> to send it to teachers' phones.</div>
<h2>Teachers who may open the timetables</h2>
<div class="card">Only teachers this school registers can open its timetables on a phone — nobody from another school.
<br><span class="n">1</span>Open PREPFIX → click the school → <b>👥 Teachers &amp; phones</b>.
<br><span class="n">2</span><b>+ Add teacher</b> (name and phone number) or <b>📋 Paste a list</b>, then <b>💾 Save the list</b>.
<br><span class="n">3</span>Share the app link. Each teacher types the registered number and makes their own 4-number PIN, once.
Install appears after signing in. The same number and PIN also work on the teacher's other phones and computers.
<br><span class="n">4</span>Wrong person signed in, or a teacher forgot the PIN? Click the teacher → <b>🔓 Remove sign-in</b>; the
teacher then signs in again with a new PIN. <b>↻ Who has the app?</b> shows who is signed in.</div>
<h2>New laptop</h2>
<div class="card">Open the <b>Backup &amp; password</b> tab → <b>💾 Save backup now</b> and keep the backup on a flash disk. It holds this school's
timetables, teachers' list and notes. On the new laptop, copy this folder, start PREPFIX → <b>Backup &amp; password</b> → <b>📂 Import a saved folder</b>. Everything comes back.</div>
<h2>Help and your privacy</h2>
<div class="card">So that Cyrus Ireri can help you, PREPFIX tells him, each time it opens with internet: its version, when it was
opened, the last timetable published, how many timetables are on this computer, the type of Windows, and any error it met.
It never sends teachers' details, phone numbers or passwords in this report, and nobody can see or control your screen through PREPFIX.</div>
<p>Help: Cyrus Ireri · 0720872582</p></body></html>"""


def load_licence():
    p = licence_path()
    if not p.is_file():
        return None
    try:
        return json.loads(p.read_text("utf-8"))
    except Exception:
        raise PublishError("This copy's licence file is damaged. Contact Cyrus Ireri, " + LOCKED_CONTACT + ".")


class Publisher:
    """edition 'owner' (Cyrus: registers any number of schools) or 'school' (registers its own school once)."""

    def __init__(self, log=print):
        self.log = log
        self.s = Settings()
        self.licence = load_licence()                      # present only in a school copy
        global PUSH_URL, OWNER_PW
        PUSH_URL = ((self.licence or {}).get("push") or self.s.get("push_url") or "").rstrip("/")
        OWNER_PW = self._owner_pw_cfg() if not self.licence else {}
        self._lic_ok = False
        self._fix_mobile_settings()

    def _fix_mobile_settings(self):
        """Owner: every school gets a real 'mobile app' setting that only Cyrus Ireri changes. Schools that were
        already publishing to phones before the switch existed start ON; every other school starts PC ONLY."""
        if self.licence:
            return
        mine = list(self.s.get("schools", []) or [])
        changed = False
        for sch in mine:
            if "mobile" not in sch:
                sch["mobile"] = bool(self.timetables(sch["code"]) or (sch.get("remote") or {}).get("count"))
                sch["mobile_since"] = now_iso()
                changed = True
        if changed:
            self.s.set("schools", mine)

    @property
    def edition(self) -> str:
        return "school" if self.licence else "owner"

    @property
    def is_school(self) -> bool:
        return bool(self.licence)

    @property
    def copy_id(self) -> str:
        return "owner"

    @property
    def bound_school(self):
        """School copies: the one school named in the signed licence. It never changes."""
        if not self.licence:
            return None
        L = self.licence
        return {"code": L["code"], "name": L["name"], "registered": L.get("registered", ""), "github": L["github"],
                "lock": bool(L.get("lock") or self.s.get("trial_lock")), **({"trial": True, "until": L["until"]} if L.get("trial") and L.get("until") else {})}

    def verify_licence(self):
        """School copies: check the licence against Cyrus Ireri's website."""
        if not self.licence or self._lic_ok:
            return
        try:
            r = requests.get(f"{self.owner_base()}/{LICENCE_KEY_PATH}",
                             params={"t": int(time.time())}, timeout=30)
            pub = r.json() if r.status_code == 200 else None
        except Exception:
            raise PublishError("No internet connection (the licence is checked online). Connect and try again.")
        if not pub or not ireri_licence.verify(self.licence, pub) or \
                (self.licence.get("owner_site") and OWNER_SITE and
                 self.licence["owner_site"].rstrip("/") not in {OWNER_SITE, OWNER_GITHUB} | OLD_DOMAINS):
            raise PublishError("This copy's licence is not valid. Contact Cyrus Ireri, " + LOCKED_CONTACT + ".")
        try:
            d = requests.get(f"{self.owner_base()}/schools.json",
                             params={"t": int(time.time())}, timeout=30).json()
            me = next((x for x in d.get("schools", []) if x.get("code") == self.licence.get("code")), {})
        except Exception:
            me = {}
        if me.get("suspended"):
            raise PublishError("This school's PREPFIX service is SUSPENDED. Contact Cyrus Ireri, " + LOCKED_CONTACT + ".")
        if me and (days_left(sub_until(me)) or 0) < 0:
            raise PublishError(f"This school's PREPFIX subscription ended on {nice_day(sub_until(me))}. To renew, "
                               f"contact Cyrus Ireri, {LOCKED_CONTACT}.")
        self._lic_ok = True

    def owner_entry(self) -> dict | None:
        """School copies: this school's line in Cyrus Ireri's list of schools (None = could not check)."""
        try:
            d = requests.get(f"{self.owner_base()}/schools.json",
                             params={"t": int(time.time())}, timeout=20).json()
        except Exception:
            return None
        return next((x for x in d.get("schools", []) if x.get("code") == self.licence.get("code")), {})

    def linked_github(self) -> str:
        """School copies: the GitHub account this school publishes with - in the licence, or linked later by
        Cyrus Ireri when he switched the mobile app on."""
        g = (self.licence or {}).get("github") or ""
        if g:
            return g.lower()
        e = self.owner_entry() or {}
        return (e.get("github") or "").lower()

    def check_mobile_allowed(self):
        """School copies, before sending anything to phones: the mobile app must be allowed by Cyrus Ireri."""
        ok = self.mobile_allowed_here()
        if ok is None:
            raise PublishError("No internet connection (PREPFIX checks online). Connect and try again.")
        if not ok:
            raise PublishError("The mobile app is not switched on for this school, so timetables cannot be sent to "
                               "phones. You can still preview and print every timetable on this computer "
                               "(Import & Run → Preview). To use phones, contact Cyrus Ireri, " + LOCKED_CONTACT + ".")

    # ---- settings
    @property
    def relay(self) -> bool:
        """School copies with no GitHub account of their own (the default now): Publish goes through Cyrus Ireri's
        Google Sheet, which puts the school's timetables on his website. The school never needs GitHub."""
        return bool(self.is_school and (self.licence or {}).get("skey") and not self.s.get("token"))

    @property
    def key_in_sheet(self) -> bool:
        """Owner copy: the website key is kept ONLY in the Google Sheet (not on this laptop)."""
        return bool(not self.is_school and self.s.get("key_in_sheet") and not self.s.get("token")
                    and self.s.get("owner") and self.owner_key())

    @property
    def ready(self) -> bool:
        return bool(self.s.get("token") and self.s.get("owner")) or self.relay or self.key_in_sheet

    @property
    def github_url(self) -> str:
        return f"https://{self.s.get('owner')}.github.io"

    @property
    def domain(self) -> str:
        """The web address teachers see (a custom domain) - empty when the plain GitHub address is used."""
        d = (self.s.get("domain") or "").strip().rstrip("/")
        if not d and OWNER_DOMAIN and not self.is_school and LOCKED_GITHUB_OWNERS and \
                (self.s.get("owner") or "").lower() == LOCKED_GITHUB_OWNERS[0].lower():
            d = OWNER_DOMAIN
        if d and not d.startswith("http"):
            d = "https://" + d
        return d

    def owner_base(self) -> str:
        """Cyrus Ireri's website for this copy: the licence's address, or the new one when it names the old one."""
        site = ((self.licence or {}).get("owner_site") or OWNER_SITE).rstrip("/")
        return OWNER_SITE.rstrip("/") if site in OLD_DOMAINS and OWNER_SITE else site

    @property
    def site_url(self) -> str:
        if self.relay:
            return self.owner_base()
        return self.domain or self.github_url

    def same_site(self, url) -> bool:
        """Is this address our own website (the domain, or the github.io address behind it)?"""
        u = (url or "").rstrip("/").lower()
        return bool(u) and u in {self.site_url.lower(), self.github_url.lower()}

    @property
    def repo(self) -> str:
        return f"{self.s.get('owner')}.github.io"

    @property
    def branch(self):
        return self.s.get("branch", "main")

    def school_link(self, code: str) -> str:
        sch = self.school(code) or {}
        site = self.site_url if self.is_school else (sch.get("site") or self.site_url)
        if self.same_site(site):
            site = self.site_url
        host = site.split("//", 1)[-1].split("/", 1)[0].lower()
        if NAME_LINKS and host in (NAME_DOMAIN, "www." + NAME_DOMAIN) and re.fullmatch(r"[a-z0-9-]{1,80}", code or ""):
            nice = nice_name(code)
            twins = [x for x in self.s.get("schools", []) if x.get("code") != code and nice_name(x.get("code", "")) == nice]
            return f"https://{code if twins else nice}.{NAME_DOMAIN}/"
        return f"{site}/s/{code}/"

    def own_account(self, sch) -> bool:
        """Owner edition: this school publishes for itself on its own GitHub account."""
        return bool(not self.is_school and sch and sch.get("site") and not self.same_site(sch["site"]))

    def check_token_expiry(self):
        """Owner copy: ask the website host once (a free call) so its answer says when the key expires."""
        if self.is_school or not (self.s.get("token") or self.key_in_sheet):
            return None
        try:
            self.gh().req("GET", "/rate_limit")
        except Exception:
            return None
        return TOKEN_EXPIRES or None

    def gh(self):
        if not self.ready:
            raise PublishError("Finish the one-time Setup first (Setup tab).")
        if self.key_in_sheet:
            return SheetGH(self)
        return GitHub(self.s.get("token"))

    def move_key_to_sheet(self) -> str:
        """Owner: keep the website key ONLY in the Google Sheet. Checked first: the Sheet must already hold the key
        and do website work for this copy; only then is the key removed from this laptop (and its backups' next copy)."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri's own PREPFIX keeps a website key.")
        if self.key_in_sheet:
            return "The website key is already kept only in your Google Sheet."
        if not self.s.get("token"):
            raise PublishError("There is no website key on this laptop to move.")
        if not self.sheet_link_website():
            raise PublishError("The Google Sheet did not take the key: " + (self.sheet_link_note or "unknown reason"))
        test = SheetGH(self)
        try:
            r = test.req("GET", f"/repos/{self.s.get('owner')}/{self.repo}", ok=(200,))
            if not (r.json() or {}).get("name"):
                raise PublishError("the Sheet's answer was empty")
        except PublishError as e:
            raise PublishError("The Google Sheet cannot do website work yet (update its script first): " + str(e))
        self.s.set("key_in_sheet", True)
        self.s.set("token", "")
        self.autosave()
        try:
            SEC.audit("data", "website key moved: now kept only in the Google Sheet")
        except Exception:
            pass
        self.log("🔐 The website key is now kept ONLY in your Google Sheet - none on this laptop.")
        return "Done. Your website key is now kept only in your Google Sheet."

    def new_key_to_sheet(self, token: str) -> str:
        """Owner (key in the Sheet): a renewed website key goes straight to the Sheet; it is never saved here."""
        token = (token or "").strip()
        if not token:
            raise PublishError("Paste the new website key first.")
        gh = GitHub(token)
        owner = gh.whoami().lower()
        self.check_owner(owner)
        j = self._sheet({"action": "ttSite", "key": self.owner_key(), "school": "owner", "token": token,
                         "owner": owner, "repo": self.repo, "branch": self.branch}, timeout=40)
        if not j.get("ok"):
            raise PublishError("The Google Sheet did not take the new key: " + str(j.get("error") or j)[:200])
        self.log("🔐 New website key sent to your Google Sheet (not saved on this laptop).")
        return "Done. The new website key is in your Google Sheet."

    # ---- permanent register of schools -------------------------------------------------
    def schools(self) -> list:
        if self.is_school:
            return [self.bound_school]
        gone = set(self.s.get("deleted", []))
        return [x for x in self.s.get("schools", []) if x["code"] not in gone]

    def school(self, code):
        return next((x for x in self.schools() if x["code"] == code), None)

    def _merge_register(self, entries: list) -> int:
        """Add schools we did not know about, and take over name changes made on another computer."""
        if self.is_school:
            return 0                                       # a school copy only ever knows its own school
        mine = list(self.s.get("schools", []))
        have = {x["code"] for x in mine} | set(self.s.get("deleted", []))
        added = 0
        changed = False
        for x in mine:                                     # a licence made on another computer
            e = next((e for e in entries if e.get("code") == x["code"]), None)
            if e and e.get("github") and not x.get("github"):
                x.update({"github": e["github"], "site": e.get("site", "")})
                changed = True
            if e and e.get("renamed") and e.get("name") and e["renamed"] > (x.get("renamed") or "") \
                    and e["name"] != x["name"]:                  # renamed on another computer
                x.update({"name": e["name"], "renamed": e["renamed"]})
                changed = True
        for e in entries:
            if e.get("phone") and e.get("code") not in have:   # registered on the owner phone: adopt_phone_schools takes
                continue                                       # it over WITH its key (never without it)
            if e.get("code") and e["code"] not in have and e.get("name"):
                mine.append({"code": e["code"], "name": e["name"], "copy_id": e.get("copy_id", ""),
                             "github": e.get("github", ""), "site": e.get("site", ""),
                             "registered": e.get("registered") or e.get("updated") or now_iso()})
                have.add(e["code"])
                added += 1
        if added or changed:
            self.s.set("schools", mine)
        return added

    def bind_from_website(self):
        return self.bound_school

    def can_register(self) -> bool:
        return not self.is_school

    def register_school(self, name: str) -> dict:
        name = clean_name(name).upper()
        if len(name) < 3:
            raise PublishError("Type the school's name first.")
        key = lambda n: re.sub(r"[^A-Z0-9]", "", n.upper())
        if self.is_school:
            raise PublishError(f"This copy belongs to {self.bound_school['name']}. Schools are registered only by "
                               f"Cyrus Ireri, {LOCKED_CONTACT}.")
        everyone = list(self.s.get("schools", []))
        if self.ready:
            remote = self.remote_directory()
            everyone += [x for x in (remote.get("register") or remote.get("schools", []))]
        gone = set(self.s.get("deleted", [])) | set((remote.get("deleted") or []) if self.ready else [])
        if any(key(x.get("name", "")) == key(name) and x.get("code") not in gone for x in everyone):
            raise PublishError(f"{name} is already registered. A school is registered only once"
                               + (" — contact Cyrus Ireri, " + LOCKED_CONTACT + "." if self.is_school else "."))
        mine = list(self.s.get("schools", []))
        sch = {"code": make_code(name, {x.get("code") for x in everyone} | gone), "name": name, "registered": now_iso(),
               "copy_id": self.copy_id, "mobile": True,        # new schools: everything on, teachers' phones included
               "lock": True}                                    # only teachers the school registers open its timetables
        sch["until"] = plus_years(datetime.now().strftime("%Y-%m-%d"))   # paid for one year from today
        mine.append(sch)
        self.s.set("schools", mine)
        keys = dict(self.s.get("lock_keys", {}) or {})
        keys[sch["code"]] = LOCK.new_key()
        self.s.set("lock_keys", keys)
        self.log(f"✔ Registered {name}.")
        if self.ready:
            try:
                self._upload({**school_page_files(sch["code"], name),
                              f"s/{sch['code']}/meta.json": compact_json(school_meta(sch, self.timetables(sch['code']))),
                              "schools.json": self.build_directory(event=("registered", sch, None))},
                             f"Register {name}")
                self.log("  ✔ Saved on the website too.")
            except PublishError as e:
                self.log("  ! Not yet saved on the website (it will be with the next publish): " + str(e))
            try:
                self.make_school_copy(sch["code"])
            except PublishError as e:
                self.log("  ! The school's PREPFIX copy was not made yet: " + str(e))
        self.autosave()
        return sch

    # ---- timetables of a school (kept on this computer) -------------------------------
    def _dir(self, code: str, tid: str = "") -> Path:
        d = DATA_DIR / "history" / code / tid if tid else DATA_DIR / "history" / code
        d.mkdir(parents=True, exist_ok=True)
        return d

    def timetables(self, code: str) -> list:
        """[{id, name, version, updated, note, institution, teachers, classes, count}] for one school."""
        idx = self.s.get("timetables", {})
        return list(idx.get(code, []))

    def _set_tt(self, code, entry):
        idx = dict(self.s.get("timetables", {}))
        lst = [t for t in idx.get(code, []) if t["id"] != entry["id"]]
        lst.append(entry)
        idx[code] = sorted(lst, key=lambda t: (t.get("created") or t.get("updated") or ""))
        self.s.set("timetables", idx)

    # ---- UPLOAD RECORD: every upload (published, replaced, withdrawn, republished, put back), newest first, each with
    #      a copy of the timetable as it was - so it can be opened again or republished, even after a withdrawal.
    def _record_path(self) -> Path:
        return DATA_DIR / "upload_record.json"

    def _record_load(self) -> list:
        p = self._record_path()
        if p.exists():
            try:
                return list(json.loads(p.read_text("utf-8")))
            except (OSError, ValueError):
                return []
        return self._record_backfill()

    def _record_save(self, rec: list):
        try:
            self._record_path().write_text(json.dumps(rec, ensure_ascii=False, indent=0), "utf-8")   # never trimmed: Cyrus decides
        except OSError:
            pass

    def _record_backfill(self) -> list:
        """The first time: the uploads this computer already kept (history folders), withdrawals included."""
        rec = []
        root = DATA_DIR / "history"
        if not root.exists():
            return rec
        names = {}
        for code_dir in root.iterdir():
            if not code_dir.is_dir():
                continue
            code = code_dir.name
            sch = self.school(code) or {}
            for tdir in code_dir.iterdir():
                if not tdir.is_dir():
                    continue
                m = re.match(r"deleted-(.+)-(\d{8})-(\d{6})$", tdir.name)
                tid = m.group(1) if m else tdir.name
                snaps = sorted(tdir.glob("2*.json"))
                for f in snaps:
                    try:
                        doc = json.loads(f.read_text("utf-8"))
                    except (OSError, ValueError):
                        continue
                    b = doc.get("bundle", {})
                    nm = (doc.get("timetable") or {}).get("name") or tid.upper()
                    names[(code, tid)] = nm
                    w = f.stem
                    when = f"{w[0:4]}-{w[4:6]}-{w[6:8]}T{w[8:10]}:{w[10:12]}:{w[12:14] or '00'}" if len(w) >= 12 else w
                    keep = DATA_DIR / "uploads" / code / f"{w}-{tid}.json"    # the record's own copy (never moved)
                    try:
                        keep.parent.mkdir(parents=True, exist_ok=True)
                        if not keep.exists():
                            shutil.copyfile(f, keep)
                    except OSError:
                        keep = f
                    rec.append({"when": when, "code": code, "school": sch.get("name", code), "tid": tid, "name": nm,
                                "action": "published", "teachers": len(b.get("teachers", [])),
                                "classes": len(b.get("classes", [])), "note": (doc.get("school") or {}).get("note", ""),
                                "file": str(keep.relative_to(DATA_DIR))})
                if m and snaps:
                    d, t = m.group(2), m.group(3)
                    last = rec[-1]["file"] if rec and rec[-1]["tid"] == tid else ""
                    rec.append({"when": f"{d[0:4]}-{d[4:6]}-{d[6:8]}T{t[0:2]}:{t[2:4]}:{t[4:6]}", "code": code,
                                "school": sch.get("name", code), "tid": tid, "name": names.get((code, tid), tid.upper()),
                                "action": "withdrawn", "teachers": "", "classes": "", "note": "", "file": last})
        rec.sort(key=lambda e: e["when"], reverse=True)
        self._record_save(rec)
        return rec

    def record_upload(self, code, tid, name, action, doc=None, note=""):
        """Note one upload in the record, with a copy of the timetable (kept apart, never moved or deleted)."""
        try:
            sch = self.school(code) or {}
            stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
            rel = ""
            if doc is not None:
                d = DATA_DIR / "uploads" / code
                d.mkdir(parents=True, exist_ok=True)
                f = d / f"{stamp}-{tid}.json"
                f.write_bytes(compact_json(doc))
                rel = str(f.relative_to(DATA_DIR))
            b = (doc or {}).get("bundle", {})
            rec = self._record_load()
            rec.insert(0, {"when": now_iso(), "code": code, "school": sch.get("name", code), "tid": tid, "name": name,
                           "action": action, "version": str((doc or {}).get("version", "")), "teachers": len(b.get("teachers", [])) if doc else "",
                           "classes": len(b.get("classes", [])) if doc else "", "note": note or "", "file": rel})
            self._record_save(rec)
        except Exception:
            pass                                               # the record must never stop an upload

    def upload_record(self, code=None) -> list:
        """[{when, code, school, tid, name, action, teachers, classes, note, file, live}] newest first. live = this
        timetable is on teachers' phones now."""
        rec = [dict(e) for e in self._record_load() if code is None or e.get("code") == code]
        on = {(c, t["id"]) for c in {e["code"] for e in rec} for t in self.timetables(c)}
        for e in rec:
            e["live"] = (e["code"], e["tid"]) in on
        return rec

    def record_doc(self, entry) -> dict | None:
        """The timetable kept with one upload in the record (or, for an upload kept in the Google Sheet, fetched from there)."""
        if entry.get("src") == "sheet":
            try:
                return self.sheet_doc(entry["code"], entry["tid"], entry.get("version", ""))
            except Exception:
                return None
        rel = entry.get("file") or ""
        if not rel:                                            # a withdrawal: the last copy of that timetable
            for e in self._record_load():
                if e["code"] == entry["code"] and e["tid"] == entry["tid"] and e.get("file") and e["when"] <= entry["when"]:
                    rel = e["file"]
                    break
        p = DATA_DIR / rel if rel else None
        if not p or not p.exists():
            return None
        try:
            return json.loads(p.read_text("utf-8"))
        except (OSError, ValueError):
            return None

    def record_forget(self, code, tid, when=None) -> int:
        """Delete from the upload record: one upload (when given) or every upload of a timetable. Its kept copies go too."""
        rec = self._record_load()
        gone = [e for e in rec if e.get("code") == code and e.get("tid") == tid and (when is None or e.get("when") == when)]
        keep = [e for e in rec if e not in gone]
        self._record_save(keep)
        used = {e.get("file") for e in keep}
        for e in gone:
            f = e.get("file")
            if f and f not in used:
                try:
                    (DATA_DIR / f).unlink()
                except OSError:
                    pass
        return len(gone)

    def last_upload(self, code) -> dict | None:
        """The newest upload of a school that is still on teachers' phones (else the newest of all)."""
        rec = self.upload_record(code)
        return next((e for e in rec if e["live"] and e.get("file")), None) or next((e for e in rec if e.get("file")), None)

    def republish(self, entry, progress=lambda p: None) -> dict:
        """Put a timetable from the record on the website and teachers' phones again (with its own name)."""
        doc = self.record_doc(entry)
        if not doc:
            raise PublishError("The copy of this timetable is no longer on this computer.")
        note = (doc.get("school") or {}).get("note", "")
        return self.publish(entry["code"], entry["name"], doc.get("bundle", {}), note, progress=progress,
                            action="republished")

    def history(self, code) -> list:
        """Every publish of every timetable of a school, newest first (from this computer)."""
        out = []
        root = DATA_DIR / "history" / code
        if not root.exists():
            return out
        for tdir in root.iterdir():
            if not tdir.is_dir():
                continue
            for f in tdir.glob("2*.json"):
                out.append({"tid": tdir.name, "file": f, "when": f.stem})
        out.sort(key=lambda x: x["when"], reverse=True)
        return out

    # ---- the shared list of schools on the website ------------------------------------
    def remote_json(self, path, gh=None):
        if self.relay and gh is None:                  # read straight from the website (public files)
            try:
                r = requests.get(f"{self.site_url}/{path}", params={"t": int(time.time())}, timeout=30)
                return r.json() if r.status_code == 200 else None
            except Exception:
                return None
        gh = gh or self.gh()
        raw = gh.read_file(self.s.get("owner"), self.repo, self.branch, path)
        if not raw:
            return None
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return None

    def remote_directory(self, gh=None) -> dict:
        d = self.remote_json("schools.json", gh) or {}
        d.setdefault("schools", [])
        d.setdefault("activity", [])
        return d

    def build_directory(self, event=None, gh=None) -> bytes:
        """schools.json: every registered school (never removed) + recent activity."""
        d = self.remote_directory(gh) if self.ready else {"schools": [], "activity": []}
        if not self.is_school:
            self.adopt_phone_schools(d)                           # registered on the owner phone
            self.adopt_web(d)                                     # suspended / restored on the owner page
        if not self.is_school and d.get("deleted"):               # removed on another computer
            self.s.set("deleted", sorted(set(self.s.get("deleted", [])) | set(d["deleted"])))
        gone = set(self.s.get("deleted", [])) | set(d.get("deleted", []))
        self._merge_register(d["schools"])
        by = {x["code"]: x for x in d["schools"] if x.get("code") and x["code"] not in gone}
        d["activity"] = [a for a in d.get("activity", []) if a.get("code") not in gone]
        if gone:
            d["deleted"] = sorted(gone)
        for sch in self.schools():
            e = by.get(sch["code"], {})
            tts = self.timetables(sch["code"])
            latest = max(tts, key=lambda t: t.get("updated", "")) if tts else {}
            if not tts and sch.get("remote"):
                rm = sch["remote"]
                latest = {"institution": rm.get("institution", ""), "updated": rm.get("updated", ""),
                          "teachers": rm.get("teachers"), "classes": rm.get("classes")}
            elif not tts and e.get("timetables"):
                latest = {"institution": e.get("institution", ""), "updated": e.get("updated", ""),
                          "teachers": e.get("teachers"), "classes": e.get("classes")}
            by[sch["code"]] = {
                "code": sch["code"], "name": sch["name"], "registered": sch.get("registered") or e.get("registered", ""),
                "copy_id": sch.get("copy_id") or e.get("copy_id", ""),
                "github": sch.get("github") or e.get("github", ""),
                "site": (self.site_url if self.same_site(sch.get("site") or e.get("site")) else
                         sch.get("site") or e.get("site") or (self.site_url if self.ready and not self.is_school else "")),
                "institution": latest.get("institution", e.get("institution", "")),
                "updated": latest.get("updated", e.get("updated", "")),
                "teachers": latest.get("teachers", e.get("teachers")), "classes": latest.get("classes", e.get("classes")),
                "count": sum(t.get("count", 1) for t in tts) if tts else (sch.get("remote") or {}).get("count") or e.get("count", 0),
                "school_name_locked": True,
                **({"renamed": sch["renamed"]} if sch.get("renamed") else {}),
                **({"suspended": True} if sch.get("suspended") else {}),
                **({"trial": True} if sch.get("trial") else {}),
                **({"self": True} if sch.get("self") else {}),
                "until": str(sch.get("until") or e.get("until") or sub_until(sch))[:10],
                "mobile": self.mobile_on(sch),
                "timetables": [t["name"] for t in tts] if tts else (sch.get("remote") or {}).get("timetables") or e.get("timetables", []),
            }
        if event:
            what, sch, tt = event
            text = {"registered": "Registered", "published": "Published", "restored": "Restored an earlier version",
                    "replaced": "Replaced (same name)", "licensed": "School copy made (own GitHub)",
                    "suspended": "SUSPENDED (service switched off)", "unsuspended": "Restored (service switched back on)",
                    "mobile_on": "Mobile app ALLOWED", "mobile_off": "Mobile app STOPPED (PC only)",
                    "renamed": "Name changed", "deleted": "Timetable DELETED",
                    "renewed": "Subscription RENEWED"}.get(what, what)
            d["activity"].insert(0, {"time": now_iso(), "code": sch["code"], "name": sch["name"],
                                     "timetable": tt.get("name", "") if tt else "", "what": text,
                                     "note": tt.get("note", "") if tt else "",
                                     "teachers": tt.get("teachers") if tt else None,
                                     "classes": tt.get("classes") if tt else None})
        d["activity"] = d["activity"][:500]
        if not self.is_school:                                    # owner-phone jobs: done ones leave the queue
            done = self.s.get("phone_jobs_done", {}) or {}
            d["jobs"] = [j for j in (d.get("jobs") or []) if isinstance(j, dict) and j.get("id") not in done]
            d["jobs_done"] = sorted(({"id": k, **v} for k, v in done.items()), key=lambda x: x.get("at", ""), reverse=True)[:40]
        d["schools"] = sorted(by.values(), key=lambda x: str(x.get("name", "")).lower())
        d["register"] = [{"code": x["code"], "name": x["name"], "registered": x.get("registered", ""),
                          "copy_id": x.get("copy_id", ""), "github": x.get("github", ""), "site": x.get("site", ""),
                          **({"phone": True} if x.get("phone") else {}),
                          **({"renamed": x["renamed"]} if x.get("renamed") else {})}
                         for x in d["schools"]]
        d["updated"] = now_iso()
        return compact_json(d)

    def adopt_web(self, d=None) -> list:
        """Owner: take over what was done on the owner page (cbcrevisionhub.co.ke/owner): a school suspended or
        restored there. Returns [(name, suspended)] of the schools that changed here."""
        if self.is_school:
            return []
        if d is None:
            if not self.ready:
                return []
            try:
                d = self.remote_directory()
            except Exception:
                return []
        mine, done = list(self.s.get("schools", [])), []
        for x in d.get("schools", []):
            w = x.get("web") or {}
            sch = next((s for s in mine if s["code"] == x.get("code")), None)
            when = str(w.get("when") or "")
            if not sch or not when or when <= str(sch.get("web_seen") or ""):
                continue
            sch["web_seen"] = when
            if x.get("until") and str(sch.get("until_changed") or "") < when and str(x["until"])[:10] != sub_until(sch):
                sch["until"] = str(x["until"])[:10]                # renewed on the owner page
                done.append((sch["name"], "renewed", sch["code"]))
            if str(sch.get("susp_changed") or "") >= when:        # changed here after that: this computer wins
                continue
            if bool(x.get("suspended")) == bool(sch.get("suspended")):
                continue
            if x.get("suspended"):
                sch["suspended"] = {"when": when, "reason": "on the owner page"}
            else:
                sch.pop("suspended", None)
            done.append((sch["name"], bool(x.get("suspended")), sch["code"]))
        if any(str((x.get("web") or {}).get("when") or "") for x in d.get("schools", [])):
            self.s.set("schools", mine)
        for name, on, code in done:
            sch = next(s for s in mine if s["code"] == code)
            if on is True and self.ready and not self.own_account(sch):
                try:                                              # suspended on the owner page: remember them all
                    sch["held_tts"] = self.all_timetables(code)
                    self.s.set("schools", mine)
                except Exception:
                    pass
            if on is False and self.ready and not self.own_account(sch):
                try:                                              # restored: EVERY timetable back on the phones
                    tts = self.all_timetables(code)
                    if tts:
                        self._upload({f"s/{code}/meta.json": compact_json(school_meta(sch, tts))}, "Restore " + name)
                    sch.pop("held_tts", None)
                    self.s.set("schools", mine)
                except Exception:
                    pass
        if done:
            self.autosave()
        return [(n, on) for n, on, _ in done]

    def start_trial(self, code: str, days: int = 14, until: str = "") -> str:
        """Owner only: the school TRIES the app for a few days (free). Everything works, pages say TRIAL, and on the
        last day it ends by itself (the app locks and publishing is refused) unless it is made paid (Renew)."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can start a trial.")
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("That school is not in the list.")
        days = max(1, min(60, int(days)))
        sch["until"] = str(until)[:10] or (datetime.now() + timedelta(days=days - 1)).strftime("%Y-%m-%d")   # (until: begun on the phone)
        sch["until_changed"] = now_iso()
        sch["trial"] = True
        self.s.set("schools", mine)
        if self.ready:
            self._wait_live(self._upload({"schools.json": self.build_directory(
                event=("trial", sch, {"name": f"{days}-day trial, until " + nice_day(sch["until"])}))}, "Trial " + sch["name"]))
        self.autosave()
        self.log(f"🧪 {sch['name']}: {days}-day TRIAL — ends after {nice_day(sch['until'])}.")
        self.log("   Only the teachers whose names and phone numbers are registered open it (Teachers & phones), as in a paid school.")
        return sch["until"]

    def trials_ending(self, within: int = 3):
        """Schools on trial whose trial ends within a few days (or has ended): [(school, days_left)]."""
        out = []
        for s in self.schools():
            if s.get("trial"):
                dl = days_left(sub_until(s))
                if dl is not None and dl <= within:
                    out.append((s, dl))
        return out

    def renew_school(self, code: str, years: int = 1, start: str = "end", until: str = "") -> str:
        """Owner only: the school paid - its subscription runs one more year. start="end": counted from the day it
        was due to end (paid early or late, the school keeps its own date); start="today": from today. until: a
        last day chosen by hand (YYYY-MM-DD). Returns the new last day (YYYY-MM-DD)."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can renew a school.")
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("That school is not in the list.")
        today = datetime.now().strftime("%Y-%m-%d")
        if until:
            try:
                sch["until"] = datetime.strptime(str(until).strip()[:10], "%Y-%m-%d").strftime("%Y-%m-%d")
            except ValueError:
                raise PublishError("Type the date like 2027-11-16 (year-month-day).")
        else:
            base = today if start == "today" else (sub_until(sch) or today)
            sch["until"] = plus_years(base, max(1, int(years)))
        sch["until_changed"] = now_iso()
        was_trial = sch.pop("trial", None)                         # paid: no longer a trial
        self.s.set("schools", mine)
        if self.ready:
            self._wait_live(self._upload({"schools.json": self.build_directory(
                event=("renewed" if not was_trial else "subscribed (after trial)", sch, {"name": "paid until " + nice_day(sch["until"])}))}, "Renew " + sch["name"]))
        self.autosave()
        self.log(f"✔ {sch['name']}: subscription renewed — paid until {nice_day(sch['until'])}.")
        if was_trial and not sch.get("lock") and self.ready:     # paid now: only its registered teachers open it
            try:
                if any(p.get("phone") for p in self.phones(code)):
                    self.set_lock(code, True)
                    self.log("   Locked: from now on only the registered teachers' numbers open the app.")
                else:
                    self.log("   ⚠ Now add the teachers' phone numbers (Phones) and publish: from then on only they open the app.")
            except Exception as e:
                self.log(f"  ! Could not lock it: {e}")
        return sch["until"]

    def my_subscription(self, online=True):
        """School copies: (last paid day, days left, checked online, suspended). Online: from Cyrus Ireri's list of schools (and
        remembered); offline: the last day remembered, or one year after registration. Turning the computer's clock
        back does not help: the latest day seen is kept."""
        me = self.owner_entry() if online else None
        if me:
            u = sub_until(me)
            self.s.set("sub_until", u)
            if bool(me.get("trial")) != bool(self.s.get("sub_trial")):
                self.s.set("sub_trial", bool(me.get("trial")))
            if bool(me.get("suspended")) != bool(self.s.get("sub_susp")):
                self.s.set("sub_susp", bool(me.get("suspended")))
        else:
            u = self.s.get("sub_until") or sub_until(self.bound_school or {})      # (a trial's last day is in its licence)
            if self.s.get("sub_trial") is None and (self.licence or {}).get("trial"):
                self.s.set("sub_trial", True)
        today = max(datetime.now().strftime("%Y-%m-%d"), str(self.s.get("sub_seen") or ""))
        if today != self.s.get("sub_seen"):
            self.s.set("sub_seen", today)
        try:
            dl = (datetime.strptime(u, "%Y-%m-%d") - datetime.strptime(today, "%Y-%m-%d")).days
        except (TypeError, ValueError):
            dl = None
        return u, dl, bool(me), bool(self.s.get("sub_susp"))

    def all_timetables(self, code: str) -> list:
        """Every timetable of a school: the ones known on this computer, plus the ones the school published itself
        (from its page on the website, also those held there while it was suspended). The newest of each wins."""
        seen = {}
        lists = [self.timetables(code), (self.school(code) or {}).get("held_tts") or []]
        try:
            m = self.remote_json(f"s/{code}/meta.json") or {}
            lists += [m.get("timetables") or [], m.get("held") or []]
        except Exception:
            pass
        for L in lists:
            for t in L or []:
                if not isinstance(t, dict) or not t.get("id"):
                    continue
                o = seen.get(t["id"])
                if not o or str(t.get("updated") or "") > str(o.get("updated") or ""):
                    seen[t["id"]] = dict(t)
        return list(seen.values())

    def _kks(self) -> list:
        """The owner password's key now, and the ones before it (a box locked before the password was changed opens)."""
        return [k for k in [self.s.get("owner_kring_key", "")] + list(self.s.get("owner_kring_old", []) or []) if k]

    def _open_owner(self, box):
        for kk in self._kks():
            try:
                return LOCK.unlock(kk, box)
            except Exception:
                continue
        return None

    def web_keys(self) -> dict | None:
        """{code: key} in the website's owner-keys.json. {} = none there; None = could not be read now."""
        if not self.ready:
            return None
        try:
            j = self.remote_json("owner-keys.json")
        except Exception:
            return None
        if not j or not j.get("box"):
            return {}
        o = self._open_owner(j["box"])
        return dict(o.get("keys") or {}) if isinstance(o, dict) else {}      # locked with a password not known here

    def adopt_phone_schools(self, d=None, copies=False) -> list:
        """Owner: schools registered AND finished on the owner phone while this computer was off. They are taken over
        as they are (same code, same key, same date), never registered again. Returns [(name, copy made)]."""
        if self.is_school or not self.ready:
            return []
        if d is None:
            d = self.remote_directory()
        have = {x["code"] for x in self.s.get("schools", [])}
        gone = set(self.s.get("deleted", [])) | set(d.get("deleted") or [])
        new = [x for x in d.get("schools", []) if x.get("phone") and x.get("code") and x.get("name")
               and x["code"] not in have and x["code"] not in gone]
        if not new:
            return []
        ring = self.web_keys()
        if ring is None:
            return []                                            # not readable now: tried again in 2 minutes
        keys, mine, got = dict(self.s.get("lock_keys", {}) or {}), list(self.s.get("schools", [])), []
        for x in new:
            key = ring.get(x["code"]) or (self.self_key(x["code"]) if x.get("self") else "")
            if key:
                keys[x["code"]] = key
            else:
                continue
            sch = {"code": x["code"], "name": x["name"], "registered": x.get("registered") or now_iso(),
                   "copy_id": self.copy_id, "mobile": x.get("mobile") is not False, "lock": True,
                   "until": str(x.get("until") or "")[:10] or plus_years(datetime.now().strftime("%Y-%m-%d"))}
            if x.get("trial"):
                sch["trial"] = True
            if x.get("self"):
                sch["self"] = True                               # started by the school itself, on the website
            mine.append(sch)
            got.append(sch)
        if not got:
            return []
        self.s.set("lock_keys", keys)                            # the keys first: a school is never here without its key
        self.s.set("schools", mine)
        out = []
        for sch in got:
            ok = False
            if copies and not sch.get("self"):                   # (it already has its copy, from the website)
                try:
                    self.make_school_copy(sch["code"])
                    ok = True
                except Exception as e:
                    self.log(f"  ! {sch['name']}: its PREPFIX copy was not made yet: {e}")
            out.append((sch["name"], ok))
        self.autosave()
        return out

    def adopt_deleted(self, d) -> list:
        """Owner: schools deleted on the owner phone (or another computer) leave this computer too. A backup is made first."""
        gone = set(d.get("deleted") or [])
        out = [x for x in self.s.get("schools", []) if x.get("code") in gone]
        if self.is_school or not out:
            return []
        try:
            SEC.backup_now("before-delete")
        except Exception:
            pass
        codes = {x["code"] for x in out}
        self.s.set("deleted", sorted(set(self.s.get("deleted", [])) | codes))
        self.s.set("schools", [x for x in self.s.get("schools", []) if x["code"] not in codes])
        self.s.set("timetables", {k: v for k, v in dict(self.s.get("timetables", {})).items() if k not in codes})
        for c in codes:
            shutil.rmtree(DATA_DIR / "history" / c, ignore_errors=True)
        self.autosave()
        return [x["name"] for x in out]

    def adopt_phone_people(self) -> list:
        """Owner: teachers added / removed on the owner phone, for schools whose list is kept on THIS computer (a list
        kept by the school's own copy already has them on the service)."""
        if self.is_school or not self.owner_key() or not self._kks():
            return []
        if time.time() - getattr(self, "_people_at", 0) < 600:
            return []
        self._people_at = time.time()
        rows = SheetGH(self)._call("phonesync", timeout=60).get("rows") or []
        seen, out = set(self.s.get("phone_rows_seen", []) or []), []
        ids = [r.get("id") for r in rows]
        for r in rows:
            code = r.get("code", "")
            if r.get("id") in seen or not self.school(code):
                continue
            try:
                o = self._open_owner(json.loads(r.get("box") or "{}"))
            except ValueError:
                o = None
            seen.add(r["id"])
            if not isinstance(o, dict) or not self.phones(code):
                continue
            drop, add = set(o.get("drop") or []), [p for p in (o.get("add") or []) if LOCK.normalize_phone(p.get("phone"))]
            nums = {LOCK.normalize_phone(p["phone"]) for p in add}
            people = [p for p in self.phones(code) if not p.get("phone") or
                      (LOCK.phone_hash(code, p["phone"]) not in drop and LOCK.normalize_phone(p["phone"]) not in nums)]
            self.set_phones(code, people + add)
            out.append(f"{self.school(code)['name']}: teachers' list brought up to date")
        self.s.set("phone_rows_seen", [i for i in ids if i in seen])
        return out

    def phone_ready(self) -> bool:
        """Owner: the private Google Sheet service gets what it needs to sign a new school's licence when a school is
        finished from the phone (kept in its private Script properties, like the website key). Once, or when changed."""
        if self.is_school or not self.ready or not self.owner_key():
            return False
        k = self.signing_key()
        base = {"owner_site": OWNER_SITE or self.site_url, "push": self.s.get("push_url", "") or PUSH_URL,
                "brand": LOCKED_BRAND, "contact": LOCKED_CONTACT}
        dig = hashlib.sha256((str(k["n"]) + json.dumps(base, sort_keys=True)).encode()).hexdigest()
        if self.s.get("phone_ready") == dig:
            return False
        if not self.s.get("key_live"):                           # the public half, so school copies can check a licence
            self._upload({LICENCE_KEY_PATH: json.dumps(ireri_licence.public(k), indent=1).encode()}, "Licence key")
            self.s.set("key_live", True)
        SheetGH(self)._call("signkey", timeout=60, sign={"n": k["n"], "d": k["d"]}, base=base)
        self.s.set("phone_ready", dig)
        return True

    def phone_jobs(self, d=None) -> list:
        """Owner: what Cyrus asked from his PHONE (owner mode in the app), waiting in schools.json, done here with the
        same steps as the buttons on this computer. Returns [(text, ok)] for the log."""
        if self.is_school or not self.ready:
            return []
        if d is None:
            d = self.remote_directory()
        out0 = [(f"📱 {n} was deleted on your phone — now removed here too", True) for n in self.adopt_deleted(d)]
        out = out0 + [(f"📱 {n} was registered on your phone — now on this computer too"
                + (" (its FOR_SCHOOLS copy is ready)" if ok else ""), True) for n, ok in self.adopt_phone_schools(d, copies=True)]
        try:
            out += [("📱 From your phone: " + t, True) for t in self.adopt_phone_people()]
        except Exception:
            pass                                                 # no internet, or the service is an older one
        done = dict(self.s.get("phone_jobs_done", {}) or {})
        todo = [j for j in (d.get("jobs") or []) if isinstance(j, dict) and j.get("id") and j["id"] not in done]
        # finished on the phone already (fin): only the LAST state is copied here, so a school suspended and restored since is
        # never switched off again for a minute
        last, kind = {}, {"suspend": "s", "restore": "s", "trial": "t", "renew": "t"}
        for n, j in enumerate(todo):
            if j.get("fin"):
                last[j.get("code"), kind.get(j.get("op"), j.get("op"))] = n
        for n, j in enumerate(todo):
            op, code = j.get("op"), j.get("code", "")
            if j.get("fin") and (last[code, kind.get(op, op)] != n or (op == "lock" and todo[last.get((code, "t"), n)].get("op") == "trial" and last.get((code, "t"), -1) > n)):
                done[j["id"]] = {"ok": True, "msg": f"{op}: done on your phone", "at": now_iso(), "op": op}
                continue
            sch = self.school(code) if code else None
            nm = (sch or {}).get("name") or j.get("name") or ""
            try:
                if op == "lock":                                 # locked to its teachers on the phone: the same key here
                    ring = self.web_keys()
                    if not ring or not ring.get(code):
                        continue                                 # not readable now: tried again in 2 minutes
                    self.s.set("lock_keys", dict(self.s.get("lock_keys", {}) or {}, **{code: ring[code]}))
                    mine = list(self.s.get("schools", []))
                    next(x for x in mine if x["code"] == code)["lock"] = True
                    self.s.set("schools", mine)
                    if sch and self.has_copy(sch):
                        self.make_school_copy(code)
                    msg = nm + ": locked to its teachers"
                elif op == "register":
                    s2 = self.register_school(j.get("name", ""))
                    if j.get("days"):
                        self.start_trial(s2["code"], int(j["days"]))
                    msg = f"Registered {s2['name']}" + (f" ({j['days']}-day trial)" if j.get("days") else " (paid 1 year)")
                elif not sch:
                    raise PublishError("that school is not in the list")
                elif op == "rename":
                    if j.get("fin") and str(sch.get("name")) == str(j.get("name")):      # finished on the phone, the name is here already
                        if self.has_copy(sch):
                            self.make_school_copy(code)
                        msg = "Renamed to " + sch["name"]
                    else:
                        msg = "Renamed to " + self.rename_school(code, j.get("name", ""))
                elif op == "suspend":
                    self.set_suspended(code, True, j.get("reason", "") or "from the owner phone"); msg = "Suspended " + nm
                elif op == "restore":
                    self.set_suspended(code, False); msg = "Restored " + nm
                elif op == "renew":
                    msg = f"{nm}: paid until " + nice_day(self.renew_school(code, until=j.get("until", "")))
                elif op == "trial":
                    msg = f"{nm}: trial until " + nice_day(self.start_trial(code, int(j.get("days") or 14), until=j.get("until", "") if j.get("fin") else ""))
                elif op == "mobile":
                    self.set_mobile(code, bool(j.get("on"))); msg = f"{nm}: phone app " + ("ON" if j.get("on") else "OFF")
                elif op == "fet":
                    try:
                        doc = self.remote_json("fet_schools.json") or {}
                        if doc.get("schools") is not None:
                            self.set_fet_schools(doc.get("schools") or [])
                        if doc.get("features") is not None:
                            self.set_fet_features(doc.get("features") or [])
                    except Exception:
                        pass
                    msg = "FET list updated"
                else:
                    raise PublishError("unknown request")
                done[j["id"]] = {"ok": True, "msg": msg, "at": now_iso(), "op": op}
                out.append(("📱 From your phone: " + msg, True))
            except Exception as e:
                done[j["id"]] = {"ok": False, "msg": f"{op} {nm}: {e}"[:200], "at": now_iso(), "op": op}
                out.append((f"📱 From your phone: could not {op} {nm} — {e}", False))
        if todo:
            keep = sorted(done.items(), key=lambda kv: kv[1].get("at", ""), reverse=True)[:200]
            self.s.set("phone_jobs_done", dict(keep))
            try:                                                 # the queue is emptied; the phone sees the results
                self._upload({"schools.json": self.build_directory()}, "Owner phone requests done")
            except Exception:
                pass
            self.autosave()
        return out

    def set_suspended(self, code: str, on: bool, reason: str = "") -> str:
        """Owner only: switch a school's timetable service off (suspend) or back on (restore). Nothing is deleted:
        its registration, timetables and history stay, so restoring brings everything back at once."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can suspend or restore a school.")
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("That school is not in the list.")
        tts = self.all_timetables(code) if self.ready else self.timetables(code)   # EVERY timetable of the school
        if on:
            sch["suspended"] = {"when": now_iso(), "reason": (reason or "").strip()}
            sch["held_tts"] = tts                          # remembered: Restore brings every one back live
        else:
            sch.pop("suspended", None)
        sch["susp_changed"] = now_iso()
        self.s.set("schools", mine)
        if self.ready:
            files = {"schools.json": self.build_directory(event=("suspended" if on else "unsuspended", sch, None))}
            if not self.own_account(sch):                  # on my website: its own page switches off / on too
                files[f"s/{code}/meta.json"] = compact_json(school_meta(sch, tts))
            self.log(("Suspending " if on else "Restoring ") + sch["name"] + "…")
            sha = self._upload(files, ("Suspend " if on else "Restore ") + sch["name"])
            self._wait_live(sha)
        if not on:
            sch.pop("held_tts", None)
            self.s.set("schools", mine)
        self.autosave()
        self.log(("⏸ Suspended " if on else "▶ Restored ") + sch["name"] + (
            " — teachers' phones show that the service is suspended; publishing is blocked." if on else
            f" — all {len(tts)} timetable{'s' if len(tts) != 1 else ''} live again on teachers' phones; publishing works again."))
        return sch["name"]

    def rename_school(self, code: str, new_name: str) -> str:
        """Owner only: correct or change a school's name. Its link (code) stays the same, so teachers' phones and
        posters keep working. The website, the list of schools and the school's copy follow the new name."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can change a school's name.")
        new = clean_name(new_name).upper()
        if len(new) < 3:
            raise PublishError("Type the new name first.")
        key = lambda n: re.sub(r"[^A-Z0-9]", "", str(n).upper())
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("That school is not in the list.")
        if new == sch["name"]:
            raise PublishError("That is already its name.")
        everyone = [x for x in mine if x["code"] != code]
        if self.ready:
            remote = self.remote_directory()
            everyone += [x for x in (remote.get("register") or remote.get("schools", [])) if x.get("code") != code]
        if any(key(x.get("name", "")) == key(new) for x in everyone):
            raise PublishError(f"{new} is already the name of another registered school.")
        old = sch["name"]
        sch["name"] = new
        sch["renamed"] = now_iso()
        sch["old_names"] = [n for n in (sch.get("old_names") or []) if n != new] + [old]
        self.s.set("schools", mine)
        self.log(f"✎ {old}  →  {new}")
        if self.ready:
            files = {"schools.json": self.build_directory(event=("renamed", sch, {"name": f"was {old}"}))}
            if not self.own_account(sch):                  # its page on my website shows the new name at once
                files.update(school_page_files(code, new))
                files[f"s/{code}/meta.json"] = compact_json(school_meta(sch, self.timetables(code)))
            self._wait_live(self._upload(files, f"Rename {old} -> {new}"))
            try:
                self.make_school_copy(code)                # its copy carries the new name (folder renamed too)
            except PublishError as e:
                self.log("  ! The school's copy was not updated: " + str(e))
        self.autosave()
        return new

    def mobile_on(self, sch) -> bool:
        """Owner: may this school's teachers use the mobile app? Set by Cyrus Ireri on the Schools tab.
        Schools registered before this switch existed and already publishing to phones keep it."""
        if not sch:
            return False
        return bool(sch.get("mobile"))

    def set_mobile(self, code: str, on: bool, github: str = "") -> str:
        """Owner only: allow (on) or stop (off) the mobile app for a school. github (optional, when allowing): the
        school publishes from its own copy with that GitHub account; empty = Cyrus publishes for it on his website."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can allow or stop the mobile app.")
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("That school is not in the list.")
        github = (github or "").strip().lstrip("@").lower()
        if on and github and not sch.get("github"):
            if not GITHUB_NAME.match(github):
                raise PublishError("Type the school's GitHub username (letters, numbers and dashes only).")
            if github in [o.lower() for o in LOCKED_GITHUB_OWNERS]:
                raise PublishError("That is your own account. Leave it empty: you publish for this school.")
            others = [x for x in mine if x["code"] != code and (x.get("github") or "").lower() == github]
            if others:
                raise PublishError(f"The GitHub account “{github}” already belongs to {others[0]['name']}.")
            sch.update({"github": github, "site": f"https://{github}.github.io"})
        sch["mobile"] = bool(on)
        sch["mobile_since"] = now_iso()
        self.s.set("schools", mine)
        if self.ready:
            files = {"schools.json": self.build_directory(event=("mobile_on" if on else "mobile_off", sch, None))}
            tts = self.all_timetables(code)
            if not self.own_account(sch) and tts:                            # its page on my website follows at once
                files[f"s/{code}/meta.json"] = compact_json(school_meta(dict(sch, mobile=bool(on)), tts))
            self.log(("Allowing" if on else "Stopping") + f" the mobile app for {sch['name']}…")
            self._wait_live(self._upload(files, ("Allow" if on else "Stop") + f" mobile app: {sch['name']}"))
        self.autosave()
        self.log(("📱 Mobile app ALLOWED for " if on else "🚫 Mobile app STOPPED for ") + sch["name"] +
                 (" — it can now publish to teachers' phones." if on else
                  " — teachers' phones stop showing its timetables; it keeps PREPFIX on the computer."))
        return sch["name"]

    def mobile_allowed_here(self) -> bool | None:
        """School copies: has Cyrus Ireri allowed the mobile app for this school? None = could not check (offline)."""
        if not self.is_school or not self.licence:
            return True
        try:
            d = requests.get(f"{self.owner_base()}/schools.json",
                             params={"t": int(time.time())}, timeout=20).json()
        except Exception:
            return None
        me = next((x for x in d.get("schools", []) if x.get("code") == self.licence.get("code")), None)
        return bool(me and me.get("mobile") and not me.get("suspended"))

    def is_suspended(self, code: str) -> bool:
        return bool((self.school(code) or {}).get("suspended"))

    def delete_school(self, code: str, typed_name: str) -> str:
        """Owner only: remove a school completely (for test schools / mistakes). Cannot be undone."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can delete a school.")
        sch = self.school(code)
        if not sch:
            raise PublishError("That school is not in the list.")
        if clean_name(typed_name or "").upper() != sch["name"].upper():
            raise PublishError(f"The name you typed does not match “{sch['name']}”. Nothing was deleted.")
        self.s.set("deleted", sorted(set(self.s.get("deleted", [])) | {code}))
        self.s.set("schools", [x for x in self.s.get("schools", []) if x["code"] != code])
        idx = dict(self.s.get("timetables", {}))
        idx.pop(code, None)
        self.s.set("timetables", idx)
        shutil.rmtree(DATA_DIR / "history" / code, ignore_errors=True)
        if self.s.get("push_url") and self.owner_key():
            try:
                self._service("/roster", {"school": code, "off": True})
            except Exception as e:
                self.log(f"  (the sign-in service was not told: {e})")
        if self.ready:
            self.log(f"Removing {sch['name']} from the website…")
            sha = self._upload({"schools.json": self.build_directory()}, f"Delete school {sch['name']}",
                               delete_prefixes=(f"s/{code}/",))
            self._wait_live(sha)
        if self.s.get("save_folder"):
            shutil.rmtree(Path(self.s.get("save_folder")) / SITE_DIR / "s" / code, ignore_errors=True)
        self.autosave()
        note = " (its own GitHub website is the school's; only its listing was removed)" if sch.get("site") and not (self.ready and self.same_site(sch["site"])) else ""
        self.log(f"✔ Deleted {sch['name']}{note}.")
        return sch["name"]

    # ---- one-time set-up -----------------------------------------------------------------
    def setup(self, token: str) -> str:
        check_brand_files()
        token = (token or "").strip()
        if not token:
            raise PublishError("Paste your GitHub token first.")
        self.verify_licence()
        self.refresh_app_from_owner()
        self.log("Checking the token…")
        gh = GitHub(token)
        owner = gh.whoami().lower()
        self.check_owner(owner)
        self.log(f"  ✔ Signed in to GitHub as {owner}")
        repo = f"{owner}.github.io"
        self.log("Opening your timetable website (creating it if it does not exist yet)…")
        branch = gh.ensure_repo(owner, repo)
        gh.enable_pages(owner, repo, branch)
        if self.s.get("key_in_sheet") and not self.is_school:     # the key lives only in the Google Sheet
            self.s.set("owner", owner)
            self.s.set("branch", branch)
            self.new_key_to_sheet(token)
            token = ""
        self.s.set("token", token)
        self.s.set("owner", owner)
        self.s.set("owner_lock", owner)
        self.s.set("branch", branch)
        n = self.load_from_website()
        self.deploy_shell()
        self.autosave()
        self.log(f"✔ Done. Your timetable website is {self.site_url}" +
                 (f"  ({n} school(s) loaded from it)" if n else ""))
        return self.site_url

    def check_owner(self, owner: str):
        if self.is_school:
            want = self.linked_github()
            if not want:
                raise PublishError(f"Teachers' phones are not switched on for {self.licence['name']} yet, so no GitHub "
                                   "account is linked to this copy. PREPFIX works fully on this computer (import, "
                                   "check, fix, preview, print). For phones, contact Cyrus Ireri, " + LOCKED_CONTACT + ".")
            if owner.lower() != want:
                raise PublishError(f"This copy is for {self.licence['name']} and only works with the GitHub "
                                   f"account “{want}”. Contact Cyrus Ireri, {LOCKED_CONTACT}.")
            return
        allowed = [o.lower() for o in LOCKED_GITHUB_OWNERS] or ([self.s.get("owner_lock")] if self.s.get("owner_lock") else [])
        if allowed and owner.lower() not in allowed:
            raise PublishError("This copy of PREPFIX belongs to Cyrus Ireri and only works with "
                               f"his website. Contact Cyrus Ireri, {LOCKED_CONTACT}.")

    # ---- the saved folder: set up once, then just import -----------------------------------
    def setup_doc(self) -> dict:
        tok = self.s.get("token", "")
        return {"what": "PREPFIX - private set-up. Keep this file private; never upload it.",
                "owner": self.s.get("owner", ""), "owner_lock": self.s.get("owner_lock") or self.s.get("owner", ""),
                "branch": self.branch, "site": self.site_url if self.ready else "",
                "key": base64.b64encode(tok[::-1].encode()).decode() if tok else "",
                "key_in_sheet": bool(self.key_in_sheet),             # the website key lives only in the Google Sheet
                "edition": self.edition, "copy_id": self.copy_id,
                "licence_key": self.s.get("sign_key") if not self.is_school else None,
                "push_url": self.s.get("push_url") if not self.is_school else None,
                "owner_pw": (dict(self._owner_pw_cfg(), kk=self.s.get("owner_kring_key", ""))
                             if (self.s.get("owner_pw_hash") and not self.is_school) else None),
                "deleted": self.s.get("deleted", []),
                "tk_pw": ({"salt": self.s.get("tk_pw_salt"), "hash": self.s.get("tk_pw_hash")}
                          if self.s.get("tk_pw_hash") else None),
                "tk_ph": ({"salt": self.s.get("tk_ph_salt"), "hash": self.s.get("tk_ph_hash")}
                          if self.s.get("tk_ph_hash") else None),
                "phones": self.s.get("phones", {}) or {},                  # teachers' names and numbers
                "lock_keys": (self.s.get("lock_keys", {}) or {}) if not self.is_school else None,
                "owner_key": self.owner_key() if not self.is_school else None,
                "brand": LOCKED_BRAND, "contact": LOCKED_CONTACT, "saved": now_iso()}

    def save_folder(self, dest=None, quiet=False) -> Path:
        """Save everything (private set-up + the whole site) into one folder that can be imported later."""
        dest = Path(dest or self.s.get("save_folder") or "")
        if not str(dest) or str(dest) == ".":
            raise PublishError("Choose where to keep your backup first (Backup folder…)." if self.is_school else
                               "Choose where to keep your saved folder first (Setup tab).")
        dest.mkdir(parents=True, exist_ok=True)
        if self.is_school:
            return self._save_school_backup(dest, quiet)
        n = self.export_site(dest / SITE_DIR)
        (dest / SETUP_FILE).write_text(json.dumps(self.setup_doc(), indent=2), "utf-8")
        try:                                           # the same file under its old name: now replaced by the one above
            (dest / OLD_SETUP_FILE).unlink(missing_ok=True)
        except OSError:
            pass
        (dest / "READ ME.txt").write_text(
            "PREPFIX - SAVED FOLDER\r\n\r\nTo use on any computer: open PREPFIX -> "
            "Setup tab -> Import my saved folder -> choose this folder.\r\n\r\nprepfix-setup.json is PRIVATE (it "
            "lets PREPFIX reach your website). Never upload or share it.\r\nThe 'site' folder is a full copy "
            "of the website (every school and timetable).\r\n", "utf-8")
        if not quiet:
            self.log(f"✔ Saved everything ({n} school(s)) to {dest}")
        return dest

    def _save_school_backup(self, dest: Path, quiet=False) -> Path:
        """A school's backup holds ONLY what is the school's: its timetables, teachers' list, notes and PREPFIX
        password. Never the app, the website, the list of schools or anything else of Cyrus Ireri's toolkit."""
        me = self.bound_school
        code, tdir = me["code"], dest / SCHOOL_TTS
        tts, keep = self.timetables(code), []
        if not tts and ((tdir / "list.json").is_file() or (dest / SITE_DIR / "s" / code / "t").is_dir()):
            raise PublishError("That folder already holds a backup with timetables, and this computer has none yet. "
                               "Press “Import a saved folder…” first, so nothing is lost.")
        for t in tts:
            cur = DATA_DIR / "history" / code / t["id"] / "current.json"
            if cur.exists():
                (tdir / t["id"]).mkdir(parents=True, exist_ok=True)
                tmp = tdir / t["id"] / "timetable.tmp"
                tmp.write_bytes(cur.read_bytes())
                SEC.put_file(tmp, tdir / t["id"] / "timetable.json")
                keep.append(t)
        tdir.mkdir(parents=True, exist_ok=True)
        (tdir / "list.json").write_text(json.dumps({"timetables": keep}, ensure_ascii=False, indent=1), "utf-8")
        mine = lambda k: {c: v for c, v in (self.s.get(k, {}) or {}).items() if c == code}
        pw = lambda a: ({"salt": self.s.get(a + "_salt"), "hash": self.s.get(a + "_hash")} if self.s.get(a + "_hash") else None)
        (dest / SCHOOL_BACKUP).write_text(json.dumps(
            {"what": "PREPFIX backup of " + me["name"] + ". Keep it private: it has the teachers' phone numbers.",
             "edition": "school", "code": code, "school": me["name"], "phones": mine("phones"), "tt_notes": mine("tt_notes"),
             "teacher_lists": mine("teacher_lists"), "tk_pw": pw("tk_pw"), "tk_ph": pw("tk_ph"), "saved": now_iso()},
            ensure_ascii=False, indent=1), "utf-8")
        (dest / "READ ME.txt").write_text(
            f"{me['name']} - PREPFIX BACKUP\r\n\r\nIt holds this school's timetables, teachers' list and notes.\r\n\r\n"
            "New laptop: open the school's PREPFIX -> Backup & password tab -> Import a saved folder -> choose this folder.\r\n\r\n"
            "Keep it private: it has the teachers' phone numbers.\r\n", "utf-8")
        self._clean_old_backup(dest, code)
        if not quiet:
            self.log(f"✔ Backup saved: {len(keep)} timetable(s), the teachers' list and notes, in {dest}")
        return dest

    def _clean_old_backup(self, dest: Path, code: str):
        """Backups made by earlier versions also held a copy of the app, the website and the list of schools: removed.
        A timetable of this school that is only in the old backup stays."""
        for f in (SETUP_FILE, OLD_SETUP_FILE):
            try:
                if json.loads((dest / f).read_text("utf-8")).get("edition") == "school":
                    (dest / f).unlink()
            except (OSError, ValueError):
                pass
        site = dest / SITE_DIR
        if not ((site / "shell.json").is_file() or (site / "schools.json").is_file()):
            return                                        # not something PREPFIX made: never touched
        old = site / "s" / code
        only_there = [d for d in old.glob("t/*") if d.is_dir() and not (dest / SCHOOL_TTS / d.name / "timetable.json").is_file()]
        try:
            for x in list(site.iterdir()):
                if x.name == "s":
                    for y in list(x.iterdir()):
                        if y.name != code or not only_there:
                            shutil.rmtree(y, ignore_errors=True) if y.is_dir() else y.unlink()
                elif x.is_dir():
                    shutil.rmtree(x, ignore_errors=True)
                else:
                    x.unlink()
            if not only_there:
                shutil.rmtree(site, ignore_errors=True)
        except OSError:
            pass                                          # a file is open somewhere: done at the next backup

    def _import_school_backup(self, bf: Path) -> dict:
        """School copy: everything in its own backup comes back (only this school's)."""
        doc, me, folder = json.loads(bf.read_text("utf-8")), self.bound_school, bf.parent
        if doc.get("code") != me["code"]:
            raise PublishError(f"That backup belongs to {doc.get('school') or 'another school'}, not to {me['name']}.")
        for k in ("phones", "tt_notes", "teacher_lists"):
            have = dict(self.s.get(k, {}) or {})
            v = (doc.get(k) or {}).get(me["code"])
            if v and not have.get(me["code"]):
                have[me["code"]] = v
                self.s.set(k, have)
        for a in ("tk_pw", "tk_ph"):
            if (doc.get(a) or {}).get("hash") and not self.s.get(a + "_hash"):
                self.s.set(a + "_salt", doc[a].get("salt", ""))
                self.s.set(a + "_hash", doc[a]["hash"])

        def read(rel):
            try:
                return json.loads((folder / SCHOOL_TTS / rel.split("/t/")[1].split("/")[0] / "timetable.json").read_text("utf-8"))
            except (OSError, ValueError, IndexError):
                return None
        try:
            meta = json.loads((folder / SCHOOL_TTS / "list.json").read_text("utf-8"))
        except (OSError, ValueError):
            meta = {"timetables": []}
        got = self._absorb(me["code"], me["name"], me.get("registered", ""), meta, read)
        self.log(f"✔ Backup of {me['name']} brought back ({got} timetable(s) new on this computer).")
        self.s.set("save_folder", str(folder))
        return {"setup": True, "schools": 1 if meta.get("timetables") else 0, "site": None}

    def autosave(self):
        if self.s.get("save_folder"):
            try:
                self.save_folder(quiet=True)
                self.log("  ✔ Saved folder updated.")
            except Exception as e:
                self.log("  ! Could not update the saved folder: " + str(e))

    @staticmethod
    def _find_site(folder: Path):
        """The newest saved site inside a folder (the folder itself, 'site', or any sub-folder)."""
        cands = []
        for p in [folder] + [x for x in folder.rglob("*") if x.is_dir() and len(x.relative_to(folder).parts) <= 3]:
            if (p / "schools.json").is_file():
                try:
                    upd = json.loads((p / "schools.json").read_text("utf-8")).get("updated", "")
                except Exception:
                    upd = ""
                cands.append((upd, 2, p))
            elif (p / "s").is_dir() and any((p / "s").glob("*/meta.json")):
                cands.append(("", 1, p))
        if not cands:
            return None
        cands.sort(key=lambda c: (c[0], c[1]))
        return cands[-1][2]

    def import_setup_file(self, sf) -> bool:
        doc = json.loads(Path(sf).read_text("utf-8"))
        tok = base64.b64decode(doc.get("key", "")).decode()[::-1] if doc.get("key") else ""
        owner = (doc.get("owner") or "").lower()
        if owner:
            self.check_owner(owner)
        if (doc.get("edition", "owner") == "school") != self.is_school:
            raise PublishError("That saved folder belongs to a different kind of copy of PREPFIX.")
        if doc.get("phones"):                                   # teachers' lists come back too
            allp = dict(self.s.get("phones", {}) or {})
            for code, people in doc["phones"].items():
                if people and not allp.get(code):
                    allp[code] = people
            self.s.set("phones", allp)
        if doc.get("lock_keys") and not self.is_school:
            keys = dict(doc["lock_keys"])
            keys.update(self.s.get("lock_keys", {}) or {})
            self.s.set("lock_keys", keys)
        if (doc.get("tk_pw") or {}).get("hash") and not self.s.get("tk_pw_hash"):
            self.s.set("tk_pw_salt", doc["tk_pw"].get("salt", ""))
            self.s.set("tk_pw_hash", doc["tk_pw"]["hash"])
        if (doc.get("tk_ph") or {}).get("hash") and not self.s.get("tk_ph_hash"):
            self.s.set("tk_ph_salt", doc["tk_ph"].get("salt", ""))
            self.s.set("tk_ph_hash", doc["tk_ph"]["hash"])
        if doc.get("owner_key") and not self.is_school and not self.owner_key():
            self.s.set("owner_key", doc["owner_key"])
        in_sheet = bool(not tok and owner and doc.get("key_in_sheet") and not self.is_school)   # the key stays in the Sheet
        if not ((tok or in_sheet) and owner):
            return self.relay
        if doc.get("licence_key") and not self.is_school:
            self.s.set("sign_key", doc["licence_key"])
        if doc.get("deleted") and not self.is_school:
            self.s.set("deleted", sorted(set(self.s.get("deleted", [])) | set(doc["deleted"])))
        if doc.get("push_url") and not self.is_school:
            self.set_push_url(doc["push_url"])
        if (doc.get("owner_pw") or {}).get("hash") and not self.is_school:
            global OWNER_PW
            o = doc["owner_pw"]
            self.s.set("owner_pw_salt", o.get("salt", ""))
            self.s.set("owner_pw_hash", o["hash"])
            self.s.set("owner_pw_iter", int(o.get("it") or 0))
            self.s.set("owner_kring_salt", o.get("ks", ""))
            self.s.set("owner_kring_key", o.get("kk", ""))
            OWNER_PW = self._owner_pw_cfg()
        self.s.set("token", tok)
        self.s.set("key_in_sheet", in_sheet)
        self.s.set("owner", owner)
        self.s.set("owner_lock", (doc.get("owner_lock") or owner).lower())
        self.s.set("branch", doc.get("branch", "main"))
        self.log(f"✔ Set-up imported: website {self.site_url}" + (" (website key kept in your Google Sheet)" if in_sheet else ""))
        return True

    def set_push_url(self, url: str) -> str:
        """Owner: the link of the lesson-reminder service (Cloudflare Worker)."""
        global PUSH_URL
        url = (url or "").strip().rstrip("/")
        if url and not re.match(r"^https://[A-Za-z0-9.-]+(/[A-Za-z0-9._~/-]*)?$", url):
            raise PublishError("The reminder service link must start with https:// (copy it from Cloudflare).")
        if url:
            try:
                r = requests.get(url + "/health", timeout=20)
                ok = r.status_code == 200 and r.json().get("service", "").startswith("prepfix-reminders")
            except Exception:
                ok = False
            if not ok:
                raise PublishError("That link is not answering as the PREPFIX reminder service. Check the steps in "
                                   "SETUP GUIDE.html (Part E) and try again.")
        self.s.set("push_url", url)
        PUSH_URL = url
        return url

    # ---- TOOLKIT PASSWORD (Cyrus's own PREPFIX): to open it, and for delete / suspend / restore / send to phones ----
    def _tk_hash(self, pw, salt):
        return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salt), 150000).hex()

    def has_tk_password(self) -> bool:
        return bool(self.s.get("tk_pw_hash"))

    def set_tk_password(self, pw: str):
        if len(pw or "") < 4:
            raise PublishError("Choose a password of at least 4 characters.")
        salt = secrets.token_hex(16)
        self.s.set("tk_pw_salt", salt)
        self.s.set("tk_pw_hash", self._tk_hash(pw, salt))

    def send_cover_pw(self) -> bool:
        """School copy: the app's Cover list is changed only with this password. The service gets a scramble to check it with
        (never the password). Sent once, and again whenever the password changes."""
        h, salt, code = self.s.get("tk_pw_hash"), self.s.get("tk_pw_salt"), (self.licence or {}).get("code", "")
        auth = self._sheet_auth(code) if self.is_school and h and salt and code else None
        if not auth:
            return False
        v = hashlib.sha256(h.encode()).hexdigest()
        if self.s.get("cover_pw_sent") == v:
            return True
        try:
            ok = bool(self._sheet(dict(auth, action="ttCoverPw", school=code, salt=salt, v=v)).get("ok"))
        except Exception:
            ok = False                                   # no internet: at the next start
        if ok:
            self.s.set("cover_pw_sent", v)
        return ok

    # The email of whoever runs PREPFIX at the school: a 6-number code is sent there for a forgotten password. The address is kept
    # only by the sign-in service; here only a hidden form of it (o*****@gmail.com) is kept, to show where the code goes.
    MAIL_SAY = {"bad-email": "That does not look like an email. Check it and try again.", "too-many": "Too many tries. Wait an hour and try again.",
                "mail-full": "Too many emails were sent today. Try again tomorrow.", "mail-off": "Emails are not switched on yet.",
                "mail-failed": "The email could not be sent just now. Try again in a few minutes.", "no-email": "No email was saved for this school.",
                "wrong-code": "That code is not right. Look at the email again.", "expired": "That code is too old. Send another one.",
                "no-code": "That code was already used. Send another one."}

    def tk_mail(self, op="status", **x) -> dict:
        """Ask the service: status, start (email), verify (code), forgot, check (code), remove. The reason of a refusal is said in plain words."""
        try:
            j = self._service("/tk-email", dict(x, op=op, school=(self.licence or {}).get("code", ""), name=(self.licence or {}).get("name", "")))
        except PublishError as e:
            t = str(e)
            raise PublishError(self.MAIL_SAY.get(getattr(e, "code", "")) or ("There is no internet now. Connect and try again." if "Could not reach" in t else
                               f"This is not ready yet. Call Cyrus Ireri, {LOCKED_CONTACT}." if "older version" in t else "It did not work just now. Try again."))
        if op in ("status", "verify"):
            self.s.set("tk_mail", j.get("email") or "")
        elif op == "remove":
            self.s.set("tk_mail", "")
        return j

    # The admin's phone number, typed when the password is made: "Forgot password?" asks for it and lets the admin
    # make a new password at once (no code from Cyrus). Kept only scrambled, like the password.
    def has_tk_phone(self) -> bool:
        return bool(self.s.get("tk_ph_hash"))

    def set_tk_phone(self, phone: str):
        n = LOCK.normalize_phone(phone)
        if not n:
            raise PublishError("Type a phone number, e.g. 0712 345 678.")
        salt = secrets.token_hex(16)
        self.s.set("tk_ph_salt", salt)
        self.s.set("tk_ph_hash", self._tk_hash(n, salt))
        if self.is_school:
            self.s.set("tk_ph_p", LOCK.phone_hash((self.licence or {}).get("code", ""), n))      # the number as the teachers' app knows it (scrambled)

    def admin_ph(self) -> str:
        """School copy: the admin's number, scrambled as in the teachers' app. Saved before 28 Dec 2026: found once in the teachers' list."""
        h, code = self.s.get("tk_ph_p") or "", (self.licence or {}).get("code", "")
        if not h and self.is_school and self.has_tk_phone() and not getattr(self, "_ph_looked", False):
            self._ph_looked = True                       # (once each time PREPFIX is opened: it takes a moment)
            h = next((LOCK.phone_hash(code, p["phone"]) for p in self.phones(code) if p.get("phone") and self.check_tk_phone(p["phone"])), "")
            if h:
                self.s.set("tk_ph_p", h)
        return h

    def admin_code_on(self) -> bool:
        """Can the admin's own phone give the code for a forgotten password? (a number is saved and teachers sign in)"""
        return bool(self.is_school and self.lock_key((self.licence or {}).get("code", "")) and self.admin_ph())

    def admin_code_ok(self, code) -> bool:
        """The 6-figure code the teachers' app shows on the phone signed in with the admin's number (My sign-in). The service makes it at
        random for that phone only, once, for 10 minutes - so knowing the number, or the school's key, is not enough."""
        if not self.admin_code_on():
            return False
        try:
            return self._service("/office-check", {"school": self.licence["code"], "ph": self.admin_ph(), "code": code}).get("right") is True
        except PublishError:
            raise PublishError(f"The code could not be checked just now. Check the internet and press Save again, or call Cyrus Ireri, {LOCKED_CONTACT}, "
                               "for today's code (it needs no internet).")

    def pw_changed(self) -> str:
        """" The password was changed on 28 Dec at 15:40." for 60 days after a new one was made with Forgot password."""
        try:
            at = datetime.fromisoformat(self.s.get("tk_pw_forgot_at") or "")
            return f" The password was changed on {at:%d %b} at {at:%H:%M}." if (datetime.now() - at).days < 60 else ""
        except ValueError:
            return ""

    def check_tk_phone(self, phone: str) -> bool:
        n = LOCK.normalize_phone(phone)
        h, salt = self.s.get("tk_ph_hash"), self.s.get("tk_ph_salt")
        return bool(h and salt and n) and hmac.compare_digest(self._tk_hash(n, salt), h)

    def reset_code(self, code=None, day=None) -> str:
        """A one-day code Cyrus gives a school that forgot its PREPFIX password (made from the school's key)."""
        k = (self.licence or {}).get("skey") if self.is_school else self.school_key(code)
        if not k:
            return ""
        day = day or time.strftime("%Y-%m-%d")
        return hashlib.sha256(f"{k}|reset|{day}".encode()).hexdigest()[:6].upper()

    def reset_code_ok(self, typed: str) -> bool:
        t = (typed or "").strip().upper()
        days = [time.strftime("%Y-%m-%d"), time.strftime("%Y-%m-%d", time.localtime(time.time() - 86400))]
        return bool(t) and any(t == self.reset_code(day=d) for d in days)

    def phone_code(self, step=0) -> str:
        """Cyrus's own PREPFIX: the 8-figure code his phone shows (My schools -> New password for my PC), another one every 10 minutes.
        Both sides work it out themselves (his phone after his owner password), so nothing is sent and no internet is needed here."""
        ok = self.owner_key()
        if self.is_school or not ok:
            return ""
        op = hashlib.sha256(f"prepfix-ownerphone|{ok}".encode()).hexdigest()[:32]
        h = hashlib.sha256(f"{op}|pcpw|{int(time.time() // 600) + step}".encode()).hexdigest()
        return f"{int(h[:12], 16) % 10 ** 8:08d}"

    def forgot_wait(self) -> int:
        """Minutes to wait after 5 wrong proofs in the "Forgot password" window (it survives closing PREPFIX)."""
        return max(0, -(-(int(self.s.get("tk_fg_until") or 0) - int(time.time())) // 60))

    def forgot_ok(self, typed: str) -> bool:
        """Is it really the owner of this copy? A school: the code sent to the email saved with the password, or Cyrus's reset code of the day.
        Cyrus: the code on his phone, or the owner key. 5 wrong ones = wait 10 minutes."""
        t = str(typed or "").strip()
        if not t or self.forgot_wait():
            return False
        if self.is_school:
            n = re.sub(r"\D", "", t)
            ok = self.reset_code_ok(t)                   # Cyrus's code of the day. Knowing the phone number only is not enough any more (2 Jan 2027)
            if not ok and len(n) == 6:
                ok = bool(self.s.get("tk_mail")) and bool(self.tk_mail("check", code=n).get("right")) or self.admin_code_ok(n)
        else:
            n, key = re.sub(r"\D", "", t), self.owner_key()
            ok = bool(key) and (hmac.compare_digest(t.encode("utf-8"), key.encode("utf-8"))
                                or (len(n) == 8 and any(hmac.compare_digest(n, self.phone_code(k)) for k in (-1, 0, 1))))
        n = 0 if ok else int(self.s.get("tk_fg_n") or 0) + 1
        self.s.set("tk_fg_n", 0 if n >= 5 else n)
        if n >= 5:
            self.s.set("tk_fg_until", int(time.time()) + 600)
        return ok

    def check_tk_password(self, pw: str) -> bool:
        h, salt = self.s.get("tk_pw_hash"), self.s.get("tk_pw_salt")
        return bool(h and salt and pw) and hmac.compare_digest(self._tk_hash(pw, salt), h)

    def set_owner_password(self, pw: str) -> bool:
        """Owner: the private password that turns on 'owner mode' in the app (open every school). Only a scrambled
        copy (salt + SHA-256) goes into the app files. Empty = switch owner mode off."""
        global OWNER_PW
        if self.is_school:
            raise PublishError("Only the owner can set the owner password.")
        pw = pw or ""
        if not pw:
            for k in ("owner_pw_salt", "owner_pw_hash", "owner_pw_iter", "owner_kring_salt", "owner_kring_key",
                      "owner_kring_dig", "owner_kring_file"):
                self.s.set(k, "")
            OWNER_PW = {}
            return False
        if len(pw) < 8:
            raise PublishError("Choose a password of at least 8 characters (it now also opens every school).")
        # The check that turns owner mode on, and a SECOND key (other salt) that opens the bundle of school keys.
        # Both are slow to work out (PBKDF2, 310 000 rounds), so guessing the password is very slow.
        salt, ks = secrets.token_hex(8), secrets.token_hex(16)
        h = hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), salt.encode("utf-8"), OWNER_PW_ITER).hex()
        kk = base64.b64encode(hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), ks.encode("utf-8"), OWNER_PW_ITER, 32)).decode()
        old = [k for k in self._kks() if k != kk][:5]     # a school finished on the phone before this change still opens
        self.s.set("owner_kring_old", old)
        self.s.set("owner_pw_salt", salt)
        self.s.set("owner_pw_hash", h)
        self.s.set("owner_pw_iter", OWNER_PW_ITER)
        self.s.set("owner_kring_salt", ks)
        self.s.set("owner_kring_key", kk)
        self.s.set("owner_kring_dig", "")
        OWNER_PW = self._owner_pw_cfg()
        return True

    def _owner_pw_cfg(self) -> dict:
        """What the app gets for owner mode: salt + scrambled check (+ rounds, + the salt of the keys bundle)."""
        if not self.s.get("owner_pw_hash"):
            return {}
        out = {"salt": self.s.get("owner_pw_salt", ""), "hash": self.s.get("owner_pw_hash")}
        if int(self.s.get("owner_pw_iter") or 0):
            out["it"] = int(self.s.get("owner_pw_iter"))
        if self.s.get("owner_kring_salt") and self.s.get("owner_kring_key"):
            out["ks"] = self.s.get("owner_kring_salt")
        return out

    def owner_keyring(self) -> bytes | None:
        """owner-keys.json: every school's key in one box that only the owner password opens (owner mode in the app
        opens any school with it, no sign-in). Remade only when a key changes."""
        kk = self.s.get("owner_kring_key", "")
        if self.is_school or not kk:
            return None
        keys = {c: k for c, k in (self.s.get("lock_keys", {}) or {}).items() if c and k}
        ok = (self.s.get("owner_key") or "").strip()      # a pass for the phones/laptops counts (made from OWNER_KEY)
        ct = hashlib.sha256(f"prepfix-counts|{ok}".encode()).hexdigest()[:32] if ok else ""
        op = hashlib.sha256(f"prepfix-ownerphone|{ok}".encode()).hexdigest()[:32] if ok else ""   # owner PHONE actions
        svc = (self.s.get("sheet_url") or SHEET_URL).strip()
        dig = hashlib.sha256((json.dumps(keys, sort_keys=True) + "|" + kk + "|" + ct + "|" + op + "|" + svc).encode()).hexdigest()
        if dig == self.s.get("owner_kring_dig") and self.s.get("owner_kring_file"):
            return self.s.get("owner_kring_file").encode("utf-8")
        gone = set(self.s.get("deleted", []))             # remade: keys of schools finished on the phone are KEPT
        web = self.web_keys()
        if web is None:
            return None                                   # the website's keys cannot be read now: not replaced
        keys.update({c: k for c, k in web.items() if c not in keys and c not in gone})
        body = compact_json({"v": 1, "what": "PREPFIX owner keys", "box": LOCK.lock(kk, {"v": 1, "keys": keys, "ct": ct,
                                                                                         "op": op, "svc": svc})})
        self.s.set("owner_kring_dig", dig)
        self.s.set("owner_kring_file", body.decode("utf-8"))
        return body

    def ensure_owner_keys(self) -> bool:
        """Owner: owner-keys.json on the website is the newest (e.g. after the phone pass was added). True = sent."""
        if self.is_school or not self.ready:
            return False
        kf = self.owner_keyring()
        dig = self.s.get("owner_kring_dig", "")
        if not kf or self.s.get("owner_kring_sent") == dig:
            return False
        self._upload({"owner-keys.json": kf}, "Owner keys")
        self.s.set("owner_kring_sent", dig)
        return True

    def signing_key(self) -> dict:
        k = self.s.get("sign_key")
        if not k:
            try:
                r = requests.get(f"{self.site_url}/{LICENCE_KEY_PATH}", params={"t": int(time.time())}, timeout=30)
                exists = r.status_code == 200
            except Exception:
                raise PublishError("No internet connection. Connect and try again.")
            if exists:
                raise PublishError("Your licence key is in your saved folder. Import your saved folder first (Setup "
                                   "tab); a new key would stop the school copies you already gave out.")
            self.log("Creating your licence key (one time, a few seconds)…")
            k = ireri_licence.new_key()
            self.s.set("sign_key", k)
        return k

    @staticmethod
    def copy_folder_name(name: str) -> str:
        safe = re.sub(r"[^A-Za-z0-9 .-]+", "", name).strip()[:60]
        return f"PREPFIX - {safe}"

    def copy_path(self, sch) -> Path:
        """Where this school's own copy lives on this computer (FOR_SCHOOLS)."""
        return FOR_SCHOOLS_DIR / self.copy_folder_name(sch["name"])

    def has_copy(self, sch) -> bool:
        cp = self.copy_path(sch)
        return (cp / "program" / LICENCE_FILE).is_file() or (cp / LICENCE_FILE).is_file()

    def make_school_copy(self, code: str, github: str = "", dest=None) -> Path:
        """Owner only: the school's own copy of PREPFIX, licensed to ONE registered school. It works on the school's
        computer at once (import, check, fix, preview, print). The school's GitHub account is optional: it is only
        needed for teachers' phones, and can be linked later (Allow mobile app)."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can make school copies.")
        if not self.ready:
            raise PublishError("Finish the Setup first.")
        github = (github or "").strip().lstrip("@").lower()
        if github and not GITHUB_NAME.match(github):
            raise PublishError("Type the school's GitHub username (letters, numbers and dashes only).")
        if github and github in [o.lower() for o in LOCKED_GITHUB_OWNERS]:
            raise PublishError("That is your own account. Leave it empty: you publish for this school on your website.")
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("Register the school first.")
        if github:
            if sch.get("github") and sch["github"].lower() != github:
                raise PublishError(f"{sch['name']} is already linked to the GitHub account “{sch['github']}”. "
                                   "That cannot be changed.")
            others = [x for x in mine if x["code"] != code and (x.get("github") or "").lower() == github]
            if others:
                raise PublishError(f"The GitHub account “{github}” already belongs to {others[0]['name']}.")
            new_link = not sch.get("github")
            sch.update({"github": github, "site": f"https://{github}.github.io"})
        else:
            new_link = False
        github = sch.get("github", "") or ""
        site = sch.get("site", "") if github else ""
        key = self.signing_key()
        lic = ireri_licence.sign({"v": 1, "code": sch["code"], "name": sch["name"], "github": github, "site": site,
                                  "registered": sch.get("registered", ""), "issued": now_iso(),
                                  "owner_site": OWNER_SITE or self.site_url, "push": self.s.get("push_url", ""),
                                  "brand": LOCKED_BRAND, "contact": LOCKED_CONTACT,
                                  **({"trial": True, "until": sub_until(sch)} if sch.get("trial") else {}),   # ends offline too
                                  **({"lock": self.lock_key(sch["code"])} if self.lock_key(sch["code"]) else {}),
                                  **({"skey": self.school_key(sch["code"])} if self.school_manages(sch["code"]) else {})}, key)
        dest = Path(dest) if dest else FOR_SCHOOLS_DIR
        root = dest / self.copy_folder_name(sch["name"])
        if dest != FOR_SCHOOLS_DIR:                       # a flash disk / folder: UPDATE the copy already there, never a new one
            def _is_copy(d):
                for lp in (d / "program" / LICENCE_FILE, d / LICENCE_FILE):
                    try:
                        if lp.is_file() and json.loads(lp.read_text("utf-8")).get("code") == sch["code"]:
                            return True
                    except (OSError, ValueError):
                        pass
                return False
            if _is_copy(dest):                            # the school's copy folder itself was chosen
                root = dest
            elif not root.exists():                       # its copy under an older name (the school was renamed)
                for d in (x for x in dest.iterdir() if x.is_dir() and x.name.startswith("PREPFIX - ")):
                    if _is_copy(d):
                        root = d
                        break
        old = (sch.get("copy") or {}).get("folder")
        if dest == FOR_SCHOOLS_DIR and old and old != root.name and (dest / old).is_dir() and not root.exists():
            unlock_folder(dest / old / "program")         # (a protected folder cannot be renamed)
            (dest / old).rename(root)                     # the school was renamed: its folder follows
        if dest == FOR_SCHOOLS_DIR:
            sch["copy"] = {"made": now_iso(), "folder": root.name}
        self.s.set("schools", mine)
        files = {}
        if not self.s.get("key_live") or new_link:
            files[LICENCE_KEY_PATH] = json.dumps(ireri_licence.public(key), indent=1).encode()
        if new_link:
            files["schools.json"] = self.build_directory(event=("licensed", sch, {"name": f"own account: {github}"}))
        if files:
            self.log("Publishing your licence key" + (" and the school's link" if new_link else "") + " on your website…")
            self._upload(files, f"Licence for {sch['name']}")
            self.s.set("key_live", True)
        root.mkdir(parents=True, exist_ok=True)
        # A TIDY FOLDER for the school: only "Start PREPFIX" and "HOW TO USE" on top; the program sits in "program"
        prog = root / "program"
        if prog.is_dir():
            unlock_folder(prog)                           # a copy that was protected: Cyrus's PREPFIX may update it
        prog.mkdir(exist_ok=True)
        keep_top = {"Start PREPFIX.bat", "HOW TO USE.html", "program"}
        for item in list(root.iterdir()):                  # a copy made before: its files move into "program"
            if item.name in keep_top:
                continue
            target = prog / item.name
            try:
                if target.exists():
                    if item.is_dir():
                        shutil.copytree(item, target, dirs_exist_ok=True)
                        shutil.rmtree(item, ignore_errors=True)
                    else:
                        item.unlink()
                else:
                    shutil.move(str(item), str(target))
            except OSError:
                pass
        for f in PACKAGE_FILES:
            if f in ("SETUP GUIDE.html", "README.txt"):     # those are Cyrus's own notes; schools get a short guide
                continue
            if (APP_DIR / f).is_file():
                shutil.copyfile(APP_DIR / f, prog / f)
        (root / "Start PREPFIX.bat").write_bytes(
            b'@echo off\r\nrem PREPFIX Timetable Toolkit - double-click this file (or the PREPFIX icon on the desktop).\r\n'
            b'rem The program itself is in the "program" folder: nothing there needs to be opened.\r\n'
            b'call "%~dp0program\\Start PREPFIX.bat"\r\n')
        (root / "HOW TO USE.html").write_text(SCHOOL_GUIDE.replace("__SCHOOL__", html.escape(sch["name"]))
                                              .replace("__GITHUB__", html.escape(github or "linked by Cyrus Ireri")),
                                              "utf-8")
        shutil.copytree(TEACHER_APP_DIR, prog / "teacher_app", dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("owner"))   # the owner app stays with Cyrus Ireri
        if (APP_DIR / "helpers").is_dir():                 # Python helpers: a school laptop needs no internet for them
            shutil.copytree(APP_DIR / "helpers", prog / "helpers", dirs_exist_ok=True)
        for _n, _b in SCHOOL_NO_SECURITY.items():          # schools get the plain, no-security stand-ins: the Security
            (prog / _n).write_bytes(_b)                    # Centre (encryption, 2-step, lock) stays with Cyrus Ireri only
        (prog / LICENCE_FILE).write_text(json.dumps(lic, indent=2, ensure_ascii=False), "utf-8")
        old_lic = prog / OLD_LICENCE_FILE
        if old_lic.is_file():
            old_lic.unlink()                               # replaced by the licence just written
        self.autosave()
        self.log(f"✔ PREPFIX copy for {sch['name']} ready: {root}")
        return root

    def make_school_zip(self, code: str) -> Path:
        """Owner: one small .zip of the school's PREPFIX to send (WhatsApp, flash disk) - the same as the phone makes.
        Only the program and the school's licence: never anything typed or published in its copy on this computer.
        The Python helpers are left out (they make it big): the first start brings them from the internet."""
        import zipfile
        root = self.make_school_copy(code, (self.school(code) or {}).get("github", ""))       # the newest, with its licence
        name = str(json.loads((root / "program" / LICENCE_FILE).read_text("utf-8")).get("name", ""))
        files = {f"program/{k}": v for k, v in self._program_files().items()}
        files["program/" + LICENCE_FILE] = (root / "program" / LICENCE_FILE).read_bytes()
        files["program/HOW TO USE.html"] = files["HOW TO USE.html"] = (root / "HOW TO USE.html").read_bytes()
        files["Start PREPFIX.bat"] = (root / "Start PREPFIX.bat").read_bytes()
        out = FOR_SCHOOLS_DIR / (root.name + ".zip")
        tmp = out.with_suffix(".tmp")
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            for k in sorted(files):
                z.writestr(f"{root.name}/{k}", files[k])
        os.replace(tmp, out)
        self.log(f"✔ Zip to share for {name}: {out} ({out.stat().st_size / 1048576:.1f} MB)")
        return out

    def ensure_locks(self) -> int:
        """Owner: every school is locked to the teachers it registers (V1: always). A school that was not yet locked
        gets its key now, and its copy in FOR_SCHOOLS is remade so the copy carries the key."""
        if self.is_school or not self.ready:
            return 0
        mine, keys, n = list(self.s.get("schools", [])), dict(self.s.get("lock_keys", {}) or {}), 0
        changed = []
        for sch in mine:
            if sch.get("lock") and keys.get(sch["code"]) and sch.get("mobile"):
                continue
            if sch.get("self") and not keys.get(sch["code"]):   # begun on the website: its own PREPFIX has this same key
                k = self.self_key(sch["code"])
                if not k:
                    continue
                keys[sch["code"]] = k
            sch["lock"] = True
            sch["mobile"] = True                         # V1: every school's teachers use the phone app
            keys.setdefault(sch["code"], LOCK.new_key())
            changed.append(sch)
        if not changed:
            return 0
        self.s.set("lock_keys", keys)
        self.s.set("schools", mine)
        for sch in changed:
            if self.has_copy(sch):
                try:
                    self.make_school_copy(sch["code"], sch.get("github", ""))
                    n += 1
                except PublishError as e:
                    self.log(f"  ! {sch['name']}: {e}")
        self.autosave()
        return len(changed)

    def publish_lock_state(self, code):
        """School copy: put its timetables on the website again, locked with the school's key (after the teachers'
        list is saved, so only those teachers can open them)."""
        sch = self.school(code)
        if not sch:
            return ""
        tts, files = self.timetables(code), {}
        for t in tts:
            cur = DATA_DIR / "history" / code / t["id"] / "current.json"
            if cur.exists():
                files[f"s/{code}/t/{t['id']}/data.json"] = self.web_doc(code, cur.read_bytes())
        files[f"s/{code}/meta.json"] = compact_json(school_meta(sch, tts))
        return self._upload(files, f"Lock {sch['name']} to its teachers")

    def ensure_school_copies(self) -> int:
        """Owner: every registered school has its own copy in FOR_SCHOOLS (made the moment it is registered)."""
        if self.is_school or not self.ready:
            return 0
        n = 0
        for sch in self.schools():
            cp = self.copy_path(sch)
            if sch.get("self") and sch.get("trial"):
                continue                                  # a website trial made its own copy; made here once it is paid
            if self.has_copy(sch) and (cp / "program").is_dir():
                continue                                  # (a copy in the old, untidy layout is made again, tidy)
            try:
                self.make_school_copy(sch["code"], sch.get("github", ""))
                n += 1
            except PublishError as e:
                self.log(f"  ! No copy made for {sch['name']}: {e}")
                break
        return n

    def refresh_school_sites(self) -> int:
        """Owner: read the latest public details of schools that publish on their own GitHub account."""
        mine = list(self.s.get("schools", []))
        n = 0
        for sch in mine:
            if not sch.get("site") or self.same_site(sch["site"]):
                continue
            try:
                r = requests.get(f"{sch['site']}/s/{sch['code']}/meta.json", params={"t": int(time.time())}, timeout=20)
                if r.status_code != 200:
                    continue
                m = r.json()
            except Exception:
                continue
            sch["remote"] = {"updated": m.get("updated", ""), "institution": m.get("institution", ""),
                             "timetables": [t.get("name") for t in m.get("timetables", [])],
                             "teachers": max([t.get("teachers") or 0 for t in m.get("timetables", [])] or [0]),
                             "classes": max([t.get("classes") or 0 for t in m.get("timetables", [])] or [0]),
                             "count": sum(t.get("count", 1) for t in m.get("timetables", []))}
            n += 1
        self.s.set("schools", mine)
        if n:
            self._upload({"schools.json": self.build_directory()}, "Refresh schools on their own websites")
        return n

    def import_folder(self, folder) -> dict:
        """Setup by import: restores the private set-up (if present) and every school and timetable."""
        folder = Path(folder)
        res = {"setup": False, "schools": 0, "site": None}
        if self.is_school:
            hits = [folder / SCHOOL_BACKUP] if (folder / SCHOOL_BACKUP).is_file() else sorted(
                folder.rglob(SCHOOL_BACKUP), key=lambda p: p.stat().st_mtime)
            if hits:
                return self._import_school_backup(hits[-1])
        sf = folder / SETUP_FILE
        if not sf.is_file() and (folder / OLD_SETUP_FILE).is_file():
            sf = folder / OLD_SETUP_FILE
        if not sf.is_file():
            hits = sorted(list(folder.rglob(SETUP_FILE)) + list(folder.rglob(OLD_SETUP_FILE)), key=lambda p: p.stat().st_mtime)
            sf = hits[-1] if hits else None
        if sf and sf.is_file():
            res["setup"] = self.import_setup_file(sf)
        site = self._find_site(folder)
        if site:
            res["schools"] = self.load_from_folder(site)
            res["site"] = str(site)
        elif not res["setup"]:
            if self.is_school:
                raise PublishError("There is no PREPFIX backup in that folder. Choose the folder where “Save backup now” "
                                   "keeps your backup.")
            raise PublishError("Nothing to import in that folder. Choose the folder you saved with "
                               "'Save my folder' (it has prepfix-setup.json and a folder called site), or an "
                               "older 'timetable-site' folder.")
        self.s.set("save_folder", str(folder))
        return res

    # ---- SCHOOL COPIES UPDATE THEMSELVES: Cyrus puts the newest program on his website, signed with his private key ----
    PROGRAM_DIR = "prepfix-program"

    def _program_files(self) -> dict:
        """{path: bytes} of the program a school copy runs (never data, licence or Cyrus's own notes)."""
        out = {}
        for f in PACKAGE_FILES:
            if f in ("SETUP GUIDE.html", "README.txt"):
                continue
            if (APP_DIR / f).is_file():
                out[f] = (APP_DIR / f).read_bytes()
        out["HOW TO USE.html"] = SCHOOL_GUIDE.replace("__SCHOOL__", "PREPFIX Timetable Toolkit V1").replace(
            "__GITHUB__", "").encode("utf-8")
        for fp in TEACHER_APP_DIR.rglob("*"):
            rel = fp.relative_to(TEACHER_APP_DIR).as_posix()
            if fp.is_file() and not rel.startswith(("owner/", "site/", "samples/")):     # site/, samples/ = on Cyrus's website only
                out["teacher_app/" + rel] = fp.read_bytes()
        out.update(SCHOOL_NO_SECURITY)                     # self-updating school copies also get the stand-ins, never the real security
        return out

    def program_version(self) -> str:
        """A fingerprint of the PREPFIX program as it is now (changes whenever any program file changes)."""
        files = self._program_files()
        sums = {k: hashlib.sha256(v).hexdigest() for k, v in sorted(files.items())}
        return hashlib.sha256(json.dumps(sums, sort_keys=True).encode()).hexdigest()[:16]

    def is_test_copy(self) -> bool:
        """TEST SCHOOL's own copy: it also takes PREPFIX sent with "Send PREPFIX to TEST first"."""
        if not self.is_school:
            return False
        sch = next(iter(self.schools()), None) or {}
        words = re.sub(r"[^A-Z ]", " ", str(sch.get("name", "")).upper()).split()
        return str(sch.get("code", "")).lower().startswith("test") or words == ["TEST", "SCHOOL"]

    def publish_program(self, test: bool = False) -> str:
        """Owner: put the newest PREPFIX program on the website for every school copy (signed by Cyrus).
        test=True: only TEST SCHOOL's copy takes it (prepfix-program-test), so it can be checked first."""
        if self.is_school or not self.ready:
            return ""
        files = self._program_files()
        sums = {k: hashlib.sha256(v).hexdigest() for k, v in sorted(files.items())}
        ver = hashlib.sha256(json.dumps(sums, sort_keys=True).encode()).hexdigest()[:16]
        pdir = self.PROGRAM_DIR + ("-test" if test else "")
        man = ireri_licence.sign({"v": 1, "what": "PREPFIX program", "version": ver, "made": now_iso(),
                                  "build": PROGRAM_BUILD, "files": sums, **({"notes": self.test_notes()} if test else {})}, self.signing_key())
        up = {f"{pdir}/{k}": v for k, v in files.items()}
        up[f"{pdir}/manifest.json"] = json.dumps(man, indent=1).encode("utf-8")
        if not self.s.get("key_live"):
            up[LICENCE_KEY_PATH] = json.dumps(ireri_licence.public(self.signing_key()), indent=1).encode()
            self.s.set("key_live", True)
        self.log("Putting the newest PREPFIX in the TEST area (only TEST SCHOOL's copy takes it)…" if test else
                 "Putting the newest PREPFIX program on your website for the schools' computers…")
        return self._upload(up, f"PREPFIX program {ver}" + (" (test)" if test else ""))

    def test_notes(self) -> list:
        """What is new since the last step 5, in plain words (from the CHANGES file): TEST SCHOOL shows it as the list to check."""
        try:
            txt = (APP_DIR / "CHANGES" / "CHANGES - V1.txt").read_text("utf-8", "replace").replace("\r\n", "\n")
        except OSError:
            return []
        L = list(re.finditer(r"^\((\w{2,3})\) (.+)\n((?:(?!\(\w{2,3}\) ).*\n?)*)", txt, re.M))
        ids = [m.group(1) for m in L]
        last = self.s.get("notes_sent")
        new = L[len(ids) - 1 - ids[::-1].index(last) + 1:] if last in ids else L[-3:]
        # these notes can be read on the website: nothing about accounts, services or keys goes in them
        private = re.compile(r"github|cloudflare|google drive|worker|e-?mail|\bkeys?\b|password|token|\bowner|reminder service|@|https?:", re.I)
        out = []
        for m in new[-12:]:
            pts = [p[2:].strip() for p in m.group(3).split("\n") if p.startswith("- ")]
            if private.search(m.group(2)):
                continue
            t = m.group(2).strip()
            out.append({"t": (t[:1] + t[1:].lower() if t.isupper() else t)[:90], "p": [p if len(p) < 261 else p[:260].rsplit(" ", 1)[0] + "…" for p in pts if not private.search(p)][:3]})
        return out

    def notes_mark(self) -> str:
        """The newest entry of the CHANGES file (kept at step 5: the next test lists only what came after it)."""
        try:
            ids = re.findall(r"^\((\w{2,3})\) ", (APP_DIR / "CHANGES" / "CHANGES - V1.txt").read_text("utf-8", "replace"), re.M)
        except OSError:
            ids = []
        return ids[-1] if ids else ""

    def update_program(self, log=lambda m: None, look: bool = False) -> int:
        """School copy: if Cyrus has put a newer PREPFIX on his website (signed by him), take it. Returns the number of
        files changed (0 = already up to date, or offline). Data, licence and teachers' list are never touched."""
        if not self.is_school:
            return 0
        base = (self.owner_base()).rstrip("/")
        try:
            pub = requests.get(f"{base}/{LICENCE_KEY_PATH}", params={"t": int(time.time())}, timeout=20).json()
        except Exception:
            return 0                                     # offline: open the version already here
        # every school takes prepfix-program; TEST SCHOOL's copy also looks at the TEST area and takes the newer one
        man, pdir = None, self.PROGRAM_DIR
        for d in [self.PROGRAM_DIR] + ([self.PROGRAM_DIR + "-test"] if self.is_test_copy() else []):
            try:
                m = requests.get(f"{base}/{d}/manifest.json", params={"t": int(time.time())}, timeout=20).json()
            except Exception:
                continue
            if not ireri_licence.verify(m, pub) or not isinstance(m.get("files"), dict):
                continue                                 # not signed by Cyrus Ireri: ignored
            t0 = lambda x: (_when(x.get("made")) or datetime(1970, 1, 1, tzinfo=timezone.utc)).timestamp()
            if man is None or t0(m) > t0(man):
                man, pdir = m, d
        if man is None:
            return 0
        theirs, mine = _when(man.get("build") or man.get("made")), _when(PROGRAM_BUILD)
        if not theirs or (mine and theirs < mine):
            log("ℹ The website has an older PREPFIX than this one - this newer version is kept.")
            return 0                                     # never go back to an older program
        todo = []
        for rel, want in man["files"].items():
            parts = rel.split("/")
            if ".." in parts or rel.startswith("/") or parts[0] in ("prepfix_data", "helpers") or \
                    rel in (LICENCE_FILE, OLD_LICENCE_FILE) or "\\" in rel:
                continue
            fp = APP_DIR / rel
            have = hashlib.sha256(fp.read_bytes()).hexdigest() if fp.is_file() else ""
            if have != want:
                todo.append((rel, want))
        if not todo:
            return 0
        self.new_notes = [x for x in man.get("notes") or [] if isinstance(x, dict)]
        if look:                                         # TEST SCHOOL: only says that there is something new
            return len(todo)
        got = {}
        for rel, want in todo:
            try:
                r = requests.get(f"{base}/{pdir}/{rel}", params={"v": man.get("version", "")}, timeout=60)
            except Exception:
                return 0
            if r.status_code != 200 or hashlib.sha256(r.content).hexdigest() != want:
                return 0                                 # incomplete or changed on the way: try again next time
            got[rel] = r.content
        for rel, data in got.items():                    # everything arrived and checked: now put it in place
            fp = APP_DIR / rel
            fp.parent.mkdir(parents=True, exist_ok=True)
            tmp = fp.with_name(fp.name + ".new")
            tmp.write_bytes(data)
            SEC.put_file(tmp, fp)
        log(f"✔ PREPFIX updated ({len(got)} file(s)).")
        return len(got)

    def refresh_app_from_owner(self) -> str:
        """School copies: take the newest teachers' app from Cyrus Ireri's website (so improvements reach every school)."""
        global REMOTE_SHELL
        if not self.is_school:
            return ""
        base = (self.owner_base()).rstrip("/")
        try:
            man = requests.get(f"{base}/shell.json", params={"t": int(time.time())}, timeout=30).json()
            got = {}
            for path in man.get("files", []):
                if path in ("config.js", "schools.json", "shell.json", ".nojekyll") or path.startswith(("s/", "site/")):
                    continue
                r = requests.get(f"{base}/{path}", params={"t": int(time.time())}, timeout=60)
                if r.status_code != 200:
                    raise PublishError("incomplete")
                got[path] = r.content
            js = got.get("app.js", b"").decode("utf-8", "ignore")
            if (LOCKED_BRAND not in js and "DESIGNED BY CYRUS IRERI" not in js and "CREATED BY CYRUS IRERI" not in js) \
                    or LOCKED_CONTACT not in js \
                    or "index.html" not in got:
                raise PublishError("not genuine")
            REMOTE_SHELL = got
            return man.get("build", "")
        except Exception:
            return ""                                   # offline: keep the app that came with this copy

    def sync_app_update(self) -> bool:
        """School copies: if PREPFIX has improved, put the improved teachers' app on the school's website."""
        if not (self.is_school and self.ready) or self.relay:      # relay schools use Cyrus's website: always newest
            return False
        self.verify_licence()
        if not self.refresh_app_from_owner():
            return False
        want = json.loads(shell_files()["shell.json"]).get("build", "")
        try:
            have = requests.get(f"{self.site_url}/shell.json", params={"t": int(time.time())}, timeout=30).json().get("build", "")
        except Exception:
            have = ""
        if want and want != have:
            old, self.log = self.log, (lambda m: None)    # behind the scenes: no messages
            try:
                self.deploy_shell()
            finally:
                self.log = old
            return True
        return False

    def demo_files(self) -> dict:
        """THE DEMO (/s/demo/): a made-up school anyone may open or install from the website, with nothing to register. It is not in the
        list of schools. What it shows is chosen in Schools -> DEMO school (demo_school.py); until then, the built-in sample."""
        if self.is_school:
            return {}
        try:
            import demo_school
        except ImportError:
            return {}
        data = demo_school.data_files(self)
        if not data:
            return {}
        files = school_page_files("demo", demo_school.NAME)
        m = json.loads(files["s/demo/manifest.webmanifest"])
        m.update({"name": "PREPFIX Demo", "short_name": "PREPFIX Demo",
                  "description": "See the PREPFIX timetable app: a demo school, nothing to register."})
        files["s/demo/manifest.webmanifest"] = json.dumps(m, ensure_ascii=False, indent=2).encode("utf-8")
        # the card a shared link shows (WhatsApp, Facebook, SMS), and the short address cbcrevisionhub.co.ke/demo
        t, d, home = "See the PREPFIX app · Demo", "Open a demo school on your phone. Nothing to register, nothing to pay.", f"https://{NAME_DOMAIN}"
        tags = {"og:site_name": "PREPFIX Timetable Toolkit", "og:title": t, "og:description": d, "og:image": f"{home}/site/demo-card.jpg", "og:image:width": "1200",
                "og:image:height": "630", "og:image:alt": "The PREPFIX timetable app on a phone", "twitter:card": "summary_large_image", "twitter:title": t,
                "twitter:description": d, "twitter:image": f"{home}/site/demo-card.jpg", "description": d}
        page = files["s/demo/index.html"].decode("utf-8")
        for k, v in tags.items():
            page = re.sub(r'(<meta (?:property|name)="' + re.escape(k) + r'" content=")[^"]*(">)', lambda x, v=v: x.group(1) + html.escape(v) + x.group(2), page)
        page = re.sub(r"<title>.*?</title>", "<title>PREPFIX Demo</title>", page, count=1, flags=re.S)
        files["s/demo/index.html"] = page.encode("utf-8")
        head = "".join(f'<meta {"property" if k.startswith("og:") else "name"}="{k}" content="{html.escape(v)}">' for k, v in {"og:type": "website", "og:url": f"{home}/demo/", **tags}.items())
        files["demo/index.html"] = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{t}</title>{head}<meta name="viewport" content="width=device-width,initial-scale=1">'
                                    f'<meta http-equiv="refresh" content="0;url=/s/demo/"></head><body style="font-family:sans-serif;text-align:center;padding:40px">'
                                    f'<a href="/s/demo/">Open the PREPFIX demo</a></body></html>').encode("utf-8")
        return {**files, **data}

    def deploy_shell(self):
        files = shell_files()
        if not self.is_school:
            files.update(owner_files())
            files.update(self.demo_files())               # the demo school, for the website
        files["schools.json"] = self.build_directory()
        for sch in self.schools():
            files.update(school_page_files(sch["code"], sch["name"]))
        self.log("Putting the teachers' app online…")
        sha = self._upload(files, "Update teachers' app")
        self.log("  ✔ App uploaded." if sha else "  ✔ App already up to date.")
        return sha

    @staticmethod
    def _both_page() -> bytes:
        import preview_server
        return preview_server.online_devices_page()

    def _both_files(self) -> dict:                       # (the small .json tells when the page is really online)
        return {"test/both.html": self._both_page(), "test/both.json": compact_json({"v": self.both_mark()})}

    def both_mark(self) -> str:
        return hashlib.sha256(self._both_page()).hexdigest()[:16]

    def deploy_both(self):
        """Only the phone & computer page of the TEST area (when the TEST app itself is already there)."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri's edition sends a test app.")
        return self._upload(self._both_files(), "Test app: phone and computer view")

    def deploy_shell_test(self):
        """Owner: the newest teachers' app goes to a TEST area of the website (/test/). Teachers never see it: it opens
        only on a school's test address, e.g. kianderi-sen-school--test.cbcrevisionhub.co.ke (real timetables).
        When it works, "Send app to phones" sends the same files to everyone."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri's edition sends a test app.")
        files = shell_files(newest=True)                 # the newest files in teacher_app, not the app teachers have
        cfg_txt = files["config.js"].decode("utf-8")
        cfg = json.loads(cfg_txt[cfg_txt.index("{"): cfg_txt.rindex("}") + 1])
        cfg["test"] = True                               # the app shows an orange "TEST VERSION" strip
        files["config.js"] = ("self.IRERI_CONFIG = " + json.dumps(cfg, ensure_ascii=False) + ";\n" + self.TEST_WATCH).encode("utf-8")
        notes = self.test_notes()
        files["whatsnew.json"] = compact_json({"id": hashlib.sha1((cfg["fp"] + json.dumps(notes)).encode()).hexdigest()[:10], "build": cfg["build"], "fp": cfg["fp"],
                                               "at": now_iso(), "items": notes})
        up = {f"test/{k}": v for k, v in files.items() if k not in (".nojekyll", "CNAME", "index.html", "404.html")}
        up.update(self._both_files())                     # phone + computer side by side
        up.update(self.demo_files())               # the demo school: can be tried on a --test address first
        self.deploy_samples()
        self.log("Putting the teachers' app in the TEST area (teachers do not see it)…")
        sha = self._upload(up, "Test teachers' app")
        self.log("  ✔ Test app uploaded." if sha else "  ✔ Test app already up to date.")
        self._last_upload = {"test/whatsnew.json": up["test/whatsnew.json"]}     # "ready" = these very files can be opened
        self.test_count = len(notes)
        return sha

    # A TEST app that does not open must never leave the phone stuck: after 20 seconds it offers the app teachers have
    TEST_WATCH = """setTimeout(function(){if(self.PF_OPEN||!self.document)return;var b=document.createElement('button');b.textContent='The TEST app did not open. Tap to go back to the app teachers have.';
b.setAttribute('style','position:fixed;left:16px;right:16px;bottom:90px;z-index:100000;padding:18px;border:0;border-radius:14px;background:#E8891C;color:#12284C;font:700 17px Arial');
b.onclick=function(){try{localStorage.removeItem('pf:up')}catch(e){}(self.caches?caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n.indexOf('ireri-shell')===0}).map(function(n){return caches.delete(n)}))}):Promise.resolve()).then(function(){location.reload()})};document.body.appendChild(b)},20000);
"""

    def notify_test(self, code: str):
        """TEST SCHOOL's phones (those with alerts on) hear that there is an update to test. Never stops the sending."""
        n = getattr(self, "test_count", 0)
        try:
            r = self._service("/notify-new", {"school": code, "name": f"TEST UPDATE: {n or 'some'} new thing{'' if n == 1 else 's'} to check",
                                              "version": f"test-{int(time.time())}"})
            k = int((r or {}).get("phones") or 0)
            self.log(f"  🔔 TEST SCHOOL's phones told: {k}." if k else "  🔔 TEST SCHOOL shows the update when it is opened (its alerts are not turned on).")
        except Exception:
            self.log("  🔔 TEST SCHOOL shows the update when it is opened.")

    def deploy_samples(self):
        """Owner: the sample timetables made with FET (teacher_app/samples) go to the website once, a few at a time, and
        again only when a file changed. The app that lists them reaches teachers later, with "Send app to phones"."""
        d = TEACHER_APP_DIR / "samples"
        if self.is_school or not d.is_dir():
            return
        sent = dict(self.s.get("samples_sent") or {})
        todo = [(p, git_blob_sha(p.read_bytes())) for p in sorted(d.glob("*.bin")) + sorted(d.glob("index.json"))]
        todo = [(p, h) for p, h in todo if sent.get(p.name) != h]      # (index.json last: the list never names a file not there yet)
        if not todo:
            return
        total, n = len(todo), 0
        try:
            while todo:
                part, size = [], 0
                while todo and (not part or size + todo[0][0].stat().st_size < 2_500_000):
                    part.append(todo.pop(0))
                    size += part[-1][0].stat().st_size
                self.log(f"Sending the FET sample timetables (once): {n + 1}–{n + len(part)} of {total}…")
                self._upload({"samples/" + p.name: p.read_bytes() for p, _ in part}, "FET sample timetables")
                n += len(part)
                sent.update({p.name: h for p, h in part})
                self.s.set("samples_sent", dict(sent))
            self.log("  ✔ FET sample timetables are on the website.")
        except Exception as e:                           # the app itself still goes; the rest is sent the next time
            self.log(f"  ⚠ {total - n} sample file(s) not sent yet ({e}). They go with the next “Send to TEST”.")

    def test_link(self, code: str) -> str:
        """A school's test address: its name address with --test (kianderi-sen-school--test.cbcrevisionhub.co.ke)."""
        link = self.school_link(code)
        m = re.match(r"https://([a-z0-9-]+)\.(" + re.escape(NAME_DOMAIN) + r")/?$", link)
        return f"https://{m.group(1)}--test.{m.group(2)}/" if m else f"https://{code}--test.{NAME_DOMAIN}/"

    # ---- load what is already on the website / in a saved folder -------------------------
    def _absorb(self, code, name, registered, meta, read, copy_id=""):
        """Bring one school's timetables into this computer. read(path) -> dict or None."""
        self._merge_register([{"code": code, "name": name, "copy_id": copy_id,
                               "registered": registered or (meta or {}).get("registered") or (meta or {}).get("updated", "")}])
        got = 0
        tts = (meta or {}).get("timetables")
        if tts is None and meta:                                        # v6 layout: one timetable
            doc = read(f"s/{code}/data.json")
            if doc:
                tts = [{"id": tt_id(name), "name": tt_name(name), "version": doc.get("version", ""),
                        "updated": (doc.get("school") or {}).get("updated", "")}]
                self._store_doc(code, tts[0]["id"], doc, tts[0])
                return 1
            return 0
        for t in tts or []:
            known = {x["id"]: x for x in self.timetables(code)}
            if known.get(t["id"], {}).get("version") == t.get("version"):
                continue
            doc = self.open_doc(code, read(f"s/{code}/t/{t['id']}/data.json"))
            if doc:
                self._store_doc(code, t["id"], doc, t)
                got += 1
        return got

    def last_published(self, code):
        """The school's timetables as last published from this computer: [(entry, bundle)] newest first.
        Lets PREPFIX publish again without importing or previewing (e.g. after adding teachers' phones)."""
        out = []
        for t in sorted(self.timetables(code), key=lambda x: x.get("updated", ""), reverse=True):
            cur = DATA_DIR / "history" / code / t["id"] / "current.json"
            if cur.exists():
                try:
                    doc = json.loads(cur.read_text(encoding="utf-8"))
                except (ValueError, OSError):
                    continue
                if isinstance(doc.get("bundle"), dict) and doc["bundle"].get("teachers"):
                    out.append((t, doc["bundle"]))
        return out

    def _store_doc(self, code, tid, doc, entry):
        d = self._dir(code, tid)
        cur = d / "current.json"
        if cur.exists():
            shutil.copyfile(cur, d / "previous.json")
        cur.write_bytes(compact_json(doc))
        stamp = re.sub(r"[^0-9]", "", str(entry.get("updated") or now_iso()))[:14] or datetime.now().strftime("%Y%m%d%H%M%S")
        (d / f"{stamp}.json").write_bytes(compact_json(doc))
        b = doc.get("bundle", {})
        self._set_tt(code, {"id": tid, "name": entry.get("name") or (doc.get("timetable") or {}).get("name", tid.upper()),
                            "version": doc.get("version", entry.get("version", "")),
                            "updated": entry.get("updated") or (doc.get("school") or {}).get("updated", ""),
                            "note": entry.get("note", ""), "institution": b.get("institution", ""),
                            "teachers": len(b.get("teachers", [])), "classes": len(b.get("classes", [])),
                            "count": entry.get("count", 1),
                            "created": entry.get("created") or entry.get("updated") or ""})

    def load_from_website(self) -> int:
        """Bring every registered school and its timetables from the website into this computer."""
        gh = None if self.relay else self.gh()
        self.log("Loading the schools and timetables already on your website…")
        d = self.remote_directory(gh)
        entries = d.get("register") or d.get("schools", [])
        n = 0
        for e in entries:
            code = e.get("code")
            if not code or (self.is_school and code != self.bound_school["code"]):
                continue
            meta = self.remote_json(f"s/{code}/meta.json", gh)
            got = self._absorb(code, e.get("name") or (meta or {}).get("name", code), e.get("registered", ""), meta,
                               lambda p: self.remote_json(p, gh), e.get("copy_id", ""))
            n += 1
            if got:
                self.log(f"  ✔ {e.get('name', code)}: {got} timetable(s) loaded")
        self.log(f"  ✔ {n} school(s) on the website. All are now on this computer.")
        return n

    def load_from_folder(self, folder) -> int:
        """Bring schools and timetables from a folder saved earlier with 'Save site folder'."""
        folder = Path(folder)
        if (folder / "timetable-site").is_dir() and not (folder / "schools.json").exists():
            folder = folder / "timetable-site"

        def read(rel):
            p = folder / rel
            try:
                return json.loads(p.read_text("utf-8")) if p.exists() else None
            except Exception:
                return None
        d = read("schools.json")
        if d is None and not (folder / "s").is_dir():
            raise PublishError("That folder is not a saved timetable site. Choose the folder that contains "
                               "schools.json and a folder called s.")
        entries = (d or {}).get("register") or (d or {}).get("schools") or []
        known = {e.get("code") for e in entries}
        for p in sorted((folder / "s").glob("*/meta.json")):
            if p.parent.name not in known:
                m = read(f"s/{p.parent.name}/meta.json") or {}
                entries.append({"code": p.parent.name, "name": m.get("name", p.parent.name)})
        n = 0
        for e in entries:
            code = e.get("code")
            if not code or (self.is_school and code != self.bound_school["code"]):
                continue
            meta = read(f"s/{code}/meta.json")
            self._absorb(code, e.get("name") or (meta or {}).get("name", code), e.get("registered", ""), meta, read,
                         e.get("copy_id", ""))
            n += 1
        self.log(f"✔ Loaded {n} school(s) from {folder}")
        return n

    def upload_everything(self, progress=lambda p: None):
        """Put every school and every timetable this computer has onto the website."""
        self._prog = progress
        files = {} if self.is_school else shell_files()          # a school only ever sends its own timetables
        for sch in self.schools():
            files.update(school_page_files(sch["code"], sch["name"]))
            tts = self.timetables(sch["code"])
            for t in tts:
                cur = DATA_DIR / "history" / sch["code"] / t["id"] / "current.json"
                if cur.exists():
                    files[f"s/{sch['code']}/t/{t['id']}/data.json"] = self.web_doc(sch["code"], cur.read_bytes())
            files[f"s/{sch['code']}/meta.json"] = compact_json(school_meta(sch, tts))
        if not self.is_school:
            files["schools.json"] = self.build_directory()
        progress(40)
        sha = self._upload(files, "Upload saved timetables")
        progress(70)
        self._wait_live(sha)
        progress(100)
        return sha

    # ---- publish / undo -------------------------------------------------------------------
    def _upload(self, files, message, delete_prefixes=()):
        res = self._upload_site(files, message, delete_prefixes)
        self._fresh_ok = False
        try:
            self._fresh_ok = self._fresh_send(files, delete_prefixes) if res else False
        except Exception:                                # only the quick way: the website has it in any case
            pass
        return res

    def _fresh_send(self, files, delete_prefixes=()) -> bool:
        """After the upload: the same timetable files also go to the PREPFIX service, so phones have them in seconds while the website
        is still changing over. True = every timetable file of this upload is there."""
        by, seen = {}, self.__dict__.setdefault("_fresh_at", {})
        for p, data in files.items():
            m = re.match(r"^s/([a-z0-9-]{1,80})/(meta\.json|t/[^/]+/data\.json)$", p)
            if m:
                by.setdefault(m.group(1), {})[m.group(2)] = bytes(data).decode("utf-8")
        gone = {m.group(1) for m in (re.match(r"^s/([a-z0-9-]{1,80})/$", str(d)) for d in delete_prefixes) if m}
        many = len(by) > 3                                # (putting a whole backup back: the website alone does it)
        for code in (set(by) if many else set()) | gone:
            if time.time() - seen.get(code, 0) < 1500:
                self._service("/fresh", {"school": code, "clear": 1})
                seen.pop(code, None)
        if many or not by:
            return False
        for code, fs in by.items():
            seen[code] = time.time()
            # the timetable first, the list that points to it last: a phone never sees the list without its timetable
            parts = [{f: t} for f, t in sorted(fs.items(), key=lambda x: x[0] == "meta.json")]
            try:
                for i, part in enumerate(parts):
                    if len(next(iter(part.values())).encode("utf-8")) > 470_000:
                        raise PublishError("too big for the quick way")
                    if not (self._service("/fresh", {"school": code, "files": part}) or {}).get("ok"):
                        raise PublishError("not taken")
            except Exception:
                try:
                    self._service("/fresh", {"school": code, "clear": 1})
                except Exception:
                    pass
                return False
        return True

    def _wait_phones(self, sha):
        """After a publish: nothing to wait for when phones already have it from the PREPFIX service."""
        if getattr(self, "_fresh_ok", False):
            self.log("  ✔ Live on teachers' phones now. (The website itself follows in 1 to 3 minutes, by itself.)")
            return
        self._wait_live(sha)

    def _upload_site(self, files, message, delete_prefixes=()):
        try:                                             # owner: the keys bundle travels with every upload (small)
            kf = self.owner_keyring() if not self.is_school else None
            # only when it CHANGED here: an older bundle must never replace one your phone has added a school to
            if kf and "owner-keys.json" not in files and self.s.get("owner_kring_sent") != self.s.get("owner_kring_dig"):
                files = dict(files, **{"owner-keys.json": kf})
        except Exception:
            pass
        self._last_upload = files                       # _wait_live checks the website really shows these
        if self.relay:
            return self._relay_upload(files, message, delete_prefixes)
        host = self.domain.replace("https://", "").replace("http://", "").strip("/")
        if host and "CNAME" not in files:                      # keeps GitHub's custom-domain setting on every publish
            files = dict(files, CNAME=host.encode())
        if host and getattr(self, "_domain_set", "") != host:  # the website answers at this address (once a session)
            try:
                g, owner = self.gh(), self.s.get("owner")
                r = g.req("GET", f"/repos/{owner}/{self.repo}/pages", ok=(200, 404))
                if r.status_code == 200 and (r.json().get("cname") or "").lower() != host.lower():
                    g.req("PUT", f"/repos/{owner}/{self.repo}/pages", ok=(204, 400, 409, 422), json={"cname": host})
                    self.log(f"✔ Website address set to {host}.")
                self._domain_set = host
            except Exception:
                pass
        res = self.gh().commit_files(self.s.get("owner"), self.repo, self.branch, files, message, delete_prefixes)
        if not self.is_school and "owner-keys.json" in files:
            self.s.set("owner_kring_sent", self.s.get("owner_kring_dig", ""))
        return res

    def _relay_upload(self, files, message, delete_prefixes=()):
        """School copy: send this school's files to the Google Sheet; it puts them on Cyrus Ireri's website.
        Only the school's own folder (s/<code>/) is accepted there; everything else is left out here already."""
        code = self.licence.get("code")
        pre = f"s/{code}/"
        mine = {k: v for k, v in files.items() if k.startswith(pre)}
        dels = [d for d in delete_prefixes if str(d).startswith(pre)]
        if not mine and not dels:
            return ""
        body = {"action": "ttPublish", "school": code, "skey": self.licence.get("skey"), "message": message[:120],
                "files": {k: base64.b64encode(v).decode() for k, v in mine.items()}, "del": dels}
        j, err = None, None
        for attempt in range(6):                         # a slow line, or other schools publishing: wait and try again
            try:
                j = self._sheet(body, timeout=330)
            except requests.RequestException as e:
                err, j = e, None
                if attempt >= 1:
                    break
                continue
            if (j or {}).get("error") == "busy" and attempt < 5:   # other schools publishing: wait for the turn, quietly
                if attempt == 0:
                    self.log("  Publishing… please wait (it can take a few minutes).")
                for k in range(12):
                    self._step(32 + attempt * 6 + k * 0.5)
                    time.sleep(5)
                continue
            break
        if j is None:
            try:                                         # the details stay on this computer, for Cyrus Ireri
                (DATA_DIR / "publish-problem.txt").write_text(f"{now_iso()}  {type(err).__name__}: {err}\n", encoding="utf-8")
            except Exception:
                pass
            raise PublishError("Could not reach the PREPFIX service. Check the internet and try again.")
        if j.get("error"):
            e = str(j["error"])
            try:                                         # the full answer stays on this computer, for Cyrus Ireri
                (DATA_DIR / "publish-problem.txt").write_text(f"{now_iso()}  ttPublish {code}: {e}\n", encoding="utf-8")
            except Exception:
                pass
            if e == "key":
                raise PublishError("This copy's school key was not accepted. Contact Cyrus Ireri, " + LOCKED_CONTACT + ".")
            if e == "busy":
                raise PublishError("Publishing is taking longer than usual today. Nothing was lost: press Publish again "
                                   "in a few minutes.")
            short = e if len(e) < 90 and "google" not in e.lower() and "http" not in e.lower() else \
                "the PREPFIX service is not ready. Try again later, or call Cyrus Ireri, " + LOCKED_CONTACT + "."
            detail = re.sub(r"\s+", " ", e).strip()[:300]
            self.log("  Details from the PREPFIX service: " + detail)
            raise PublishError("Publishing did not go through: " + short +
                               ("" if short == e else "\n\nDetails (for Cyrus Ireri): " + detail))
        return j.get("commit") or "relay"

    def _step(self, pct):
        """Move the progress bar on (never back). Long waits show as a slowly rising percentage, not as messages."""
        try:
            (getattr(self, "_prog", None) or (lambda p: None))(pct)
        except Exception:
            pass

    def _wait_live(self, sha, test=False):
        """Wait until the website REALLY shows what was just uploaded (works for every way the website is built, and for
        school copies too), so teachers' alerts go out only when the new timetable can be opened."""
        if not sha:
            return
        files = getattr(self, "_last_upload", None) or {}
        probe = next((k for k in files if k.endswith("/meta.json")), None) or \
            ("schools.json" if "schools.json" in files else None) or \
            next((k for k in files if k.endswith(".json") and len(files[k]) < 400000), None)
        base = (self.site_url or "").rstrip("/")
        if not probe or not base:
            self.log("  ✔ Sent to the TEST area (teachers do not see it)." if test else
                     "  ✔ Sent. Teachers see it within a few minutes, the next time they open the app.")
            return
        want = files[probe]
        start = time.time()
        told = 0
        while time.time() - start < 420:                # GitHub usually takes 1 to 3 minutes; at most 7 minutes here
            try:
                r = requests.get(f"{base}/{probe}", params={"u": str(int(time.time() * 1000))}, timeout=20,
                                 headers={"Cache-Control": "no-cache"})
                if r.status_code == 200 and r.content == want:
                    self.log("  ✔ The TEST app is ready (teachers do not see it)." if test else
                             "  ✔ Live. Teachers will see it the next time they open the app (open apps update by themselves).")
                    return
            except requests.RequestException:
                pass
            self._step(72 + 25 * min(1.0, (time.time() - start) / 420))     # 72 % -> 97 % while the website switches over
            for _ in range(20):
                if getattr(self, "stop_wait", False):    # Cancel pressed: it is sent already, only the waiting stops
                    self.log("  ✔ Sent. It will show on the phones within a few minutes.")
                    return
                time.sleep(0.5)
        self.log("  ✔ Sent. The website is still switching over; it will show within a few minutes - no need to publish again.")

    def existing_timetable(self, code, name):
        tid = tt_id(name)
        return next((t for t in self.timetables(code) if t["id"] == tid), None)

    # ---- SCHOOL LOCK: only teachers registered by phone number open the timetables ---------------
    def self_key(self, code) -> str:
        """Owner: the key of a school that began by itself on the website (the same rule as selfKey_ in the Google service)."""
        ok = self.owner_key()
        return base64.b64encode(hashlib.sha256(f"prepfix-selfkey|{ok}|{code}".encode()).digest()).decode() if ok else ""

    def ensure_trial_lock(self) -> bool:
        """School copy of a website trial made before trials were locked: it gets its school's key once, so that only the teachers
        it registers open the timetables. True = just received. No internet = tried again at the next start."""
        L = self.licence or {}
        if not self.is_school or L.get("lock") or self.s.get("trial_lock") or not L.get("skey"):
            return False
        r = self._sheet({"action": "ttMyKey", "school": L.get("code"), "skey": L.get("skey")})
        if not re.fullmatch(r"[A-Za-z0-9+/]{43}=", str(r.get("lock") or "")):
            return False
        self.s.set("trial_lock", r["lock"])
        if self.has_teachers(L["code"]):                     # already typed: sent now, and the timetables are locked to them
            self.send_roster(L["code"])
            if self.timetables(L["code"]):
                self.publish_lock_state(L["code"])
        return True

    def has_teachers(self, code) -> bool:
        """At least one teacher with a phone number: here, or on the service (added by Cyrus Ireri from his phone)."""
        if any(p.get("phone") for p in self.phones(code)):
            return True
        try:
            return bool(self._service("/roster-status", {"school": code}).get("people"))
        except Exception:
            return False

    def lock_key(self, code):
        if self.is_school:
            return (self.licence or {}).get("lock") or self.s.get("trial_lock") or None
        sch = self.school(code)
        return (self.s.get("lock_keys", {}) or {}).get(code) if sch and sch.get("lock") else None

    def web_doc(self, code, doc) -> bytes:
        """The timetable as it goes on the website: locked with the school's key when the school is locked."""
        if isinstance(doc, (bytes, bytearray)):
            doc = json.loads(doc.decode("utf-8"))
        key = self.lock_key(code)
        if not key or "bundle" not in doc:
            return compact_json(doc)
        out = {k: v for k, v in doc.items() if k != "bundle"}
        out["benc"] = LOCK.lock(key, doc["bundle"])
        return compact_json(out)

    def open_doc(self, code, doc):
        """A timetable read back from the website: opened if it is locked and the key is known here."""
        if not doc or "benc" not in doc:
            return doc
        keys = [self.lock_key(code), (self.s.get("lock_keys", {}) or {}).get(code)]
        for k in keys:
            if k:
                try:
                    out = {kk: v for kk, v in doc.items() if kk != "benc"}
                    out["bundle"] = LOCK.unlock(k, doc["benc"])
                    return out
                except Exception:
                    continue
        return None

    def published_doc(self, code, tid) -> dict | None:
        """A published timetable as teachers have it now: from the website, or the copy on this computer when that is newer or there is no internet."""
        got = []                                         # (the website's first, then this computer's)
        for base in dict.fromkeys(x.rstrip("/") for x in (self.site_url, self.owner_base()) if x):
            try:
                r = requests.get(f"{base}/s/{code}/t/{tid}/data.json", params={"t": int(time.time())}, timeout=25)
                d = self.open_doc(code, r.json()) if r.status_code == 200 else None
            except Exception:
                d = None
            if d and d.get("bundle"):
                got.append(d)
                break
        try:
            d = json.loads((DATA_DIR / "history" / code / tid / "current.json").read_text("utf-8"))
            if d.get("bundle"):
                got.append(d)
        except (OSError, ValueError):
            pass
        if not got:
            return None
        best = max(got, key=lambda d: str((d.get("bundle") or {}).get("published") or ""))
        return dict(best, web=len(got) > 1 or not (DATA_DIR / "history" / code / tid / "current.json").is_file())      # web = the website answered

    def phones(self, code) -> list:
        return [dict(x) for x in (self.s.get("phones", {}) or {}).get(code, [])]

    def set_phones(self, code, people):
        if not self.is_school and people:
            mine = list(self.s.get("schools", []))
            for x in mine:
                if x["code"] == code:
                    x["teachers_by"] = "owner"
            self.s.set("schools", mine)
        allp = dict(self.s.get("phones", {}) or {})
        allp[code] = [{"name": str(p.get("name", "")).strip(), "phone": LOCK.normalize_phone(p.get("phone")) or "",
                       "t": str(p.get("t") or "")} for p in people]
        self.s.set("phones", allp)

    def owner_key(self):
        return (self.s.get("owner_key") or "").strip()

    # ---- SCHOOL HEALTH: a school copy says how it is; Cyrus's toolkit reads all of them
    def health_info(self) -> dict:
        """School copy: version, when opened, last publish, last error (if any) - nothing about teachers or phones."""
        code = (self.licence or {}).get("code", "")
        last, name, n = "", "", 0
        try:
            tts = self.timetables(code)
            n = len(tts)
            for t in tts:
                if str(t.get("updated", "")) > last:
                    last, name = str(t.get("updated", "")), t.get("name", "")
        except Exception:
            pass
        err, errat = "", ""
        try:
            f = DATA_DIR / "crash.txt"
            if f.is_file() and time.time() - f.stat().st_mtime < 30 * 86400:
                lines = [x.strip() for x in f.read_text(encoding="utf-8", errors="ignore").splitlines() if x.strip()]
                err = " | ".join(lines[-3:])[-300:]
                errat = datetime.fromtimestamp(f.stat().st_mtime).astimezone().isoformat(timespec="seconds")
        except Exception:
            pass
        try:
            pv = self.program_version()
        except Exception:
            pv = ""
        return {"pv": pv, "build": PROGRAM_BUILD, "opened": now_iso(), "pub": name, "pubat": last, "err": err, "errat": errat,
                "os": platform.platform(terse=True)[:60], "tts": n}

    def send_checkin(self) -> bool:
        """School copy, quietly when it opens: tell Cyrus Ireri's service how this copy is."""
        if not self.is_school:
            return False
        try:
            self._service("/checkin", {"h": self.health_info()})
            return True
        except Exception:
            return False

    def checkins(self) -> dict:
        """Owner: every school's last check-in {code: {...}}."""
        if self.is_school:
            return {}
        try:
            return self._service("/checkins", {}).get("schools", {}) or {}
        except Exception:
            return {}

    def school_key(self, code):
        """Owner: the key a school's own copy uses to keep ITS teachers' list on the service (and nothing else).
        Made from the owner key, so the service checks it without storing anything."""
        ok = self.owner_key()
        return hashlib.sha256(f"prepfix-school|{ok}|{code}".encode()).hexdigest()[:32] if ok else None

    def school_manages(self, code) -> bool:
        """Who keeps a school's teachers' list: the school's own copy (default), or Cyrus (schools whose list Cyrus
        already typed before school copies could do it)."""
        if self.is_school:
            return bool((self.licence or {}).get("skey"))
        sch = self.school(code) or {}
        if sch.get("teachers_by") == "owner":
            return False
        return bool(self.owner_key() and not self.phones(code))

    def _service(self, path, body):
        if self.is_school:
            url = ((self.licence or {}).get("push") or self.s.get("push_url") or "").rstrip("/")
            skey = (self.licence or {}).get("skey")
            if not url or not skey:
                raise PublishError("Teachers' sign-in is not switched on in this copy yet. Ask Cyrus Ireri, "
                                   + LOCKED_CONTACT + ", for an updated copy.")
            auth = {"skey": skey, "school": self.licence.get("code")}   # a school copy speaks for its school only
        else:
            url = (self.s.get("push_url") or "").rstrip("/")
            if not url:
                raise PublishError("The PREPFIX service link is not set yet: Setup → “Lesson reminders service” "
                                   "(see SETUP GUIDE.html, Part E).")
            if not self.owner_key():
                raise PublishError("Type your owner key first (Setup → the same password as OWNER_KEY in Cloudflare).")
            auth = {"key": self.owner_key()}
        try:
            r = requests.post(url + path, json=dict(body, **auth), timeout=25)
        except requests.RequestException as e:
            raise PublishError(f"Could not reach the PREPFIX service ({e}). Check the internet.")
        if r.status_code == 404 and path != "/join":
            raise PublishError("The PREPFIX service is an older version. In Cloudflare, paste the new worker.js "
                               "(reminder_service folder) and Deploy, then try again.")
        if r.status_code == 403:
            raise PublishError("This copy's sign-in key was not accepted. Ask Cyrus Ireri, " + LOCKED_CONTACT +
                               ", for an updated copy." if self.is_school else
                               "The owner key is not the same as OWNER_KEY in Cloudflare.")
        try:
            j = r.json()
        except ValueError:
            raise PublishError(f"The PREPFIX service answered {r.status_code}.")
        if not j.get("ok"):
            e = PublishError(f"The PREPFIX service said: {j.get('error', r.status_code)}")
            e.code = str(j.get("error") or "")
            raise e
        return j

    def _not_suspended(self):
        me = self.owner_entry() if self.is_school else None
        if (me or {}).get("suspended"):
            raise PublishError("This school's PREPFIX service is SUSPENDED. Contact Cyrus Ireri, " + LOCKED_CONTACT + ".")
        if me and (days_left(sub_until(me)) or 0) < 0:
            raise PublishError(f"This school's PREPFIX subscription ended on {nice_day(sub_until(me))}. To renew, "
                               f"contact Cyrus Ireri, {LOCKED_CONTACT}.")

    def free_signin(self, code, phs):
        """Remove sign-ins only (the list itself is not touched). phs: number codes (ph)."""
        self._not_suspended()
        return self._service("/roster", {"school": code, "only_free": True, "free": list(phs)})

    def send_roster(self, code, free=(), gone=()):
        """Send the school's list (names + a code made from each number - never the number) and its key."""
        self._not_suspended()
        sch = self.school(code)
        key = self.lock_key(code) if self.is_school else (self.s.get("lock_keys", {}) or {}).get(code)
        def _jch(ph, slip):                             # the slip's sign-in code, scrambled (the code itself never leaves here)
            slip = re.sub(r"\D", "", str(slip or ""))
            return hashlib.sha256(f"jc|{code}|{ph}|{slip}".encode()).hexdigest()[:32] if len(slip) == 4 else None
        people = []
        for p in self.phones(code):
            if not p.get("phone"):
                continue
            ph = LOCK.phone_hash(code, p["phone"])
            people.append({"ph": ph, "name": p["name"], "t": p.get("t", ""),
                           "pinh": None,                # members make their own PIN when they sign in
                           "jch": _jch(ph, p.get("pin"))})   # FIRST sign-in: the code on the teacher's slip
        return self._service("/roster", {"school": code, "name": sch["name"], "lockkey": key, "people": people,
                                         "free": [LOCK.phone_hash(code, f) for f in free],
                                         "gone": [LOCK.phone_hash(code, f) for f in gone]})      # taken off the list since the last save: signed out, even if added again

    def roster_people(self, code) -> list:
        """Owner: the list as the school's own copy keeps it on the service (names and sign-ins; no numbers)."""
        return self._service("/roster-status", {"school": code}).get("people", [])

    def tried_devices(self, code) -> dict:
        """Owner: every phone / computer that has opened a school's app (teachers are counted by their number): {devices, installed, active7, today, computers}."""
        return self._service("/roster-status", {"school": code}).get("tried") or {}

    def roster_status(self, code) -> dict:
        """{normalized phone: {joined, plat, first, last}}"""
        j = self._service("/roster-status", {"school": code})
        by = {x["ph"]: x for x in j.get("people", [])}
        return {p["phone"]: by.get(LOCK.phone_hash(code, p["phone"]), {}) for p in self.phones(code) if p.get("phone")}

    def set_lock(self, code, on: bool, progress=lambda p: None, rekey=False):
        """Lock / unlock a school: its timetables are put on the website again, locked or open.
        rekey: a NEW school key - every phone must type its number again (e.g. after a teacher left)."""
        self._prog = progress
        if self.is_school:
            raise PublishError("Only Cyrus Ireri's edition locks schools.")
        mine = list(self.s.get("schools", []))
        sch = next((x for x in mine if x["code"] == code), None)
        if not sch:
            raise PublishError("Choose a registered school first.")
        if on:
            if not any(p.get("phone") for p in self.phones(code)):
                raise PublishError("Add the teachers and their phone numbers first.")
            keys = dict(self.s.get("lock_keys", {}) or {})
            if rekey or code not in keys:
                keys[code] = LOCK.new_key()
            self.s.set("lock_keys", keys)
            sch["lock"] = True
            self.s.set("schools", mine)
            try:
                self.send_roster(code, free=[p["phone"] for p in self.phones(code) if p.get("phone")] if rekey else ())
            except Exception:
                sch["lock"] = False
                self.s.set("schools", mine)
                raise
        else:
            sch["lock"] = False
            self.s.set("schools", mine)
            try:
                self._service("/roster", {"school": code, "off": True})
            except PublishError as e:
                self.log(f"  (the service was not told: {e})")
        progress(30)
        files = {}
        tts = self.timetables(code)
        for t in tts:
            cur = DATA_DIR / "history" / code / t["id"] / "current.json"
            if cur.exists():
                files[f"s/{code}/t/{t['id']}/data.json"] = self.web_doc(code, cur.read_bytes())
        files[f"s/{code}/meta.json"] = compact_json(school_meta(sch, tts))
        if tts:
            self.log(("Locking" if on else "Opening") + f" {sch['name']}'s timetables on the website…")
            sha = self._upload(files, f"{'Lock' if on else 'Unlock'} {sch['name']}")
            self._wait_live(sha)
        try:
            if self.has_copy(sch):
                self.make_school_copy(code)                      # the school's own copy keeps the lock too
        except Exception as e:
            self.log(f"  (the school copy was not remade: {e})")
        self.autosave()
        progress(100)
        return sch

    def publish(self, code: str, timetable_name: str, data: dict, note: str, progress=lambda p: None,
                action: str | None = None) -> dict:
        self._prog = progress
        check_brand_files()
        sch = self.school(code)
        if not sch:
            raise PublishError("Choose a registered school first.")
        if self.is_school:
            self.verify_licence()
            self.check_mobile_allowed()
            self.refresh_app_from_owner()
            if not self.has_teachers(code):
                raise PublishError("Add your teachers first: Teachers & phones, each teacher's name and phone number. Then publish.")
        elif sch.get("suspended"):
            raise PublishError(f"{sch['name']} is SUSPENDED. Restore it on the Schools tab first.")
        elif not self.mobile_on(sch):
            raise PublishError(f"{sch['name']} is PC ONLY: the mobile app is not allowed for it, so nothing is sent to "
                               "phones. Preview and print on this computer instead, or allow the mobile app on the "
                               "Schools tab (📱 Allow mobile app) and publish again.")
        elif self.own_account(sch):
            raise PublishError(f"{sch['name']} publishes for itself on its own GitHub account ({sch['github']}). "
                               "Publish from the school's copy.")
        tname = tt_name(timetable_name)
        if len(tname) < 2:
            raise PublishError("Type a name for this timetable (for example KIANDERI or END TERM EXAM).")
        tid = tt_id(tname)
        old = self.existing_timetable(code, tname)
        version = make_version()
        data = dict(data)
        data.pop("institutions", None)
        data.pop("_lessons", None)
        data.pop("_unplaced", None)
        data.pop("_clashes", None)
        data["published"] = now_iso()
        entry = {"id": tid, "name": tname, "version": version, "updated": data["published"], "note": (note or "").strip(),
                 "institution": data.get("institution", ""), "teachers": len(data.get("teachers", [])),
                 "classes": len(data.get("classes", [])), "count": (old or {}).get("count", 0) + 1,
                 "created": (old or {}).get("created") or (old or {}).get("updated") or data["published"]}
        school = {"name": sch["name"], "institution": entry["institution"], "note": entry["note"],
                  "teachers": entry["teachers"], "classes": entry["classes"], "updated": entry["updated"],
                  "footer": LOCKED_BRAND, "contact": LOCKED_CONTACT}
        doc = {"version": version, "school": school, "timetable": {"id": tid, "name": tname}, "bundle": data}
        progress(10)
        tts = [t for t in self.timetables(code) if t["id"] != tid] + [entry]
        files = dict(shell_files())
        files.update(school_page_files(code, sch["name"]))
        files[f"s/{code}/t/{tid}/data.json"] = self.web_doc(code, doc)      # locked when the school is locked
        files[f"s/{code}/meta.json"] = compact_json(school_meta(sch, tts))
        self._set_tt(code, entry)                                     # so schools.json lists it
        try:
            files["schools.json"] = self.build_directory(event=("replaced" if old else "published", sch, entry))
            progress(30)
            self.log(f"Uploading “{tname}” for {sch['name']}…")
            sha = self._upload(files, f"{'Replace' if old else 'Add'} {tname} timetable for {sch['name']}")
        except Exception:
            if old:
                self._set_tt(code, old)
            else:
                idx = dict(self.s.get("timetables", {}))
                idx[code] = [t for t in idx.get(code, []) if t["id"] != tid]
                self.s.set("timetables", idx)
            raise
        progress(70)
        self._store_doc(code, tid, doc, entry)
        self.record_upload(code, tid, tname, action or ("replaced" if old else "published"), doc, entry.get("note", ""))
        self.log("  ✔ Uploaded. Waiting for the website to switch over…")
        self._wait_phones(sha)
        self.autosave()
        self.sheet_backup(code, tid, doc, "replaced" if old else "published", entry.get("note", ""))
        self.notify_teachers(code, tname, version)
        progress(100)
        return {"link": self.school_link(code), "version": version, "commit": sha, "replaced": bool(old),
                "timetable": tname}

    def notify_teachers(self, code: str, tname: str, version: str):
        """Tell the school's teachers' phones (those that allow alerts) that a new timetable is published. Never stops a publish."""
        try:
            r = self._service("/notify-new", {"school": code, "name": tname, "version": version})
            n = int((r or {}).get("phones") or 0)
            self.log(f"  🔔 New timetable alert sent to {n} teacher device{'' if n == 1 else 's'}." if n else
                     "  🔔 No teacher has turned on new-timetable alerts yet (they tap “Turn on” on the app's Home).")
        except Exception as e:
            self.log(f"  (The new-timetable alert could not be sent now: {e})")

    def can_undo(self, code: str, tid: str) -> bool:
        return (DATA_DIR / "history" / code / tid / "previous.json").exists()

    def undo(self, code: str, tid: str, progress=lambda p: None) -> dict:
        self._prog = progress
        sch = self.school(code)
        d = self._dir(code, tid)
        prev, cur = d / "previous.json", d / "current.json"
        if not prev.exists() or not cur.exists():
            raise PublishError("There is no earlier version of this timetable to go back to.")
        doc = json.loads(prev.read_text("utf-8"))
        doc["version"] = make_version()
        old = next((t for t in self.timetables(code) if t["id"] == tid), {})
        b = doc.get("bundle", {})
        entry = dict(old, version=doc["version"], updated=now_iso(), note=(doc.get("school") or {}).get("note", ""),
                     teachers=len(b.get("teachers", [])), classes=len(b.get("classes", [])))
        tts = [t for t in self.timetables(code) if t["id"] != tid] + [entry]
        files = {f"s/{code}/t/{tid}/data.json": self.web_doc(code, doc),
                 f"s/{code}/meta.json": compact_json(school_meta(sch, tts))}
        self._set_tt(code, entry)
        files["schools.json"] = self.build_directory(event=("restored", sch, entry))
        progress(30)
        sha = self._upload(files, f"Restore earlier {entry.get('name', tid)} for {sch['name']}")
        newer = cur.read_bytes()
        cur.write_bytes(compact_json(doc))
        prev.write_bytes(newer)
        self.record_upload(code, tid, entry.get("name", tid.upper()), "put back (undo)", doc)
        self._wait_phones(sha)
        self.autosave()
        self.sheet_backup(code, tid, doc, "put back (undo)")
        progress(100)
        return {"link": self.school_link(code), "version": doc["version"], "commit": sha}

    def delete_timetable(self, code: str, tid, progress=lambda p: None) -> dict:
        """Remove published timetables of a school from the website (so from teachers' phones too): one (its id) or several
        (a list of ids, all in ONE upload). The school's other timetables stay. The history stays on this computer
        (moved to history/<code>/deleted-<tid>-<time>)."""
        self._prog = progress
        sch = self.school(code)
        if not sch:
            raise PublishError("Choose a registered school first.")
        if self.is_school:
            self.verify_licence()
        tids = [tid] if isinstance(tid, str) else list(tid)
        before = list(self.timetables(code))
        olds = [t for t in before if t["id"] in tids]
        if not olds:
            raise PublishError("That timetable is not published.")
        tids = [t["id"] for t in olds]
        old = olds[0] if len(olds) == 1 else dict(olds[0], name=f"{len(olds)} timetables")
        names = ", ".join(t["name"] for t in olds)
        tts = [t for t in before if t["id"] not in tids]
        idx = dict(self.s.get("timetables", {}))
        idx[code] = tts
        self.s.set("timetables", idx)
        try:
            files = {f"s/{code}/meta.json": compact_json(school_meta(sch, tts)),
                     "schools.json": self.build_directory(event=("deleted", sch, old))}
            progress(30)
            self.log(f"Taking “{names}” of {sch['name']} off the website…")
            sha = self._upload(files, f"Delete {old['name']}{' timetable' if len(olds) == 1 else ''} of {sch['name']}",
                               delete_prefixes=tuple(f"s/{code}/t/{x}/" for x in tids))
        except Exception:
            idx = dict(self.s.get("timetables", {}))
            idx[code] = before
            self.s.set("timetables", idx)
            raise
        progress(70)
        for one in olds:
            d = DATA_DIR / "history" / code / one["id"]
            try:                                              # the record keeps the withdrawn timetable, to republish it
                cur = d / "current.json"
                wdoc = json.loads(cur.read_text("utf-8")) if cur.exists() else None
            except (OSError, ValueError):
                wdoc = None
            self.record_upload(code, one["id"], one["name"], "withdrawn", wdoc)
            try:                                              # keep the history, out of the way
                if d.exists():
                    d.rename(d.with_name(f"deleted-{one['id']}-{datetime.now().strftime('%Y%m%d-%H%M%S')}"))
            except OSError:
                pass
        if sha:
            self._wait_phones(sha)
        self.autosave()
        try:                                                  # the Google Sheet keeps its copies; it only notes the deletion
            auth = self._sheet_auth(code)
            if auth:
                self._sheet(dict(auth, action="ttDeleted", school=code, schoolName=sch.get("name", ""), name=names), 20)
        except Exception:
            pass
        progress(100)
        return {"commit": sha, "timetable": names}

    # ---- GOOGLE SHEET BACKUP ----------------------------------------------------------------
    # Every timetable put on the website is also kept in Cyrus's Google Sheet (tab "TT <school code>", the newest
    # 25 versions of each timetable; tab "Timetables" lists them all). Cyrus's PREPFIX uses the owner key; a school
    # copy uses its own school key and can only save / read its own school. A backup problem never stops a publish.
    def _sheet_auth(self, code):
        if self.is_school:
            lic = self.licence or {}
            return {"skey": lic["skey"]} if lic.get("skey") and lic.get("code") == code else None
        ok = self.owner_key()
        return {"key": ok} if ok else None

    def _sheet(self, body, timeout=60):
        url = (self.s.get("sheet_url") or SHEET_URL).strip()
        for attempt in range(len(NET_WAITS) + 1):          # the internet dropping for a moment does not stop the job
            try:
                r = requests.post(url, data=json.dumps(body).encode("utf-8"), timeout=timeout,
                                  headers={"Content-Type": "text/plain;charset=utf-8"})
                if r.status_code in (429, 500, 502, 503, 504) and attempt < len(NET_WAITS):
                    raise requests.ConnectionError(f"busy {r.status_code}")
                break
            except requests.RequestException:
                if attempt == len(NET_WAITS):
                    raise
                _net_note(attempt + 1)
                time.sleep(NET_WAITS[attempt])
        try:
            return r.json()
        except ValueError:
            return {"error": f"the Google Sheet answered {r.status_code}"}

    def sheet_link_website(self) -> bool:
        """Owner: tell the Google Sheet how to put school copies' timetables on this website (the GitHub key stays in
        the sheet's private Script properties, which only Cyrus can see). Done quietly at every start."""
        self.sheet_link_note = ""
        if self.is_school:
            return False
        if self.key_in_sheet:
            return True                                   # the key already lives only in the Sheet
        if not (self.s.get("token") and self.s.get("owner") and self.owner_key()):
            self.sheet_link_note = ("not sent: " + ", ".join(x for x, ok in (("GitHub key", self.s.get("token")),
                                    ("GitHub name", self.s.get("owner")), ("owner key", self.owner_key())) if not ok)
                                    + " missing on this computer")
            return False
        try:
            j = self._sheet({"action": "ttSite", "key": self.owner_key(), "school": "owner", "token": self.s.get("token"),
                             "owner": self.s.get("owner"), "repo": self.repo, "branch": self.branch}, timeout=40)
            if not j.get("ok"):
                self.sheet_link_note = "the Google Sheet said: " + re.sub(r"\s+", " ", str(j.get("error") or j))[:200]
            return bool(j.get("ok"))
        except Exception as e:
            self.sheet_link_note = f"could not reach the Google Sheet ({type(e).__name__})"
            return False

    # ---- SCHOOLS USING FET: Cyrus's list, shown in the teachers' app (teacher_app/fet_schools.json) ------------
    def fet_schools(self) -> list:
        try:
            return list(json.loads((TEACHER_APP_DIR / "fet_schools.json").read_text("utf-8")).get("schools", []))
        except Exception:
            return []

    def set_fet_schools(self, names) -> int:
        if self.is_school:
            raise PublishError("Only Cyrus Ireri keeps this list.")
        seen, out = set(), []
        for n in names:
            n = " ".join(str(n).split()).strip()
            if n and n.lower() not in seen:
                seen.add(n.lower())
                out.append(n)
        p = TEACHER_APP_DIR / "fet_schools.json"
        try:
            doc = json.loads(p.read_text("utf-8"))
        except Exception:
            doc = {}
        doc.update({"title": "Schools using FET Timetable Program", "schools": out,
                    "note": "Kept by Cyrus Ireri in PREPFIX (Schools tab -> Schools using FET). Teachers see it in the app."})
        p.write_text(json.dumps(doc, ensure_ascii=False, indent=1), "utf-8")
        return len(out)

    # ---- FET TIMETABLE PROGRAM FEATURES: Cyrus's list, shown in the teachers' app and the website (same file) ----
    def fet_features(self) -> list:
        try:
            return list(json.loads((TEACHER_APP_DIR / "fet_schools.json").read_text("utf-8")).get("features", []))
        except Exception:
            return []

    def set_fet_features(self, lines) -> int:
        if self.is_school:
            raise PublishError("Only Cyrus Ireri keeps this list.")
        out = [" ".join(str(x).split()).strip() for x in lines]
        out = [x for x in out if x]
        p = TEACHER_APP_DIR / "fet_schools.json"
        try:
            doc = json.loads(p.read_text("utf-8"))
        except Exception:
            doc = {"title": "Schools using FET Timetable Program", "schools": []}
        doc["features"] = out
        p.write_text(json.dumps(doc, ensure_ascii=False, indent=1), "utf-8")
        return len([x for x in out if not x.endswith(":")])

    def sheet_backup(self, code, tid, doc, what="published", note="", quiet=False) -> bool:
        try:
            auth = self._sheet_auth(code)
            if not auth:
                if not quiet:
                    self.log("  ☁ Not saved in the Google Sheet: " + ("this copy has no school key (ask Cyrus for an updated copy)."
                             if self.is_school else "type your owner key in Setup first."))
                return False
            sch = self.school(code) or {}
            b = doc.get("bundle", {})
            body = dict(auth, action="ttBackup", school=code, schoolName=sch.get("name", ""), tid=tid,
                        name=(doc.get("timetable") or {}).get("name", tid.upper()), version=doc.get("version", ""),
                        what=what, note=note or (doc.get("school") or {}).get("note", ""), computer=platform.node()[:40],
                        info={"teachers": len(b.get("teachers", [])), "classes": len(b.get("classes", []))},
                        data=base64.b64encode(gzip.compress(compact_json(doc))).decode("ascii"))
            j = self._sheet(body)
            if j.get("ok"):
                done = dict(self.s.get("sheet_done", {}))
                done[f"{code}/{tid}"] = doc.get("version", "")
                self.s.set("sheet_done", done)
                if not quiet:
                    self.log(f"  ☁ Also saved in your Google Sheet ({j.get('kept', 1)} version(s) of this timetable kept there).")
                return True
            e = j.get("error", "")
            self.log("  ⚠ Google Sheet backup: " + ("the owner key in Setup is not the same as OWNER_KEY in the Google Sheet."
                     if e == "key" and not self.is_school else "this copy's school key was not accepted." if e == "key" else str(e)))
        except Exception as e:
            self.log(f"  ⚠ Not saved in the Google Sheet now (no internet?). It is tried again the next time PREPFIX opens.")
        return False

    def sheet_backup_all(self) -> int:
        """Timetables not yet in the Google Sheet (published before this version, or while offline) are sent now."""
        done, n = self.s.get("sheet_done", {}), 0
        for sch in self.schools():
            code = sch.get("code")
            if not code or not self._sheet_auth(code):
                continue
            for t in self.timetables(code):
                cur = DATA_DIR / "history" / code / t["id"] / "current.json"
                if not cur.exists():
                    continue
                try:
                    doc = json.loads(cur.read_text("utf-8"))
                except (OSError, ValueError):
                    continue
                if done.get(f"{code}/{t['id']}") == doc.get("version", ""):
                    continue
                if self.sheet_backup(code, t["id"], doc, "backup", quiet=True):
                    n += 1
        return n

    def sheet_versions(self, code) -> list:
        auth = self._sheet_auth(code)
        if not auth:
            raise PublishError("Type your owner key in Setup first." if not self.is_school else
                               "This copy has no school key. Ask Cyrus Ireri, " + LOCKED_CONTACT + ", for an updated copy.")
        try:
            j = self._sheet(dict(auth, action="ttList", school=code))
        except requests.RequestException:
            raise PublishError("Could not reach the Google Sheet. Check the internet.")
        if not j.get("ok"):
            raise PublishError("The Google Sheet said: " + ("the key was not accepted." if j.get("error") == "key" else str(j.get("error"))))
        return j.get("versions", [])

    def sheet_doc(self, code, tid, version) -> dict:
        """One version kept in the Google Sheet (to open, print or put back)."""
        auth = self._sheet_auth(code)
        j = self._sheet(dict(auth or {}, action="ttGet", school=code, tid=tid, version=version))
        if not j.get("ok"):
            raise PublishError("The Google Sheet said: " + str(j.get("error")))
        return json.loads(gzip.decompress(base64.b64decode(j["data"])).decode("utf-8"))

    def sheet_record(self, code) -> list:
        """Every upload of a school kept in the Google Sheet - from this computer AND from the school's own copy - as
        upload-record lines (src='sheet'), so nothing published anywhere is hidden."""
        sch = self.school(code) or {}
        on = {t["id"] for t in self.timetables(code)}
        out = []
        for v in self.sheet_versions(code):
            at = str(v.get("at") or "")
            try:
                at = datetime.fromisoformat(at.replace("Z", "+00:00")).astimezone().isoformat(timespec="seconds")
            except ValueError:
                pass
            out.append({"when": at, "code": code, "school": sch.get("name", code), "tid": v.get("tid", ""),
                        "name": v.get("name", ""), "action": v.get("what") or "published", "version": v.get("version", ""),
                        "teachers": "", "classes": "", "note": "", "file": "", "by": v.get("by", ""), "src": "sheet",
                        "live": v.get("tid", "") in on})
        return out

    def sheet_delete(self, code, tid, version=None) -> int:
        """Owner only: delete one version (or every version of a timetable) from the Google Sheet. Nothing else changes."""
        if self.is_school:
            raise PublishError("Only Cyrus Ireri can delete from the Google Sheet.")
        auth = self._sheet_auth(code)
        if not auth:
            raise PublishError("Type your owner key in Setup first.")
        j = self._sheet(dict(auth, action="ttDel", school=code, tid=tid, version=version or ""))
        if not j.get("ok"):
            raise PublishError("The Google Sheet said: " + str(j.get("error")))
        return int(j.get("deleted", 0))

    def reviews(self, op="reviews", **more):
        """Owner only: teachers' reviews (the school is named, never the teacher), and Cyrus's reply or delete."""
        ok = self.owner_key()
        if self.is_school or not ok:
            raise PublishError("Type your owner key in Setup first.")
        j = self._sheet(dict(more, action="ttOwner", key=ok, op=op))
        if not j.get("ok"):
            raise PublishError("The timetable service said: " + str(j.get("error")))
        return j.get("reviews", [])

    def restore_from_sheet(self, code: str, tid: str, version: str, progress=lambda p: None) -> dict:
        """Put a version kept in the Google Sheet back on the website (and on teachers' phones)."""
        self._prog = progress
        sch = self.school(code)
        if not sch:
            raise PublishError("Choose a registered school first.")
        auth = self._sheet_auth(code)
        j = self._sheet(dict(auth or {}, action="ttGet", school=code, tid=tid, version=version))
        if not j.get("ok"):
            raise PublishError("The Google Sheet said: " + str(j.get("error")))
        doc = json.loads(gzip.decompress(base64.b64decode(j["data"])).decode("utf-8"))
        progress(20)
        doc["version"] = make_version()
        old = next((t for t in self.timetables(code) if t["id"] == tid), {}) or {"id": tid, "name": j.get("name") or tid.upper()}
        b = doc.get("bundle", {})
        entry = dict(old, version=doc["version"], updated=now_iso(), note=(doc.get("school") or {}).get("note", ""),
                     teachers=len(b.get("teachers", [])), classes=len(b.get("classes", [])))
        tts = [t for t in self.timetables(code) if t["id"] != tid] + [entry]
        files = {f"s/{code}/t/{tid}/data.json": self.web_doc(code, doc),
                 f"s/{code}/meta.json": compact_json(school_meta(sch, tts))}
        self._set_tt(code, entry)
        files["schools.json"] = self.build_directory(event=("restored", sch, entry))
        progress(40)
        sha = self._upload(files, f"Restore {entry.get('name', tid)} for {sch['name']} from the Google Sheet")
        self._store_doc(code, tid, doc, entry)
        self.record_upload(code, tid, entry.get("name", tid.upper()), "put back (from the backup)", doc)
        self._wait_phones(sha)
        self.autosave()
        self.sheet_backup(code, tid, doc, "restored from the sheet")
        progress(100)
        return {"link": self.school_link(code), "version": doc["version"], "timetable": entry.get("name", tid)}

    # ---- a ready-to-upload / back-up folder ------------------------------------------------
    def export_site(self, dest: Path) -> int:
        dest = Path(dest)
        if self.is_school:
            raise PublishError("Use “Save backup now” on the “Backup & password” tab.")
        files = dict(shell_files())
        n = 0
        for sch in self.schools():
            files.update(school_page_files(sch["code"], sch["name"]))
            tts = self.timetables(sch["code"])
            for t in tts:
                cur = DATA_DIR / "history" / sch["code"] / t["id"] / "current.json"
                if cur.exists():
                    files[f"s/{sch['code']}/t/{t['id']}/data.json"] = self.web_doc(sch["code"], cur.read_bytes())
            files[f"s/{sch['code']}/meta.json"] = compact_json(school_meta(sch, tts))
            n += 1
        try:
            files["schools.json"] = self.build_directory()
        except PublishError:
            files["schools.json"] = compact_json({"updated": now_iso(), "activity": [],
                                                  "schools": [{"code": s["code"], "name": s["name"],
                                                               "registered": s.get("registered", ""),
                                                               "timetables": [t["name"] for t in self.timetables(s["code"])]}
                                                              for s in self.schools()],
                                                  "register": [{"code": s["code"], "name": s["name"],
                                                                "registered": s.get("registered", "")}
                                                               for s in self.schools()]})
        for rel, data in files.items():
            p = dest / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
        return n
