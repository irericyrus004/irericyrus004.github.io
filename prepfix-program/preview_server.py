"""
LOCAL PREVIEW - the teachers' app, on this computer only (http://127.0.0.1:<port>/), before anything is published.

The pages are built in memory exactly as Publish would build them (same app, same timetable file), so what you see
is what teachers will get. Nothing is uploaded. The server stops when PREPFIX is closed.

    srv = PreviewServer()
    url = srv.show(code, school_name, data, title="TERM 1 2027", marks={...})   # returns the address
    open_full_screen(url)

`marks` (optional) = {"moved": [(kind, name, day, period), ...], "bad": [(kind, name, day, period, "Rule 3 · why"), ...]}
- lessons shown with a "moved" marker / with the rule they still break (preview only).
"""
from __future__ import annotations

import json
import re

import subject_rules as SR
import mimetypes
import os
import shutil
import subprocess
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import prepfix_core as core

PREVIEW_TT = "preview"

# A service worker would keep old preview pages in the browser; the preview gets one that removes itself.
NO_SW = b"self.addEventListener('install',()=>self.skipWaiting());" \
        b"self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));"


def build_files(code: str, school_name: str, data: dict, title: str = "PREVIEW", marks: dict | None = None,
                desktop: bool = False, published: str = "", head: str = "PUBLISHED") -> dict:
    """The same files Publish would upload for this school and timetable, plus a preview flag.
    published = the words on the strip when it is a timetable already published (shown as it is, nothing marked)."""
    files = dict(core.shell_files(newest=True))         # the newest app in teacher_app (not yet sent to phones)
    files.update(core.school_page_files(code, school_name, newest=True))
    bundle = dict(data)
    bundle.pop("institutions", None)
    bundle.pop("_lessons", None)
    bundle.pop("_unplaced", None)
    if not (published and bundle.get("published")):
        bundle["published"] = core.now_iso()
    if marks and (marks.get("moved") or marks.get("bad")):
        bundle = _mark_moved(bundle, marks.get("moved") or [], marks.get("bad") or [])
    bundle.pop("_clashes", None)
    bundle = bundle if published else mark_collisions(bundle)                  # preview only: every collision marked, coloured by subject
    tname = core.tt_name(title) or "PREVIEW"
    entry = {"id": PREVIEW_TT, "name": tname, "version": "preview-" + (core.now_iso() if published else bundle["published"]), "updated": bundle["published"],
             "note": "" if published else "Preview on this computer - not published yet.", "institution": bundle.get("institution", ""),
             "teachers": len(bundle.get("teachers", [])), "classes": len(bundle.get("classes", [])), "count": 1,
             "created": bundle["published"]}
    school = {"name": school_name, "institution": entry["institution"], "note": entry["note"],
              "teachers": entry["teachers"], "classes": entry["classes"], "updated": entry["updated"],
              "footer": core.LOCKED_BRAND, "contact": core.LOCKED_CONTACT}
    doc = {"version": entry["version"], "school": school, "timetable": {"id": PREVIEW_TT, "name": tname}, "bundle": bundle}
    sch = {"code": code, "name": school_name, "registered": ""}
    files[f"s/{code}/t/{PREVIEW_TT}/data.json"] = core.compact_json(doc)
    files[f"s/{code}/meta.json"] = core.compact_json(core.school_meta(sch, [entry]))
    files["schools.json"] = core.compact_json({"schools": [{"code": code, "name": school_name,
                                                            "institution": entry["institution"],
                                                            "teachers": entry["teachers"], "classes": entry["classes"],
                                                            "updated": entry["updated"]}]})
    # the app reads this: local school list, no reminders, no app-update checks, a "PREVIEW" strip on top
    cfg_txt = files["config.js"].decode("utf-8")
    cfg = json.loads(cfg_txt[cfg_txt.index("{"): cfg_txt.rindex("}") + 1])
    cfg.update({"directory": "/schools.json", "preview": True, "previewTitle": tname})
    if desktop:                                       # PREPFIX desktop: the full app on this computer (no phones)
        cfg["desktop"] = True
    if published:
        cfg["pubLabel"], cfg["pubHead"] = published, head
    cfg.pop("push", None)
    files["config.js"] = ("self.IRERI_CONFIG = " + json.dumps(cfg, ensure_ascii=False) + ";\n").encode("utf-8")
    files["sw.js"] = NO_SW
    return files


def _mark_moved(bundle: dict, moved, bad=()) -> dict:
    """Copy of the bundle where the given lessons carry "mv": 1 (the app draws a 'moved' marker on them) and
    "bad": "Rule 3 · ..." (a rule PREPFIX could not make this lesson obey). Preview only - never published."""
    b = json.loads(json.dumps(bundle))
    want = {(k, str(n), int(d), int(p)) for k, n, d, p in moved}
    why = {}
    for k, n, d, p, text in bad:
        why.setdefault((k, str(n), int(d), int(p)), text)
    for kind in ("teachers", "classes", "rooms", "master"):
        for it in b.get(kind, []):
            nm = str(it.get("code") if kind == "teachers" else it.get("name"))
            for d, row in enumerate(it.get("grid", [])):
                for p, c in enumerate(row):
                    if isinstance(c, dict) and (kind, nm, d, p) in want:
                        c["mv"] = 1
                    if isinstance(c, dict) and (kind, nm, d, p) in why:
                        c["bad"] = why[(kind, nm, d, p)]
    return b


def _codes(t) -> list:
    """The teacher numbers in a lesson box: '6', '6, 9', '6 / 9'."""
    return [x.strip() for x in re.split(r"\s*(?:,|/|&|\+)\s*", str(t or "")) if x.strip()]


SHOW_PROBLEMS = False                                  # collision / subject-error marks switched off (Cyrus, 16 Dec 2026)


def mark_collisions(bundle: dict) -> dict:
    """PREVIEW ONLY. Finds every teacher who is in two (or more) classes at the same time, from the classes'
    timetables, and marks those lesson boxes in the teacher's, the classes' and the master timetable:
    "cl" = the colour group (one colour per subject: every ENG collision the same colour), "clt" = what it is.
    The list goes in "pv_clashes" for the preview's collisions panel. Printing, saving and publishing never
    carry these marks (Publish builds its own files; the printed pages are drawn without marks)."""
    b = json.loads(json.dumps(bundle))
    if not SHOW_PROBLEMS:                              # PREPFIX shows the timetable exactly as imported: no marks
        return b
    days = [d.get("label", "") for d in b.get("days", [])]
    pers = b.get("periods", [])
    tname = {str(t.get("code")): (t.get("name") or str(t.get("code"))) for t in b.get("teachers", [])}
    at = {}                                            # (teacher, day, period) -> [(class, subject)]
    for c in b.get("classes", []):
        for d, row in enumerate(c.get("grid", [])):
            for p, cell in enumerate(row):
                if isinstance(cell, dict):
                    for t in _codes(cell.get("t")):
                        at.setdefault((t, d, p), []).append((str(c.get("name")), str(cell.get("s", ""))))
    groups, out, cells = {}, [], {}
    for (t, d, p), lst in sorted(at.items(), key=lambda kv: (kv[0][1], kv[0][2], kv[0][0])):
        classes = list(dict.fromkeys(cl for cl, _ in lst))
        if len(classes) < 2:
            continue
        subs = list(dict.fromkeys(s for _, s in lst))
        key = subs[0] if len(subs) == 1 else "MIXED"
        g = groups.setdefault(key, len(groups))
        who = tname.get(t, t)
        who = who if who == t else f"{who} ({t})"
        when = (days[d] if d < len(days) else f"day {d + 1}") + " " + \
            (pers[p].get("label", f"L{p + 1}") if p < len(pers) else f"L{p + 1}")
        text = f"{who} – {when}: " + "  AND  ".join(f"{cl} {s}" for cl, s in lst)
        out.append({"g": g, "s": key, "t": text})
        for kind, name in [("teachers", t)] + [("classes", cl) for cl in classes] + [("master", cl) for cl in classes]:
            cells.setdefault((kind, name, d, p), (g, text))
    # subject errors in a class's week: double + single the same day, 3 in a day, a day without it
    try:
        probs = SR.problems(b)
    except Exception:
        probs = []
    lab = {}
    for pr in probs:
        g = groups.setdefault(pr["subject"], len(groups))
        out.append({"g": g, "s": pr["subject"], "t": pr["msg"], "k": pr["kind"]})
        for d, p in pr["cells"]:
            for kind, name in [("classes", pr["cls"]), ("master", pr["cls"])] + [("teachers", t) for t in pr["teachers"]]:
                if (kind, name, d, p) not in cells:
                    cells[(kind, name, d, p)] = (g, pr["msg"])
                    lab[(kind, name, d, p)] = pr["label"]
    if not out:
        return b
    for kind in ("teachers", "classes", "master"):
        for it in b.get(kind, []):
            nm = str(it.get("code") if kind == "teachers" else it.get("name"))
            for d, row in enumerate(it.get("grid", [])):
                for p, cell in enumerate(row):
                    hit = cells.get((kind, nm, d, p))
                    if hit and isinstance(cell, dict):
                        cell["cl"], cell["clt"] = hit
                        if (kind, nm, d, p) in lab:
                            cell["clk"] = lab[(kind, nm, d, p)]
    b["pv_clashes"] = out
    return b


def moved_cells(before: dict, after: dict) -> list:
    """Every lesson box that differs between the imported timetable and the timetable now, in every view
    (teachers, classes, labs & fields, master): [(kind, name, day, period)]."""
    out = []
    if not before or not after:
        return out
    for kind in ("teachers", "classes", "rooms", "master"):
        old = {str(it.get("code") if kind == "teachers" else it.get("name")): it for it in before.get(kind, [])}
        for it in after.get(kind, []):
            nm = str(it.get("code") if kind == "teachers" else it.get("name"))
            o = old.get(nm)
            for d, row in enumerate(it.get("grid", [])):
                orow = (o or {}).get("grid", [])[d] if o and d < len(o.get("grid", [])) else []
                for p, c in enumerate(row):
                    oc = orow[p] if p < len(orow) else ""
                    if isinstance(c, dict) and c != oc:
                        out.append((kind, nm, d, p))
    return out


CLOSED = {"msg": ""}          # set when the school's PREPFIX is suspended or its subscription ended: no preview at all

_CLOSED_PAGE = """<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PREPFIX</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
background:#1D2A44;color:#fff;font:16px/1.5 "Segoe UI",Arial,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
b{display:block;font-size:24px;margin:8px 0}p{color:#D7DEEA;max-width:560px}</style></head>
<body><div><div style="font-size:48px">&#9940;</div><b>PREPFIX is closed</b><p>%s</p></div></body></html>"""


# PHONE & COMPUTER PREVIEW: the teachers' app in a phone frame (sizes, upright / sideways) next to the computer
# version (scaled to fit), both live, both showing the timetable as it is now. Nothing is published.
DEVICES_PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><title>PREPFIX - phone and computer preview</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#1B2537;font:14px/1.3 "Segoe UI",Poppins,Arial,sans-serif;color:#fff}
header{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:6px 8px;padding:7px 12px;background:#0B1B36;border-bottom:3px solid #E0A526;flex-wrap:wrap}
header h1{font-size:15px;margin:0 10px 0 0;white-space:nowrap;color:#F3C969}
.grp{display:flex;gap:2px;background:#24324D;border-radius:10px;padding:3px;flex:0 0 auto}
button{font:inherit;font-size:13px;font-weight:700;border:0;border-radius:8px;padding:6px 10px;background:transparent;color:#DCE4F2;cursor:pointer;white-space:nowrap}
button:hover{background:#33446A}button.on{background:#E0A526;color:#0B1B36}
.sp{flex:1}.x{background:#C62828;color:#fff}.x:hover{background:#E53935}
main{position:absolute;top:58px;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;gap:28px;padding:16px}
.dev{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0}
.dev small{color:#AFC0DD;font-weight:600}
.phone{background:#000;border-radius:44px;padding:14px;box-shadow:0 0 0 2px #46546F,0 18px 50px rgba(0,0,0,.5);position:relative;flex:0 0 auto}
.phone.land{border-radius:40px}
.phone iframe{display:block;border:0;border-radius:30px;background:#fff}
.pc{background:#0E1626;border:10px solid #2A3650;border-bottom-width:22px;border-radius:12px;box-shadow:0 18px 50px rgba(0,0,0,.5);overflow:hidden;position:relative}
.pc iframe{display:block;border:0;background:#fff;transform-origin:0 0;position:absolute;left:0;top:0}
.stand{width:120px;height:14px;background:#2A3650;border-radius:0 0 10px 10px}
.hide{display:none!important}
</style></head><body>
<header><h1>📱 Phone &amp; 🖥 computer preview</h1>
<div class="grp" id="size"><button data-w="360" data-h="740">Small phone</button><button data-w="390" data-h="844" class="on">Phone</button><button data-w="430" data-h="932">Big phone</button><button data-w="800" data-h="1180">Tablet</button></div>
<div class="grp" id="turn"><button data-t="up" class="on">Upright</button><button data-t="side">Sideways</button></div>
<div class="grp" id="show"><button data-s="both" class="on">Phone + computer</button><button data-s="phone">Phone only</button><button data-s="pc">Computer only</button></div>
<div class="grp" id="pcsz"><button data-pw="1366" data-ph="768" class="on">Laptop</button><button data-pw="1920" data-ph="1080">Big screen / TV</button></div>
<div class="grp"><button id="link" class="on" title="A tap on one is done on the other too">🔗 Linked</button></div><div class="sp"></div><button id="reload">⟳ Reload</button><button class="x" id="close">✕ Close</button></header>
<main><div class="dev" id="dphone"><div class="phone" id="phone"><iframe id="fp" title="Phone" allow="fullscreen; clipboard-write; web-share"></iframe></div><small id="lp"></small></div>
<div class="dev" id="dpc"><div class="pc" id="pc"><iframe id="fc" title="Computer" allow="fullscreen; clipboard-write; web-share"></iframe></div><div class="stand"></div><small id="lc"></small></div></main>
<script>
(function(){
  var q=new URLSearchParams(location.search), U=q.get('u')||'/', S={w:390,h:844,t:'up',s:'both',pw:1366,ph:768};
  try{Object.assign(S,JSON.parse(localStorage.getItem('pfdev')||'{}'))}catch(e){}
  var fp=document.getElementById('fp'), fc=document.getElementById('fc');
  fp.src=U; fc.src=U;
  function on(g,attr,val){[].forEach.call(document.querySelectorAll('#'+g+' button'),function(b){b.classList.toggle('on',b.getAttribute(attr)==String(val))})}
  function lay(){
    try{localStorage.setItem('pfdev',JSON.stringify(S))}catch(e){}
    on('size','data-w',S.w); on('turn','data-t',S.t); on('show','data-s',S.s); on('pcsz','data-pw',S.pw);
    var w=S.t==='side'?S.h:S.w, h=S.t==='side'?S.w:S.h;
    var M=document.querySelector('main'); M.style.top=document.querySelector('header').offsetHeight+'px';
    var AW=M.clientWidth-32, AH=M.clientHeight-60;
    var showP=S.s!=='pc', showC=S.s!=='phone';
    document.getElementById('dphone').classList.toggle('hide',!showP); document.getElementById('dpc').classList.toggle('hide',!showC);
    // phone: real size; made smaller only if the screen is too small for it
    var pf=Math.min(1,(AH)/(h+28),(showC?AW*0.45:AW)/(w+28));
    fp.style.width=w+'px'; fp.style.height=h+'px'; fp.style.zoom='';
    var ph=document.getElementById('phone'); ph.classList.toggle('land',S.t==='side'); ph.style.transform='scale('+pf+')'; ph.style.transformOrigin='center';
    ph.style.margin=(-(h+28)*(1-pf)/2)+'px '+(-(w+28)*(1-pf)/2)+'px';
    document.getElementById('lp').textContent=(S.t==='side'?'Sideways':'Upright')+' · '+w+' × '+h+(pf<1?' (shown at '+Math.round(pf*100)+'%)':'');
    // computer: the real computer size, scaled down to the space left
    var left=showP?AW-(w+28)*pf-28:AW, cf=Math.min(1,left/(S.pw+20),(AH-30)/(S.ph+32));
    fc.style.width=S.pw+'px'; fc.style.height=S.ph+'px'; fc.style.transform='scale('+cf+')';
    var pc=document.getElementById('pc'); pc.style.width=(S.pw*cf+20)+'px'; pc.style.height=(S.ph*cf+32)+'px';
    document.getElementById('lc').textContent=(S.pw===1920?'Big screen / TV':'Laptop')+' · '+S.pw+' × '+S.ph+' (shown at '+Math.round(cf*100)+'%)';
  }
  document.querySelector('header').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
    if(b.dataset.w){S.w=+b.dataset.w;S.h=+b.dataset.h}else if(b.dataset.t){S.t=b.dataset.t}else if(b.dataset.s){S.s=b.dataset.s}else if(b.dataset.pw){S.pw=+b.dataset.pw;S.ph=+b.dataset.ph}
    else if(b.id==='reload'){(self.pfboth||function(){fp.src=U;fc.src=U})();return}else if(b.id==='close'){fetch('/__prepfix/close',{method:'POST'}).catch(function(){});setTimeout(function(){window.close()},200);return}
    lay();});
  addEventListener('resize',lay); lay();

  // LINKED: a tap, a page change or typing in one view is done in the other one too
  var LINK=true, SEL='button,a,summary,label,select,input[type=checkbox],input[type=radio],[data-act],[data-go],[data-day],[data-cv],[role=button],li[data-dj],td[data-dj]';
  function setLink(v){LINK=v;document.getElementById('link').classList.toggle('on',v);document.getElementById('link').textContent=v?'🔗 Linked':'⛓ Not linked'}
  setLink(LINK);
  document.getElementById('link').addEventListener('click',function(e){e.stopPropagation();setLink(!LINK)});
  function attrs(el){var o=[];for(var i=0;i<el.attributes.length;i++){var a=el.attributes[i];if(a.name.indexOf('data-')===0&&a.name!=='data-fc'&&a.name!=='data-xl'||a.name==='id'||a.name==='aria-label')o.push([a.name,a.value])}return o}
  function txt(el){return (el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,80)}
  function same(a,b){var x=attrs(a),y=attrs(b);if(x.length){return x.every(function(p){return b.getAttribute(p[0])===p[1]})}return !attrs(b).length&&txt(a)===txt(b)&&(txt(a)||a.className===b.className)}
  function find(el,docA,docB){
    var tag=el.tagName, listA=[].filter.call(docA.querySelectorAll(tag),function(x){return same(el,x)}), k=listA.indexOf(el);
    var listB=[].filter.call(docB.querySelectorAll(tag),function(x){return same(el,x)});
    if(!listB.length&&attrs(el).length){var t=txt(el);listB=[].filter.call(docB.querySelectorAll(tag),function(x){return t&&txt(x)===t})}
    return listB[Math.min(Math.max(k,0),listB.length-1)]||null;
  }
  // ONE of the two does it: what goes out (a send, a save, a print, a voice, a file) comes only from the view that was touched
  var LAST=null, ANS=null, ONCE=' recCode admCode offGo oDoReg oPeopleGo oCopyGo oDo oFinAll nrSend reviewSend reviewReply reviewDel reviewUndo ownAlOn ownAlOff newPinGo signOutGo newsToggle alertTest install appUpdate boardFull nativeShare cvSend cvAwaySend cvSaveAll cvPrintAll cvPrintOne cvAwayPrint ofPrint cpPrint printReport ',
      THEN=' offGo oDoReg oPeopleGo oCopyGo oDo oFinAll reviewSend reviewReply reviewDel reviewUndo ownAlOn ownAlOff newPinGo signOutGo newsToggle ';
  function quiet(f){return LINK&&LAST&&LAST!==f}
  function snap(){var o={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);o[k]=localStorage.getItem(k)}}catch(e){}return o}
  function put(o,keys){keys.forEach(function(k){try{if(o[k]==null)localStorage.removeItem(k);else localStorage.setItem(k,o[k])}catch(e){}})}
  function guard(f){
    var w=f.contentWindow, pr=w.print, cf=w.confirm, op=w.open, A=w.HTMLAnchorElement.prototype, ac=A.click;
    w.print=function(){if(quiet(f)){setTimeout(function(){w.dispatchEvent(new w.Event('afterprint'))},50);return}pr.call(w)};
    w.confirm=function(t){if(quiet(f)&&ANS!==null)return ANS;return ANS=cf.call(w,t)};
    w.open=function(){return quiet(f)?null:op.apply(w,arguments)};
    A.click=function(){if(quiet(f)&&(this.hasAttribute('download')||this.target==='_blank'))return;return ac.call(this)};
    try{var sp=w.speechSynthesis, k=sp.speak;Object.defineProperty(sp,'speak',{configurable:true,value:function(u){if(!quiet(f))k.call(sp,u)}})}catch(e){}
    try{var n=w.navigator, sh=n.share;if(sh)Object.defineProperty(n,'share',{configurable:true,value:function(x){return quiet(f)?Promise.resolve():sh.call(n,x)}})}catch(e){}
    try{var c=w.navigator.clipboard, wt=c.writeText;Object.defineProperty(c,'writeText',{configurable:true,value:function(t){return quiet(f)?Promise.resolve():wt.call(c,t)}})}catch(e){}
    // WhatsApp and other sites do not open inside a frame: they get a window of their own (once)
    try{w.navigation.addEventListener('navigate',function(e){var u=e.destination.url;if(u.indexOf('blob:')===0||new URL(u).origin===location.origin||!e.cancelable)return;e.preventDefault();if(!quiet(f))window.open(u,'_blank','noopener')})}catch(e){}
    new w.MutationObserver(function(L){L.forEach(function(m){[].forEach.call(m.addedNodes,function(x){if(x.tagName==='IFRAME')try{var q=x.contentWindow,p2=q.print;q.print=function(){if(!quiet(f))p2.call(q)}}catch(e){}})})}).observe(w.document.body,{childList:true});
    ['pointerdown','click','keydown'].forEach(function(t){w.document.addEventListener(t,function(e){if(e.isTrusted){if(t!=='keydown')ANS=null;LAST=f}},true)});
    w.document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='p'){e.preventDefault();LAST=f;w.print()}},true);
  }
  addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='p'){e.preventDefault();var f=LAST||(S.s==='phone'?fp:fc);LAST=f;f.contentWindow.focus();f.contentWindow.print()}});
  function hook(fa,fb){
    var wa=fa.contentWindow, da; try{da=wa.document}catch(e){return}
    if(!da||!da.body||da.__pfhook)return; da.__pfhook=1; guard(fa);
    da.addEventListener('click',function(e){
      if(!LINK||!e.isTrusted)return;
      var el=e.target.closest&&e.target.closest(SEL); if(!el){var bg=e.target.closest&&e.target.closest('.sheet-bg');if(bg&&e.target===bg)el=bg;else return}
      var wb=fb.contentWindow, db; try{db=wb.document}catch(x){return}
      var act=' '+(el.getAttribute('data-act')||'')+' ', href=el.tagName==='A'?(el.getAttribute('href')||''):'';
      if(el.id==='rcGo'||(el.type==='submit'&&el.closest('#joinf'))){   // signing in: once; then the other view opens too
        var n=0, iv=setInterval(function(){if(Object.keys(localStorage).some(function(k){return /^ireri:.+:lk$/.test(k)})){clearInterval(iv);fb.contentWindow.location.reload()}else if(++n>60)clearInterval(iv)},250);return}
      if(act.length>2&&ONCE.indexOf(act)>=0){                       // done once; the other view then reads the result again
        if(THEN.indexOf(act)>=0&&!(act===' reviewDel '&&!el.dataset.sure))setTimeout(function(){try{fb.contentWindow.location.reload()}catch(x){}},4000);
        return}
      if(href&&href.charAt(0)!=='#'&&(el.target==='_blank'||el.hasAttribute('download')||/^(tel|mailto|sms|whatsapp):/i.test(href)))return;
      var hashBefore=wa.location.hash, tgt=find(el,da,db), was=snap();
      setTimeout(function(){
        if(tgt&&db.contains(tgt)){                                   // both share one memory: an on/off button must not be switched back by the second view
          var now=snap(), ch=Object.keys(Object.assign({},was,now)).filter(function(k){return was[k]!==now[k]});
          put(was,ch); try{tgt.click()}catch(x){} put(now,ch);}
        setTimeout(function(){if(wa.location.hash!==wb.location.hash&&wa.location.hash!==hashBefore)wb.location.hash=wa.location.hash},60);
      },0);
    },true);
    da.addEventListener('input',function(e){
      if(!LINK||!e.isTrusted)return; var el=e.target; if(!el||!('value' in el))return;
      var db; try{db=fb.contentWindow.document}catch(x){return}
      var tgt=el.id?db.getElementById(el.id):find(el,da,db);
      if(tgt&&tgt!==el&&'value' in tgt){tgt.value=el.value;tgt.dispatchEvent(new fb.contentWindow.Event('input',{bubbles:true}))}
    },true);
    wa.addEventListener('hashchange',function(){
      if(!LINK)return; var wb=fb.contentWindow;
      setTimeout(function(){try{if(wb.location.hash!==wa.location.hash)wb.location.hash=wa.location.hash}catch(x){}},120);
    });
  }
  function hookBoth(){hook(fp,fc);hook(fc,fp)}
  fp.addEventListener('load',hookBoth); fc.addEventListener('load',hookBoth); setInterval(hookBoth,1500);
})();
</script></body></html>"""


# The TEST window starts at the app's SIGN-IN page, like a teacher's new phone. What was signed in there before (a number, or Cyrus as the
# owner) is kept aside, and "Already signed in" brings it back.
ONLINE_SIGN_IN = """  var L=localStorage, KEYS=/^ireri:(owner|okey|chk:.+|.+:(lk|ph|ownk|askd|pinat))$/, has=function(o,x){return Object.keys(o).some(function(k){return x.test(k)})};
  function mine(){var o={};for(var i=0;i<L.length;i++){var k=L.key(i);if(KEYS.test(k))o[k]=L.getItem(k)}return o}
  function kept(){try{return JSON.parse(L.getItem('pfkeep')||'{}')}catch(e){return {}}}
  // the newest TEST app first, then the two views: the browser's saved copy is replaced BEFORE the app opens, so step 3 always shows what step 1 sent
  function newest(){
    var F=['/app.js','/app.css','/config.js','/qrcode.js'], lp=document.getElementById('lp'), was=lp.textContent;
    function get(u,c){var a=new AbortController(),t=setTimeout(function(){a.abort()},20000);return fetch(u,{cache:c,signal:a.signal}).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer().then(function(b){clearTimeout(t);return new Response(b,{headers:{'Content-Type':r.headers.get('Content-Type')||''}})})})}
    return get('/test/whatsnew.json?u='+Date.now(),'no-store').then(function(r){return r.json()}).then(function(n){
      if(!n.fp||L.getItem('pf:got')===n.fp)return;
      lp.textContent='Getting the newest TEST app…';
      return Promise.all(F.map(function(f){return get(f+'?u='+Date.now(),'reload')})).then(function(g){
        return g[2].clone().text().then(function(t){if(t.indexOf(n.fp)<0)throw 0;
          return self.caches?caches.keys().then(function(k){return caches.open(k.filter(function(x){return x.indexOf('ireri-shell')===0})[0]||'ireri-shell-v45')}).then(function(c){return Promise.all(F.map(function(f,i){return c.put(f,g[i])}))}):0})
      }).then(function(){return Promise.all(F.map(function(f){return get(f,'reload')}))}).then(function(){
        L.setItem('pf:up',JSON.stringify({b:Date.now().toString(36),at:Date.now()}));L.setItem('pf:got',n.fp)});
    }).catch(function(){}).then(function(){lp.textContent=was});
  }
  function both(){newest().then(function(){fp.src=U;fc.src=U})}
  self.pfboth=both;
  function who(m){[].forEach.call(document.querySelectorAll('#who button'),function(b){b.classList.toggle('on',b.dataset.m===m)})}
  function signIn(){
    var o=mine(), k=kept();
    if(has(o,/:lk$|:owner$/)){if(has(o,/:ph$/))Object.keys(k).forEach(function(x){if(/:ownk$/.test(x))delete k[x]});L.setItem('pfkeep',JSON.stringify(Object.assign(k,o)))}
    fp.src='about:blank';fc.src='about:blank';who('in');
    setTimeout(function(){                              // (the app is closed first, so it writes nothing back)
      Object.keys(o).forEach(function(x){L.removeItem(x)});
      for(var i=L.length-1;i>=0;i--)if(/^ireri:.+:data3:/.test(L.key(i)))L.removeItem(L.key(i));
      (self.caches?caches.delete('ireri-data-v2').catch(function(){}):Promise.resolve()).then(both)},250);
  }
  function asBefore(){
    if(!has(mine(),/:lk$/)){var k=kept();if(!has(k,/:lk$|:owner$/)){alert('Nobody has signed in here before. Sign in once with a number and PIN.');return}
      Object.keys(k).forEach(function(x){L.setItem(x,k[x])})}
    who('open');both();
  }
  document.getElementById('who').addEventListener('click',function(e){e.stopPropagation();var b=e.target.closest('button');if(b)b.dataset.m==='in'?signIn():asBefore()});
  var C=q.get('c')||'', B2=document.getElementById('second');   // the same school's full-code address: the browser keeps its sign-in apart
  if(!C)B2.parentNode.remove(); else B2.addEventListener('click',function(e){e.stopPropagation();
    window.open(location.protocol+'//'+C+'--test.'+location.host.split('.').slice(1).join('.')+'/','pfsecond','popup,width=410,height=860')});
  signIn();
"""


def online_devices_page() -> bytes:
    """The same phone & computer view for the TEST app on the website (test/both.html, opened from TEST SCHOOL's test address): the real
    TEST app twice, linked. A tap that SENDS something (a cover, a review, a school job) is done by the touched view only."""
    page = DEVICES_PAGE
    for a, b in (("<title>PREPFIX - phone and computer preview</title>", '<title>TEST app - phone and computer</title><meta name="robots" content="noindex">'),
                 ("📱 Phone &amp; 🖥 computer preview", "🧪 TEST app: 📱 Android phone &amp; 🖥 computer"),
                 ("'pfdev'", "'pfdev2'"),
                 ("(S.t==='side'?'Sideways':'Upright')+' · '", "(S.w>=700?'Tablet':'Android phone')+' · '+(S.t==='side'?'Sideways':'Upright')+' · '"),
                 ("(S.pw===1920?'Big screen / TV':'Laptop')", "'Computer · '+(S.pw===1920?'Big screen / TV':'Laptop')"),
                 ('🔗 Linked</button></div>', '🔗 Linked</button></div><div class="grp" id="who"><button data-m="in" title="Start as a teacher does: number and PIN">🔑 Sign-in page</button>'
                  '<button data-m="open" title="Open as it was the last time, without signing in">👁 Already signed in</button></div>'
                  '<div class="grp"><button id="second" title="Another phone, with its own sign-in: to try Forgot PIN">➕ Second phone</button></div>'),
                 ("  fp.src=U; fc.src=U;\n", ONLINE_SIGN_IN),
                 ("fetch('/__prepfix/close',{method:'POST'}).catch(function(){});", "")):
        if a not in page:
            raise ValueError("phone & computer page: " + a)
        page = page.replace(a, b)
    return page.encode("utf-8")


DEVICES = {"ok": True}             # the phone & computer view: every PREPFIX (the Preview button opens it)


class _Handler(BaseHTTPRequestHandler):
    server_version = "PREPFIX-preview"

    def log_message(self, *a):                       # keep the PREPFIX window quiet
        pass

    def _blocked(self):
        import prepfix_security as SEC
        why = SEC.guard_request(self.client_address[0], self.headers.get("Host", ""), self.server.server_address[1])
        if why:
            self.send_response(403)
            self.send_header("Content-Length", "0")
            self.end_headers()
        return bool(why)

    def end_headers(self):
        import prepfix_security as SEC
        for k, v in SEC.SECURITY_HEADERS.items():
            if k == "X-Frame-Options" and DEVICES["ok"]:   # the phone & computer view shows the app inside its own page
                v = "SAMEORIGIN"                       # (this computer only, same address) - never inside another site
            self.send_header(k, v)
        super().end_headers()

    def do_GET(self):
        if self._blocked():
            return
        path = self.path.split("?", 1)[0].split("#", 1)[0].lstrip("/")
        if CLOSED["msg"]:
            import html as _h
            body = (_CLOSED_PAGE % _h.escape(CLOSED["msg"])).encode("utf-8")
            self.send_response(403)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        if path == "__prepfix/devices" and DEVICES["ok"]:  # the phone & computer view, side by side
            body = DEVICES_PAGE.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        files = self.server.files
        if path == "" or path.endswith("/"):
            path += "index.html"
        body = files.get(path)
        if body is None:
            self.send_response(404)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"Not found")
            return
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if path.endswith(".webmanifest"):
            ctype = "application/manifest+json"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        if self._blocked():
            return
        """The preview's own buttons: full screen on/off (no F11 key needed) and Close preview."""
        path = self.path.split("?", 1)[0]
        ok = False
        if path == "/__prepfix/fullscreen":
            ok = press_f11()
        elif path == "/__prepfix/close":
            ok = close_window()
        body = json.dumps({"ok": ok}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


class PreviewServer:
    """One small web server on 127.0.0.1 (this computer only), started the first time a preview is shown."""

    def __init__(self):
        self.httpd = None
        self.code = None

    def show(self, code: str, school_name: str, data: dict, title: str = "PREVIEW", marks: dict | None = None,
             desktop: bool = False, published: str = "", head: str = "PUBLISHED") -> str:
        files = build_files(code, school_name, data, title, marks, desktop, published, head)
        if self.httpd is None:
            self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
            self.httpd.daemon_threads = True
            self.httpd.files = files
            threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        else:
            self.httpd.files = files
        self.code = code
        return f"http://127.0.0.1:{self.httpd.server_address[1]}/s/{code}/"

    def stop(self):
        if self.httpd:
            self.httpd.shutdown()
            self.httpd = None


def _browsers():
    """Chrome / Edge on Windows (they can open a window straight into full screen)."""
    out = []
    if sys.platform.startswith("win"):
        for base in (os.environ.get("PROGRAMFILES(X86)", ""), os.environ.get("PROGRAMFILES", ""), os.environ.get("LOCALAPPDATA", "")):
            for rel in (r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe"):
                p = Path(base) / rel
                if base and p.exists():
                    out.append(str(p))
    for name in ("msedge", "google-chrome", "chrome", "chromium", "chromium-browser"):
        p = shutil.which(name)
        if p:
            out.append(p)
    return out


_WINDOW = {"proc": None}                     # the browser window PREPFIX opened for the preview


def press_f11() -> bool:
    """Switch the preview window's full screen on / off by pressing F11 for it (the window is in front, because
    its button was just clicked). Works when the keyboard's own F11 does not (laptops with an Fn key)."""
    if not sys.platform.startswith("win"):
        return False
    try:
        import ctypes
        u = ctypes.windll.user32
        u.keybd_event(0x7A, 0, 0, 0)          # F11 down
        u.keybd_event(0x7A, 0, 2, 0)          # F11 up
        return True
    except Exception:
        return False


def close_window() -> bool:
    """Close the preview window PREPFIX opened."""
    p = _WINDOW.get("proc")
    if p is None or p.poll() is not None:
        return False
    threading.Timer(0.3, p.terminate).start()   # answer the page first, then close the window
    _WINDOW["proc"] = None
    return True


# The preview window is Edge / Chrome with a profile of its own (so full screen always applies). A browser profile
# grows big (cache, GPU cache, downloaded browser parts), so it is NOT kept in the toolkit folder: it lives in the
# computer's own app-data folder, its caches are emptied every time, and the old one inside the toolkit is removed.
_JUNK = ("Cache", "Code Cache", "GPUCache", "GrShaderCache", "GraphiteDawnCache", "ShaderCache", "DawnCache",
         "Service Worker", "Crashpad", "OptimizationGuidePredictionModels", "optimization_guide_model_store",
         "Safe Browsing", "component_crx_cache", "extensions_crx_cache", "WidevineCdm", "screen_ai", "ZxcvbnData",
         "hyphen-data", "Subresource Filter", "MEIPreload", "SODA", "SODALanguagePacks", "BrowserMetrics",
         "segmentation_platform", "Edge Wallet", "EdgeEDrop", "Speech Recognition", "Trust Protection Lists",
         "AutoLaunchProtocolsComponent", "FirstPartySetsPreloaded", "OnDeviceHeadSuggestModel", "PKIMetadata")


def _profile_dir() -> Path:
    import os
    base = os.environ.get("LOCALAPPDATA") or os.environ.get("TEMP") or str(Path.home())
    return Path(base) / "PREPFIX Timetable Toolkit" / "preview_browser"


def _trim(prof: Path):
    """Empty the browser's caches (they are rebuilt in a second) - keeps the profile small."""
    import shutil
    if not prof.exists():
        return
    for root in (prof, prof / "Default"):
        for name in _JUNK:
            shutil.rmtree(root / name, ignore_errors=True)


def tidy_old_profiles(data_dir: Path | None = None):
    """Remove the big preview profile older versions kept inside the toolkit folder; trim the new one."""
    import shutil
    for old in (Path(data_dir or core.DATA_DIR) / "preview_browser", core.APP_DIR / "publisher_data" / "preview_browser"):
        shutil.rmtree(old, ignore_errors=True)
    if _WINDOW.get("proc") is None or _WINDOW["proc"].poll() is not None:
        _trim(_profile_dir())


def open_full_screen(url: str, data_dir: Path | None = None) -> bool:
    """Open the preview in its own browser window, full screen. Falls back to the normal browser.
    Returns True if a full-screen window was started."""
    prof = _profile_dir()
    for exe in _browsers():
        try:
            prof.mkdir(parents=True, exist_ok=True)
            old = _WINDOW.get("proc")
            if old is not None and old.poll() is None:  # a preview window is already open: show the new one there
                old.terminate()
                try:
                    old.wait(3)
                except Exception:
                    pass
            if old is None or old.poll() is not None:
                _trim(prof)
            _WINDOW["proc"] = subprocess.Popen([exe, f"--app={url}", "--start-fullscreen", f"--user-data-dir={prof}",
                                                "--no-first-run", "--no-default-browser-check",
                                                "--disk-cache-size=1", "--media-cache-size=1",
                                                "--disable-component-update", "--disable-background-networking",
                                                "--disable-sync", "--disable-extensions", "--disable-breakpad",
                                                "--disable-features=OptimizationGuideModelDownloading,"
                                                "OptimizationHintsFetching,MediaRouter,Translate"],
                                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return True
        except OSError:
            continue
    webbrowser.open(url)
    return False
