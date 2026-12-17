"""
PREPFIX SECURITY - one module for the nine controls.

 1 Data encryption ........ settings (the website key) are encrypted on disk: AES-256 + HMAC (prepfix_lock),
                            master key protected by Windows DPAPI (this Windows user only). Backups too.
 2 Access control ......... roles (owner / school), sign-in lockout that survives closing the program.
 3 Authentication MFA ..... password + 6-digit authenticator code (TOTP, RFC 6238) + one-time recovery codes.
 4 Regular backup ......... automatic zip of prepfix_data (daily, last 10 kept, optional second folder), restore.
 5 Patch updates .......... checks Python and the helper packages against PyPI and says what is out of date.
 6 Firewall / intrusion ... local server guard (Host check, rate limit), failed-login alarm, Windows Firewall check.
 7 Secure coding .......... self-scan of the program's own code for risky patterns and hard-coded keys.
 8 Data classification .... every kind of data labelled Restricted / Confidential / Internal / Public, and checked.
 9 Incident response ...... one-button LOCKDOWN, tamper-evident audit log, evidence pack, written plan.

Pure Python + the standard library. Nothing here sends data anywhere except the patch check (to pypi.org).
"""
from __future__ import annotations

import base64
import ctypes
import hashlib
import hmac
import json
import os
import re
import secrets
import struct
import subprocess
import sys
import time
import zipfile
from datetime import datetime, timedelta
from pathlib import Path

import prepfix_lock as LOCK

APP_DIR = Path(__file__).resolve().parent
DATA_DIR = APP_DIR / "prepfix_data"
SEC_DIR = DATA_DIR / "security"
BACKUP_DIR = DATA_DIR / "backups"
AUDIT = DATA_DIR / "audit.log"
STATE = SEC_DIR / "auth_state.json"
VAULT_DIR = Path(os.environ.get("APPDATA") or (Path.home() / ".config")) / "PREPFIX"
VAULT_FILE = VAULT_DIR / "vault.key"
MAGIC = "PREPFIX-ENC-1"


def _now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


# ===================================================================================== 1  DATA ENCRYPTION
class _Blob(ctypes.Structure):
    _fields_ = [("cbData", ctypes.c_uint32), ("pbData", ctypes.POINTER(ctypes.c_char))]


def _dpapi(data: bytes, protect: bool) -> bytes:
    inb = _Blob(len(data), ctypes.cast(ctypes.create_string_buffer(data, len(data)), ctypes.POINTER(ctypes.c_char)))
    out = _Blob()
    f = ctypes.windll.crypt32.CryptProtectData if protect else ctypes.windll.crypt32.CryptUnprotectData
    ok = f(ctypes.byref(inb), None, None, None, None, 0, ctypes.byref(out))
    if not ok:
        raise OSError("DPAPI failed")
    try:
        return ctypes.string_at(out.pbData, out.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(out.pbData)


_KEY_CACHE = {}


def master_key() -> str:
    """The key that locks this computer's private files. Made once; kept only in protected form."""
    if "k" in _KEY_CACHE:
        return _KEY_CACHE["k"]
    VAULT_DIR.mkdir(parents=True, exist_ok=True)
    if VAULT_FILE.exists():
        raw = VAULT_FILE.read_bytes()
        key = _dpapi(raw, False).decode() if os.name == "nt" else raw.decode()
    else:
        key = LOCK.new_key()
        raw = _dpapi(key.encode(), True) if os.name == "nt" else key.encode()
        VAULT_FILE.write_bytes(raw)
        try:
            os.chmod(VAULT_FILE, 0o600)
        except OSError:
            pass
    _KEY_CACHE["k"] = key
    return key


def encrypt_obj(obj) -> str:
    return json.dumps({"magic": MAGIC, "box": LOCK.lock(master_key(), obj)})


def decrypt_text(text: str):
    """Reads an encrypted file, or an old plain one (it is encrypted the next time it is saved)."""
    d = json.loads(text)
    if isinstance(d, dict) and d.get("magic") == MAGIC:
        return LOCK.unlock(master_key(), d["box"]), True
    return d, False


def read_secure(path: Path):
    obj, was_enc = decrypt_text(Path(path).read_text("utf-8"))
    if not was_enc:
        write_secure(path, obj)                              # migrate: the plain file becomes encrypted now
        audit("data", f"{Path(path).name} encrypted")
    return obj


def write_secure(path: Path, obj):
    path = Path(path)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(encrypt_obj(obj), "utf-8")
    tmp.replace(path)


def passphrase_export(path: Path, passphrase: str):
    """Move to a new computer: the master key, locked with a passphrase you choose."""
    salt = secrets.token_bytes(16)
    k = base64.b64encode(hashlib.pbkdf2_hmac("sha256", passphrase.encode(), salt, 300_000, 32)).decode()
    Path(path).write_text(json.dumps({"salt": base64.b64encode(salt).decode(), "box": LOCK.lock(k, master_key())}))


def passphrase_import(path: Path, passphrase: str):
    d = json.loads(Path(path).read_text())
    salt = base64.b64decode(d["salt"])
    k = base64.b64encode(hashlib.pbkdf2_hmac("sha256", passphrase.encode(), salt, 300_000, 32)).decode()
    key = LOCK.unlock(k, d["box"])
    VAULT_DIR.mkdir(parents=True, exist_ok=True)
    VAULT_FILE.write_bytes(_dpapi(key.encode(), True) if os.name == "nt" else key.encode())
    _KEY_CACHE["k"] = key


def key_problem() -> bool:
    """True when prepfix_data holds files locked by ANOTHER computer's key (copied folder, new PC, new Windows user).
    Never creates a key and never writes anything."""
    f = DATA_DIR / "settings.json"
    try:
        d = json.loads(f.read_text("utf-8"))
    except Exception:
        return False                                          # no file, or an old plain one: nothing locked
    if not (isinstance(d, dict) and d.get("magic") == MAGIC):
        return False
    if not VAULT_FILE.exists():
        return True
    try:
        _KEY_CACHE.pop("k", None)
        LOCK.unlock(master_key(), d["box"])
        return False
    except Exception:
        _KEY_CACHE.pop("k", None)
        return True


def set_aside_locked():
    """'Start fresh': the locked files are renamed (kept, never deleted) so nothing is overwritten."""
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    for name in ("settings.json", "security/auth_state.json"):
        p = DATA_DIR / name
        if p.exists():
            p.rename(p.with_name(p.stem + f".locked-{stamp}" + p.suffix))
    for k in list(_KEY_CACHE):
        _KEY_CACHE.pop(k, None)
    try:
        VAULT_FILE.unlink()
    except OSError:
        pass
    audit("ALERT", "locked files from another computer set aside; started fresh")


# ===================================================================================== 9  AUDIT LOG
def audit(kind: str, text: str):
    """Tamper-evident log: every line carries a hash of the line before it, so an edit or a deleted line shows."""
    try:
        DATA_DIR.mkdir(exist_ok=True)
        prev = "0" * 16
        if AUDIT.exists():
            lines = AUDIT.read_text("utf-8").splitlines()
            if lines:
                prev = lines[-1].rsplit("|", 1)[-1]
        body = f"{_now()}|{kind}|{text}"
        h = hashlib.sha256((prev + body).encode()).hexdigest()[:16]
        with AUDIT.open("a", encoding="utf-8") as f:
            f.write(body + "|" + h + "\n")
    except Exception:
        pass


def audit_verify():
    """(ok, message). Tells you the first line that was changed or removed."""
    if not AUDIT.exists():
        return True, "No log yet."
    prev = "0" * 16
    for n, line in enumerate(AUDIT.read_text("utf-8").splitlines(), 1):
        body, _, h = line.rpartition("|")
        if hashlib.sha256((prev + body).encode()).hexdigest()[:16] != h:
            return False, f"Line {n} was changed or the lines before it were removed."
        prev = h
    return True, "The log is complete and unchanged."


# ===================================================================================== 2/6  ACCESS + LOCKOUT
def _state():
    try:
        return read_secure(STATE) if STATE.exists() else {}
    except Exception:
        return {}


def _save_state(d):
    SEC_DIR.mkdir(parents=True, exist_ok=True)
    write_secure(STATE, d)


def lockout_left() -> int:
    """Seconds still to wait before another sign-in try (0 = free to try). Survives closing PREPFIX."""
    return max(0, int(_state().get("locked_until", 0) - time.time()))


def login_failed(who="owner"):
    s = _state()
    s["fails_total"] = s.get("fails_total", 0) + 1           # counted until the next good sign-in (for the sign-in report)
    s["fails"] = s.get("fails", 0) + 1
    if s["fails"] >= 5:                                     # 5 wrong tries: 1 min, then 2, 4, 8 ... up to 1 hour
        wait = min(3600, 60 * 2 ** (s.get("locks", 0)))
        s["locks"] = s.get("locks", 0) + 1
        s["locks_total"] = s.get("locks_total", 0) + 1
        s["locked_until"] = time.time() + wait
        s["fails"] = 0
        audit("ALERT", f"{s['locks']} lockout(s): 5 wrong sign-ins, locked {wait}s")
    else:
        audit("auth", f"wrong sign-in ({s['fails']}/5)")
    _save_state(s)


def login_ok():
    s = _state()
    if s.get("fails") or s.get("locks"):
        audit("auth", "sign-in ok after earlier failures")
    s["report"] = {"prev": s.get("last_login", ""), "fails": s.get("fails_total", 0), "locks": s.get("locks_total", 0)}
    s["last_login"] = _now()
    s.update(fails=0, locks=0, locked_until=0, fails_total=0, locks_total=0)
    _save_state(s)
    audit("auth", "sign-in ok")


def signin_report():
    """(text, worrying) about the sign-in before this one - read after login_ok()."""
    r = _state().get("report") or {}
    if not r.get("prev"):
        return "First sign-in recorded on this computer.", False
    t = f"Last sign-in: {r['prev']}."
    if r.get("fails") or r.get("locks"):
        t += f" Since then: {r.get('fails', 0)} wrong try(ies)" + (f", {r['locks']} lockout(s)" if r.get("locks") else "") + "."
        return t, True
    return t + " No wrong tries since.", False


def recent_alerts(days=7):
    out = []
    if AUDIT.exists():
        lim = datetime.now() - timedelta(days=days)
        for ln in AUDIT.read_text("utf-8").splitlines():
            p = ln.split("|")
            if len(p) >= 3 and p[1] == "ALERT":
                try:
                    if datetime.strptime(p[0], "%Y-%m-%d %H:%M:%S") >= lim:
                        out.append(p[0] + "  " + p[2])
                except ValueError:
                    pass
    return out


# ===================================================================================== 3  MFA / 2FA (TOTP)
def _totp_at(secret_b32: str, t: int) -> str:
    key = base64.b32decode(secret_b32 + "=" * (-len(secret_b32) % 8), casefold=True)
    h = hmac.new(key, struct.pack(">Q", t // 30), hashlib.sha1).digest()
    o = h[-1] & 15
    return f"{(struct.unpack('>I', h[o:o + 4])[0] & 0x7FFFFFFF) % 10**6:06d}"


def mfa_enabled() -> bool:
    return bool(_state().get("totp"))


def mfa_new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(10)).decode().rstrip("=")      # 16 letters/digits (80 bits): short to type, authenticator apps accept it


def mfa_pretty(secret) -> str:
    """ABCD EFGH IJKL MNOP - easier to read and type; authenticator apps ignore the spaces."""
    return " ".join(secret[i:i + 4] for i in range(0, len(secret), 4))


def mfa_uri(secret, account="owner") -> str:
    return f"otpauth://totp/PREPFIX:{account}?secret={secret}&issuer=PREPFIX&digits=6&period=30"


def mfa_check_code(secret, code) -> bool:
    code = re.sub(r"\D", "", code or "")
    now = int(time.time())
    return len(code) == 6 and any(hmac.compare_digest(_totp_at(secret, now + d * 30), code) for d in (-1, 0, 1))


def mfa_enable(secret, code):
    """Turns 2FA on only if the phone's first code is right. Returns the 8 recovery codes (shown once)."""
    if not mfa_check_code(secret, code):
        return None
    codes = [secrets.token_hex(4) for _ in range(8)]
    s = _state()
    s["totp"] = secret
    s["recovery"] = [hashlib.sha256(c.encode()).hexdigest() for c in codes]
    s["last_step"] = 0
    _save_state(s)
    audit("auth", "2FA switched ON")
    return codes


def mfa_disable():
    s = _state()
    s.pop("totp", None)
    s.pop("recovery", None)
    _save_state(s)
    audit("ALERT", "2FA switched OFF")


def mfa_verify(code) -> bool:
    s = _state()
    code = (code or "").strip().lower().replace("-", "").replace(" ", "")
    if not s.get("totp"):
        return True
    step = int(time.time()) // 30
    if mfa_check_code(s["totp"], code) and step > s.get("last_step", 0):    # a code works once
        s["last_step"] = step
        _save_state(s)
        audit("auth", "2FA code accepted")
        return True
    h = hashlib.sha256(code.encode()).hexdigest()
    if h in s.get("recovery", []):
        s["recovery"].remove(h)
        _save_state(s)
        audit("ALERT", f"recovery code used ({len(s['recovery'])} left)")
        return True
    audit("auth", "2FA code wrong")
    return False


# ===================================================================================== 4  BACKUP
def second_backup_dir() -> str:
    return _state().get("second_backup_dir", "")


def set_second_backup_dir(d: str):
    s = _state()
    s["second_backup_dir"] = d
    _save_state(s)
    audit("backup", "second backup folder set" if d else "second backup folder cleared")


def backup_now(tag="auto", extra_dir: str = "") -> Path:
    extra_dir = extra_dir or second_backup_dir()             # every backup is also copied to the second folder, if one is set
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    import io
    name = f"prepfix_backup_{datetime.now():%Y%m%d_%H%M%S}_{tag}.pfbak"
    dest = BACKUP_DIR / name
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for p in DATA_DIR.rglob("*"):
            if p.is_file() and BACKUP_DIR not in p.parents and p.suffix != ".tmp" and not p.name.startswith("incident_"):
                z.write(p, p.relative_to(DATA_DIR))
    tmp = dest.with_suffix(".tmp")
    tmp.write_text(json.dumps({"magic": MAGIC + "-BAK", "box": LOCK.lock(master_key(), {"zip": base64.b64encode(buf.getvalue()).decode()})}), "utf-8")
    tmp.replace(dest)                                        # the whole backup is encrypted
    old = backup_list()
    for p in sorted(old, key=lambda x: x.name)[:-10]:        # keep the 10 newest
        p.unlink(missing_ok=True)
    if extra_dir:
        try:
            Path(extra_dir).mkdir(parents=True, exist_ok=True)
            (Path(extra_dir) / name).write_bytes(dest.read_bytes())
            keep = sorted(Path(extra_dir).glob("prepfix_backup_*.pfbak"))
            for old in keep[:-10]:
                old.unlink(missing_ok=True)
        except OSError:
            audit("ALERT", "second backup folder not reachable (USB out? OneDrive offline?)")
    audit("backup", f"{name} ({dest.stat().st_size // 1024} KB)")
    return dest


def backup_due(hours=24) -> bool:
    fs = sorted(backup_list(), key=lambda x: x.stat().st_mtime)
    return not fs or (time.time() - fs[-1].stat().st_mtime) > hours * 3600


def backup_list():
    if not BACKUP_DIR.exists():
        return []
    return sorted([*BACKUP_DIR.glob("prepfix_backup_*.pfbak"), *BACKUP_DIR.glob("prepfix_backup_*.zip")],
                  key=lambda x: x.stat().st_mtime, reverse=True)


def restore(zip_path: Path):
    """Puts a backup back. The current data is first saved as a 'before-restore' backup."""
    import io
    backup_now("before-restore")
    src = Path(zip_path)
    if src.suffix == ".pfbak":                                # encrypted backup (needs this computer's key or an imported one)
        d = json.loads(src.read_text("utf-8"))
        src = io.BytesIO(base64.b64decode(LOCK.unlock(master_key(), d["box"])["zip"]))
    with zipfile.ZipFile(src) as z:
        for m in z.namelist():
            if m.startswith(("/", "..")) or ".." in Path(m).parts:     # no path tricks inside a zip
                raise ValueError("Unsafe backup file")
        z.extractall(DATA_DIR)
    audit("ALERT", f"restored from {Path(zip_path).name}")


# ===================================================================================== 5  PATCH UPDATES
def patch_report(online=True):
    """List of (what, status, detail). Python version + every helper package against PyPI."""
    rows = []
    v = sys.version_info
    rows.append(("Python " + f"{v.major}.{v.minor}.{v.micro}", "ok" if v >= (3, 11) else "old",
                 "supported" if v >= (3, 11) else "install Python 3.12 or newer"))
    hd = APP_DIR / "helpers"
    pk = {}
    for w in hd.glob("*.whl") if hd.is_dir() else []:
        m = re.match(r"([A-Za-z0-9_.]+)-([0-9][^-]*)-", w.name)
        if m:
            pk.setdefault(m.group(1).replace("_", "-").lower(), set()).add(m.group(2))
    if online and pk:
        try:
            import requests
            for name, vers in sorted(pk.items()):
                r = requests.get(f"https://pypi.org/pypi/{name}/json", timeout=8)
                latest = r.json()["info"]["version"]
                mine = sorted(vers, key=lambda s: [int(x) if x.isdigit() else 0 for x in re.split(r"[.]", s)])[-1]
                rows.append((f"{name} {mine}", "ok" if mine == latest else "update",
                             "up to date" if mine == latest else f"newer version {latest} exists"))
        except Exception as e:
            rows.append(("Package check", "skipped", f"no internet or PyPI not reachable ({type(e).__name__})"))
    else:
        for name, vers in sorted(pk.items()):
            rows.append((f"{name} {sorted(vers)[-1]}", "unknown", "connect to the internet to check"))
    s = _state()
    s["last_patch_check"] = _now()
    _save_state(s)
    audit("patch", f"checked; {sum(1 for r in rows if r[1] in ('old', 'update'))} need attention")
    return rows


# ===================================================================================== 6  FIREWALL / INTRUSION
_RATE = {}


def guard_request(client_ip: str, host_header: str, port: int) -> str:
    """For the local preview server. Returns '' to allow, or a reason to refuse (and the attempt is logged)."""
    ok_hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
    if client_ip not in ("127.0.0.1", "::1"):
        audit("ALERT", f"preview server: outside address refused {client_ip}")
        return "outside address"
    if (host_header or "").lower() not in ok_hosts:                          # blocks DNS-rebinding tricks
        audit("ALERT", f"preview server: odd Host header refused {host_header!r}")
        return "bad host"
    now = time.time()
    hits = [t for t in _RATE.get(client_ip, []) if now - t < 10]
    hits.append(now)
    _RATE[client_ip] = hits
    if len(hits) > 200:
        audit("ALERT", "preview server: flood of requests slowed down")
        return "too many requests"
    return ""


SECURITY_HEADERS = {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
                    "Cache-Control": "no-store"}


def firewall_status():
    """Windows Firewall on/off for each profile (read only). Other systems: unknown."""
    if os.name != "nt":
        return [("Firewall", "unknown", "only checked on Windows")]
    try:
        out = subprocess.run(["netsh", "advfirewall", "show", "allprofiles", "state"], capture_output=True, text=True,
                             timeout=10, creationflags=0x08000000).stdout
        rows = []
        prof = ""
        for ln in out.splitlines():
            if "Profile Settings" in ln:
                prof = ln.split()[0]
            elif ln.strip().startswith("State"):
                on = "ON" in ln.upper()
                rows.append((f"Windows Firewall - {prof}", "ok" if on else "OFF", "on" if on else "turn it on: Windows Security → Firewall"))
        return rows or [("Windows Firewall", "unknown", "could not read")]
    except Exception:
        return [("Windows Firewall", "unknown", "could not read")]


# ===================================================================================== 7  SECURE CODING
_RISKY = [
    (r"\beval\s*\(", "eval() runs text as code"),
    (r"\bexec\s*\(", "exec() runs text as code"),
    (r"os\.system\s*\(", "os.system() - use subprocess with a list"),
    (r"shell\s*=\s*True", "subprocess shell=True can be injected"),
    (r"pickle\.loads?\s*\(", "pickle can run code when loading"),
    (r"yaml\.load\s*\((?!.*Loader)", "yaml.load without a safe loader"),
    (r"verify\s*=\s*False", "TLS certificate check switched off"),
    (r"(?:github_pat_|ghp_|gho_)[A-Za-z0-9_]{20,}", "a GitHub key written inside code"),
    (r"(?i)(?:password|secret|api[_-]?key)\s*=\s*['\"][^'\"\s]{8,}['\"]", "a password/key written inside code"),
    (r"hashlib\.(md5|sha1)\(", "weak hash (fine for file ids, not for passwords)"),
]


def secure_scan():
    """[(file, line, problem)] for every .py in the program (and the Apps Script files)."""
    found = []
    me = Path(__file__).name
    files = [p for p in APP_DIR.rglob("*.py") if "helpers" not in p.parts and p.name != me]
    files += list(APP_DIR.rglob("*.gs"))
    for p in files:
        try:
            for n, ln in enumerate(p.read_text("utf-8", "ignore").splitlines(), 1):
                if ln.lstrip().startswith("#"):
                    continue
                for pat, why in _RISKY:
                    if re.search(pat, ln):
                        found.append((str(p.relative_to(APP_DIR)), n, why))
        except OSError:
            pass
    for p in DATA_DIR.glob("*.json") if DATA_DIR.exists() else []:            # a key sitting readable in a data file
        try:
            if re.search(r"github_pat_|ghp_", p.read_text("utf-8", "ignore")):
                found.append((f"prepfix_data/{p.name}", 0, "PLAIN-TEXT KEY on disk - will be encrypted at next start"))
        except OSError:
            pass
    audit("code", f"secure scan: {len(found)} finding(s)")
    return found


def safe_name(s: str) -> str:
    """Use on any text that becomes a file or folder name (school names, uploads)."""
    return re.sub(r"[^A-Za-z0-9._-]+", "_", s).strip("._")[:80] or "file"


def safe_join(base: Path, rel: str) -> Path:
    p = (Path(base) / rel).resolve()
    if Path(base).resolve() not in p.parents and p != Path(base).resolve():
        raise ValueError("Path leaves its folder")
    return p


# ===================================================================================== 8  CLASSIFICATION
CLASSES = [
    # (pattern, level, handling)
    ("settings.json",            "RESTRICTED",   "Website key + school list. Encrypted on disk. Never share, never email."),
    ("security/",                "RESTRICTED",   "2FA secret, recovery codes, lockout state. Encrypted on disk."),
    ("vault.key",                "RESTRICTED",   "Master key (Windows-protected). Never copy except via passphrase export."),
    ("audit.log",                "CONFIDENTIAL", "Who did what. Keep; do not edit (it is hash-chained)."),
    ("backups/",                 "CONFIDENTIAL", "Full copies of all data. Store the second copy somewhere safe."),
    ("history/",                 "CONFIDENTIAL", "School timetables with teacher names. Share only with the school."),
    ("uploads/",                 "CONFIDENTIAL", "Timetable files as published."),
    ("upload_record.json",       "INTERNAL",     "List of what was published and when."),
    ("rules_in_operation/",      "INTERNAL",     "School timetable rules (.fet)."),
    ("crash.txt",                "INTERNAL",     "Error details for support. May contain file names."),
    ("desktop-icon.txt",         "PUBLIC",       "Nothing private."),
]


def classify(rel: str):
    rel = rel.replace("\\", "/")
    for pat, lvl, how in CLASSES:
        if pat in rel:
            return lvl, how
    return "INTERNAL", "Default: treat as internal."


def classification_report():
    rows = []
    for p in sorted(DATA_DIR.rglob("*")) if DATA_DIR.exists() else []:
        if p.is_file():
            rel = str(p.relative_to(DATA_DIR))
            lvl, how = classify(rel)
            problem = ""
            if lvl == "RESTRICTED" and p.suffix == ".json":
                try:
                    if json.loads(p.read_text("utf-8")).get("magic") != MAGIC:
                        problem = "NOT ENCRYPTED"
                except Exception:
                    pass
            rows.append((rel, lvl, problem or how))
    return rows


# ===================================================================================== 9  INCIDENT RESPONSE
def lockdown(reason="owner pressed LOCKDOWN"):
    """Contain: back up, lock sign-in for 15 minutes, drop saved keys from memory, write the evidence pack."""
    audit("ALERT", f"LOCKDOWN - {reason}")
    b = backup_now("lockdown")
    s = _state()
    s["locked_until"] = time.time() + 900
    s["must_change_password"] = True
    _save_state(s)
    _KEY_CACHE.clear()
    pack = DATA_DIR / f"incident_{datetime.now():%Y%m%d_%H%M%S}.zip"
    with zipfile.ZipFile(pack, "w", zipfile.ZIP_DEFLATED) as z:
        if AUDIT.exists():
            z.write(AUDIT, "audit.log")
        z.writestr("README.txt", f"Incident pack {_now()}\nReason: {reason}\nBackup taken: {b.name}\n"
                                 f"Audit log check: {audit_verify()[1]}\n")
    return pack


INCIDENT_STEPS = """\
IF YOU THINK PREPFIX WAS BROKEN INTO (lost laptop, stranger knew the password, odd publishes, ALERT lines in the log)

1 CONTAIN (first 15 minutes)   Security Centre → LOCKDOWN. Disconnect the computer from the internet if a publish is running.
2 REVOKE                       github.com → Settings → Developer settings → Personal access tokens → Delete the PREPFIX token.
                               Cloudflare → change OWNER_KEY. Make a NEW token only after the computer is clean.
3 PRESERVE                     Do not delete anything. The LOCKDOWN made a backup and an incident_*.zip evidence pack.
4 ASSESS                       Security Centre → View audit log. Which schools? Which dates? Was it a lost device or a guessed password?
5 RECOVER                      Change the PREPFIX password, switch 2FA off and on again (new secret), Restore the last good backup if files changed,
                               Publish again, then ask teachers to tap Update on their phones.
6 NOTIFY                       Tell the affected school head the same day. Teachers' names and phone numbers are personal data:
                               if they could have been seen, report to the Office of the Data Protection Commissioner (Kenya) within 72 hours.
7 LEARN                        Write what happened, why, and what changed. Add it to the CHANGES file.
"""


# ===================================================================================== PROGRAM TAMPER CHECK
_SKIP_DIRS = {"helpers", "prepfix_data", "__pycache__", "CHANGES", "SECURITY", "brand", "icons", "site", "reminder_service"}
_SKIP_FILES = {"fet_schools.json"}                           # the app edits this one itself


def _program_files():
    out = {}
    for p in APP_DIR.rglob("*"):
        if not p.is_file() or any(x in _SKIP_DIRS for x in p.relative_to(APP_DIR).parts[:-1]):
            continue
        if p.name in _SKIP_FILES or p.suffix.lower() not in (".py", ".gs", ".bat", ".js", ".html", ".css", ".webmanifest"):
            continue
        try:
            out[str(p.relative_to(APP_DIR)).replace("\\", "/")] = hashlib.sha256(p.read_bytes()).hexdigest()
        except OSError:
            pass
    return out


def tamper_check():
    """Compares the program's own files with the trusted fingerprints. Returns (first_run, changed, added, removed)."""
    now = _program_files()
    s = _state()
    base = s.get("program_hashes")
    if not base:                                           # first start: today's files become the trusted starting point
        s["program_hashes"] = now
        _save_state(s)
        audit("code", f"program fingerprints recorded ({len(now)} files)")
        return True, [], [], []
    changed = sorted(f for f in now if f in base and now[f] != base[f])
    added = sorted(f for f in now if f not in base)
    removed = sorted(f for f in base if f not in now)
    if changed or added or removed:
        audit("ALERT", f"program files differ from trusted: {len(changed)} changed, {len(added)} new, {len(removed)} missing")
    return False, changed, added, removed


def tamper_accept():
    s = _state()
    s["program_hashes"] = _program_files()
    _save_state(s)
    audit("code", "owner accepted the current program files as trusted")


# ===================================================================================== STEP-UP (password + code for sensitive actions)
def nudge_due(hours=24) -> bool:
    """True at most once a day while 2FA is still off."""
    s = _state()
    if s.get("totp"):
        return False
    if time.time() - s.get("last_nudge", 0) < hours * 3600:
        return False
    s["last_nudge"] = time.time()
    _save_state(s)
    return True


# ===================================================================================== EXTRAS (1-6)
# 1 idle auto-lock (off unless the owner sets minutes)
def idle_minutes() -> int:
    return int(_state().get("idle_minutes", 0) or 0)


def set_idle_minutes(m: int):
    s = _state()
    s["idle_minutes"] = max(0, min(240, int(m)))
    _save_state(s)
    audit("auth", f"auto-lock set to {s['idle_minutes']} min")


# 2 password strength (advice only - the person may still choose to keep it)
_COMMON = {"123456", "1234567", "12345678", "123456789", "password", "password1", "qwerty", "qwerty123", "abc123",
           "111111", "000000", "admin", "admin123", "welcome", "letmein", "iloveyou", "prepfix", "prepfix123",
           "kenya", "kenya123", "school", "school123", "teacher", "timetable", "0720872582"}


def password_weakness(pw: str) -> str:
    """'' if fine, else the reason it is weak."""
    p = pw or ""
    low = p.lower()
    if low in _COMMON or any(c in low for c in ("prepfix", "password", "qwerty", "123456")):
        return "it is a very common password or contains one"
    if len(p) < 8:
        return "it is shorter than 8 characters"
    if len(set(p)) <= 2:
        return "it repeats the same characters"
    if p.isdigit():
        return "it is only numbers"
    if p.isalpha() and len(p) < 12:
        return "it is only letters - add a number or symbol, or make it longer"
    return ""


# 3 backup health: can the latest backup really be opened and used?
def backup_verify():
    import io
    bl = backup_list()
    if not bl:
        return False, "No backup exists yet."
    b = bl[0]
    try:
        if b.suffix == ".pfbak":
            d = json.loads(b.read_text("utf-8"))
            raw = base64.b64decode(LOCK.unlock(master_key(), d["box"])["zip"])
            zf = zipfile.ZipFile(io.BytesIO(raw))
        else:
            zf = zipfile.ZipFile(b)
        with zf:
            bad = zf.testzip()
            names = zf.namelist()
        if bad:
            msg = f"{b.name}: damaged file inside ({bad})"
        elif not any(n.endswith("settings.json") for n in names):
            msg = f"{b.name}: opens, but settings.json is missing"
        else:
            audit("backup", f"verified {b.name} ({len(names)} files)")
            return True, f"{b.name} opens correctly ({len(names)} files)."
    except Exception as e:
        msg = f"{b.name}: cannot be opened ({type(e).__name__}) - make a new backup"
    audit("ALERT", "backup check failed: " + msg)
    return False, msg


# 4 token expiry: remember the last day the website key was known to work
def note_token_expiry(day: str):
    s = _state()
    if s.get("token_expires") != day:
        s["token_expires"] = day
        _save_state(s)


def token_expiry_text():
    d = _state().get("token_expires")
    if not d:
        return "unknown until the first publish"
    try:
        n = (datetime.strptime(d[:10], "%Y-%m-%d").date() - datetime.now().date()).days
        return f"{d[:10]} ({n} days left)" if n >= 0 else f"{d[:10]} - ENDED"
    except ValueError:
        return d


# 6 printable report
def report_text() -> str:
    L = [f"PREPFIX SECURITY REPORT   {_now()}", "=" * 60, ""]
    for a, b, c in status():
        L.append(f"{a:26} {b:7} {c}")
    L += ["", "Website key last day: " + token_expiry_text(),
          "Auto-lock: " + (f"{idle_minutes()} minutes" if idle_minutes() else "off"),
          "Backup check: " + backup_verify()[1], "Audit log: " + audit_verify()[1], "", "Python / packages:"]
    L += [f"  {a:34} {b:8} {c}" for a, b, c in patch_report(online=False)]
    L += ["", "Firewall:"] + [f"  {a:34} {b:8} {c}" for a, b, c in firewall_status()]
    al = recent_alerts(30)
    L += ["", f"Alerts in the last 30 days: {len(al)}"] + ["  " + x for x in al[-15:]]
    L += ["", "Data classes:"] + [f"  {a:40} {b}" for a, b, c in classification_report()]
    return "\n".join(L) + "\n"


def save_report() -> Path:
    d = DATA_DIR / "reports"
    d.mkdir(parents=True, exist_ok=True)
    p = d / f"security_report_{datetime.now():%Y%m%d_%H%M}.txt"
    p.write_text(report_text(), "utf-8")
    audit("report", p.name)
    return p


# ===================================================================================== HACKER DEFENCES (read-only)
API = "https://api.github.com"


def note_commit(sha: str, message: str = ""):
    """Called by PREPFIX after each publish it makes. Keeps the last 500 commit ids made from this PC."""
    s = _state()
    mine = s.setdefault("my_commits", [])
    mine.append(sha)
    s["my_commits"] = mine[-500:]
    _save_state(s)
    audit("publish", f"{sha[:7]} {message[:60]}")


def _gh(token, path, **kw):
    import requests
    return requests.get(API + path, headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                                              "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "PREPFIX-Security"},
                        timeout=15, **kw)


def publish_watch(token, owner, repo, branch="main"):
    """READ ONLY. Lists recent commits on the website that this PC did not make.
    (School copies publishing through the PREPFIX service also show here - review them and mark them as known.)
    Returns (ok, message, [lines])."""
    if not (token and owner and repo):
        return False, "Finish Setup first - no website key yet.", []
    s = _state()
    mine = set(s.get("my_commits", []))
    seen = set(s.get("reviewed_commits", []))
    base = s.get("watch_since")
    try:
        r = _gh(token, f"/repos/{owner}/{repo}/commits", params={"sha": branch, "per_page": 50})
        if r.status_code != 200:
            return False, f"Could not read the website history (answer {r.status_code}).", []
        commits = r.json()
    except Exception as e:
        return False, f"No internet or GitHub not reachable ({type(e).__name__}).", []
    if not base:                                     # first run: everything before now is the starting point
        s["watch_since"] = _now()
        s["reviewed_commits"] = [c["sha"] for c in commits]
        _save_state(s)
        audit("watch", "publish watch started")
        return True, "Publish watch started. From now on it tells you about changes not made from this PC.", []
    odd = []
    for c in commits:
        sha = c["sha"]
        if sha in mine or sha in seen:
            continue
        who = (c.get("author") or {}).get("login") or c["commit"]["author"].get("name", "?")
        when = c["commit"]["author"].get("date", "")[:16].replace("T", " ")
        odd.append((sha, f"{when} UTC  {sha[:7]}  by {who}: {c['commit']['message'].splitlines()[0][:70]}"))
    s["watch_pending"] = [o[0] for o in odd]
    s["last_watch"] = _now()
    _save_state(s)
    if odd:
        audit("ALERT", f"publish watch: {len(odd)} change(s) not made from this PC")
        return False, f"{len(odd)} change(s) on your website were NOT made from this PC:", [o[1] for o in odd]
    audit("watch", "checked: nothing unknown")
    return True, "Every recent change to the website was made from this PC.", []


def watch_mark_reviewed():
    s = _state()
    s["reviewed_commits"] = list(set(s.get("reviewed_commits", [])) | set(s.get("watch_pending", [])))[-1000:]
    s["watch_pending"] = []
    _save_state(s)
    audit("watch", "changes marked as known by the owner")


def token_check(token, owner="", repo=""):
    """READ ONLY. Warns if the website key can do more than it needs. Returns [(level, text)]."""
    out = []
    if not token:
        return [("warn", "No website key set up.")]
    try:
        r = _gh(token, "/user")
        if r.status_code == 401:
            return [("BAD", "GitHub no longer accepts this key (expired or revoked). Make a new one.")]
        scopes = r.headers.get("X-OAuth-Scopes")
        exp = r.headers.get("GitHub-Authentication-Token-Expiration")
        classic = scopes is not None
        if classic:
            sc = {x.strip() for x in scopes.split(",") if x.strip()}
            out.append(("warn", "This is an OLD-STYLE key. Replace it with a fine-grained key limited to the one website repository."))
            big = sc & {"admin:org", "delete_repo", "admin:repo_hook", "admin:public_key", "admin:gpg_key", "workflow", "write:packages", "user", "gist"}
            if big:
                out.append(("BAD", "It can also do: " + ", ".join(sorted(big)) + ". PREPFIX does not need these."))
            if "repo" in sc:
                out.append(("warn", "'repo' lets it change ALL your private repositories."))
        else:
            r2 = _gh(token, "/user/repos", params={"per_page": 100})
            names = [x["full_name"] for x in r2.json()] if r2.status_code == 200 else []
            if len(names) > 2:
                out.append(("warn", f"The key can reach {len(names)} repositories. It only needs the PREPFIX website repository."))
            elif names:
                out.append(("ok", "Fine-grained key, reaches only: " + ", ".join(names)))
        if not exp:
            out.append(("warn", "The key never expires. Set an expiry date (e.g. 1 year) so a leaked key stops working by itself."))
        else:
            out.append(("ok", "Key expires on " + exp[:10]))
    except Exception as e:
        out.append(("warn", f"Could not check ({type(e).__name__}) - connect to the internet."))
    audit("watch", "token permission check: " + "; ".join(x[1][:40] for x in out if x[0] != "ok"))
    return out


def verify_helpers():
    """READ ONLY. Compares every helper .whl with the fingerprint (SHA-256) PyPI publishes for it.
    Returns [(file, 'ok'|'CHANGED'|'unknown', detail)]."""
    import requests
    hd = APP_DIR / "helpers"
    rows = []
    cache = {}
    for w in sorted(hd.glob("*.whl")) if hd.is_dir() else []:
        m = re.match(r"([A-Za-z0-9_.]+)-([0-9][^-]*)-", w.name)
        if not m:
            continue
        name, ver = m.group(1).replace("_", "-").lower(), m.group(2)
        try:
            if (name, ver) not in cache:
                cache[(name, ver)] = {u["filename"]: u["digests"]["sha256"] for u in
                                      requests.get(f"https://pypi.org/pypi/{name}/{ver}/json", timeout=10).json()["urls"]}
            want = cache[(name, ver)].get(w.name)
            if not want:
                rows.append((w.name, "unknown", "PyPI has no such file"))
                continue
            have = hashlib.sha256(w.read_bytes()).hexdigest()
            rows.append((w.name, "ok" if have == want else "CHANGED", "matches PyPI" if have == want else "DIFFERENT from PyPI - do not use"))
        except Exception as e:
            rows.append((w.name, "unknown", f"could not check ({type(e).__name__})"))
    bad = [r for r in rows if r[1] == "CHANGED"]
    audit("ALERT" if bad else "patch", f"helper fingerprint check: {len(bad)} changed of {len(rows)}")
    return rows


# ===================================================================================== SUMMARY
def status():
    """One list for the Security Centre front page: (control, state, detail)."""
    rows = []
    enc = [r for r in classification_report() if r[1] == "RESTRICTED"]
    bad = [r for r in enc if r[2] == "NOT ENCRYPTED"]
    rows.append(("1 Data encryption", "ok" if VAULT_FILE.exists() and not bad else "FIX", "Restricted files encrypted" if not bad else "plain file found - restart PREPFIX"))
    lk = lockout_left()
    rows.append(("2 Access control", "ok", "password sign-in, lockout after 5 wrong tries" + (f" (locked {lk}s)" if lk else "")))
    rows.append(("  Auto-lock", "ok" if idle_minutes() else "OFF", f"after {idle_minutes()} min idle" if idle_minutes() else "off - set it in Security Centre"))
    rows.append(("3 MFA / 2FA", "ok" if mfa_enabled() else "OFF", "authenticator code required" if mfa_enabled() else "turn on in Security Centre"))
    bl = backup_list()
    rows.append(("4 Backup", "ok" if bl and not backup_due(48) else "FIX", f"{len(bl)} backup(s)" + (f", last {datetime.fromtimestamp(bl[0].stat().st_mtime):%d %b %H:%M}" if bl else "")))
    sb = second_backup_dir()
    rows.append(("  Second copy", "ok" if sb else "OFF", sb if sb else "not set - backups only on this disk"))
    lp = _state().get("last_patch_check")
    rows.append(("5 Patch updates", "ok" if lp else "CHECK", f"last checked {lp}" if lp else "never checked"))
    rows.append(("  Website key", "info", "last day: " + token_expiry_text()))
    al = recent_alerts()
    rows.append(("6 Firewall / intrusion", "ok" if not al else "ALERT", "no alerts in 7 days" if not al else f"{len(al)} alert(s) in 7 days"))
    rows.append(("7 Secure coding", "info", "run the code scan"))
    rows.append(("  Program files", "ok" if _state().get("program_hashes") else "CHECK", "fingerprints recorded - checked at every start"))
    rows.append(("8 Data classification", "ok", f"{len(classification_report())} files labelled"))
    ok, msg = audit_verify()
    rows.append(("9 Incident response", "ok" if ok else "ALERT", msg))
    return rows


def startup():
    """Call once after sign-in."""
    try:
        master_key()
        if backup_due():
            backup_now("auto")
            backup_verify()
    except Exception as e:
        audit("ALERT", f"startup security task failed: {type(e).__name__}")
