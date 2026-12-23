"""PREPFIX school copy: NO Security Centre here. This stand-in keeps the program running exactly as before v116
(plain settings, no 2-step, no lock). The real security belongs to Cyrus Ireri's own copy only."""
import json
from pathlib import Path

ENABLED = False
SECURITY_HEADERS = {}


def read_secure(path):
    return json.loads(Path(path).read_text("utf-8"))


def write_secure(path, obj):
    path = Path(path)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, indent=2, ensure_ascii=False), "utf-8")
    tmp.replace(path)


def guard_request(*a, **k):
    return ""


def note_commit(*a, **k): pass
def audit(*a, **k): pass
def startup(*a, **k): pass
def login_ok(*a, **k): pass
def login_failed(*a, **k): pass
def tamper_accept(*a, **k): pass
def note_token_expiry(*a, **k): pass
def backup_now(*a, **k): return None
def lockout_left(*a, **k): return 0
def idle_minutes(*a, **k): return 0
def mfa_enabled(*a, **k): return False
def mfa_verify(*a, **k): return False
def nudge_due(*a, **k): return False
def password_weakness(*a, **k): return ""
def signin_report(*a, **k): return "", False
def tamper_check(*a, **k): return True, [], [], []
def key_problem(*a, **k): return False
