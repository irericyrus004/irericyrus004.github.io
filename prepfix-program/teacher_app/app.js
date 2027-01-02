/* Ireri Timetables — teachers' phone app (FET edition) */
(() => {
  'use strict';

  // JUST UPDATED: the browser may still run the old app from its own memory (up to 4 hours), although the new one is saved. For those hours the
  // app is started by a name the browser has not seen, so the saved new one runs. If that fails, the app opens as usual.
  try {
    const up = JSON.parse(localStorage.getItem('pf:up') || 'null'), me = document.currentScript, q = up && '?b=' + up.b;
    if (up && !(Date.now() - up.at < 5 * 36e5 && Date.now() >= up.at)) localStorage.removeItem('pf:up');
    else if (up && me && !self.PF_AGAIN && !me.src.endsWith(q)) {
      self.PF_AGAIN = true;
      const css = document.querySelector('link[rel="stylesheet"][href^="/app.css"]');
      if (css) { const n = document.createElement('link'); n.rel = 'stylesheet'; n.href = '/app.css' + q; n.onload = () => css.remove(); n.onerror = () => n.remove(); css.after(n); }
      const add = (u, bad) => { const s = document.createElement('script'); s.src = u; s.async = false; if (bad) s.onerror = bad; document.body.appendChild(s); };
      add('/config.js' + q); add('/app.js' + q, () => add('/app.js'));
      return;
    }
  } catch { }

  const CFG = self.IRERI_CONFIG || {};
  if (CFG.test) {                                   // the TEST copy (school address with --test): never what teachers see
    const add = () => { if (document.getElementById('teststrip')) return; const t = document.createElement('div'); t.id = 'teststrip';
      t.textContent = 'TEST'; t.title = 'TEST VERSION: teachers do not see this';      // on the edge: it never covers a title or a button
      t.setAttribute('style', 'position:fixed;right:0;top:45%;writing-mode:vertical-rl;z-index:99999;background:#E8891C;color:#12284C;font:800 10px/1 Poppins,Arial,sans-serif;letter-spacing:.14em;padding:7px 2px;border-radius:7px 0 0 7px;pointer-events:none');
      document.body.appendChild(t); };
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  }
  // SCHOOL NAME ADDRESS (kianderi-sen-school.cbcrevisionhub.co.ke): the page carries the school's code in a meta tag.
  const pfCode = () => { const m = document.querySelector('meta[name="pf-code"]'); const c = m ? m.getAttribute('content') || '' : ''; return /^[a-z0-9-]{1,80}$/.test(c) ? c : ''; };
  // Built in. The same on every school's app and not taken from any setting.
  const LOCKED_BRAND = 'DEVELOPED BY CYRUS IRERI';   // (older copies said: CREATED BY CYRUS IRERI)
  const LOCKED_CONTACT = '0720872582';
  const SLOGAN = 'Success Is Mindset';
  const BRAND_LINE = LOCKED_BRAND + ' ©Cyrus Ireri ||' + SLOGAN + '||';    // the footer everywhere: screen, saved, printed
  // Watermark over every timetable on screen and on every saved image. Built in, cannot be switched off.
  const WATERMARK = '© Cyrus Ireri';
  // Appearance: Light / Dark (navy) / Black (pure black and grey) / Auto (follows the phone)
  const THEMES = ['auto', 'light', 'dark', 'black'];
  const getTheme = () => { try { return localStorage.getItem('ireri:theme') || 'auto'; } catch { return 'auto'; } };
  // BLACK is the Dark design with every navy turned to black or grey (and bluish greys to plain ones), wherever the colour is written: one
  // rule for the whole app, so a new page is black too. The colours are changed in place, so nothing else about the design moves.
  const BLKT = new Map(); let blkOn = false;
  function blackCol(r, g, b) {
    const M = Math.max(r, g, b) / 255, m = Math.min(r, g, b) / 255, l = (M + m) / 2, d = M - m, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const h = !d ? 0 : M * 255 === r ? 60 * (((g - b) / 255 / d) % 6) : M * 255 === g ? 60 * ((b - r) / 255 / d + 2) : 60 * ((r - g) / 255 / d + 4);
    if (h < 200 || h > 248 || sat < 0.1) return null;
    const grey = L => { const v = Math.round(L * 255); return [v, Math.round(v * 0.975), Math.min(255, Math.round(v * 1.05))]; };
    if (l < 0.42 && !(sat > 0.5 && l > 0.32)) return grey(l <= 0.135 ? 0 : l < 0.2 ? 0.105 + (l - 0.13) * 0.3 : l < 0.3 ? 0.17 + (l - 0.2) * 0.4 : 0.25 + (l - 0.3) * 0.9);
    if (l >= 0.42 && l < 0.93 && sat < 0.46) return grey(l);
    return null;
  }
  const blackTxt = t => t.replace(/#([0-9a-f]{6})\b|rgba?\((\d+), ?(\d+), ?(\d+)(, ?[\d.]+)?\)/gi, (x, hx, r, g, b, a) => {
    const c = hx ? [0, 2, 4].map(i => parseInt(hx.slice(i, i + 2), 16)) : [+r, +g, +b], k = blackCol(...c); return !k ? x : a ? `rgba(${k.join(', ')}${a})` : `rgb(${k.join(', ')})`; });
  function blackSheet(sh) {
    let R; try { R = sh.cssRules; } catch { return; }       // (the fonts' own sheet)
    const go = L => { for (const x of L) { if (x.style && !BLKT.has(x)) { const was = x.style.cssText, now = blackTxt(was); if (now !== was) { BLKT.set(x, was); x.style.cssText = now; } } if (x.cssRules && x.cssRules.length) go(x.cssRules); } };
    go(R);
  }
  function blackTheme(on) {
    if (on) { blkOn = true; [...document.styleSheets].forEach(blackSheet); }
    else if (blkOn) { blkOn = false; BLKT.forEach((was, x) => { x.style.cssText = was; }); BLKT.clear(); }
  }
  try { new MutationObserver(L => { if (blkOn && L.some(m => [...m.addedNodes].some(n => n.nodeName === 'STYLE' || n.nodeName === 'LINK' || (n.parentNode && n.parentNode.nodeName === 'STYLE')))) [...document.styleSheets].forEach(blackSheet); }).observe(document.head, { childList: true, subtree: true }); } catch { }
  addEventListener('load', () => { if (blkOn) blackTheme(true); });
  // the live board always has its own colours: Dark, Black and Auto change every other page, never the board
  const onBoard = () => /^#\/?board(\/|$)/.test(location.hash);
  let themeBoard = null;
  function applyTheme() {
    themeBoard = onBoard(); const t = themeBoard || document.body.classList.contains('landpg') ? 'light' : getTheme(), dark = t === 'dark' || t === 'black' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('theme-dark', dark); document.documentElement.classList.toggle('theme-black', t === 'black'); blackTheme(t === 'black');
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'black' ? '#000000' : dark ? '#0B1220' : '#12284C');
  }
  applyTheme();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch { }
  // EASY READING (for teachers who need it): text size, easy-read font, strong contrast, read aloud on touch
  const A11Y = {
    get: (k, d) => { try { const v = localStorage.getItem('ireri:' + k); return v == null ? d : v; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem('ireri:' + k, v); } catch { } },
  };
  const ttsOn = () => A11Y.get('tts', '0') === '1';
  function applyA11y() {
    const h = document.documentElement; let fs = A11Y.get('fs', 'n');
    if (fs === 'xl') { fs = 'l'; A11Y.set('fs', 'l'); }   // Extra large was removed: it becomes Large
    h.classList.toggle('fs-l', fs === 'l'); h.classList.toggle('fs-xl', fs === 'xl');
    h.classList.remove('f-easy');                       // the easy-read font option was removed
    h.classList.toggle('hc', A11Y.get('hc', '0') === '1');
  }
  applyA11y();
  (function brandSplash() {                      // PREPFIX logo every time the app opens, on every device
    const t0 = Date.now();
    const hide = () => { const el = document.getElementById('brandsplash'); if (!el) return; el.classList.add('out'); setTimeout(() => el.remove(), 600); };
    const showSchool = () => {                    // the school's name under the PREPFIX logo (remembered from the last visit)
      const el = document.getElementById('brandsplash'); if (!el) return;
      const m = location.pathname.match(/^\/s\/([^\/]+)/) || (pfCode() ? [0, pfCode()] : null); if (!m) return;
      let nm = ''; try { nm = localStorage.getItem('ireri:' + decodeURIComponent(m[1]) + ':sname') || ''; } catch { }
      if (!nm) return; let p = el.querySelector('.bsschool');
      if (!p) { p = document.createElement('b'); p.className = 'bsschool'; const sl = el.querySelector('.bsslogan'); el.insertBefore(p, sl || null); }   // round logo, school, slogan
      p.textContent = nm;
    };
    self.__splashSchool = showSchool;
    if (document.body) showSchool(); else document.addEventListener('DOMContentLoaded', showSchool);
    addEventListener('load', () => setTimeout(hide, Math.max(0, 1700 - (Date.now() - t0))));
    setTimeout(hide, 4000);
  })();
  (function addBrandBar() {                      // frozen footer, always visible
    const add = () => { if (document.getElementById('brandbar')) return; const f = document.createElement('div'); f.id = 'brandbar';
      const SV = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
      f.innerHTML = `<button type="button" id="dkback" class="dk" data-act="back" aria-label="Back">${SV('M15.4 4.6 8 12l7.4 7.4-1.8 1.8L4.4 12l9.2-9.2z')}<em>BACK</em></button>` +
        `<button type="button" id="dkhome" class="dk" data-act="home" aria-label="Home">${SV('M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z')}<em>HOME</em></button>` +
        `<span class="bbmid bbnav"><button type="button" id="bbprev" data-act="prev" aria-label="Previous timetable">${SV('M15.4 4.6 8 12l7.4 7.4-1.8 1.8L4.4 12l9.2-9.2z')}<em>PREVIOUS</em></button><button type="button" id="bbnext" data-act="next" aria-label="Next timetable"><em>NEXT</em>${SV('M8.6 4.6 16 12l-7.4 7.4 1.8 1.8 9.2-9.2-9.2-9.2z')}</button></span>` +
        `<button type="button" id="dkmenu" class="dk" data-act="rail" aria-label="Open menu">${SV('M3 6h18v2.2H3zm0 4.9h18v2.2H3zm0 4.9h18V18H3z')}<em>MENU</em></button>` +
        `<button type="button" id="dkask" class="dk" data-act="tapRead" aria-label="Tap to read aloud">${SV('M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z')}<em>READ</em></button>`; document.body.appendChild(f); };
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  })();
  (function addSignature() {                     // the very bottom line, under MENU / HOME: DEVELOPED BY … ||Success Is Mindset||
    const add = () => { if (document.getElementById('sigbar')) return; const f = document.createElement('div'); f.id = 'sigbar';
      f.innerHTML = `<span>${LOCKED_BRAND}</span><span class="sgc">©Cyrus Ireri</span><span class="sgs">||<b id="sgtype"></b><i class="sgcur"></i>||</span>`;
      document.body.appendChild(f);
      const el = f.querySelector('#sgtype'), still = document.documentElement.hasAttribute('data-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (still) { el.textContent = SLOGAN; return; }
      let k = 0;                                   // typed gently, letter by letter; it stays a while, then types again
      const step = () => { k++; el.textContent = SLOGAN.slice(0, k); setTimeout(k < SLOGAN.length ? step : () => { setTimeout(() => { k = 0; el.textContent = ''; setTimeout(step, 600); }, 7000); }, 140); };
      setTimeout(step, 900); };
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  })();
  // a picture that is missing is simply left out (no inline code in the page: the security policy forbids it)
  document.addEventListener('error', e => {
    const t = e.target; if (!t || t.tagName !== 'IMG' || !t.dataset || !t.dataset.gone) return;
    const x = t.dataset.gone === 'fig' ? t.closest('figure') : t; if (x) x.remove();
  }, true);
  (function appLike() {                          // behaves like an installed app: pinch to zoom is allowed
    const m = document.querySelector('meta[name="viewport"]');
    if (m) m.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
    document.documentElement.classList.add('applike');
    document.addEventListener('gesturestart', e => { if (e.target.closest && e.target.closest('#gridwrap, .dayview')) e.preventDefault(); });   // timetables have their own pinch zoom
    let lastT = 0;
    document.addEventListener('touchend', e => {                                   // no double-tap zoom
      const n = Date.now(); if (n - lastT < 300 && !e.target.closest('input,textarea,select')) e.preventDefault(); lastT = n;
    }, { passive: false });
  })();
  // (the diagonal © watermark on screen timetables is gone: the school's seal marks them now)
  (function addStarPulseStyle() {
    const st = document.createElement('style');
    st.textContent = `@keyframes starPulse{0%,100%{transform:scale(1);filter:drop-shadow(0 0 0 rgba(255,193,7,0))}50%{transform:scale(1.3);filter:drop-shadow(0 0 8px rgba(255,193,7,.95)) drop-shadow(0 0 16px rgba(255,193,7,.6))}}` +
      `.vnv.star.pulse{animation:starPulse 1.4s ease-in-out infinite;color:#f5b301}` +
      `@media (prefers-reduced-motion: reduce){.vnv.star.pulse{animation:none;filter:drop-shadow(0 0 8px rgba(255,193,7,.95))}}`;
    (document.head || document.documentElement).appendChild(st);
  })();
  (function addSwapCompareStyle() {
    const st = document.createElement('style');
    st.textContent = `.swcmp{text-align:left;margin:12px 0 2px;border-top:1px dashed var(--line);padding-top:8px;color:var(--ink)}` +
      `.swcmp h4{margin:0 0 4px;font-size:13px;color:var(--navy)}` +
      `.swlg{font-size:11px;color:var(--muted);margin:0 0 6px}.swlg .lg{display:inline-block;width:13px;height:13px;border-radius:4px;vertical-align:-2px;margin:0 2px 0 6px}` +
      `.swlg .lg:first-child{margin-left:0}` +
      `.swblk{margin:0 0 12px}.swblk .who{display:flex;align-items:center;gap:6px;font-weight:800;font-size:14px;color:var(--navy)}` +
      `.swcode{display:inline-block;min-width:26px;padding:1px 6px;border-radius:7px;background:var(--navy);color:#fff;font-size:12px;text-align:center}` +
      `.swmv{margin:3px 0 5px;font-size:12px;line-height:1.35;color:var(--muted)}.swmv b{color:var(--ink)}` +
      `.swgw{overflow-x:auto}.swg{width:100%;border-collapse:separate;border-spacing:2px;table-layout:fixed;font-size:10px}` +
      `.swg th{font-size:10px;font-weight:700;color:var(--muted);padding:1px 0;text-align:center}.swg th.lh{width:24px}` +
      `.swg td{height:34px;border-radius:6px;background:#fff;border:1px solid var(--line);text-align:center;vertical-align:middle;padding:1px;overflow:hidden;line-height:1.1;color:var(--ink)}` +
      `.swg td b,.swg td i{display:block;font-style:normal;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.swg td i{font-size:9px;color:var(--muted)}` +
      `.swg td.fr{background:transparent;border-color:transparent}.swg td.na{background:var(--soft);color:var(--muted)}.swg td.cont{color:var(--muted);background:var(--soft)}` +
      `.swg td.to,.swlg .lg.to{background:#DFF3EA;border:2px solid var(--green);color:var(--green-2)}.swg td.to i{color:var(--green-2)}` +
      `.swg td.from,.swlg .lg.from{background:#EEF3FF;border:2px dashed #3B6FD4;color:#1E4BA8;font-size:9px}` +
      `.swok{margin:4px 0 0;font-size:12px;font-weight:700;color:var(--green-2)}.swok.warn{color:#B03A2E}` +
      `.swg{border-collapse:collapse;border-spacing:0;border:2px solid var(--navy);background:#fff}` +
      `.swg th,.swg td{border:1px solid #8E9BB3}.swg tr:first-child th{background:var(--navy);color:#fff;padding:4px 0;font-size:10.5px}.swg tr:first-child th:first-child{background:var(--navy)}` +
      `.swg th.lh{width:50px;background:#EEF2F8;color:var(--navy);padding:2px 1px;line-height:1.15;white-space:normal}.swg th.lh b{display:block;font-size:10px}.swg th.lh small{display:block;font-size:8.5px;font-weight:600;color:#3D4A63;white-space:normal;word-break:break-word}` +
      `.swg td{border-radius:0;height:38px}.swg td.fr{background:#fff;border-color:#8E9BB3}.swg td.na,.swg td.cont{border-color:#8E9BB3}` +
      `.swg td.to{border:2px solid var(--green)}.swg td.from{border:2px dashed #3B6FD4}.swg td.need{box-shadow:inset 0 0 0 2px #E8891C}` +
      `.swg td.lk{cursor:pointer}.swg td.lk:active{filter:brightness(.92)}.swg td.need,.swlg .lg.need{box-shadow:inset 0 0 0 2px #E8891C;background:#FFF4E5}.swg tr:first-child th.pday{background:#E8891C;color:#fff}` +
      `.cvseg button{white-space:normal;line-height:1.2}` +
      `.bdtile h4{display:flex;align-items:center;gap:.35em}.bdtile h4 span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bddbl{flex:0 0 auto;margin-left:auto;font-style:normal;font-size:.62em;font-weight:800;letter-spacing:.04em;background:#E8891C;color:#fff;border-radius:.4em;padding:.15em .45em;white-space:nowrap}` +
      `.bdtile.bdhi{border-color:#E8891C;box-shadow:0 0 0 .22em #E8891C;animation:bdhi 1.2s ease-in-out 3}@keyframes bdhi{50%{box-shadow:0 0 0 .45em rgba(232,137,28,.45)}}.bdhitag{display:block;font-size:.62em;font-weight:800;color:#B25E00;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}` +
      `.bdfind{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 6px}.bdfind .btn{font-weight:800}.bdhibar{display:flex;align-items:center;gap:8px;flex:1;min-width:0;background:#FFF4E5;border:1.5px solid #E8891C;border-radius:10px;padding:4px 8px;font-size:13px}.bdhibar b{white-space:nowrap}.bdhibar span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` +
      `.wlist{list-style:none;margin:8px 0 0;padding:0;max-height:52vh;overflow:auto;border:1.5px solid var(--line);border-radius:12px}.wlist li{border-top:1px solid var(--line)}.wlist li:first-child{border-top:0}.wlist button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#fff;border:0;padding:9px 10px;font:inherit;cursor:pointer;color:var(--ink)}.wlist button:active{background:#EEF2F8}.wlist .nm{flex:1;min-width:0}.wlist .nm b{display:block;font-size:14px}.wlist .nm small{display:block;font-size:12px;color:#3D4A63;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wst{flex:0 0 auto;font-size:11px;font-weight:800;border-radius:8px;padding:3px 7px;white-space:nowrap}.wst.in{background:#EAF1FF;color:#1D4ED8}.wst.fr{background:#1E8E3E;color:#fff}.wst.off{background:#EEF0F4;color:#5B667A}` +
      `.wbig{border:2px solid var(--navy);border-radius:14px;padding:12px;margin:8px 0;background:#fff}.wbig h4{margin:0 0 6px;font-size:18px;color:var(--navy)}.wbig .wnow{font-size:17px;font-weight:800;margin:4px 0}.wbig .wnow.fr{color:#1E8E3E}.wbig p{margin:4px 0}` +
      `.mdhead{position:sticky;top:0;z-index:20;box-shadow:0 3px 10px rgba(11,27,54,.18)}.mdhead .vtop{position:static}.mdhead .mbar{padding-bottom:6px}` +
      `.mdsec{scroll-margin-top:calc(var(--mdh,120px) + 8px);border:1.5px solid var(--line);border-radius:12px;margin:0 0 10px;background:#fff;overflow:hidden}.mdsec.now{border:2.5px solid #1E8E3E;box-shadow:0 0 0 3px rgba(30,142,62,.15)}.mdsec>h4{margin:0;display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--navy);color:#fff;font-size:15px}.mdsec.now>h4{background:#1E8E3E}.mdsec>h4 small{font-weight:600;opacity:.9}.mdsec>h4 .curtag{margin-left:auto}` +
      `.mdgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;padding:8px}.mdc{display:flex;flex-direction:column;gap:2px;text-align:left;border:1.5px solid var(--hl,#8E9BB3);background:var(--fb,#fff);border-radius:9px;padding:6px 7px;min-width:0;font:inherit;color:var(--ink);cursor:pointer}.mdc b{font-size:13px;color:var(--navy);display:flex;gap:4px;align-items:center}.mdc b i{margin-left:auto;font-style:normal;font-size:9.5px;background:#E8891C;color:#fff;border-radius:5px;padding:1px 4px}.mdc span{font-size:13.5px;font-weight:800;overflow-wrap:anywhere}.mdc small{font-size:11.5px;color:#3D4A63;overflow-wrap:anywhere}.mdc.off{background:#F4F6FA;border-style:dashed;cursor:default}.mdc.off span{color:#8A94A8;font-weight:600}.mdbrk{margin:0 0 10px;padding:6px 10px;border-radius:10px;background:#F4E9CC;color:#6B4E00;font-weight:800;font-size:13px}.mdbrk small{font-weight:600}` +
      `.cvlist .row{border-left:5px solid #1E8E3E}.bd.fr{background:#1E8E3E!important;color:#fff!important;font-weight:800;font-size:12px;padding:3px 8px}.cvlen{display:flex;flex-wrap:wrap;align-items:center;gap:6px;border-radius:10px;padding:8px 10px;margin:6px 0 8px;font-weight:800;font-size:14px}.cvlen.one{background:#EAF1FF;color:#1D4ED8;border:1.5px solid #3B6FD4}.cvlen.two{background:#FFF4E5;color:#8A4B00;border:1.5px solid #E8891C}.cvlen small{font-weight:600;font-size:12.5px;width:100%}` +
      `.cvneed2{background:#FDECEC;border:2px solid #C62828;color:#8E1B1B;border-radius:12px;padding:10px;margin:8px 0;font-weight:800}.cvneed2 small{display:block;font-weight:600;margin-top:3px}.cvhalf{margin:10px 0 4px;font-size:14px;color:var(--navy)}.cvsplit{margin:8px 0;border:1.5px dashed #E8891C;border-radius:12px;padding:6px 10px;background:#FFFBF4}.cvsplit summary{font-weight:800;color:#8A4B00;cursor:pointer;padding:4px 0}` +
      `body details.ttfold,body details.homemore{margin:10px 0}body details.ttfold>summary,body details.homemore>summary{display:flex!important;align-items:center;justify-content:space-between!important;gap:10px;list-style:none;padding:12px 14px!important;border-radius:12px;background:#12284C;color:#fff;font-size:16px}body details.ttfold>summary::-webkit-details-marker,body details.homemore>summary::-webkit-details-marker{display:none}body details.ttfold>summary i::after,body details.homemore>summary i::after{content:'Show ▼';font-style:normal;white-space:nowrap;background:#FFD54A;color:#12284C;border-radius:8px;padding:5px 10px;font-size:14px}body details.ttfold[open]>summary i::after,body details.homemore[open]>summary i::after{content:'Hide ▲'}body details.ttfold[open]>summary,body details.homemore[open]>summary{margin-bottom:8px}` +
      `.demobx{background:#FFF6D6;border:2px solid #C9A227;border-radius:16px;padding:12px 14px;margin:0 0 12px;color:#12284C}.demobx b{font-size:17px}.demobx p{margin:4px 0 10px;font-size:14px;line-height:1.45}.demobx .btnrow{display:flex;flex-wrap:wrap;gap:8px}.demobx .btn{margin:0;text-decoration:none}html.theme-dark .demobx{background:#2B2410;color:#FFF3CF}.now-me{grid-template-columns:minmax(0,1fr)}.now-me>div{min-width:0}.now-me span,.now-me b,.tclasses.lsum li,.tclasses.lsum span{overflow-wrap:anywhere}.now-me em{display:inline-block}.optrow{min-width:0;max-width:100%}.optrow>#mk,.optrow>#mpart{display:flex!important;flex-wrap:wrap;width:100%;max-width:100%;box-sizing:border-box;row-gap:4px}#mpart>button,#mk>button{flex:1 1 auto;padding-left:8px!important;padding-right:8px!important}.ttrow{max-width:100%;box-sizing:border-box;min-width:0;flex-wrap:wrap}@media(max-width:345px){.ttrow .ttn{flex:1 1 170px!important}}.demotr .tdn{margin-left:auto;flex:none;width:26px;height:26px;border-radius:50%;background:#1E7F5C;color:#fff;font:800 15px/26px Poppins,Arial;text-align:center}.demotr .trnx{outline:2px solid #C9A227;outline-offset:-2px;border-radius:12px}#tourbar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(72px + var(--safe-b,0px));margin-bottom:var(--sigh);z-index:40;width:min(560px,96vw);box-sizing:border-box;display:flex;align-items:center;gap:6px;padding:6px;background:#0B1B36;color:#fff;border:2px solid #C9A227;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.4)}#tourbar span{flex:1;min-width:0;text-align:center;line-height:1.2}#tourbar small{display:block;font-size:12px;color:#FFD86B}#tourbar b{display:block;font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tourbar button{flex:none;min-height:44px;padding:0 10px;border-radius:12px;border:2px solid #C9A227;background:#1B2F55;color:#fff;font:800 13px Poppins,Arial;cursor:pointer}#tourbar .nx{background:#F2C94C;color:#12284C}#tourbar .tx{border:0;background:none;padding:0 8px;font-size:16px}body.capon #tourbar,html.smpon #tourbar,html.pgfull #tourbar,body.fullv #tourbar,body.force-land #tourbar{display:none}body.touron:not(.fullv):not(.force-land) #app::after{content:;display:block;height:84px}@media print{#tourbar{display:none}}.demotr{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:2px 10px;margin:0 0 10px}` +
      `.t-board .tic{background:#0E7C86}.bdtop{align-items:center;gap:10px}.bdclock{font-size:clamp(20px,3.2vw,44px);font-weight:800;color:#fff;margin-left:auto;white-space:nowrap}` +
      `.bdpage{padding-bottom:6px;max-width:none!important;width:auto}.bdg{margin:14px 0 6px}.bdgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.bdfit{gap:clamp(4px,.7vmin,10px)}.bdfit .bdtile{font-size:1em;min-height:0;overflow:hidden;gap:.3em;padding:.45em;border-radius:.6em}.bdfit .bdnow{padding:.35em .5em;flex:1 1 auto;min-height:0;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:.15em}.bdfit .bdnow b{line-height:1.15;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}.bdfit .bdnow span{line-height:1.25;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.bdfit .bdnow small{line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bdfit .bdnow em{align-self:flex-start}.bdfit .bdtile h4{flex:0 0 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bdfit .bdtile h4{font-size:1.1em;line-height:1.1}.bdshort .bdnow em,.bdshort .bdnow small{display:none}.bdshort .bdnow span{-webkit-line-clamp:1}.bdshort .bdtile{gap:.2em;padding:.3em}.bdshort .bdpager{margin:0 0 3px;gap:4px}.bdshort .bddot{min-width:24px;height:24px;font-size:11px}.bdshort .bdpager .btn{padding:2px 8px;min-height:0}.bdtop.bdshort{padding-top:4px;padding-bottom:4px}.bdtop.bdshort h2{font-size:15px}.bdtop.bdshort p{font-size:11px}.bdtop.bdshort .bdclock{font-size:22px}.bdtop.bdshort .btn{padding:3px 8px;min-height:0}.bdpager{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 8px}.bddot{min-width:30px;height:30px;border-radius:15px;border:1.5px solid var(--navy);background:#fff;color:var(--navy);font-weight:800;cursor:pointer}.bddot.on{background:var(--navy);color:#fff}.bdsecs{margin-left:auto}` +
      `@media (min-width:1400px){.bdgrid{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}.bdtile{font-size:1.15em}}` +
      `.bdtile{display:flex;flex-direction:column;gap:6px;text-align:left;background:#fff;border:2px solid var(--navy);border-radius:12px;padding:8px;cursor:pointer;color:var(--ink);font:inherit;min-width:0}` +
      `.bdtile h4{margin:0;font-size:1.15em;font-weight:800;color:var(--navy);letter-spacing:.02em}` +
      `.bdnow,.bdnext{border-radius:8px;padding:6px 8px;min-width:0}.bdnow{background:var(--fb,#EAF1FF);border:1.5px solid var(--hl,#3B6FD4)}.bdnext{background:#F5F7FA;border:1px dashed #8E9BB3}` +
      `.bdnow small,.bdnext small{display:block;font-size:.68em;font-weight:800;letter-spacing:.06em;color:#3D4A63}.bdnow b{display:block;font-size:1.05em;font-weight:800;color:#000;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` +
      `.bdnext b{display:block;font-size:.92em;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bdnow span,.bdnext span{display:block;font-size:.78em;color:#1F2A44;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` +
      `.bdnow em{display:inline-block;margin-top:2px;font-style:normal;font-size:.72em;font-weight:700;background:#fff;border-radius:6px;padding:0 5px}.bdfree{background:#F0F2F5;border:1.5px solid #C9D1DE}.bdfree b{color:#5B667A}.bdnone b{color:#5B667A;font-weight:600}` +
      `.otot{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px}.otot div{padding:8px 2px}.otot b{font-size:20px}.otot small{font-size:10px}` +
      `.olist{list-style:none;margin:8px 0;padding:0;border:1.5px solid var(--navy);border-radius:12px;overflow:hidden;background:#fff}` +
      `.orow{display:flex;align-items:center;gap:8px;padding:9px 10px;border-top:1px solid var(--line)}.orow:first-child{border-top:0}.orow:nth-child(even){background:#F6F8FB}.orow.mine{background:#EAF7F0}` +
      `.ono{width:26px;flex:0 0 26px;font-weight:800;color:var(--navy);text-align:right}.onm{flex:1;min-width:0}.onm b{display:block;font-size:14px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.onm small{display:block;font-size:12px;color:var(--muted)}` +
      `.odev{flex:0 0 auto;font-size:13px;font-weight:700;color:var(--navy);white-space:nowrap}.odev span{margin-left:6px}.orow .btn{flex:0 0 auto}` +
      `.swrap{margin:0 0 10px}.swrap .school{margin-bottom:0;border-bottom-left-radius:0;border-bottom-right-radius:0}.slink{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 10px;background:#EEF2F8;border:1px solid var(--line);border-top:0;border-radius:0 0 12px 12px}` +
      `.slurl{flex:1 1 180px;min-width:0;font-size:12px;font-weight:700;color:var(--navy);word-break:break-all}.t-schools .tic{background:#12284C}` +
      `.swall{margin:4px 0 0;padding:8px 10px;border-radius:10px;background:#DFF3EA;border:1.5px solid var(--green);color:var(--green-2);font-weight:800;font-size:13px}` +
      `html.theme-dark .swg td{background:#16233d;border-color:#2b3b5c;color:#E7ECF5}html.theme-dark .swg td.fr{background:transparent;border-color:transparent}` +
      `html.theme-dark .swg td.to,html.theme-dark .swlg .lg.to{background:#12382c;border-color:#2f9a70;color:#BFEBD9}html.theme-dark .swg td.to i{color:#BFEBD9}` +
      `html.theme-dark .swg td.from,html.theme-dark .swlg .lg.from{background:#16294f;border-color:#5b86e0;color:#CFE0FF}` +
      `html.theme-dark .swg td.na,html.theme-dark .swg td.cont{background:#101a2e}html.theme-dark .swall{background:#12382c;border-color:#2f9a70;color:#BFEBD9}`;
    (document.head || document.documentElement).appendChild(st);
  })();
  (function addSwapCodeStyle() {
    const st = document.createElement('style');
    st.textContent = `.swcell.sw.tc{font-size:11px;font-weight:800;letter-spacing:0;padding:0 1px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1}` +
      `.swview .swback{margin-top:6px}`;
    (document.head || document.documentElement).appendChild(st);
  })();
  const DATA_CACHE = 'ireri-data-v2';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const I = {
    back: 'M15.5 4.5 8 12l7.5 7.5-1.4 1.4L5.2 12l8.9-8.9 1.4 1.4Z',
    more: 'M12 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm0 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm0 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z',
    bell: 'M12 22a2.5 2.5 0 0 0 2.4-2h-4.8a2.5 2.5 0 0 0 2.4 2Zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z',
    star: 'm12 17.3 6.2 3.7-1.6-7 5.4-4.7-7.2-.6L12 2 9.2 8.7 2 9.3l5.4 4.7-1.6 7L12 17.3Z',
    starO: 'm12 15.4-3.8 2.3 1-4.3-3.3-2.9 4.4-.4L12 6.1l1.7 4 4.4.4-3.3 2.9 1 4.3L12 15.4ZM22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2l5.5 4.7L5.8 21 12 17.3l6.2 3.7-1.6-7.1L22 9.2Z',
    search: 'M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z',
    refresh: 'M17.7 6.3A8 8 0 1 0 20 12h-2a6 6 0 1 1-1.8-4.3L13 11h7V4l-2.3 2.3Z',
    clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1 5v6l5 3 1-1.6-4-2.4V7h-2Z',
    tv: 'M3 4h18v12H3V4Zm2 2v8h14V6H5Zm3 12h8v2H8v-2Z',
    share: 'M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1Z',
    install: 'M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3V3ZM4 18h16v2H4v-2Z',
    info: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1 8v7h2v-7h-2Zm0-3v2h2V7h-2Z',
    chev: 'm9 6 6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6L9 6Z',
    prev: 'M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6 4.6-4.6Z',
    next: 'M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6-4.6 4.6Z',
    save: 'M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 2v4h8V5H7Zm5 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
    print: 'M7 3h10v4H7V3Zm-2 5h14a2 2 0 0 1 2 2v6h-4v4H7v-4H3v-6a2 2 0 0 1 2-2Zm4 7v3h6v-3H9Z',
    teacher: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z',
    classes: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 13c-3 0-6 1.5-6 4v2h12v-2c0-2.5-3-4-6-4Zm8 0c-.5 0-1 0-1.5.1 1 .8 1.5 1.8 1.5 2.9v3h6v-2c0-2.5-3-4-6-4Z',
    lab: 'M9 3h6v2h-1v4.3l5.6 9.3A2 2 0 0 1 17.9 21H6.1a2 2 0 0 1-1.7-3.4L10 9.3V5H9V3Zm3 8.2L8.6 17h6.8L12 11.2Z',
    grid: 'M3 4h18v16H3V4Zm2 2v3h4V6H5Zm6 0v3h4V6h-4Zm6 0v3h2V6h-2ZM5 11v3h4v-3H5Zm6 0v3h4v-3h-4Zm6 0v3h2v-3h-2ZM5 16v2h4v-2H5Zm6 0v2h4v-2h-4Zm6 0v2h2v-2h-2Z',
    free: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1.2 13.6 6.4-6.4-1.4-1.4-5 5-2.4-2.4L7 11.8l3.8 3.8Z',
    cover: 'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 2c-2.7 0-6 1.3-6 3.5V19h7.5v-2.5c0-1 .4-2 1.2-2.8A9 9 0 0 0 8 13Zm8 0c-2.7 0-6 1.3-6 3.5V19h12v-2.5c0-2.2-3.3-3.5-6-3.5Z',
    swap: 'M7 7h10.2l-2.6-2.6L16 3l5 5-5 5-1.4-1.4L17.2 9H7V7Zm10 10H6.8l2.6 2.6L8 21l-5-5 5-5 1.4 1.4L6.8 15H17v2Z',
    pin: 'M12 2a7 7 0 0 1 7 7c0 5.2-7 13-7 13S5 14.2 5 9a7 7 0 0 1 7-7Zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
    rotate: 'M16.48 2.52c3.27 1.55 5.61 4.72 5.97 8.48h1.5C23.44 4.84 18.29 0 12 0l-.66.03 3.81 3.81 1.33-1.32zm-6.25-.77c-.59-.59-1.54-.59-2.12 0L1.75 8.11c-.59.59-.59 1.54 0 2.12l12.02 12.02c.59.59 1.54.59 2.12 0l6.36-6.36c.59-.59.59-1.54 0-2.12L10.23 1.75zm4.6 19.44L2.81 9.17l6.36-6.36 12.02 12.02-6.36 6.36zm-7.31.29C4.25 19.94 1.91 16.76 1.55 13H.05C.56 19.16 5.71 24 12 24l.66-.03-3.81-3.81-1.33 1.32z',
    chart: 'M4 20V10h4v10H4Zm6 0V4h4v16h-4Zm6 0v-7h4v7h-4Z',
    home: 'M12 3 2 12h3v8h5v-5h4v5h5v-8h3L12 3Z',
    wa: 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z',
  };
  // TILE PICTURES: every tool has its own, one that says its name (an umbrella for Get cover, a cup for Free teachers). White on the tile's
  // colour; the soft parts are half white, and a little gold or red draws the eye.
  const ST = (d, w = 2, x = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`, SOFT = 'opacity=".5"', GOLDI = '#FFD54A';
  const TI = {
    me: `<path d="M5 2.500h13a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4.500a2 2 0 0 1 2-2zM5 8v2.300h3.500V8zm5 0v2.300h8V8zm-5 4v2.300h3.500V12zm5 0v2.300h8V12zm-5 4v2.300h3.500V16z" fill-rule="evenodd"/><circle cx="17" cy="16.800" r="6.300" fill="var(--tb,#F2B705)"/><path d="m17 11.800 1.600 3.200 3.500.5-2.500 2.500.6 3.500-3.200-1.700-3.200 1.700.6-3.500-2.500-2.500 3.500-.5z"/>`,
    teachers: `<rect x="9" y="2.500" width="13.500" height="10.500" rx="1.600" ${SOFT}/><circle cx="6" cy="8.600" r="3"/><path d="M.8 21c0-4.300 2-7.300 5.200-7.300 1.500 0 2.700.6 3.600 1.800L9.900 21z"/>${ST('M8.600 15.400 15.500 7.500', 2)}`,
    classes: `<g opacity=".6"><circle cx="5.300" cy="6.800" r="2.500"/><path d="M1 14.500c0-2.900 1.700-4.600 4.300-4.600s4.300 1.700 4.300 4.600z"/><circle cx="18.700" cy="6.800" r="2.500"/><path d="M14.400 14.500c0-2.900 1.700-4.600 4.300-4.600s4.300 1.700 4.300 4.600z"/></g><circle cx="12" cy="7.600" r="3"/><path d="M6.800 15.500c0-3 2-4.300 5.200-4.300s5.200 1.300 5.200 4.300z"/><path d="M1.500 15.500h21V18h-21z" fill="#FFD54A"/><path d="M3.500 18h2.200v4H3.500zm14.800 0h2.200v4h-2.200z"/>`,
    master: `<path d="M12 1.300 1.300 7.800l1.200 1.900L12 4l9.500 5.700 1.200-1.900z"/><path d="M12 5.800 3.500 10.900V22h17V10.900z" opacity=".35"/><path d="M5.300 11.700h3.800v2.700H5.300zM14.900 11.700h3.800v2.700h-3.800zM10.100 15.300h3.800V18h-3.800zM5.300 18.900h3.800v2.200H5.300z"/><path d="M10.100 11.700h3.800v2.700h-3.800zM5.300 15.300h3.800V18H5.300zM14.900 18.900h3.800v2.200h-3.800z" fill="#FFD54A"/><path d="M14.900 15.300h3.800V18h-3.800zM10.100 18.900h3.800v2.200h-3.800z" fill="#7FE3C4"/>`,
    rooms: `<path d="M9 2h6v2h-1v5l5.600 9.500A2.300 2.300 0 0 1 17.600 22H6.400a2.300 2.300 0 0 1-2-3.500L10 9V4H9z" ${SOFT}/><path d="M7.700 15h8.600l2.200 3.800a1.200 1.200 0 0 1-1 1.800H6.500a1.200 1.200 0 0 1-1-1.800z"/><circle cx="18.500" cy="5" r="1.500" fill="${GOLDI}"/><circle cx="20.500" cy="9" r="1.100" fill="${GOLDI}"/>`,
    board: `<path d="M4 4h16a2 2 0 0 1 2 2v9.500a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm.3 2.200v9h15.400v-9z" fill-rule="evenodd"/><path d="M8 19h8v2H8z"/><path d="M6 11h3v3H6zm4.500-1.600h3V14h-3zM15 11h3v3h-3z" ${SOFT}/><circle cx="17.300" cy="8.300" r="1.700" fill="#FF6B6B"/>`,
    free: `<path d="M3.500 10h13.700v5.500A5.500 5.500 0 0 1 11.700 21H9a5.500 5.500 0 0 1-5.500-5.500z"/>${ST('M17.200 11.700h1.300a2.500 2.500 0 0 1 0 5h-1.700', 2)}${ST('M7.300 7.300c-1-1.400 1-2.200 0-3.800M11 7.300c-1-1.400 1-2.200 0-3.800M14.600 7.300c-1-1.400 1-2.200 0-3.800', 1.600, 'opacity=".65"')}`,
    cover: `<path d="M12 2.500C6.200 2.500 1.800 6.700 1.500 12.300c1-1.100 2.200-1.600 3.500-1.600s2.600.6 3.500 1.800c.9-1.200 2.100-1.800 3.500-1.800s2.600.6 3.500 1.800c.9-1.200 2.200-1.800 3.500-1.800s2.500.5 3.500 1.600C22.200 6.700 17.800 2.500 12 2.500z"/>${ST('M12 11v7.700a2.200 2.200 0 0 0 4.400 0', 2)}<circle cx="6.300" cy="16.300" r="1.700" fill="${GOLDI}"/><path d="M3 21.700c0-2 1.400-3.200 3.300-3.200s3.300 1.200 3.300 3.200z" fill="${GOLDI}"/>`,
    covtt: `<path d="M8.500 3.500h7V6h-7zM6 4.500h1.500V7h9V4.500H18a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.500a2 2 0 0 1 2-2zM12 10v1.700h5V10zm0 5.500v1.700h5v-1.700z" fill-rule="evenodd"/><path d="m6.500 10.900 1.500 1.500 2.600-2.900M6.500 16.400l1.500 1.500 2.600-2.900" fill="none" stroke="var(--tb,#00796B)" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>`,
    swap: `<circle cx="5" cy="11" r="2.500"/><path d="M.8 18.500c0-2.700 1.700-4.300 4.200-4.300s4.200 1.600 4.200 4.300z"/><g ${SOFT}><circle cx="19" cy="11" r="2.500"/><path d="M14.800 18.500c0-2.700 1.700-4.300 4.200-4.300s4.200 1.600 4.200 4.300z"/></g><path d="M7 5.500h8.500M13.300 3l2.700 2.500L13.300 8M17 21.700H8.500M10.700 19.200 8 21.700l2.700 2.300" transform="translate(0 -.8)" fill="none" stroke="${GOLDI}" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/>`,
    where: `<path d="M12 1.500a7.700 7.700 0 0 0-7.700 7.700c0 5.600 7.700 13.300 7.700 13.300s7.700-7.700 7.700-13.300A7.700 7.700 0 0 0 12 1.500zm0 2a5.700 5.700 0 1 1 0 11.400 5.700 5.700 0 0 1 0-11.400z" fill-rule="evenodd"/><circle cx="12" cy="7.400" r="1.900" fill="${GOLDI}"/><path d="M8.300 12.700c.3-1.900 1.700-2.900 3.700-2.900s3.400 1 3.700 2.900a5.600 5.600 0 0 1-7.400 0z" fill="${GOLDI}"/>`,
    meet: `<ellipse cx="12" cy="13" rx="6.300" ry="3.700"/><g opacity=".75"><circle cx="12" cy="5.500" r="2.600"/><circle cx="3.500" cy="9.800" r="2.500"/><circle cx="20.500" cy="9.800" r="2.500"/><circle cx="5.700" cy="18.900" r="2.700"/><circle cx="18.300" cy="18.900" r="2.700"/></g><path d="m9.900 13 1.500 1.400 2.700-2.700" fill="none" stroke="var(--tb,#5E35B1)" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>`,
    analysis: `${ST('M3.200 17.500a8.800 8.800 0 0 1 17.600 0', 3.400, SOFT)}<path d="M3.200 17.500A8.800 8.800 0 0 1 12 8.700" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round"/><path d="M12 17.500 17 11" stroke="${GOLDI}" stroke-width="2.400" stroke-linecap="round"/><circle cx="12" cy="17.500" r="2.500"/>`,
    ask: `<rect x="8.700" y="2" width="6.600" height="12" rx="3.300"/>${ST('M5.500 11a6.500 6.500 0 0 0 13 0M12 17.700V21M8.500 21.500h7', 2)}<path d="M2.300 7.500v5M21.700 7.500v5" fill="none" stroke="${GOLDI}" stroke-width="2" stroke-linecap="round"/>`,
    schools: `<path d="M12 3 7.500 6v15h9V6zm-1.700 5.300h3.400v2.400h-3.400zm0 4.300h3.400V15h-3.400zM10.500 21v-3.700h3V21z" fill-rule="evenodd"/><path d="M1.500 11H6.300v10H1.500zm16.200 0h4.800v10h-4.800z" opacity=".6"/><circle cx="12" cy="2.600" r="1.400" fill="${GOLDI}"/>`,
    cal: `<path d="M7 1.800h2V4h6V1.800h2V4h2a2 2 0 0 1 2 2v4.600a6 6 0 0 0-8.300 9.900H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zM5.300 9v2.300h2.500V9zm4.300 0v2.300h2.500V9zm-4.300 4.500v2.300h2.500v-2.300z" fill-rule="evenodd"/><path d="M17 11.700c-2 0-3.300 1.500-3.300 3.400v2.400l-1.200 1.700h9l-1.200-1.700v-2.400c0-1.900-1.300-3.400-3.300-3.400zM15.500 20a1.500 1.500 0 0 0 3 0z" fill="${GOLDI}"/>`,
    review: `<path d="M4 2.500h16a2.200 2.200 0 0 1 2.200 2.200v11a2.200 2.200 0 0 1-2.200 2.200h-6.500L8.500 22v-4.100H4a2.200 2.200 0 0 1-2.200-2.200v-11A2.200 2.200 0 0 1 4 2.500z"/><path d="m12 4.700 1.700 3.500 3.800.5-2.800 2.700.7 3.800-3.400-1.800-3.400 1.800.7-3.800-2.800-2.700 3.800-.5z" fill="var(--tb,#C2570C)"/>`,
    print: `<path d="M7 2.500h10V7H7z" ${SOFT}/><path d="M4.500 8h15A2.500 2.500 0 0 1 22 10.500V17h-4v-3H6v3H2v-6.500A2.500 2.500 0 0 1 4.500 8z"/><path d="M7.500 15.500h9V22h-9z"/><path d="M9.300 17.700h5.400M9.300 19.800h3.700" stroke="var(--tb,#455A64)" stroke-width="1.200"/><circle cx="18.600" cy="11" r="1.200" fill="${GOLDI}"/>`,
  };
  const tico = (k, fallback) => TI[k] ? `<svg class="ic tico" viewBox="0 0 24 24" aria-hidden="true">${TI[k]}</svg>` : icon(fallback);
  const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n] || n}"/></svg>`;

  // ------------------------------------------------------------------ schools directory (works with or without a school code)
  // Every school's app reads Cyrus Ireri's list of ALL registered schools (also schools on their own GitHub).
  const DIRECTORY = (self.IRERI_CONFIG && self.IRERI_CONFIG.directory) || 'https://cbcrevisionhub.co.ke/schools.json';
  const schoolHref = x => `${x.site && x.site.startsWith('https://') ? x.site.replace(/\/$/, '') : ''}/s/${encodeURIComponent(x.code)}/`;
  // A school's link to give out: kianderi-sen-school.cbcrevisionhub.co.ke (the code without its last 4 letters; the full
  // code if two schools share a name). A school on a website of its own keeps that site's /s/<code>/ link.
  const NAME_DOMAIN = 'cbcrevisionhub.co.ke';
  function schoolShareLink(x, list) {
    if (x.code === 'demo') return `https://${NAME_DOMAIN}/demo`;
    const site = String(x.site || '').replace(/\/$/, ''), host = site.split('//').pop().split('/')[0].toLowerCase();
    if (site && host !== NAME_DOMAIN && host !== 'www.' + NAME_DOMAIN) return `${site}/s/${encodeURIComponent(x.code)}/`;
    const nice = String(x.code).replace(/-[0-9a-f]{4}$/, ''), twins = (list || []).some(o => o.code !== x.code && String(o.code).replace(/-[0-9a-f]{4}$/, '') === nice);
    return /^[a-z0-9-]{1,80}$/.test(x.code) ? `https://${twins ? x.code : nice}.${NAME_DOMAIN}/` : `https://${NAME_DOMAIN}/s/${encodeURIComponent(x.code)}/`;
  }
  async function fetchSchools() {
    try {
      let r;
      try { r = await fetch(DIRECTORY + '?v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; }
      catch { r = await fetch('/schools.json?v=' + Date.now(), { cache: 'no-store' }); }
      if (!r.ok) throw new Error('x');
      const j = await r.json();
      try { localStorage.setItem('ireri:schools', JSON.stringify(j)); } catch { }
      return j;
    } catch { try { return JSON.parse(localStorage.getItem('ireri:schools') || 'null'); } catch { return null; } }
  }
  function schoolsListHTML(j, cur, q) {
    const list = ((j && j.schools) || []).filter(x => !q || `${x.name} ${x.institution}`.toLowerCase().includes(q.toLowerCase()));
    if (!j) return '<p class="muted center-t">Could not load the list. Check your connection.</p>';
    if (!list.length) return '<p class="muted center-t">No school matches.</p>';
const own = isOwner();
    const all = (j && j.schools) || [];
    return list.map(x => { const link = own && x.code !== cur, t = link ? 'a' : 'div', same = !x.site || x.site.replace(/\/$/, '') === location.origin;
      const share = own ? schoolShareLink(x, all) : '';
      return (own ? '<div class="swrap">' : '') + `<${t} class="school ${x.code === cur ? 'mine' : ''} ${link ? 'olink' : ''}"${link ? ` href="${esc(schoolHref(x))}"${same ? '' : ' target="_blank" rel="noopener"'}` : ''}>
      <span class="av av-classes">${esc(String(x.name).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'S')}</span>
      <span class="nm"><b>${esc(x.name)}</b>${x.code === cur ? ' <i class="me-tag">Your school</i>' : ''}${x.suspended ? ' <i class="me-tag">Suspended</i>' : ''}<small>${esc(x.institution || '')}${x.institution ? ' · ' : ''}${[Number.isFinite(x.teachers) ? x.teachers + ' teachers' : '', Number.isFinite(x.classes) ? x.classes + ' classes' : ''].filter(Boolean).join(' · ')}</small>
      ${x.updated ? `<small>Updated ${esc(fmtDate(x.updated))}</small>` : ''}</span>
      <span class="sstat">${Number.isFinite(x.teachers) ? `<span><b>${x.teachers}</b><small>teachers</small></span>` : ''}${Number.isFinite(x.classes) ? `<span><b>${x.classes}</b><small>classes</small></span>` : ''}</span>${link ? '<span class="sopen">Open ›</span>' : ''}</${t}>` +
      (own ? `<div class="slink"><span class="slurl">${esc(share.replace(/^https:\/\//, ''))}</span><button type="button" class="btn small ghost" data-slcopy="${esc(share)}">Copy link</button><button type="button" class="btn small" data-slshare="${esc(share)}" data-slname="${esc(x.name)}">Share</button></div></div>` : ''); }).join('');
  }
  function wireSchoolSearch(j, cur) {
    const inp = document.getElementById('sq'), box = document.getElementById('slist');
    if (inp && box) inp.addEventListener('input', () => { box.innerHTML = schoolsListHTML(j, cur, inp.value.trim()); });
  }
  // SCHOOLS USING FET: the list Cyrus Ireri keeps in PREPFIX (fet_schools.json on the website)
  let FET = null;
  async function fetchFet() {
    if (FET) return FET;
    try { FET = await (await fetch('/fet_schools.json?v=' + Date.now(), { cache: 'no-store' })).json(); store.set('fet', FET); }
    catch { FET = store.get('fet', null); }
    return FET;
  }
  function fetCount() {
    const j = store.get('fet', null), n = j && j.schools ? j.schools.length : 0;
    fetchFet().then(f => { const el = document.querySelector('.t-schools small'); if (el && f && f.schools) el.textContent = `${f.schools.length} school${f.schools.length === 1 ? '' : 's'}`; });
    return n ? `${n} school${n === 1 ? '' : 's'}` : 'See the list';
  }
  const fetRows = (list, q) => { const k = q.toLowerCase(), L = list.filter(n => !k || n.toLowerCase().includes(k));
    return L.length ? `<ul class="list">${L.map(n => `<li><div class="row"><span class="av av-classes">${esc(String(n).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'S')}</span><span class="nm"><b>${esc(n)}</b></span></div></li>`).join('')}</ul>`
      : '<p class="muted center-t">No school found.</p>'; };
  async function fetPageHTML() {
    const f = await fetchFet(), list = (f && f.schools) || [];
    return { n: list.length, html: `<p class="hint-box">These schools have their timetables made with FET Timetable — the Ultimate Timetabling Solution, prepared by Cyrus Ireri (${esc(LOCKED_CONTACT)}).</p>
      <div class="searchbox">${icon('search')}<input id="fq" type="search" autocomplete="off" placeholder="Search a school…"></div>
      <div id="flist">${fetRows(list, '')}</div>`, wire: () => { const i = document.getElementById('fq'), b = document.getElementById('flist'); if (i && b) i.addEventListener('input', () => { b.innerHTML = fetRows(list, i.value.trim()); }); } };
  }
  // FET TIMETABLE PROGRAM - ITS FEATURES: kept by Cyrus Ireri in PREPFIX (same fet_schools.json). A line ending with
  // ':' is a heading; every other line is one feature.
  async function featPageHTML() {
    const f = await fetchFet(), list = ((f && f.features) || []).map(x => String(x).trim()).filter(Boolean);
    const n = list.filter(x => !/:$/.test(x)).length;
    let out = '', open = false;
    list.forEach(x => {
      if (/:$/.test(x)) { if (open) out += '</ul>'; out += `<h3 class="fethd">${esc(x.replace(/:$/, ''))}</h3><ul class="fetfeat">`; open = true; }
      else { if (!open) { out += '<ul class="fetfeat">'; open = true; } out += `<li><span class="fettick">✓</span><span>${esc(x)}</span></li>`; }
    });
    if (open) out += '</ul>';
    const tel = '254' + LOCKED_CONTACT.replace(/^0/, '');
    const wa = `https://wa.me/${tel}?text=${encodeURIComponent('Hello Cyrus, I would like to know more about FET Timetable, the Ultimate Timetabling Solution.')}`;
    const sch = ((f && f.schools) || []).map(x => String(x).trim()).filter(Boolean);
    // three parts that open with a tap: features, schools, samples (what was open stays open when coming back from a sample)
    const O = state.fetOpen = state.fetOpen || {}, fold = (k, no, t, sub, body) => `<details class="ffold" data-ff="${k}"${O[k] ? ' open' : ''}><summary><i class="lno">${no}</i><span><b>${t}</b><small>${sub}</small></span><em aria-hidden="true"></em></summary><div class="ffin">${body}</div></details>`;
    return { n, html: `<div class="fetlead"><p><b>Cyrus Ireri</b> has been helping schools solve all their timetable challenges and problems using the <b>FET Timetable</b> program.</p>
        <p class="muted small">FET makes the school's timetable: every class, teacher and room, with no clashes. PREPFIX then brings it to the teachers' phones.</p></div>
      ${fold('feat', 1, 'Features', n ? `What FET does for a school · ${n}` : 'What FET does for a school', out || '<p class="muted center-t">Features will be listed here soon.</p>')}
      ${sch.length ? fold('sch', 2, 'Schools benefiting from FET', `${sch.length} schools`, `<ol class="fetsch">${sch.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`) : ''}
      ${fold('smp', sch.length ? 3 : 2, 'Sample timetables', 'See what FET makes: classes, teachers, whole school', '<div id="fetsmp"><p class="muted center-t">Loading the samples…</p></div>')}
      <div class="lcta fetcta"><a class="btn lwa" href="${esc(wa)}" target="_blank" rel="noopener">${icon('wa')} Ask Cyrus about FET</a>
        <a class="btn ghost" href="tel:+${tel}">📞 Call ${esc(LOCKED_CONTACT)}</a></div>` };
  }
  async function renderFet() {
    document.title = 'Ultimate Timetabling Solution';
    app.innerHTML = `${topBar('Ultimate Timetabling Solution', 'Loading…')}<main class="page wide"><p class="muted center-t">Loading…</p></main>`;
    const F = await featPageHTML();
    if (route().name !== 'fet') return;
    app.innerHTML = `${topBar('Ultimate Timetabling Solution', 'Features, schools and samples')}<main class="page wide fetpg">${F.html}</main>`;
    $$('.ffold').forEach(d => d.addEventListener('toggle', () => { state.fetOpen[d.dataset.ff] = d.open; }));
    const S = await fetchSamples(), box = $('#fetsmp'); if (box) box.innerHTML = S ? samplesHTML(S) : '<p class="hint-box">The samples need the internet. Check it and open this page again.</p>';
  }
  // SAMPLE TIMETABLES MADE WITH FET: exactly as FET gives them (samples/index.json, and one pack of pictures for each group). They are
  // read from the website only when opened, and are never saved on the phone.
  const smpGet = async f => { let e = null; for (const b of ['', 'https://cbcrevisionhub.co.ke']) try { const x = await fetch(`${b}/samples/${f}`, { cache: 'no-store' }); if (x.ok) return x; } catch (er) { e = er; } throw e || new Error('samples'); };
  let SMP = null; const smpPack = {};
  async function fetchSamples() { if (!SMP) try { SMP = await (await smpGet('index.json?v=' + Date.now())).json(); } catch { SMP = null; } return SMP; }
  const samplesHTML = S => `<p class="smpin">See how FET gives the timetables, before they are imported into PREPFIX. Tap one to open it.</p>
      <div class="smps">${S.sets.map((s, i) => `<section class="smp"><header><i class="lno">${i + 1}</i><span><b>${esc(s.t)}</b><small>${esc(s.d)}</small></span></header>
        <div class="smpk">${s.k.map(k => `<button type="button" data-go="fet/${esc(s.id)}/${esc(k.k)}"><b>${esc(k.t)}</b><small>${k.n} ${esc(k.u)}</small></button>`).join('')}</div></section>`).join('')}</div>`;
  async function renderSample(id, kind) {
    document.documentElement.classList.remove('smpon'); (state.fetOpen = state.fetOpen || {}).smp = true;      // back from a sample: the samples are open
    document.title = 'Sample timetables from FET';
    const still = () => { const x = route(); return x.name === 'fet' && x.set === id && x.kind === kind; };
    app.innerHTML = `${topBar('Sample timetables from FET', 'Opening…')}<main class="page wide"><p class="muted center-t">Opening the sample…</p></main>`;
    const S = await fetchSamples(), s = S && S.sets.find(x => x.id === id), k = s && s.k.find(x => x.k === kind); if (!still()) return;
    let P = smpPack[id + kind];
    try {
      if (!k) throw 0;
      if (!P) {                                              // the pack: 4 bytes (length of the list), the list, then the pictures
        const buf = await (await smpGet(`${id}-${kind}.bin?v=${k.v}`)).arrayBuffer(), n = new DataView(buf).getUint32(0), L = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))).items; let at = 4 + n;
        P = smpPack[id + kind] = L.map(x => { const url = URL.createObjectURL(new Blob([new Uint8Array(buf, at, x.b)], { type: 'image/webp' })); at += x.b; return { ...x, url }; });
      }
    } catch { if (still()) app.innerHTML = `${topBar('Sample timetables from FET', 'Not opened')}<main class="page wide"><p class="hint-box">This sample needs the internet. Check it and try again.</p><button class="btn wide" data-go="fet">‹ All samples</button></main>`; return; }
    if (!still()) return;
    let i = 0, z = 1;
    app.innerHTML = `${topBar(s.t, `${esc(k.t)} · as FET gives them`)}<main class="page wide smpv">
      <div class="smpbar"><select id="smpsel" aria-label="Choose a timetable">${P.map((x, n) => `<option value="${n}">${esc(x.n)}</option>`).join('')}</select>
        <button type="button" class="btn" id="smpfs">⛶ Full screen</button></div>
      <div class="smpnav"><button type="button" class="btn" data-sn="-1">‹ Back</button><b data-sc></b><button type="button" class="btn" data-sn="1">Next ›</button></div>
      <div class="smpbox" id="smpbox"><img id="smpimg" alt=""></div>
      <div class="smpz"><small>Bigger or smaller</small><span><button type="button" data-z="-1" aria-label="Smaller">−</button><button type="button" data-z="0">Fit</button><button type="button" data-z="1" aria-label="Bigger">+</button></span></div>
      <div class="smpfull" id="smpfull" hidden><div class="smpturn" id="smpturn"><div class="smppic"><img id="smpbig" alt=""></div>
        <div class="smpnav"><button type="button" class="btn" data-sn="-1">‹ Back</button><b data-sc></b><button type="button" class="btn" data-sn="1">Next ›</button><button type="button" class="btn smpx" id="smpclose">✕ Close</button></div></div></div>
      <p class="hint-box">This is the timetable straight from FET. PREPFIX then presents the same lessons on teachers’ phones, and changes nothing.</p>
      <button class="btn ghost wide" data-go="fet">‹ All samples</button></main>`;
    const img = $('#smpimg'), box = $('#smpbox'), sel = $('#smpsel'), full = $('#smpfull'), turn = $('#smpturn'), big = $('#smpbig');
    // a wide timetable is wholly in sight on a computer: no scrolling down to see Friday
    const base = () => { const x = P[i]; return innerWidth < 700 || x.h > x.w ? 100 : Math.min(100, Math.max(420, innerHeight - 330) * x.w / x.h / box.clientWidth * 100); };
    const size = v => { const mid = (box.scrollLeft + box.clientWidth / 2) / (box.clientWidth * z); z = Math.min(5, Math.max(1, v)); img.style.width = z * base() + '%'; box.scrollLeft = mid * box.clientWidth * z - box.clientWidth / 2; };
    // full screen: the timetable alone, as big as the screen allows. A wide one on an upright phone is turned: the phone is then held sideways.
    const fit = () => { if (full.hidden) return; const W = innerWidth, H = innerHeight, t = W < H && W < 700 && P[i].w > P[i].h;
      turn.style.cssText = t ? `width:${H}px;height:${W}px;transform:translateX(${W}px) rotate(90deg)` : `width:${W}px;height:${H}px`; };
    const show = n => { i = (n + P.length) % P.length; const x = P[i]; sel.value = i; img.width = x.w; img.height = x.h; img.src = big.src = x.url; img.alt = big.alt = `${x.n}: ${s.t}, ${k.t}`;
      $$('.smpv [data-sc]').forEach(e => { e.textContent = `${x.n.length > 14 && innerWidth < 600 ? '' : x.n + ' · '}${i + 1} of ${P.length}`; }); box.scrollTo(0, 0); img.style.width = z * base() + '%'; fit(); };
    const fullOn = on => { full.hidden = !on; document.documentElement.classList.toggle('smpon', on); fit(); };
    $$('.smpv [data-sn]').forEach(b => b.onclick = () => show(i + +b.dataset.sn)); sel.onchange = () => show(+sel.value);
    $$('.smpz [data-z]').forEach(b => b.onclick = () => size(+b.dataset.z ? z * (+b.dataset.z > 0 ? 1.5 : 1 / 1.5) : 1));
    img.onclick = $('#smpfs').onclick = () => fullOn(true); $('#smpclose').onclick = () => fullOn(false);
    const keys = e => { if (!img.isConnected) { removeEventListener('keydown', keys); removeEventListener('resize', fit); document.documentElement.classList.remove('smpon'); return; }
      if (e.target.tagName === 'SELECT') return; if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'Escape') fullOn(false); };
    addEventListener('keydown', keys); addEventListener('resize', fit); addEventListener('hashchange', () => document.documentElement.classList.remove('smpon'), { once: true }); show(0); SCROLL_AT[location.hash] = 0; setTimeout(() => window.scrollTo(0, 0), 60);
  }
  // A ZIP of ready files (stored, not squeezed: PDFs are already small). Opens on every phone and computer.
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipStore(files) {
    const te = new TextEncoder(), parts = [], cen = []; let off = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    for (const f of files) {
      const nm = te.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true);
      h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nm, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true);
      c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + sz;
    }
    const cs = cen.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
  // A SCHOOL'S OWN PREPFIX COPY as one .zip: the newest signed program from the website + the school's signed licence
  async function programZip(lic, step) {
    const E = new TextEncoder(), home = location.origin;
    const man = await (await fetch(`${home}/prepfix-program/manifest.json?u=${Date.now()}`, { cache: 'no-store' })).json(), names = Object.keys(man.files || {});
    if (names.length < 20) throw new Error('the program is not on the website yet: use “Send PREPFIX to schools” once');
    const root = 'PREPFIX - ' + lic.name.replace(/[^A-Za-z0-9 .-]+/g, '').trim().slice(0, 60).trim(), got = {}; let n = 0;
    const one = async f => { for (let k = 0; ; k++) { try {
      const r = await fetch(`${home}/prepfix-program/${f.split('/').map(encodeURIComponent).join('/')}?v=${man.version || ''}`, { cache: 'no-store' }); if (!r.ok) throw new Error(f);
      const u = new Uint8Array(await r.arrayBuffer()), h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', u)), b => b.toString(16).padStart(2, '0')).join('');
      if (h !== man.files[f]) throw new Error(f); got[f] = u; step && step(++n, names.length); return;
    } catch (e) { if (k >= 2) throw new Error('a file did not arrive (' + f + '): try again'); } } };
    const Q = names.slice(); await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (Q.length) await one(Q.shift()); }));
    const guide = new TextDecoder().decode(got['HOW TO USE.html'] || new Uint8Array()).split('PREPFIX Timetable Toolkit V1').join(esc(lic.name));
    const top = '@echo off\r\nrem PREPFIX Timetable Toolkit - double-click this file (or the PREPFIX icon on the desktop).\r\nrem The program itself is in the "program" folder: nothing there needs to be opened.\r\ncall "%~dp0program\\Start PREPFIX.bat"\r\n';
    const zipped = zipStore([[`${root}/Start PREPFIX.bat`, E.encode(top)], [`${root}/HOW TO USE.html`, E.encode(guide)],
      ...names.map(f => [`${root}/program/${f}`, got[f]]), [`${root}/program/prepfix-licence.json`, E.encode(JSON.stringify(lic, null, 2))]].map(([name, data]) => ({ name, data })));
    const blob = zipped instanceof Blob ? zipped : new Blob([zipped], { type: 'application/zip' });
    return new File([blob], root + '.zip', { type: 'application/zip' });
  }
  // THE WEBSITE'S WORDS: [name, part of the page, label, the first words]. Cyrus changes them in My schools -> Edit website words; what he
  // changed is in /site_words.json (only the changed ones) and is put over these. Words only: never HTML. *stars* = bold.
  const SITE_WORDS = [
    ['h1', 'Top of the page', 'Heading', 'ORDINARY TIMETABLES PRESENTED BETTER'],
    ['sub', 'Top of the page', 'Words under the heading', 'Teachers are used to a soft copy or a hard copy: a file on the phone, or a paper on the wall. PREPFIX turns that same timetable into an app on your phone and computer, with tools a school depends on.'],
    ['have', 'Top of the page', 'Grey box: heading', 'The timetable you have'],
    ['same', 'Top of the page', 'Grey box: small words', 'Lessons, times and names stay the same.'],
    ['gets', 'Top of the page', 'Green box: heading', 'What each teacher gets on the phone'],
    ['getl', 'Top of the page', 'Green box: the list (one per line)', ['The lesson now and the next one', 'Lesson reminders', 'Who is free, swap and cover', 'New timetable alerts', 'Works offline', 'Print or save it'].join('\n')],
    ['cmph', 'Copies or app', 'Heading', 'From soft and hard copies to an app you use every day'],
    ['cmpa', 'Copies or app', 'Left side: name', 'With a soft or hard copy'],
    ['cmpb', 'Copies or app', 'Right side: name', 'With PREPFIX'],
    ['cmpl', 'Copies or app', 'The list (one per line, Copy: PREPFIX)', [
      'You open the file or go to the notice board, and look for your name: Your lesson now and the next one, the moment you open the app',
      'You try to remember the lesson: Your phone can remind you before it starts',
      'A teacher is absent and you search the whole timetable: It shows who is free and can cover',
      'You ask around to exchange a lesson: It shows who can swap with you, without a clash',
      'You guess when everyone can meet: It finds the times when all are free',
      'A new timetable is made and some still use the old copy: The app on every phone updates by itself'].join('\n')],
    ['demoh', 'See the app now', 'Heading', 'See the app now'],
    ['demot', 'See the app now', 'Words', 'Open a demo school on your phone or computer. Nothing to register and nothing to pay. If you like it, put it on your phone like any other app.'],
    ['why', 'Bottom of the page', 'Why this address', '*Why cbcrevisionhub.co.ke?* This site was first meant for CBC revision materials. It was changed to solve the timetabling problems schools face.'],
    ['feat', 'Features', 'Heading', 'What PREPFIX does for your school'],
    ['an', 'Features', 'Group A: name', 'Presentation'],
    ['as', 'Features', 'Group A: small words', 'Your timetable at its best'],
    ['ah', 'Features', 'Before and after: heading', 'The same timetable, beautifully presented'],
    ['at', 'Features', 'Before and after: words', 'Your Excel, Word, PDF, FET or aSc timetable becomes clear and colourful. Every lesson, time and name stays exactly as you made it.'],
    ['bn', 'Features', 'Group B: name', 'Principal and deputy'],
    ['bs', 'Features', 'Group B: small words', 'See and manage the whole school'],
    ['bl', 'Features', 'Group B: features (one per line, Name: explanation)', [
      'Live board: Every class on one screen: the subject and teacher now. Ideal for a staffroom TV.',
      'Staff workload: Each teacher’s lessons, classes, singles and doubles, with a report to print.',
      'Subject analysis: Who teaches each subject, and how many lessons it has.',
      'Meeting finder: Choose the teachers and see when all of them are free.',
      'Find a teacher: Where a teacher is at this moment.',
      'Free teachers: Who is free at any lesson, and who has a free afternoon.',
      'Get cover: When teachers are absent, see who can stand in. The lessons are shared fairly.',
      'Official cover list: Approved with the school’s own password, then seen by every teacher.'].join('\n')],
    ['cn', 'Features', 'Group C: name', 'Every teacher'],
    ['cs', 'Features', 'Group C: small words', 'The timetable in your pocket'],
    ['cl', 'Features', 'Group C: features (one per line, Name: explanation)', [
      'My timetable: The lesson now, the next one, today and the whole week.',
      'New timetable alert: You are told the moment the school publishes one.',
      'Swap a lesson: See who can exchange with you without a collision.',
      'My profile: Your subjects, classes, total lessons and busiest day.',
      'Ask by voice: Say “Who is free on Monday lesson 3?” and get the answer.',
      'Lesson reminders: Your lessons go into your phone’s own calendar, which rings before each one, with no internet. The app’s calendar keeps your events and notes.',
      'Easy to read: Bigger text, dark mode and reading aloud.',
      'Works offline: A timetable you have opened stays on your phone.'].join('\n')],
    ['dn', 'Features', 'Group D: name', 'School office'],
    ['ds', 'Features', 'Group D: small words', 'Ready in five steps'],
    ['dl', 'Features', 'Group D: features (one per line, Name: explanation)', [
      'Uses what you have: FET folder, aSc PDF, PDF, Excel or Word.',
      'Every kind of timetable: Teachers, classes, labs and fields, and the whole school.',
      'Many timetables together: Normal days, Saturday, remedial and exams, each with its own name.',
      'Print and save: A4 in colour or black and white, as a picture or PDF, one or all at once.',
      'Your school’s own link: With a QR code and a poster for the staffroom.',
      'Always up to date: Publish once and every phone gets the new timetable.',
      'Private: Only the teachers you register can sign in, with their number and own PIN.',
      'Guided and safe: An arrow shows the next step, and a backup moves everything to another computer.'].join('\n')],
    ['how', 'How it works', 'Heading', 'How it works'],
    ['steps', 'How it works', 'The 5 steps (one per line, Name: explanation)', [
      'Install: Download your school’s PREPFIX on a Windows computer, open the folder and double-click *Start PREPFIX*. The first start needs internet.',
      'Import: Choose your timetable: a FET folder, aSc PDF, PDF, Excel or Word. PREPFIX reads it by itself and changes nothing.',
      'Preview: See every teacher, class and the master timetable as they will look, then print them on A4, in colour or black and white.',
      'Publish: One button sends it to teachers. A new version replaces the old one, and earlier versions are kept.',
      'On teachers’ phones: Teachers open your school’s link and see their lessons, who is free, who can cover, and get a reminder before each lesson. It works without internet once opened.'].join('\n')],
    ['faqh', 'Common questions', 'Heading', 'Common questions'],
    ['faql', 'Common questions', 'The questions (one per line, Question?: answer)', [
      'Do we make our timetable again?: No. PREPFIX opens the timetable you already have, from FET, aSc, Excel, Word or PDF. Lessons, times and names stay the same.',
      'What does it cost after the 14 days?: Talk to Cyrus Ireri on 0720872582. The trial itself is free.',
      'Do teachers need internet?: Only to open a timetable the first time and to get a new one. A timetable opened once stays on the phone and works offline.',
      'Which phones and computers work?: Teachers use Android phones, iPhones and computers. The school office needs one Windows computer to publish.',
      'Who can see our timetable?: The teachers your school registers. Each one signs in with a phone number and a PIN only they know.',
      'What if a teacher forgets the PIN?: A code is sent to the teacher’s email to make another PIN. With no email, the school’s timetabler removes the number and adds it again.',
      'What if the timetable changes?: Publish it again. Every phone gets the new one by itself.'].join('\n')],
    ['privh', 'Privacy page', 'Heading', 'Privacy: what PREPFIX keeps'],
    ['privl', 'Privacy page', 'The page (one per line, Heading: words)', [
      'What we keep: Each teacher’s name, phone number and timetable, as given by the school. A teacher, or the person who runs PREPFIX at the school, may add an email address. It is used only to send a code for a forgotten PIN or password. The app also notes the kind of phone and when it was last used.',
      'Why we keep it: To let only registered teachers sign in, to show each one the right timetable, and to send the reminders they switch on. It is not used for anything else.',
      'Phone numbers: The school keeps them in its own PREPFIX. The online sign-in service holds each number in scrambled form, not the number itself.',
      'Visitors to this website: We count how many phones and computers open it, with a random number kept on each one. We do not keep a name, a phone number or a place.',
      'Demo and free trial: Nobody is asked for a phone number to see the demo or to start a trial. Anyone who wishes may send Cyrus Ireri a review on WhatsApp.',
      'PINs: Each teacher makes their own. It is stored scrambled, so nobody can read it, not even Cyrus Ireri.',
      'Who can see it: The school’s registered teachers see the school’s timetables. The school office manages its list. Cyrus Ireri, who runs PREPFIX, can help a school with its list. We do not sell this information.',
      'Students: PREPFIX does not ask for students’ names.',
      'Where it is kept: On the school’s computer, on teachers’ phones, and with the online services PREPFIX uses, whose computers may be outside Kenya.',
      'How long: A teacher’s sign-in is removed when the school removes the teacher. Daily counts of app use are deleted after about 13 months. Anything else is removed when you ask.',
      'Your rights: You may ask to see, correct or remove what is kept about you. Ask your school office, or call or WhatsApp Cyrus Ireri on 0720872582.'].join('\n')],
    ['foot', 'Bottom of the page', 'Words beside the logo', 'The school timetable as an app, for teachers in Kenya. Made by Cyrus Ireri, a teacher.'],
    ['talk', 'Contact', 'Heading', 'Talk to Cyrus Ireri'],
    ['talkt', 'Contact', 'Words', 'For your school’s timetable, or to keep PREPFIX after the trial.'],
    ['teach', 'Contact', 'Line for teachers', 'Teacher? Open your timetable with the link or QR code from your school.']];
  const wBold = t => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>');
  const wLines = t => String(t).split('\n').map(x => x.trim()).filter(Boolean);
  const wPair = x => { const i = x.indexOf(':'); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; };
  async function siteWords(ms) {
    if (location.hash === '#homedraft') { try { return JSON.parse(localStorage.getItem('pf:wdraft') || '{}') || {}; } catch { return {}; } }     // "See it first"
    try {
      const r = await Promise.race([fetch('/site_words.json?v=' + Date.now(), { cache: 'no-store' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
      let W = r.ok ? (await r.json()).words || {} : r.status === 404 ? {} : null; if (!W) throw new Error('busy');
      try { const z = JSON.parse(localStorage.getItem('pf:wlast') || 'null'); if (z && Date.now() - z.at < 9e5) W = z.W; } catch { }           // saved here a moment ago: the website may still give the older ones
      if (/^your ordinary timetable, better presented/i.test(W.h1 || '')) delete W.h1;      // 2 Jan 2027: Cyrus's new heading (in SITE_WORDS) in place of the one saved before; what he saves later still wins
      try { localStorage.setItem('pf:words', JSON.stringify(W)); } catch { } return W;
    } catch (e) { if (ms > 5000) throw e; try { return JSON.parse(localStorage.getItem('pf:words') || '{}') || {}; } catch { return {}; } }
  }
  // THE WEBSITE'S FRONT PAGE (cbcrevisionhub.co.ke): what PREPFIX is, in five steps, and a free 14-day trial.
  // THE TRIAL: a visitor types only the school's name. The timetable service registers it for 14 days (once for each
  // name) and gives its signed licence; the school's own PREPFIX is then put together here as one .zip. Cyrus sees it
  // in My schools (on trial) and in PREPFIX on his computer. A private link brings it back on the school's computer.
  const SERVICE = 'https://script.google.com/macros/s/AKfycbz4z0AErsZPVRB7z9XPRZL23x2MxJ5Z45wI6Ye347ZeTPYkACW-b-YZUYI6lag60GQVeA/exec';      // the timetable service
  async function trialCall(body) {
    const r = await fetch(SERVICE, { method: 'POST', body: JSON.stringify({ action: 'ttTrial', ...body }) });
    return await r.json();
  }
  const demoMsg = u => `*See the PREPFIX timetable app*\nOpen a demo school on your phone. Nothing to register, nothing to pay.\n${u}\n\nFor your school: call or WhatsApp ${LOCKED_CONTACT}`;
  // HOW MANY PEOPLE VISIT (for Cyrus only): this phone or computer is a random number, nothing else. A visit counts once in 30 minutes.
  // Cyrus's own phone in owner mode is not counted.
  function webPing(ev) {
    try {
      if (!CFG.push || CFG.preview || CFG.test || navigator.webdriver || localStorage.getItem('ireri:owner') || /bot|crawl|spider|preview|headless/i.test(navigator.userAgent)) return;
      const k = 'pf:web:' + ev; if (Date.now() - (+localStorage.getItem(k) || 0) < 18e5) return; localStorage.setItem(k, Date.now());
      let d = localStorage.getItem('pf:wid'); if (!d) { const u = navigator.userAgent; d = `w-${/android/i.test(u) ? 'and' : /iphone|ipad|ipod/i.test(u) ? 'ios' : 'pc'}-` + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('pf:wid', d); }
      fetch(CFG.push + '/hit', { method: 'POST', keepalive: true, body: JSON.stringify({ did: d, ev, school: 'website' }) }).catch(() => { });
    } catch { }
  }
  async function renderRootDirectory() {
    webPing('open');
    const el0 = document.getElementById('app'), CALL = 'Call or WhatsApp Cyrus Ireri, ' + LOCKED_CONTACT + '.';
    document.title = 'PREPFIX Timetable Toolkit — school timetables on every teacher’s phone';
    const tel = '254' + LOCKED_CONTACT.replace(/^0/, '');
    const wa = `https://wa.me/${tel}?text=${encodeURIComponent('Hello Cyrus, I would like PREPFIX timetables for my school.')}`;
    const demoUrl = `https://${NAME_DOMAIN}/demo`;
    const img = (f, alt, cls = '') => `<figure class="lshot ${cls}"><img loading="lazy" src="/site/${f}.jpg" alt="${esc(alt)}" data-full="/site/${f}.jpg" data-gone="fig"></figure>`;
    const day = iso => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
    const step = (n, t, d, pic) => `<li><div><i>${n}</i><b>${t}</b><p>${d}</p></div>${pic}</li>`;
    // WHAT PREPFIX DOES: one real before and after, then what each person in the school gets. On a phone the lists fold.
    // Four lettered groups (A to D); the features are numbered straight through, so any of them can be named by its number.
    const WO = await siteWords(1800), W0 = k => (typeof WO[k] === 'string' && WO[k].trim()) || SITE_WORDS.find(x => x[0] === k)[3], w = k => wBold(W0(k));
    const wide = innerWidth > 760; let fno = 1;
    const grp = (L0, t, who, open, L) => { fno += L.length;
      return `<details class="lgrp lg${L0}"${open || wide ? ' open' : ''}><summary><i class="lglet">${L0}</i><span class="lgt"><b>${t}</b><span>${who}</span></span></summary><dl>${L.map(([h, d]) => `<div><dt>${h}</dt><dd>${d}</dd></div>`).join('')}</dl></details>`; };
    const GROUPS = () => ['b', 'c', 'd'].map(k => grp(k.toUpperCase(), w(k + 'n'), w(k + 's'), false, wLines(W0(k + 'l')).map(x => wPair(x).map(wBold)))).join('\n      ');
    const S0 = wLines(SITE_WORDS.find(x => x[0] === 'steps')[3]), S1 = wLines(W0('steps')), ST = S0.map((x, i) => wPair(S1[i] || x).map(wBold));      // always the five steps, each with its picture
    const featHTML = () => { fno = 1; const groups = GROUPS(); return `<section class="lfeats" id="features"><h2 class="lh">${w('feat')}</h2>
      <p class="lcount">${fno} features in 4 groups: <b>A</b> ${w('an')} · <b>B</b> ${w('bn')} · <b>C</b> ${w('cn')} · <b>D</b> ${w('dn')}</p>
      <div class="lgbar lgA"><i class="lglet">A</i><span class="lgt"><b>${w('an')}</b><span>${w('as')}</span></span></div>
      <div class="lba"><div class="lbatxt"><b>${w('ah')}</b><p>${w('at')}</p></div>
        <div>${img('feat-before', 'A class timetable in a plain Excel file')}<p class="lcap"><b>BEFORE</b> A plain Excel file</p></div>
        <div>${img('feat-after', 'The same class timetable in PREPFIX')}<p class="lcap"><b>AFTER</b> The same class in PREPFIX</p></div></div>
      <div class="ltwo"><div>${img('feat-board', 'Live board: every class now')}<p class="lcap"><b>LIVE BOARD</b> Every class, right now</p></div>
        <div>${img('feat-load', 'A teacher’s workload')}<p class="lcap"><b>STAFF WORKLOAD</b> Each teacher’s lessons, clearly</p></div></div>
      <div class="lgrps">
      ${groups}
      </div></section>`; };
    document.body.classList.add('landpg'); applyTheme();
    const draft = location.hash === '#homedraft' ? '<p class="wdraft">👁 This is how it will look. It is not saved yet: close this page and press Save.</p>' : '';
    // ON A COMPUTER: a menu that stays at the top, words beside pictures, a code to scan with the phone. ON A PHONE: one short column,
    // lists that open with a tap, steps to swipe, and Try / WhatsApp / Call always under the thumb.
    // WIDE BANDS from edge to edge, one colour each; .lin keeps the words in the middle
    const links = [['demo', 'Demo'], ['features', 'Features'], ['how', 'How it works'], ['faq', 'Questions'], ['contact', 'Contact']];
    el0.innerHTML = `${draft}<nav class="lnav" aria-label="Page"><div><a href="#top" data-lgo="top"><img src="/brand/prepfix-mark.png" alt="" data-gone="img"><b>PREPFIX <span>Timetable Toolkit</span></b></a>
        <button type="button" class="lmenu" aria-label="Menu" aria-expanded="false"><i></i><i></i><i></i></button>
        <span class="lnks">${links.map(([k, t]) => `<button type="button" data-lgo="${k}">${t}</button>`).join('')}<button type="button" class="btn lgo" data-lgo="trial">Free trial</button></span></div></nav>
      <main class="land" id="top">
      <div class="lb lbhero"><section class="lin lhero"><div class="lhtxt">
        <p class="lkick">PREPARE. PERFECT. PRESENT.</p>
        <h1>${w('h1')}</h1>
        <p class="lsub">${w('sub')}</p>
        <div class="lcta"><a class="btn lgold" href="/s/demo/">▶ See the app now</a>
          <button type="button" class="btn lline" data-lgo="trial">Try it with my school, free</button></div></div>
        <div class="lhpic">${img('pc-week', 'A teacher’s week on a computer', 'hpc')}${img('phone-home', 'The same school on a phone', 'hph')}</div>
      </section></div>
      <div class="lb lbflow"><div class="lin">
        <div class="lflow">
          <div class="lfrom"><b>${w('have')}</b><p>${['FET', 'aSc', 'Excel', 'Word', 'PDF'].map(x => `<span>${x}</span>`).join('')}</p><small>${w('same')}</small></div>
          <div class="lvia"><i aria-hidden="true">↓</i><span>PREPFIX</span><i aria-hidden="true">↓</i></div>
          <div class="lgets"><b>${w('gets')}</b><ul>${wLines(W0('getl')).map(x => `<li>${wBold(x)}</li>`).join('')}</ul></div>
        </div>
      </div></div>
      <div class="lb lbwhite"><div class="lin">
      <section class="lcmp" id="daily"><h2 class="lh">${w('cmph')}</h2>
        <div class="lct" role="table" aria-label="${esc(W0('cmph'))}"><div class="lcr lch" role="row"><b role="columnheader">📄 ${w('cmpa')}</b><b role="columnheader">📱 ${w('cmpb')}</b></div>
        ${wLines(W0('cmpl')).map(x => wPair(x).map(wBold)).map(([a, b]) => `<div class="lcr" role="row"><span role="cell">${a}</span><span role="cell"><i aria-hidden="true">✓</i>${b}</span></div>`).join('')}</div></section>
      </div></div>
      <div class="lb lbgold"><div class="lin">
      <section class="ldemo" id="demo"><div><h2>${w('demoh')}</h2><p>${w('demot')}</p>
        <div class="lcta"><a class="btn lgo" href="/s/demo/">▶ Open the demo</a><a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(demoMsg(demoUrl))}">${icon('wa')} Share the demo</a></div>
        <details class="lput"><summary>How to put it on your phone</summary><ul><li><b>Android:</b> open the demo in Chrome and press <b>Put the demo on this phone</b>, then <b>Install</b>.</li><li><b>iPhone:</b> open it in Safari, then <b>Share</b> and <b>Add to Home Screen</b>.</li><li><b>Computer:</b> open it in Chrome or Edge and press the install icon in the address bar.</li></ul></details></div>
        ${img('phone-home', 'The teachers’ app: now and next', 'ldph')}<div class="lqr" id="ldqr" hidden></div></section>
      </div></div>
      <div class="lb lbnavy"><div class="lin"><section class="ltrial" id="trial"></section></div></div>
      <div class="lb lbcream"><div class="lin">${featHTML()}</div></div>
      <div class="lb lbwhite"><div class="lin">
      <h2 class="lh" id="how">${w('how')}</h2>
      <p class="lswipe" aria-hidden="true">Five steps. Swipe sideways ›</p>
      <ol class="lsteps">
        ${step(1, ...ST[0], '<div class="licon" aria-hidden="true"><span>📂</span><b>Your school’s folder</b><em>▶ Start PREPFIX</em></div>')}
        ${step(2, ...ST[1], img('desk-import', 'PREPFIX: importing a timetable'))}
        ${step(3, ...ST[2], img('print-teacher', 'A teacher’s timetable on A4'))}
        ${step(4, ...ST[3], img('desk-publish', 'PREPFIX: publishing to teachers’ phones'))}
        ${step(5, ...ST[4],
          `<div class="lphones">${img('phone-home', 'The teachers’ app: now and next', 'ph')}${img('phone-day', 'A teacher’s day', 'ph')}</div>`)}
      </ol>
      </div></div>
      <div class="lb lbcream"><section class="lin lfaq" id="faq"><h2 class="lh">${w('faqh')}</h2><div>${wLines(W0('faql')).map(x => { const k = x.indexOf('?:'); return k < 0 ? wPair(x) : [x.slice(0, k + 1).trim(), x.slice(k + 2).trim()]; }).map(([q, a]) => `<details><summary>${wBold(q)}</summary><p>${wBold(a)}</p></details>`).join('')}</div></section></div>
      <div class="lb lbnavy"><div class="lin">
      <section class="lcontact" id="contact"><img class="lface" loading="lazy" src="/site/cyrus.jpg" alt="Cyrus Ireri" width="190" height="190" data-gone="img"><div><h2>${w('talk')}</h2>
        <p>${w('talkt')}</p>
        <div class="lcta"><a class="btn lwa" href="${esc(wa)}" target="_blank" rel="noopener">${icon('wa')} WhatsApp ${esc(LOCKED_CONTACT)}</a>
          <a class="btn ghost lcall" href="tel:+${tel}">Call ${esc(LOCKED_CONTACT)}</a></div></div><div class="lqr" id="lqr" hidden></div></section>
      </div></div>
      </main>
      <article class="lpriv" id="privacy" hidden><div class="lin"><button type="button" class="btn ghost" data-lgo="top">‹ Back to the website</button><h1>${w('privh')}</h1>${wLines(W0('privl')).map(x => wPair(x).map(wBold)).map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('')}</div></article>
      <footer class="lfoot" id="lfoot"><div class="lin"><div class="lfa"><span class="lflogo"><img src="/brand/prepfix-logo-600.png" alt="PREPFIX Timetable Toolkit" data-gone="img"></span><p>${w('foot')}</p></div>
        <div><b>The website</b>${links.slice(0, 4).map(([k, t]) => `<button type="button" data-lgo="${k}">${t}</button>`).join('')}<button type="button" data-lgo="trial">Free trial</button><button type="button" data-lgo="privacy">Privacy</button></div>
        <div><b>Contact</b><a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp ${esc(LOCKED_CONTACT)}</a><a href="tel:+${tel}">Call ${esc(LOCKED_CONTACT)}</a><p>${w('teach')}</p></div>
        <div><p>${w('why')}</p></div></div>
        <p class="lfend">${esc(BRAND_LINE)} · Ireri Venture · ${new Date().getFullYear()}</p></footer>
      <div class="lbar" id="lbar" hidden><a class="btn lgo" href="/s/demo/">▶ See the app</a><a class="btn lwa" href="${esc(wa)}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a><a class="btn lcall2" href="tel:+${tel}">📞 Call</a></div>
      <div class="lbox" id="lbox" hidden><img alt=""><button type="button" aria-label="Close">✕</button></div>`;
    const menu = on => { const n = $('.lnav'); n.classList.toggle('open', on); $('.lmenu').setAttribute('aria-expanded', String(on)); };
    $('.lmenu').addEventListener('click', () => menu(!$('.lnav').classList.contains('open')));
    const go = id => { menu(false); const pv = id === 'privacy'; $('#privacy').hidden = !pv; $('#top').hidden = pv; if (pv) { $('#lbar').hidden = true; return scrollTo(0, 0); }
      const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (id === 'trial') { const b = $('#tname'); if (b) b.focus({ preventScroll: true }); } };
    el0.addEventListener('click', e => {
      const c = e.target.closest('a[href]'); if (c) { if (c.href.startsWith('https://wa.me/' + tel)) webPing('wa'); else if (c.href.startsWith('tel:')) webPing('call'); }
      const g = e.target.closest('[data-lgo]'); if (g) { e.preventDefault(); return go(g.dataset.lgo); }
      const im = e.target.closest('.lshot img'); if (im) { const bx = $('#lbox'); bx.querySelector('img').src = im.dataset.full; bx.querySelector('img').alt = im.alt; bx.hidden = false; }
    });
    $('#lbox').addEventListener('click', () => { $('#lbox').hidden = true; });
    if (innerWidth >= 900) qrSvg(demoUrl).then(q => { const b = $('#ldqr'); if (b && q) { b.innerHTML = `${q}<b>Scan with your phone</b><small>It opens the demo</small>`; b.hidden = false; } });
    if (innerWidth >= 900) qrSvg(wa).then(q => { const b = $('#lqr'); if (b && q) { b.innerHTML = `${q}<b>Scan with your phone</b><small>It opens WhatsApp</small>`; b.hidden = false; } });
    // the phone's bar steps aside where its buttons are already on the screen (top, trial, contact)
    if ('IntersectionObserver' in window) { const on = new Set(), io = new IntersectionObserver(L => { L.forEach(x => x.isIntersecting ? on.add(x.target) : on.delete(x.target)); $('#lbar').hidden = on.size > 0; });
      ['.lhero .lcta', '#demo', '#trial', '#contact', '#privacy', '#lfoot'].forEach(q => { const n = $(q); if (n) io.observe(n); }); }
    if (location.hash === '#privacy') go('privacy');

    // ---- the trial box
    const T = $('#trial'), mine = { get: () => { try { return JSON.parse(localStorage.getItem('pf:trial') || 'null'); } catch { return null; } }, set: v => { try { v ? localStorage.setItem('pf:trial', JSON.stringify(v)) : localStorage.removeItem('pf:trial'); } catch { } } };
    const win = /windows/i.test(navigator.userAgent), pick = t => `${location.origin}/#t=${t.code}.${t.tok}`;
    const ask = msg => {
      T.innerHTML = `<h2>Try it free for 14 days</h2><p>${win ? 'Type your school’s name, then download PREPFIX on this computer. No payment.' : 'PREPFIX runs on a Windows computer. Start here, then send the link to that computer. No payment.'}</p>
        <form id="tform" autocomplete="off"><label for="tname">Name of your school</label>
          <input id="tname" maxlength="80" placeholder="MAKINI SENIOR SCHOOL" autocapitalize="characters" required aria-describedby="tmsg">
          <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="lhide">
          <button class="btn lgo" type="submit">Start free trial</button></form>
        <p class="tmsg" id="tmsg" role="alert">${esc(msg || '')}</p>
        <p class="muted small">Write it exactly as it is on your timetable: PREPFIX opens only timetables with this name. You then add your teachers’ names and phone numbers in PREPFIX: only they can open the timetables.</p>`;
      $('#tform').addEventListener('submit', async e => {
        e.preventDefault(); const nm = $('#tname').value.replace(/\s+/g, ' ').trim().toUpperCase(), b = e.target.querySelector('button'), m = $('#tmsg');
        if (nm.length < 6) { m.textContent = 'Type the full name of your school.'; return $('#tname').focus(); }
        b.disabled = true; b.textContent = 'Starting…'; m.textContent = `Preparing PREPFIX for ${nm}. This takes about half a minute.`;
        let r = null; try { r = await trialCall({ name: nm, website: e.target.website.value }); } catch { }
        if (r && r.ok) { webPing('trial'); const t = { code: r.code, tok: r.tok, name: r.name, until: r.until }; mine.set(t); return ready(t, r.licence); }
        b.disabled = false; b.textContent = 'Start free trial'; m.textContent = (r && r.say) || 'It did not go through. Check the internet and try again.'; $('#tname').focus();
      });
    };
    const ready = (t, lic) => {
      const link = schoolShareLink({ code: t.code }, []), send = `PREPFIX for ${t.name} (free until ${day(t.until)}).\nOpen this on the school's Windows computer to download it:\n${pick(t)}`;
      const dl = `<button type="button" class="btn ${win ? 'lgo' : 'ghost'}" id="tdl">Download PREPFIX (about 5 MB)</button>`;
      T.innerHTML = `<h2>${esc(t.name)}</h2><p><b>Free until ${esc(day(t.until))}.</b> ${win ? 'Your PREPFIX is ready.' : 'PREPFIX runs on a Windows computer. Send yourself the link and open it there.'}</p>
        <div class="lcta">${win ? dl : `<a class="btn lwa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(send)}">${icon('wa')} Send me the link</a><button type="button" class="btn ghost" id="tcopy">Copy the link</button>`}</div>
        <p class="tmsg" id="tmsg" role="status"></p>
        <ol class="tnext"><li>Save the file, right-click it and choose <b>Extract All</b>.</li><li>Open the folder and double-click <b>Start PREPFIX</b>. If Windows asks, choose <b>More info</b>, then <b>Run anyway</b>.</li><li>Make a password, import your timetable and preview it.</li><li>Press <b>Teachers &amp; phones</b> and add each teacher’s name and phone number. Then publish.</li>
          <li>Teachers sign in with their own number at <b>${esc(link.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</b></li></ol>
        ${win ? '' : `<p>${dl}</p>`}<p class="muted small">Keep this for your school only. ${esc(CALL)}</p>
        <p><button type="button" class="btn small ghost" id="tother">Another school</button></p>`;
      const m = $('#tmsg');
      $('#tdl').addEventListener('click', async ev => {
        const b = ev.currentTarget; b.disabled = true;
        try {
          if (!lic) { b.textContent = 'Getting your copy…'; const r = await trialCall({ code: t.code, tok: t.tok }); if (!r.ok) { m.textContent = r.say || 'Try again in a minute.'; b.textContent = 'Try again'; b.disabled = false; return; } lic = r.licence; }
          const f = await programZip(lic, (n, all) => { b.textContent = `Preparing ${Math.round(n / all * 100)} %`; });
          const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
          m.textContent = `Saved in Downloads: ${f.name}`; b.textContent = 'Download again';
        } catch { m.textContent = 'The download stopped. Check the internet and try again.'; b.textContent = 'Try again'; }
        b.disabled = false;
      });
      if ($('#tcopy')) $('#tcopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(pick(t)); m.textContent = 'Link copied. Open it on the school’s computer.'; } catch { m.textContent = pick(t); } });
      $('#tother').addEventListener('click', () => { mine.set(null); ask(); $('#tname').focus(); });
    };
    const hash = (location.hash || '').slice(1), q = hash.match(/^t=([a-z0-9-]{3,80})\.([0-9a-f]{24})$/), was = mine.get();
    if (q) {                                             // the private link, opened on the school's computer
      T.innerHTML = '<h2>Your free trial</h2><p>Getting your school’s PREPFIX…</p>'; go('trial');
      let r = null; try { r = await trialCall({ code: q[1], tok: q[2] }); } catch { }
      if (r && r.ok) { const t = { code: r.code, tok: r.tok, name: r.name, until: r.until }; mine.set(t); ready(t, r.licence); }
      else ask((r && r.say) || 'Could not open your trial. Check the internet and open the link again.');
      go('trial');
    } else { if (was && was.code && was.tok) ready(was); else ask(); if (hash === 'trial') setTimeout(() => go('trial'), 300); }
  }

  // ------------------------------------------------------------------ routing / storage
  const pathMatch = location.pathname.match(/^\/s\/([^\/]+)\/?/);
  if (pathMatch && !location.pathname.endsWith('/')) { location.replace(location.pathname + '/' + location.search + location.hash); return; }
  const CODE = pathMatch ? decodeURIComponent(pathMatch[1]) : (pfCode() || null);
  const POSTER = new URLSearchParams(location.search).has('poster');
  // THE DEMO (/s/demo/): a made-up school anyone can open or install from the website, with no registration and no sign-in. Nothing in it
  // reaches a real school: cover is kept on the phone, no reviews, no alerts. Outside school hours its clock stands in a school morning.
  const DEMO = CODE === 'demo';
  const DEMO_SHIFT = (() => { if (!DEMO) return 0; const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), wd = d.getDay(); if (wd > 0 && wd < 6 && m >= 480 && m < 950) return 0;
    const t = new Date(d); t.setDate(t.getDate() + ((2 - wd + 7) % 7)); t.setHours(9, 40, 0, 0); return t - d; })();
  // the LIVE BOARD always shows what is happening at this very moment, in the demo too (its example lesson only when it is asked for)
  let BD_EX = false;
  const NOW = () => new Date(Date.now() + (DEMO_SHIFT && onBoard() && !BD_EX ? 0 : DEMO_SHIFT));
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(`ireri:${CODE}:${k}`); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(`ireri:${CODE}:${k}`, JSON.stringify(v)); } catch { } },
    del(k) { try { localStorage.removeItem(`ireri:${CODE}:${k}`); } catch { } },
  };
  if (!CODE) {
    if (location.hash === '#demo') { location.replace('/s/demo/'); return; }      // the short link: cbcrevisionhub.co.ke/#demo
    let last = null; try { last = localStorage.getItem('ireri:last'); } catch { }
    if (last && !/^#(home|trial|t=)/.test(location.hash)) {      // the school opened last - if it is still there (with no internet: go, it is kept on the phone)
      const go = () => location.replace(`/s/${encodeURIComponent(last)}/`);
      fetch(`/s/${encodeURIComponent(last)}/meta.json?x=${Date.now()}`, { cache: 'no-store' }).then(r => {
        if (r.status !== 404) return go();
        try { localStorage.removeItem('ireri:last'); } catch { }     // removed: the front page instead of "not found"
        renderRootDirectory();
      }).catch(go);
      return;
    }
    renderRootDirectory();
    return;
  }
  try { if (!DEMO) localStorage.setItem('ireri:last', CODE); } catch { }
  if (store.get('bwView', false)) document.documentElement.classList.add('bwv');

  const state = {
    data: null, online: navigator.onLine, syncing: false, lastSync: 0, error: null, installEvt: null,
    layout: 'auto', day: null, slot: null, grade: 'all', query: {}, coverTeacher: null, coverSlot: null,
    coverPick: false, navDepth: 0, force: false, meet: { ids: [], q: '', k: 1, part: 'all' }, an: { tab: 'teachers', sort: 'name', subj: 'all', q: '', sm: 'form', sub: 'all', gr: 'all' },
  };
  let B = null;           // timetable data
  let IDX = null;         // derived indexes

  // ------------------------------------------------------------------ helpers
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isAndroid = () => /android/i.test(navigator.userAgent);
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const platformName = () => isIOS() ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'desktop';
  // the link to give out ALWAYS starts with the school's name (kianderi-sen-school.cbcrevisionhub.co.ke), whichever
  // address this phone was opened from: the old /s/… one, or the --test copy
  const knownSchools = () => { try { return (JSON.parse(localStorage.getItem('ireri:schools') || '{}') || {}).schools || []; } catch { return []; } };
  const linkFor = () => DEMO ? `https://${NAME_DOMAIN}/demo` : (location.hostname === NAME_DOMAIN || location.hostname.endsWith('.' + NAME_DOMAIN)) ? schoolShareLink({ code: CODE }, knownSchools())
    : (!pathMatch && pfCode()) ? `${location.origin}/` : `${location.origin}/s/${encodeURIComponent(CODE)}/`;
  // the BROWSER's own share button (Chrome's ⋮ menu, Safari) sends the address named here: the school's name first, as in the app's Share
  function shareAddress() {
    if (!/^https:/.test(location.origin) || !(location.hostname === NAME_DOMAIN || location.hostname.endsWith('.' + NAME_DOMAIN))) return;
    let l = document.querySelector('link[rel="canonical"]'); if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.appendChild(l); }
    l.href = linkFor();
  }
  try { shareAddress(); } catch { }
  const isLandscape = () => state.force || matchMedia('(orientation: landscape)').matches || innerWidth >= 760;
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ', ' +
      d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  }
  const ago = ms => { const s = Math.round((Date.now() - ms) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
  const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  // OWNER KEYS: the owner password (slowly worked out, PBKDF2) opens owner-keys.json - every school's key - so owner
  // mode opens ANY school's timetables without signing in. The worked-out key stays on this phone only.
  async function pbkdf2(pw, salt, it, bytes) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: it, hash: 'SHA-256' }, base, bytes * 8));
  }
  const hexOf = u => Array.from(u).map(x => x.toString(16).padStart(2, '0')).join('');
  async function ownerPwOk(o, pw) { return o.it ? hexOf(await pbkdf2(pw, o.salt, o.it, 32)) === o.hash : (await sha256hex(o.salt + pw)) === o.hash; }
  async function ownerKeyFor(code) {
    let ok = ''; try { ok = localStorage.getItem('ireri:okey') || ''; } catch { }
    if (!ok) return '';
    try { const r = await fetch('/owner-keys.json?u=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return '';
      const j = await r.json(); const o = await openBox(ok, j.box); if (o && o.keys && o.keys[code]) return o.keys[code];
      const r2 = await ownerCall({ op: 'schoolkey', code }).catch(() => null); return (r2 && r2.lock) || ''; } catch { return ''; }      // (begun on the website, not yet taken over by the PC)
  }
  async function sha256hex(s) {
    if (crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); }
    let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(16) + s.length;
  }
  // OWNER MODE: the owner types a private password once (menu -> tap 'App version' 5 times). Then the Schools page
  // lets this phone open any school. The password is never in the app; only its salted SHA-256 is.
  const OWN = () => (CFG.ownerPw && CFG.ownerPw.hash) ? CFG.ownerPw : null;
  const isOwner = () => { try { const o = OWN(); return !!(o && localStorage.getItem('ireri:owner') === o.hash); } catch { return false; } };
  let toastTimer;
  function toast(msg, ms = 3000) { const t = $('#toast'); t.innerHTML = esc(msg); t.classList.toggle('long', String(msg).length > 44); t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms); }

  // ------------------------------------------------------------------ timetable logic
  // CLASS GROUPS, exactly as the school writes its classes - nothing is renamed or guessed:
  // "Y4"…"Y11" -> one group "Y" (one class a level), "F3A","F3B" -> "F3", "GRADE 10 GREEN" -> "GRADE 10",
  // "3A","3B" -> "3". A class whose name does not start with letters + a number, or a number, is in "Other".
  function lvlParts(name) {
    const m = String(name || '').trim().match(/^([A-Za-z]*)([\s.]*)(\d{1,3})/); if (!m) return null;
    const n = m[3];
    return { pre: m[1].toUpperCase(), sep: m[2] ? ' ' : '', n: String(+n) };
  }
  let LVL = null;
  function levels() {
    const cls = (B && B.classes) || [];
    if (LVL && LVL.src === cls) return LVL;
    const key = {}, label = {}, count = {}, keysOf = {};
    cls.forEach(c => { const p = lvlParts(c.name); if (!p) return; const k = p.pre + '|' + p.n;
      count[k] = (count[k] || 0) + 1; (keysOf[p.pre] = keysOf[p.pre] || new Set()).add(k); if (!label[k]) label[k] = (p.pre + p.sep + p.n).trim(); });
    cls.forEach(c => { const p = lvlParts(c.name); if (!p) { key[c.name] = ''; return; }
      const k = p.pre + '|' + p.n, ks = [...keysOf[p.pre]];
      // a letter used for many levels with one class each (Y4, Y5 … Y11): one group under that letter
      if (p.pre && ks.length > 1 && ks.every(x => count[x] === 1)) { key[c.name] = p.pre + '|*'; label[p.pre + '|*'] = p.pre; }
      else key[c.name] = k; });
    return (LVL = { src: cls, key, label });
  }
  function gradeOf(name) { const L = levels(); return name in L.key ? L.key[name] : (lvlParts(name) ? lvlParts(name).pre + '|' + lvlParts(name).n : ''); }
  function gradeName(g) { return !g ? 'Other' : (levels().label[g] || String(g).replace('|*', '').replace('|', ' ').trim()); }
  // short class name for lists: "GRADE 10 GREEN" -> "10 GREEN", "FORM 3 EAST" -> "3 EAST"
  const classAv = n => { const t = String(n || '').trim(), w = t.split(/\s+/), p = lvlParts(t); if (w.length === 1 || !p) return t.replace(/\s+/g, '').slice(0, 4).toUpperCase();
    const last = w[w.length - 1]; return (/^\d+$/.test(last) ? p.n : p.n + last[0]).toUpperCase(); };   // as written: Y10, F3A, 10 GREEN -> 10G
  const classShort = n => String(n || '').replace(/^\s*(form|grade)\s*/i, '').trim() || String(n || '');
  function buildIndex() {
    const P = B.periods, D = B.days;
    // every SUBJECT name in capitals, the same as the teachers' names (screen, print, save, voice, search)
    for (const k of ['teachers', 'classes', 'rooms', 'master']) (B[k] || []).forEach(x => (x.grid || []).forEach(row => (row || []).forEach(c => {
      if (c && typeof c === 'object' && typeof c.s === 'string') c.s = c.s.toUpperCase(); })));
    const lessons = P.map((p, i) => i).filter(i => !P[i].brk);
    const tByCode = {};
    B.teachers.forEach(t => { tByCode[t.code] = t; });
    const byId = {};
    for (const k of ['teachers', 'classes', 'rooms', 'master']) (B[k] || []).forEach(x => { x.kind = k; byId[x.id] = x; });
    const grades = [...new Set(B.classes.map(c => gradeOf(c.name)).filter(Boolean))]; // keep the school's own order: 10, 11, 4 …
    const nm = s => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
    const who = {};                                       // class|day|period -> teacher codes, from the teachers' timetables
    B.teachers.forEach(tc => (tc.grid || []).forEach((row, d) => row.forEach((c, p) => {
      if (!c || typeof c !== 'object') return;
      String(c.c || '').split(',').map(nm).filter(Boolean).forEach(cl => {
        const k = `${cl}|${d}|${p}`; (who[k] = who[k] || []).includes(tc.code) || who[k].push(tc.code);
      });
    })));
    for (const k of ['classes', 'master']) (B[k] || []).forEach(x => (x.grid || []).forEach((row, d) => row.forEach((c, p) => {
      if (c && typeof c === 'object' && !c.t) { const w = who[`${nm(x.name)}|${d}|${p}`]; if (w) c.t = w.join(', '); }
    })));
    IDX = { P, D, lessons, tByCode, byId, grades };
    try { SUBJ_CANON = buildCanon(); } catch { SUBJ_CANON = {}; }
  }
  function cellAt(item, d, j) {
    const row = item.grid[d] || [];
    let k = j; while (k > 0 && row[k] === '^') k--;
    const c = row[k];
    return c === undefined ? '' : c;
  }
  const isLesson = c => c && typeof c === 'object';
  // 'NA' = the teacher is NOT AVAILABLE (only from a FET folder that says so); 'X' = a break slot
  const isOff = c => c === 'X' || c === 'NA';
  // FET's own record of when a teacher asked NOT to be available (data file / free periods page), even where the
  // timetable page shows a blank: the timetable is SHOWN as it is, but cover, swap and "who is free" respect it
  const HIDNA = new WeakMap();
  const hidNA = (t, d, j) => { if (!B || !B.hid_na || !t) return false; let m = HIDNA.get(B);
    if (!m) { m = {}; Object.entries(B.hid_na).forEach(([c, sl]) => { m[c] = new Set(sl.map(x => x[0] + '~' + x[1])); }); HIDNA.set(B, m); }
    const x = m[t.code]; return !!x && x.has(d + '~' + j); };
  const isFree = (t, d, j) => cellAt(t, d, j) === '' && !hidNA(t, d, j);
  const offTxt = c => c === 'NA' ? 'Not available' : 'Break';
  const isDoubleStart = (item, d, j) => (item.grid[d] || [])[j + 1] === '^';
  const isCont = (item, d, j) => (item.grid[d] || [])[j] === '^';
  // a name that already ends with the teacher's number ("MR. MWANGI J. M. 6") is shown without it: the number is shown once
  const nameNoCode = t => { const nm = String(t.name || '').trim(), cd = String(t.code || '').trim();
    if (!nm || !cd) return nm; const r = nm.replace(new RegExp('\\s+[(·-]?\\s*' + cd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\)?$'), '').trim(); return r || nm; };
  function teacherLabel(t) {
    if (!t) return '';
    if (t.name) return nameNoCode(t);
    return /^\d+$/.test(t.code) ? `Teacher ${t.code}` : t.code;
  }
  const tLabel = t => t ? (t.name ? `${t.code} · ${nameNoCode(t)}` : teacherLabel(t)) : '';
  function teachersText(codes, max = Infinity) {          // every teacher by NAME (code only when FET has no name)
    if (!codes) return '';
    const list = String(codes).split(',').map(s => s.trim()).filter(Boolean);
    if (list.length > max) return `${list.length} teachers`;
    return list.map(c => { const t = IDX.tByCode[c]; return t ? (t.name || (/^\d+$/.test(c) ? `Tr ${c}` : c)) : c; }).join(', ');
  }
  // Class timetables show only the teacher CODE (short, prints neatly); tapping a lesson shows the full name. Master and Labs & Fields show names.
  function teacherCodes(codes) { return codes ? String(codes).split(',').map(x => x.trim()).filter(Boolean).join(', ') : ''; }
  function teacherList(codes) {
    return String(codes || '').split(',').map(x => x.trim()).filter(Boolean).map(code => { const t = IDX.tByCode[code]; return { code, name: t ? teacherLabel(t) : (/^\d+$/.test(code) ? `Teacher ${code}` : code) }; });
  }
  function classesText(c) {                         // every class by its name - never "All 11s"
    if (!c) return '';
    return String(c).split(',').map(s => s.trim()).filter(Boolean).join(', ');
  }
  // Text for a lesson cell in each kind of timetable: [main line, small line]
  // NOTES written in PREPFIX for one class, every class, one teacher or every teacher (shown under the timetable)
  function notesFor(item) {
    const all = (B && Array.isArray(B.notes)) ? B.notes : [];
    if (!item) return [];
    return all.filter(n => n && n.text && (
      (item.kind === 'classes' && (n.to === 'classes' || (n.to === 'class' && String(n.name) === String(item.name)))) ||
      (item.kind === 'teachers' && (n.to === 'teachers' || (n.to === 'teacher' && String(n.name) === String(item.code))))));
  }
  function notesHTML(item) {
    const L = notesFor(item);
    return L.length ? `<section class="ttnotes"><h4><mark>NOTE:</mark></h4>${L.map(n => `<p>${esc(String(n.text).toUpperCase())}</p>`).join('')}</section>` : '';
  }
  // a long list of classes or teachers is shown in smaller type (never cut), so the row does not grow tall
  const zc = t => { const n = String(t || '').length; return n > 56 ? ' z3' : n > 34 ? ' z2' : n > 18 ? ' z1' : ''; };
  (function addCellFitStyle() {
    const st = document.createElement('style');
    st.textContent = `table.wk td.l small.rm,table.wk td.l small.sj,table.wk td.l small.tn,.dayview li.has .pc small.rm,.dayview li.has .pc small.sj,.dayview li.has .pc .tn,.dayview .pc small,.dayview .pc .tn` +
      `{display:block!important;width:fit-content;max-width:calc(100% - 6px);padding-left:8px!important;padding-right:8px!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box;overflow-wrap:normal;word-break:normal;white-space:normal}` +
      `table.wk:not(.master){table-layout:fixed}table.wk:not(.master) thead th:first-child{width:54px}table.wk:not(.master) tbody>tr>th:first-child{font-size:15px!important;font-weight:900!important;letter-spacing:0!important;padding-left:2px!important;padding-right:2px!important;overflow:hidden;text-align:center}table.wk:not(.master) thead th.b{width:34px}` +
      `table.wk:not(.master) td.l,table.wk:not(.master) td.l b{overflow-wrap:normal;word-break:normal;white-space:normal;min-width:0}` +
      `table.wk td.l small.tn,.dayview .pc .tn{margin-top:4px!important}` +
      `.tn.tk,table.wk td.l small.tn.tk,.dayview li.has .pc .tn.tk,.dayview li.has .tn.tk{color:#000!important}` +
      `td.l small.z1{zoom:.86}td.l small.z2{zoom:.74}td.l small.z3{zoom:.63}` +
      `td.l small.z1,td.l small.z2,td.l small.z3{line-height:1.3;overflow-wrap:break-word}` +
      // every class list and teacher-code list sits in its own box, with room left and right; boxes never touch the words
      `table.wk td.l small.rm,.dayview li.has .pc small.rm{background:#fff!important;color:#0B3D91!important;border:1.5px solid #0B3D91!important;border-radius:7px;font-weight:800;text-shadow:none!important;-webkit-text-stroke:0!important}` +
      `table.wk td.l small.rm,table.wk td.l small.sj,table.wk td.l small.tn,.dayview li.has .pc small.rm,.dayview li.has .pc small.sj,.dayview li.has .pc .tn{padding:4px 11px!important;margin-top:6px!important;line-height:1.4!important}` +
      `table.wk td.l b,.dayview li.has .pc strong{display:block;padding:0 4px;line-height:1.25}` +
      `.dayview li.has .pc strong,.dayview li.has .pc small,.dayview li.has .pc .tn{overflow-wrap:break-word!important;white-space:normal!important}` +
      `td[data-xl],li[data-xl],.mdc[data-xl],.bdnow[data-xl]{background:#fff!important}td[data-xl] b,li[data-xl] strong,.mdc[data-xl] span{color:#8A94A8!important;text-shadow:none!important;-webkit-text-stroke:0!important}td[data-xl] small,li[data-xl] small,li[data-xl] .tn{border-color:#C9D0DC!important;color:#8A94A8!important}` +
      `.pairg{font-size:13px;border-spacing:3px}.pairg th{font-size:13px;color:var(--ink);font-weight:800}.pairg th.lh{width:46px}.pairg th.lh b{display:block;font-size:13px}.pairg th.lh small{display:block;font-size:10px;font-weight:600;color:#3D4A63;line-height:1.1}` +
      `.pairg td{height:auto;min-height:46px;padding:4px 2px;border:1.5px solid #9AA6BC;line-height:1.2}.pairg td b,.pairg td i{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word;word-break:normal}.pairg td b{font-size:13px;color:#0B1B36}.pairg td i{font-size:11.5px;color:#26324A;font-weight:600}` +
      `.pairg td.fr{border:1.5px dashed #D4DAE5;background:#fff}.pairg td.need{background:#FFF4E5;box-shadow:inset 0 0 0 3px #E8891C}.pairg td.fr.need{background:#E7F6EC;box-shadow:inset 0 0 0 3px #1E8E3E}.frbig{font-style:normal;font-weight:900;font-size:13px;color:#1E8E3E;letter-spacing:.03em}` +
      `.pairg th.pday{background:#E8891C;color:#fff;border-radius:6px}.swblk .who{font-size:18px;font-weight:800}.swblk .swcode{font-size:16px;min-width:34px}.swmv{font-size:14px;font-weight:700}.swok{font-size:16px;font-weight:800;padding:10px 12px;border-radius:10px;background:#E7F6EC;color:#14632B}.swok.warn{background:#FDECEC;color:#8E1B1B}.cvinfo b{font-size:16px}.cvinfo span{font-size:15px}` +
      `.cvlist .row{padding:12px 10px}.cvlist .row .nm b{font-size:17px;color:#0B1B36}.cvlist .row .nm small{font-size:13.5px;color:#26324A}.cvlist .row .av{width:44px;height:44px;font-size:15px}.cvlist .bd{font-size:12.5px;padding:3px 8px}.cvlist .bd.fr{font-size:13.5px}` +
      `.cvseg button{font-size:15px!important;font-weight:800!important;padding:10px 8px!important;min-height:56px}.cvseg button.on{box-shadow:0 0 0 2px var(--navy)}.cvpane>p{font-size:14px}` +
      `.cvmodes button{font-size:14px!important;font-weight:800!important}.cpabs{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 10px}.cpa{display:inline-flex;align-items:center;gap:6px;background:#FDECEC;border:1.5px solid #C62828;color:#8E1B1B;border-radius:20px;padding:5px 6px 5px 12px;font-weight:800;font-size:15px}.cpa button{border:0;background:#C62828;color:#fff;border-radius:50%;width:26px;height:26px;font-weight:900;cursor:pointer}` +
      `.cpsum{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.cpsum span{flex:1;min-width:100px;text-align:center;border-radius:12px;padding:8px;background:#EEF2F8;font-size:14px;font-weight:700}.cpsum b{display:block;font-size:24px}.cpsum .g{background:#E7F6EC;color:#14632B}.cpsum .r{background:#FDECEC;color:#8E1B1B}.cpbtns{margin:8px 0 12px;display:flex;gap:8px;flex-wrap:wrap}` +
      `.sv.four{display:grid!important;grid-template-columns:1fr 1fr;gap:4px}.sv.four button{font-size:15px;padding:10px 6px}` +
      `.dlbox{position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:300;width:min(92vw,440px);background:#12284C;color:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.3);border:2px solid #C9A227}.dlbox .dlt{display:block;font-size:17px;font-weight:800;margin-bottom:8px}.dlbar{height:14px;border-radius:8px;background:rgba(255,255,255,.2);overflow:hidden}.dlbar i{display:block;height:100%;background:#2FBF71;border-radius:8px;transition:width .25s}.dlp{margin:8px 0 0;font-size:15px}.dlp span{font-size:20px;font-weight:900;margin-right:6px}.dlp small{font-size:14px;color:#E6ECF7}.dlbox.ok{background:#1E7F5C;border-color:#2FBF71}.dlbox.bad{background:#8E1B1B;border-color:#F5A3A3}.dlx{margin-top:10px;padding:8px 18px;border-radius:10px;border:0;background:#fff;color:#8E1B1B;font-weight:800;font-size:15px}.ttoff{font-style:normal;font-size:12.5px;font-weight:800;padding:3px 8px;border-radius:999px;white-space:nowrap}.ttoff.ok{background:#E3F5EA;color:#14532D}.ttoff.old,.ttoff.no{background:#FFF1D6;color:#7A4B00}` +
      `.cpteach{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:18px 0 8px;padding:10px 12px;border-radius:12px;background:#12284C;color:#fff}.cpteach span{display:inline-grid;place-items:center;min-width:30px;height:30px;border-radius:50%;background:#C9A227;color:#12284C;font-weight:900;font-size:16px}.cpteach b{font-size:17px}.cpteach small{font-size:14px;font-weight:700;opacity:.85;margin-left:auto}.bd.r{background:#FDE2E1;color:#8E1B1B}.cvavoid{margin-top:8px}.cvavoid>summary{cursor:pointer;font-weight:800;color:#8E1B1B;padding:8px 2px}#printreport tr.grp td{background:#12284C!important;color:#fff!important;font-size:14px;padding:6px 8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}#printreport tr.grp2 td{background:#E8EDF6!important;color:#12284C!important;font-size:13px;padding:5px 8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
      `.cpi{border:2px solid var(--line);border-radius:14px;margin:0 0 12px;background:#fff;overflow:hidden}.cpi.ok,.cpi.co{border-color:#1E8E3E}.cpi.sh{border-color:#7A8599}.cpc.has1{opacity:.6;border-style:dashed}.cpi.sh .sharedbox{margin:10px 12px}.cpi.no{border-color:#C62828}.cpi.part{border-color:#E8891C}.cpi>header{display:flex;flex-direction:column;gap:2px;padding:10px 12px;background:var(--fb,#EEF2F8);border-bottom:1.5px solid var(--line)}.cpi>header b{font-size:15px;color:#0B1B36}.cpi>header strong{font-size:18px;color:#0B1B36}.cpi>header span{font-size:14px;font-weight:700;color:#8E1B1B}` +
      `.cpjob{padding:10px 12px;border-top:1px dashed var(--line)}.cpjob:first-of-type{border-top:0}.cpjob h5{margin:0 0 6px;font-size:15px;color:var(--navy)}.cpok{font-size:18px;font-weight:900;color:#14632B;background:#E7F6EC;border-radius:10px;padding:8px 10px;margin:8px 12px}.cpjob .cpok{margin:0 0 8px}.cpok small{display:block;font-size:13px;font-weight:700;color:#2E6B40}.cpok.co{font-size:15px}.cpno{font-size:16px;font-weight:900;color:#8E1B1B;background:#FDECEC;border-radius:10px;padding:8px 10px;margin:0 0 8px}.cpneed2{margin:8px 12px 0;font-weight:800;color:#8E1B1B}` +
      `.cplab{margin:4px 0;font-size:13.5px;font-weight:700;color:#26324A}.cpchips{display:flex;flex-wrap:wrap;gap:6px}.cpc{display:flex;flex-wrap:wrap;align-items:center;gap:4px;text-align:left;border:1.5px solid #9AA6BC;background:#fff;border-radius:10px;padding:6px 9px;font:inherit;font-size:14px;font-weight:700;color:#0B1B36;cursor:pointer;max-width:100%}.cpc b{background:var(--navy);color:#fff;border-radius:6px;padding:0 6px}.cpc small{width:100%;font-size:12px;font-weight:600;color:#3D4A63}.cpc.on{border:2.5px solid #1E8E3E;background:#E7F6EC}.cpc.busy{opacity:.5;cursor:not-allowed;text-decoration:none}.cpc.busy small{color:#8E1B1B}.cpmore{margin-top:8px}.cpmore summary{font-weight:800;color:var(--navy);cursor:pointer;font-size:14px}.cpmore .cpchips{margin-top:6px}` +
      `.cpck{flex:0 0 auto;width:26px;height:26px;border-radius:7px;border:2px solid #9AA6BC;display:grid;place-items:center;font-weight:900;color:#fff}.cpck.on{background:#1E8E3E;border-color:#1E8E3E}.cptext{width:100%;min-height:240px;font:inherit;font-size:13px;padding:8px;border-radius:10px;border:1.5px solid var(--line)}` +
      `.wmulti .wli{display:flex;align-items:stretch}.wmulti .wli .row{flex:1;min-width:0}.wdel{flex:0 0 44px;border:0;background:#FDECEC;color:#8E1B1B;font-weight:900;font-size:18px;cursor:pointer}.wadded{display:block;color:#1E8E3E;font-weight:700}` +
      `.sachips{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin:6px 0 12px}.sachips button.long{grid-column:1/-1}.sachips button{border:1.5px solid var(--line);background:#fff;border-radius:16px;padding:5px 11px;font:inherit;font-size:13.5px;font-weight:800;color:var(--navy);cursor:pointer;display:flex;align-items:center;justify-content:center;text-align:center;min-width:0;min-height:44px;padding:5px 6px;line-height:1.25;overflow-wrap:anywhere}.sachips button.on{background:var(--navy);color:#fff}.sah{margin:8px 0 4px;font-size:14px;color:var(--navy)}.sacls{margin-top:8px}.sacls summary{font-weight:800;color:var(--navy);cursor:pointer;padding:4px 0}` +
      `.gtx{display:inline-block;margin:0 10px 3px 0}.gtx i{font-style:normal;font-weight:700;color:#26324A}` +
      `body #rail{width:100px!important;gap:4px!important}body #rail .ri{font-size:12.5px!important;font-weight:700!important;padding:9px 3px!important;gap:4px!important}body #rail .ri .ic{width:27px!important;height:27px!important}` +
      `.mrow.mauto{cursor:default;opacity:.85}.mrow.mauto:active{background:transparent}` +
      `.cpstep{background:#F4F7FC;border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;margin:6px 0 10px}.cpstep h5{margin:0 0 6px;font-size:15.5px;color:var(--navy)}.cpdays{display:flex;flex-wrap:wrap;gap:6px}.cpdays button,.cples button,.cpjs button{border:2px solid #9AA6BC;background:#fff;color:#26324A;border-radius:12px;padding:8px 14px;font:inherit;font-size:15px;font-weight:800;cursor:pointer}.cpdays button.on,.cples button.on,.cpjs button.on{background:#12284C;border-color:#12284C;color:#fff}.cpjs button small{display:block;font-size:11.5px;font-weight:700;opacity:.85}.cples{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.cpjs{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}` +
      `.cpuntil{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;font-weight:800;font-size:15px;color:#26324A}.cpuntil input{font:inherit;font-size:15px;padding:7px 10px;border:2px solid #9AA6BC;border-radius:10px}.cpa .cpw{font-size:12.5px;font-weight:700;color:#5A2A2A;background:#fff;border-radius:10px;padding:2px 8px}.cpa .cped{background:#12284C;width:auto;border-radius:12px;padding:0 10px;font-size:13px;white-space:nowrap;flex:0 0 auto}` +
      `.cpday{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:22px 0 4px;padding:10px 14px;border-radius:12px;background:#C9A227;color:#12284C;font-size:19px;font-weight:900}.cpday small{margin-left:auto;font-size:14px;font-weight:800}` +
      `.cvtlist{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(165px,1fr))}.cvtlist button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:2px solid #C9A227;background:#FFF9E6;border-radius:12px;padding:10px 12px;font:inherit;cursor:pointer;color:#12284C}.cvtlist b{font-size:16px}.cvtlist small{font-size:13.5px;font-weight:700;color:#26324A}` +
      `.cvtt{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}.cvtt th,.cvtt td{border:1.5px solid #9AA6BC;padding:5px 4px;text-align:center;vertical-align:middle;overflow-wrap:break-word;word-break:normal;hyphens:none}.cvtt thead th{background:#12284C;color:#fff;font-size:12px}.cvtt thead th small{display:block;font-weight:600;font-size:10.5px}.cvtt tbody th{background:#EEF2F8;color:#12284C;font-weight:900;width:52px}.cvtt tr.cday th{background:#C9A227}.cvtt td b{display:block;font-size:12.5px}.cvtt td small{display:block;font-size:11px;font-weight:700;color:#26324A}.cvtt td.cv{background:#FFE8A3;border:2.5px solid #B8860B;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cvtt td.cv i{display:inline-block;white-space:nowrap;font-style:normal;font-weight:900;font-size:10px;background:#B8860B;color:#fff;border-radius:6px;padding:1px 5px;margin-bottom:2px}.cvtt td.x{background:#F1F1F1}.cvwrap{overflow-x:auto;margin:6px 0 10px}.cvwrap .cvtt{min-width:560px}` +
      `@media (min-width:900px){.swside{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}.swside.n1{grid-template-columns:1fr}.swside .swg td b,.swside .swg td i{font-size:12px}.swside.n3{grid-template-columns:repeat(3,minmax(0,1fr))}.swside>.swblk{margin:0;border:1.5px solid var(--line);border-radius:12px;padding:10px;background:#fff}.sheet.wide2{max-width:min(1400px,96vw)!important;width:96vw}}` +
      `.swg td b,.swg td i{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:break-word;word-break:normal}` +
      `@media (min-width:900px){.sheet.wide2{max-height:94vh!important}.swside .swg{font-size:14px}.swside .swg td{padding:7px 5px;height:auto}.swside .swg td b{font-size:14.5px!important}.swside .swg td i{font-size:13px!important;font-style:normal;font-weight:600}.swside .swg th{font-size:13.5px}.swside .swg th.lh b{font-size:14px}.swside .swg th.lh small{font-size:11.5px}}` +
      `.swkeep{margin:12px 0;padding:12px;border-radius:12px;background:#FFF9E6;border:2px solid #C9A227}.swkeep p{margin:0 0 8px;font-size:15px}` +
      `.mylist .myrow{display:flex;align-items:stretch;gap:6px}.mylist .myrow .mynm{flex:1;min-width:0}.mylist .mydel{flex:0 0 44px;border:1.5px solid #E5B4B4;background:#FDECEC;color:#8E1B1B;font-weight:900;font-size:18px;border-radius:12px;cursor:pointer}.mylist .myadd{margin-top:8px}` +
      `.mylist .myrow.none .mynm{border-style:dashed;border-color:#9AA6BC;background:#F7F8FB}.mylist .myrow{margin:6px 0}.mylist .mynm{width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:2px solid var(--navy);background:#fff;border-radius:12px;padding:10px 12px;font:inherit;cursor:pointer;color:#12284C}.mylist .myrow.on .mynm{background:#EAF1FF;border-color:#1E5BB8}.mylist .mynm b{font-size:16px}.mylist .mynm small{font-size:13px;font-weight:700;color:#3D4A63}.covrow.sub{margin-left:18px}` +
      `#peekbar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + var(--safe-b,0px));z-index:9000;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;max-width:94vw;background:#12284C;color:#fff;border:2px solid #C9A227;border-radius:16px;padding:8px 10px 8px 14px;font-size:15px;box-shadow:0 6px 18px rgba(0,0,0,.25)}#peekbar button{border:0;background:#C9A227;color:#12284C;font:inherit;font-weight:900;border-radius:10px;padding:7px 12px;cursor:pointer}` +
      `#saycap{position:fixed;left:50%;bottom:calc(72px + var(--safe-b,0px));transform:translate(-50%,20px);opacity:0;pointer-events:none;z-index:9500;width:min(680px,94vw);transition:opacity .2s,transform .2s}#saycap.show{opacity:1;transform:translate(-50%,0);pointer-events:auto}` +
`#saycap .sc-in{background:#0B1B36;color:#fff;border:2px solid #C9A227;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.4);display:flex;align-items:center;gap:8px;padding:7px 8px 7px 13px}#saycap .sc-tx{flex:1;min-width:0;display:block;background:none;border:0;padding:2px 0;color:#fff;text-align:left;font:700 16px/1.3 Poppins,Arial;cursor:pointer}#saycap .sc-one{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}#saycap .sc-all{display:none}#saycap .sc-tg{display:block;font:600 13px/1.4 Poppins,Arial;color:#FFD86B}` +
      `#saycap .sc-bt{display:flex;gap:6px;flex:none}#saycap .sc-bt button{min-width:46px;min-height:46px;padding:0 8px;border-radius:12px;border:2px solid #C9A227;background:#1B2F55;color:#fff;font:800 17px Poppins,Arial;cursor:pointer}#saycap .sc-bt button.on{background:#F2C94C;color:#12284C}#saycap .sc-bt em{display:none;font-style:normal}` +
      `#saycap.big .sc-in{display:block;padding:12px 14px}#saycap.big .sc-one{display:none}#saycap.big .sc-tx{width:100%}#saycap.big .sc-all{display:block;position:relative;max-height:min(36vh,300px);overflow:auto;-webkit-overflow-scrolling:touch}#saycap.big .sc-all span{display:block;margin:0 0 7px;font-size:18px;opacity:.82}#saycap.big .sc-all span.now{opacity:1;color:#FFD86B}#saycap.big .sc-bt{margin-top:8px}#saycap.big .sc-bt button{flex:1}#saycap.big .sc-bt em{display:inline}` +
      `body.capon:not(.fullv):not(.fillv):not(.frame) #app::after{content:"";display:block;height:140px}` +
      // LARGE TEXT (Easy reading): everything bigger and still lined up - rows wrap instead of running off the screen
      `html.fs-l .ttrow{flex-wrap:wrap;row-gap:4px}html.fs-l .ttrow .ttn{min-width:0;flex:1 1 140px}` +
      `html.fs-l .seg:has(>button:nth-child(4)){flex-wrap:wrap;row-gap:4px}html.fs-l .seg:has(>button:nth-child(4))>button{flex:1 1 30%}` +
      `html.fs-l .vtop .vtitles{min-width:0;flex:1 1 auto}html.fs-l .vtop .vtitles h2,html.fs-l .vtop .vtitles p{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:break-word}` +
      `html.fs-l .vtop .rot span,html.fs-l .vtop .btn.small .lbl{display:none}` +
      `html.fs-l .tile small{white-space:normal!important;overflow:visible!important;text-overflow:clip!important}` +
      `:root{--sigh:20px}#sigbar{position:fixed;left:0;right:0;bottom:0;z-index:46;height:calc(var(--sigh) + var(--safe-b,0px));padding:0 8px var(--safe-b,0px);display:flex;align-items:center;justify-content:center;gap:7px;background:#0B1B36;color:#C3CDE0;font:600 10.5px/1 Poppins,"Segoe UI",Arial,sans-serif;letter-spacing:.03em;white-space:nowrap;overflow:hidden;border-top:1px solid rgba(201,162,39,.35)}` +
      `#sigbar .sgs{color:#C9A227}#sigbar b{color:#FFD86B;font-weight:700;letter-spacing:.04em}#sigbar .sgcur{display:inline-block;width:1px;height:11px;background:#FFD86B;margin:0 1px 0 1px;vertical-align:-1px;animation:sgblink 1.4s ease-in-out infinite}@keyframes sgblink{0%,100%{opacity:.85}50%{opacity:.15}}` +
      `@media (max-width:360px){#sigbar .sgc{display:none}}` +
      `#brandbar{bottom:calc(var(--sigh) + var(--safe-b,0px))!important;padding-bottom:0!important;height:var(--brandh)!important}body{padding-bottom:calc(var(--brandh) + var(--sigh) + var(--safe-b,0px))!important}.vtools{bottom:calc(var(--brandh) + var(--sigh) + var(--safe-b,0px))!important}` +
      `body.dock #brandbar{height:auto!important;min-height:var(--brandh)}` +
      // the frame (a timetable on the screen): it fits between the top and the footer, the footer line included, and
      // the page itself never scrolls - so the top (Day / Week, the name, the days) can never slide out of sight
      `body.frame #app{height:calc((100vh - var(--brandh) - var(--sigh,0px) - var(--safe-b,0px) - var(--pvh,0px)) / var(--z,1))!important;height:calc((100dvh - var(--brandh) - var(--sigh,0px) - var(--safe-b,0px) - var(--pvh,0px)) / var(--z,1))!important}` +
      `html:has(body.frame),body.frame{overflow:hidden!important;overscroll-behavior:none}` +
      `body.fullv #sigbar,body.force-land #sigbar{display:none}body.fullv #brandbar,body.force-land #brandbar{bottom:0!important}` +
      `#peekbar,#saycap{margin-bottom:var(--sigh)}footer.foot{display:none}` +
      `@media print{#sigbar{display:none}}` +
      `.wkT td.brkrow{text-align:center;letter-spacing:.2em;font-weight:900;padding:4px 6px}.wkT th.ph{text-align:left;white-space:nowrap;padding:4px 8px}.wkT th.ph b{display:block}.wkT th.ph small,.wkT th.ph .tm{display:block!important;font-size:11px;font-weight:700;opacity:1;visibility:visible}.wkT thead th.dh{white-space:normal;word-break:keep-all;overflow-wrap:normal;hyphens:none;min-width:72px;font-size:13px;line-height:1.2;padding:6px 4px}.wkT thead th.dh,.wkT thead th.dh b,.wkT thead th.dh small{word-break:keep-all!important;overflow-wrap:normal!important;white-space:normal!important}.wkT thead th.dh b{font-size:12px!important;letter-spacing:0!important}.wkT thead th.dh small{display:block;font-size:10px}` +
      `.bytag{display:inline-block;margin:0 0 3px;padding:2px 6px;border-radius:6px;background:#E3F2FD;color:#0D47A1;font-size:10.5px;font-weight:900;letter-spacing:.02em;line-height:1.25}.byc{outline:2px dashed #1565C0;outline-offset:-3px}td.cvby{background:#E3F2FD}td.cvby i{display:block;font-size:10px;font-weight:900;color:#0D47A1;font-style:normal}html.dark .bytag{background:#0D2A4A;color:#BBDEFB}` +
      `.cpdates{display:flex;flex-wrap:wrap;gap:8px}.cpdates .cpuntil{flex:1 1 180px}.cprange{margin:6px 2px}.cpdays button .cpdt{display:block;font-size:11px;font-weight:700;opacity:.85;margin-top:2px}` +
      `.daytabs{display:flex!important;flex-wrap:nowrap;gap:6px!important;padding:6px!important}.daytabs>button{flex:1 0 auto;min-width:64px;border:1.5px solid #C3CCDD!important;border-bottom:4px solid var(--dc)!important;background:#fff;border-radius:10px!important;padding:7px 10px!important;line-height:1.2;white-space:normal;word-break:keep-all}.daytabs>button.on{border-color:var(--dc)!important;box-shadow:0 2px 6px rgba(0,0,0,.18)}.daytabs .dtog{flex:0 0 auto;border:1.5px dashed #2E7D32!important;border-bottom:1.5px dashed #2E7D32!important;color:#1B5E20;background:#E8F5E9;font-weight:800;min-width:auto}html.theme-dark .daytabs>button{background:transparent}` +
      `.lessonpick button[data-fc]{background:var(--fb)!important;color:#000;border-color:rgba(0,0,0,.35)}.lessonpick button[data-fc] *{color:#000}.lessonpick button[data-fc].on{border-color:#E8590C!important}.lessonpick button[data-fc] .dbltag{color:#fff!important}` +
      `.opw[hidden],.btn[hidden]{display:none!important}.oqr{display:flex;justify-content:center;margin:6px 0}.oqr svg{width:190px;height:190px;background:#fff;border-radius:12px;padding:8px}.olink{overflow-wrap:anywhere}.opl{list-style:none;margin:6px 0;padding:0;max-height:240px;overflow:auto}.opl li{padding:7px 2px;border-bottom:1px solid rgba(128,140,160,.35)}.opl label{display:flex;gap:8px;align-items:center}.opl small{margin-left:auto}.ohow{padding-left:20px;line-height:1.5}` +
      `.owg{border:1.5px solid #C3CCDD;border-radius:12px;padding:0 12px;margin:0 0 8px;text-align:left}.owg summary{cursor:pointer;font-weight:700;font-size:16px;padding:12px 0}.owl{display:block;margin:0 0 12px}.owl span{display:block;font-size:13.5px;font-weight:600;margin:0 0 3px}.oweb{margin:0 0 8px;text-decoration:none;text-align:center}.obar{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}.obar .btn{padding:8px 10px;font-size:13.5px;flex:1 1 auto;min-width:0}.obtns{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.ohl{display:block;font-size:12px;color:#1E7F5C;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.obtns{flex:0 0 auto;flex-direction:column;align-items:stretch;gap:4px!important}.olist .orow{align-items:center;padding:8px 8px}.olist .onm b{white-space:normal;overflow:visible;line-height:1.2}.olist .onm small .odev{font-size:12px;color:var(--navy);margin:0}.olist .obtns .btn.small{padding:5px 10px;font-size:13px;min-height:0}.ohl.bad{color:#B3261E;font-weight:700}` +
      `.ojobs{border:1.5px solid #C9A227;background:#FFF8E1;border-radius:12px;padding:8px 12px;margin:0 0 10px}.ojobs ul{margin:4px 0 0;padding-left:18px}.ojh{margin:0;font-weight:800;color:#8A5A12}.ojh small{font-weight:600;color:#5A4A2A}.ojd summary{cursor:pointer;font-weight:700;margin-top:4px}.ojd li.ok{color:#1E7F5C}.ojd li.bad{color:#B3261E}` +
      `.omgr{display:grid;gap:10px;margin:8px 0}.omgr section{border:1.5px solid #C3CCDD;border-radius:12px;padding:10px 12px}.omgr h4{margin:0 0 4px;font-size:15px}.opw{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0;font-weight:700}.opw input,.oin,.ota{flex:1;min-width:140px;padding:10px;border:1.5px solid #8A94A8;border-radius:10px;font:600 15px Poppins,Arial}.oin,.ota{width:100%;box-sizing:border-box;margin:6px 0}.btn.danger{background:#B3261E;color:#fff}` +
      `html.theme-dark .ojobs{background:transparent}html.theme-dark .omgr section{border-color:#3A4A66}` +
      `.covpick{border:2px solid #C9A227;background:#FFF8E1;border-radius:14px;padding:10px 12px;margin:10px 0}.covp-h{margin:0 0 8px;font-weight:700;color:#12284C}.covseg{margin-bottom:6px}.covpick .txt-btn{display:block;margin-top:4px;color:#B3261E;font-weight:700}html.theme-dark .covpick{background:transparent}html.theme-dark .covp-h{color:#fff}` +
      `.fetpg .fetfeat li{padding:7px 10px;margin:4px 0;font-size:15px;line-height:1.35}.fetpg .fethd{margin:12px 4px 4px}.fetpg .fethd small{font-weight:700;color:#5A6478}.fetpg .hint-box{margin-bottom:6px}` +
      `.fetsch{margin:0 0 6px;padding:0 0 0 0;list-style:none;counter-reset:fs;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:4px}.fetsch li{counter-increment:fs;display:flex;gap:8px;align-items:baseline;padding:6px 10px;border-radius:10px;background:var(--card,#fff);border:1px solid rgba(18,40,76,.12);font-weight:700;font-size:14.5px;line-height:1.3}.fetsch li::before{content:counter(fs) ".";color:#1E7F5C;font-weight:900;min-width:22px}` +
      `.fetpg .fetcta{margin:14px 0 6px;display:flex;flex-wrap:wrap;gap:8px;justify-content:center}html.theme-dark .fetsch li,html.theme-dark .fetpg .fetfeat li{background:transparent}` +
      `.cpfbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}.cpfbar span{flex:1;min-width:160px}` +
      `details.cpft{border:2px solid #12284C;border-radius:14px;background:#fff;margin:0 0 10px;overflow:hidden}details.cpft>summary{list-style:none;display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;background:#F4F6FA;border-left:8px solid #8A94A8}details.cpft>summary::-webkit-details-marker{display:none}details.cpft.ok>summary{border-left-color:#1E7F5C}details.cpft.part>summary{border-left-color:#C9A227}details.cpft.no>summary{border-left-color:#C0392B}` +
      `.cpn{flex:0 0 auto;width:30px;height:30px;border-radius:50%;background:#12284C;color:#fff;display:grid;place-items:center;font-weight:800}.cpnm{flex:1;min-width:0}.cpnm b{display:block;font-size:16px;color:#12284C}.cpnm small{display:block;font-size:12.5px;color:#4A5366}.cpnm em{color:#C0392B;font-style:normal;font-weight:800}.cpar{font-style:normal;font-size:20px;color:#12284C;transition:transform .2s}details[open]>summary .cpar{transform:rotate(180deg)}` +
      `details.cpfd{margin:8px 10px;border:1.5px solid #C3CCDD;border-radius:12px;overflow:hidden}details.cpfd>summary{list-style:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;cursor:pointer;background:#fff;border-bottom:4px solid var(--dc)}details.cpfd>summary::-webkit-details-marker{display:none}details.cpfd>summary b{font-size:15px;color:#12284C}details.cpfd>summary::after{content:"▾";margin-left:auto;color:#12284C}details.cpfd[open]>summary::after{content:"▴"}.cpct{font-size:12.5px;font-weight:700;color:#1E7F5C}.cpct.r{color:#C0392B}details.cpfd>section{margin:8px}` +
      `html.theme-dark details.cpft,html.theme-dark details.cpfd>summary{background:transparent}html.theme-dark details.cpft>summary{background:rgba(255,255,255,.06)}html.theme-dark .cpnm b,html.theme-dark details.cpfd>summary b,html.theme-dark .cpar{color:#fff}html.theme-dark .cpnm small{color:#C9D1E0}` +
      `table.cvtt td.cvnc{outline:2px dashed #C0392B;outline-offset:-3px}table.cvtt td.cvnc i{background:#C0392B;color:#fff}` +
      `.bytag.nc{background:#C0392B!important;color:#fff!important;border-color:#C0392B!important}` +
      `.lessonpick:has(.lp2){display:grid!important;grid-template-columns:1fr!important;gap:10px!important}.lessonpick button.lp2 .lpt b,.lessonpick button.lp2 .lpt small{white-space:nowrap;word-break:keep-all}.lessonpick button.lp2 .lpt .dbltag{writing-mode:horizontal-tb;white-space:nowrap}` +
      `.lessonpick button.lp2{display:grid!important;grid-template-columns:38% 1fr;align-items:stretch;padding:0!important;overflow:hidden;border:2px solid #24324D!important;border-radius:14px!important;text-align:left;gap:0!important;min-height:0}` +
      `.lessonpick button.lp2 .lpt{display:flex;flex-direction:column;justify-content:center;gap:4px;padding:12px 14px;background:rgba(255,255,255,.22);border-right:3px solid rgba(36,50,77,.55)}` +
      `.lessonpick button.lp2 .lpt b{font:900 22px/1.1 Poppins,Arial;color:#0B1830}.lessonpick button.lp2 .lpt small{font:800 15px/1.2 Poppins,Arial;color:#0B1830;opacity:1}.lessonpick button.lp2 .lpt .dbltag{align-self:flex-start;margin:2px 0}` +
      `.lessonpick button.lp2 .lps{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px 10px;text-align:center}` +
      `.lessonpick button.lp2 .lpc{font:900 24px/1.15 Poppins,Arial;color:#000;-webkit-text-stroke:.6px #fff;paint-order:stroke fill;overflow-wrap:anywhere}` +
      `.lessonpick button.lp2 .lpsub{display:inline-block;background:#fff;border:2.5px solid #1D3F8F;color:#123A8C;border-radius:12px;padding:5px 16px;font:900 17px/1.2 Poppins,Arial;max-width:100%;overflow-wrap:anywhere}` +
      `.lessonpick button.lp2.on{outline:4px solid #E8590C;outline-offset:-2px;border-color:#E8590C!important}` +
      `.ttnow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 6px;padding:6px 10px;border:2px solid #1E7F5C;border-radius:12px;background:#E9F6EF}.ttnow span{font:700 12px Poppins,Arial;color:#1E7F5C;text-transform:uppercase;letter-spacing:.6px}.ttnow b{font:800 15px/1.2 Poppins,Arial;color:#12284C;text-transform:uppercase;letter-spacing:.4px;flex:1;min-width:0;overflow-wrap:anywhere}.ttnow .btn.small{padding:4px 10px}html.theme-dark .ttnow{background:transparent;border-color:#5FD3A0}html.theme-dark .ttnow b{color:#fff}html.theme-dark .ttnow span{color:#5FD3A0}body.fullv .ttnow{padding:3px 8px;margin-bottom:3px}body.fullv .ttnow b{font-size:12px}` +
      `.donebar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 8px;padding:8px 10px;border:1.5px solid #C3CCDD;border-radius:12px;background:#fff}.donebar.on{background:#E8F5E9;border-color:#2E7D32;color:#1B5E20;font-weight:800}.donebar .btn.small{padding:6px 12px}html.theme-dark .donebar{background:transparent}` +
      `.daytabs{overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin}.daytabs>button{flex-shrink:0}` +
      `.sugli{list-style:none;margin:0 0 10px;padding:10px;border:2px solid #C9A227;border-radius:14px;background:#FFF8E1}.sughd{margin:0 0 6px;font-weight:800;color:#12284C;font-size:14px}.sugli .sugme{width:100%}html.dark .sugli{background:#2A2410}html.dark .sughd{color:#F5E7B8}` +
      `.mylist .myrow{margin:4px 0}.mylist .mynm{padding:6px 10px!important;gap:0!important}.mylist .mynm b,.mylist .mynm small{display:block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3}.mylist .mynm b{font-size:15px!important}.mylist .mynm small{font-size:12.5px!important}.mylist .mydel{flex-basis:38px!important;font-size:16px!important}.mylist .myadd{margin-top:6px;padding:8px 10px}` +
      `.daytabs .dpast{opacity:.62}.daytabs .dpast.on{opacity:1}.daytabs .dtick{text-decoration:none;font-weight:900;color:#2E7D32;margin-right:3px}html.dark .daytabs .dtick{color:#7CD992}` +
      `.fethd{font-size:17px;font-weight:900;color:#12284C;margin:16px 4px 6px}.fetfeat{list-style:none;margin:0 0 6px;padding:0}.fetfeat li{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;margin:6px 0;border-radius:12px;background:var(--card,#fff);border:1px solid rgba(18,40,76,.12);font-size:15px;line-height:1.45}.fettick{flex:none;width:24px;height:24px;border-radius:50%;background:#2E7D32;color:#fff;font-weight:900;display:inline-flex;align-items:center;justify-content:center;font-size:14px}.fetcta{justify-content:center;margin:14px 0}html.dark .fethd{color:#E8EEF8}` +
      `.liaise{display:block;margin-top:6px;font-style:normal;font-weight:800;color:#8E1B1B;font-size:14px}` +
      `.bdtile h4{font-weight:900!important}.bdnow b{font-weight:900!important}.bdnow span{font-weight:700!important;color:#0B1B36!important}.bdnow small{font-weight:800!important;color:#1F2A44!important}.bdnow em{font-weight:800!important}` +
      `.covlist{margin-top:10px}.covrow{display:flex;align-items:stretch;gap:0;border:2px solid #B8860B;background:#FFF9E6;border-radius:12px;margin:6px 0;overflow:hidden}.covrow.off{border-color:#9AA6BC;background:#F4F6FA}.covck{flex:0 0 52px;border:0;background:#1E8E3E;color:#fff;font-size:24px;font-weight:900;cursor:pointer}.covrow.off .covck{background:#fff;box-shadow:inset 0 0 0 2.5px #9AA6BC}.covnm{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:0;background:transparent;padding:9px 10px;font:inherit;cursor:pointer;color:#12284C}.covnm b{font-size:15.5px}.covnm small{font-size:13px;font-weight:700;color:#3D4A63}.covdel{flex:0 0 44px;border:0;background:#FDECEC;color:#8E1B1B;font-weight:900;font-size:18px;cursor:pointer}.covbanner.off{background:#F4F6FA;border-color:#9AA6BC;color:#26324A}` +
      `.cvtc{display:flex;flex-direction:column;border:2px solid #C9A227;background:#FFF9E6;border-radius:12px;overflow:hidden}.cvtlist .cvtc>button{border:0;border-radius:0;background:transparent}.cvtlist .cvtc>button.cvhome{margin-top:auto;background:#fff}.cvtlist .cvtc>button.cvhome.on{background:#E7F6EC}.cvtlist .cvhome{background:#fff;border-top:1.5px solid #E2C76B;font-size:13.5px;font-weight:800;color:#12284C;padding:8px 10px;align-items:center}.cvtlist .cvhome.on{background:#E7F6EC;color:#14632B}` +
      `.covtag{display:inline-block;background:#B8860B;color:#fff;font-weight:900;font-size:10.5px;letter-spacing:.3px;border-radius:6px;padding:1px 6px;margin-bottom:2px}td.covc,li.covc{background:#FFE8A3!important;box-shadow:inset 0 0 0 2.5px #B8860B}.covbanner{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 10px;padding:10px 12px;border-radius:12px;background:#FFF4CC;border:2px solid #B8860B;color:#5A4300;font-size:15px;font-weight:700}.covbanner button{margin-left:auto}` +
      `#printreport .cvtt{font-size:10.5px;margin-bottom:6px}#printreport .cvblk{page-break-inside:avoid;break-inside:avoid;margin:0 0 14px}#printreport .cvblk h3{margin:4px 0;font-size:14px;color:#12284C}#printreport .cvblk ul{margin:2px 0 0 18px;padding:0}` +
      `.swcell.past{background:#EEF0F4!important;color:#9AA3B5!important;border-color:#DDE1E8!important;cursor:default}.swstop{margin:10px 0;padding:12px;border-radius:12px;background:#FDECEC;border:2px solid #C62828;color:#8E1B1B;font-weight:800;font-size:16px}.swstop small{display:block;font-weight:600;font-size:14px;margin-top:4px}`;
    (document.head || document.documentElement).appendChild(st);
  })();
  // "DBL" (double lesson) is written ONCE per lesson, wherever it comes from (subject name, tag or the double-lesson label)
  const allThree = c => !!(c && typeof c === 'object' && c.c && c.s && c.t);   // classes + subject + teacher codes: the codes are printed black
  const hasDbl = L => /\bDBL\b/i.test((L || []).join(' '));
  function oneDbl(lines) {
    let seen = false;
    return lines.map(x => typeof x !== 'string' ? x : x.replace(/\bDBL\b\.?/gi, m => { if (seen) return ''; seen = true; return m; })
      .replace(/(\s*·\s*){2,}/g, ' · ').replace(/\s*·\s*$/, '').replace(/^\s*·\s*/, '').replace(/[ \t]{2,}/g, ' ').trim());
  }
  function cellLines(kind, c, ownName) {
    const L = cellLines0(kind, c, ownName);
    return L ? oneDbl(L) : L;
  }
  function cellLines0(kind, c, ownName) {
    if (!isLesson(c)) return null;
    const tag = c.g ? ` ${c.g}` : '';
    if (kind === 'teachers') return [classesText(c.c) || c.s || '', [c.c ? c.s : '', tag.trim(), c.r].filter(Boolean).join(' · '),
      // the teachers of the lesson exactly as FET lists them (their numbers), in a line of their own
      String(c.t || '').split(',').map(x => x.trim()).filter(Boolean).join(', ')];
    if (kind === 'classes' || kind === 'master') {
      const all = c.c ? c.c.split(',').map(s => s.trim()).filter(Boolean) : [];
      // Class and Master timetables: the subject and the teacher CODES (tap the lesson for the teachers' names).
      // A lesson for several classes names every one of them (never "with ...").
      return [(c.s || '') + tag, [c.r, all.length > 1 ? all.join(', ') : ''].filter(Boolean).join(' · '),
        String(c.t || '').split(',').map(s => s.trim()).filter(Boolean).join(', ')];
    }
    return [[classesText(c.c), c.s].filter(Boolean).join(' · '), '', teachersText(c.t)];
  }
  const nowMinutes = () => { const d = NOW(); return d.getHours() * 60 + d.getMinutes(); };
  // today: on a timetable with dates (Saturday sessions, Form 4 sessions…) the day with TODAY'S DATE, else none;
  // otherwise the day with today's weekday. A "weeks across" timetable has no dates, so no day is "today".
  function todayIndex() {
    if (B && B.layout === 'weeks') return -1;
    if (IDX.D.some(d => d.date)) { const n = NOW(), t = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; return IDX.D.findIndex(d => d.date === t); }
    const wd = NOW().getDay(), hit = IDX.D.map((d, i) => d.wd === wd ? i : -1).filter(i => i >= 0);
    return hit.length === 1 ? hit[0] : -1;          // "SAT 1, SAT 2…" with no dates: which one is today is not known
  }
  // DATED TIMETABLES (sessions with dates, weeks with dates): which day/week to open when today is not one of them
  const isoToday = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
  function thisWeekIndex() {                          // weeks down the side, each with its starting date: the week we are in
    if (!(B && B.layout === 'weeks')) return -1;
    const t = Date.parse(isoToday() + 'T12:00:00');
    return IDX.D.findIndex(d => d.date && t >= Date.parse(d.date + 'T00:00:00') && t < Date.parse(d.date + 'T00:00:00') + 7 * 864e5);
  }
  function nextDatedIndex() {                         // the next day (or week) with a date after today; -1 if none
    const t = isoToday(); let best = -1;
    IDX.D.forEach((d, i) => { if (d.date && d.date > t && (best < 0 || d.date < IDX.D[best].date)) best = i; });
    return best;
  }
  function datedDone() { return IDX.D.some(d => d.date) && nextDatedIndex() < 0 && todayIndex() < 0 && thisWeekIndex() < 0; }
  // the day a timetable opens on: today; else (dated) this week / the next session; else the first day
  function defaultDay() {
    const t = todayIndex(); if (t >= 0) return t;
    const w = thisWeekIndex(); if (w >= 0) return w;
    const n = nextDatedIndex(); if (n >= 0) return n;
    if (nonRep()) { const f = IDX.D.map((_, i) => i).find(i => !dayDone(i)); if (f != null) return f; }
    return IDX.D.some(d => d.date) ? IDX.D.length - 1 : 0;
  }
  function nowSlot() {
    const d = todayIndex();
    if (d < 0) return { d: -1, j: -1, status: 'noday' };
    const m = nowMinutes(), P = IDX.P;
    for (let j = 0; j < P.length; j++) if (P[j].start != null && m >= P[j].start && m < P[j].end) return { d, j, status: P[j].brk ? 'break' : 'lesson' };
    const first = P.find(p => p.start != null), last = [...P].reverse().find(p => p.end != null);
    if (first && m < first.start) return { d, j: IDX.lessons[0], status: 'before' };
    if (last && m >= last.end) return { d, j: -1, status: 'after' };
    return { d, j: P.findIndex(p => p.start != null && p.start > m), status: 'between' };
  }
  function defaultSlot() {
    const n = nowSlot();
    if (n.d < 0) return { d: 0, j: IDX.lessons[0] };
    if (n.status === 'after') return { d: n.d, j: IDX.lessons[IDX.lessons.length - 1] };
    let j = n.j;
    if (j < 0 || IDX.P[j].brk) j = IDX.lessons.find(x => x > (j < 0 ? -1 : j)) ?? IDX.lessons[0];
    return { d: n.d, j };
  }
  const pLabel = j => { const p = IDX.P[j]; return p ? `${p.label}${p.time ? ' · ' + p.time : ''}` : ''; };
  const dayLabel = d => IDX.D[d] ? IDX.D[d].label : '';
  // timetables always name the days short: MON, TUE, WED, THUR, FRI (SAT, SUN)
  const DAY_SHORT = { MO: 'MON', TU: 'TUE', WE: 'WED', TH: 'THUR', FR: 'FRI', SA: 'SAT', SU: 'SUN' };
  // a plain day name (MONDAY, TUE, THURS…) is written short: MON, TUE, WED, THUR, FRI, SAT. ANY OTHER day label
  // ("WEEK 1", "SAT 1 {15/5/2021}", "TUE 6/8/2024") is shown exactly as the timetable wrote it - never changed.
  const DAY_WORD = /^(MON(DAY)?|TUE(S|SDAY)?|WED(NESDAY)?|THU(R|RS|RSDAY)?|FRI(DAY)?|SAT(URDAY)?|SUN(DAY)?)\.?$/;
  const dayShort = lab => {
    const raw = String(lab || '').trim(), k = raw.toUpperCase();
    return DAY_WORD.test(k) ? DAY_SHORT[k.slice(0, 2)] : raw;
  };
  const freeAt = (d, j) => B.teachers.filter(t => isFree(t, d, j));
  const coverFree = (d, j) => freeAt(d, j).filter(t => !lightOnly(t) && !(IDX.P[j].pm && afternoonFree(t, d)));   // cover: only teachers who can really help
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const lessonsOnDay = (t, d) => (t.grid[d] || []).filter(c => isLesson(c) || c === '^').length;
  function freeAfternoons(t) {
    const pm = IDX.lessons.filter(j => IDX.P[j].pm);
    if (!pm.length) return [];
    return IDX.D.map((_, d) => d).filter(d => pm.every(j => { const c = cellAt(t, d, j); return c === '' || isOff(c); }));
  }
  const subjHue = s => { const k = String(s || '').replace(/\s*\d+$/, '').trim().toLowerCase(); let h = 7; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
  // FET's own subject colours (as exported), else a steady colour per subject
  const fetColour = subj => { const C = (B && B.colours) || {}, k = String(subj || '').trim().toUpperCase();
    return C[k] || C[k.split(/\s*[,+]\s*/)[0]] || C[k.replace(/\s*\d+$/, '')] || null; };
  // One colour for each CLASS + SUBJECT pair, so a teacher's 11 I CHEM and 4 B CHEM look different
  // A lesson shared by several classes gets ONE colour everywhere (master, each class, each teacher), and a subject's
  // single and double lessons in a class share the same colour ("CHEM" = "CHEM DBL").
  const colSubj = s => String(s || '').replace(/\s*\b(DBL|DOUBLE)\b\.?\s*$/i, '').replace(/\s*\d+$/, '').trim();
  const colClasses = s => String(s || '').split(',').map(x => x.replace(/\s+/g, ' ').trim().toUpperCase()).filter(Boolean).sort().join(',');
  const colKey = (kind, c, own) => { const cl = colClasses(c.c), many = cl.includes(',');
    const who = (kind === 'classes' || kind === 'master') && !many ? (colClasses(own) || cl) : cl;
    return `${who}|${colSubj(c.s)}`.toUpperCase().replace(/\s+/g, ' '); };
  function hslHex(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0'); return `#${f(0)}${f(8)}${f(4)}`; }
  // The text colour (navy-black or white) that reads best on a lesson colour. Dark mode uses it so text never collides with the box.
  function bestInk(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16), ch = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    const L = .2126 * ch((n >> 16) & 255) + .7152 * ch((n >> 8) & 255) + .0722 * ch(n & 255);
    return (L + .05) / .0612 >= 1.05 / (L + .05) ? '#0B1B36' : '#FFFFFF';   // .0612 = (luminance of #0B1B36) + .05
  }
  function buildColours() {
    const keys = new Set();
    B.teachers.forEach(t => t.grid.forEach(r => r.forEach(c => { if (isLesson(c)) keys.add(colKey('teachers', c)); })));
    ['classes', 'master', 'rooms'].forEach(k => (B[k] || []).forEach(it => it.grid.forEach(r => r.forEach(c => { if (isLesson(c)) keys.add(colKey(k, c, it.name)); }))));
    const L = [76, 66, 84, 71, 62], S = [78, 70, 85, 62, 72], map = {};     // light enough for black words
    [...keys].sort().forEach((k, i) => { const h = (i * 137.508) % 360, l = L[i % 5], sat = S[(i >> 1) % 5];
      const bg = hslHex(h, sat, l);
      map[k] = [bg, bestInk(bg), bestInk(bg)]; });     // black or white, whichever reads best on that colour
    IDX.colours = map;
  }
  const colourFor = (kind, c, own) => (isLesson(c) && IDX.colours) ? IDX.colours[colKey(kind === 'master' ? 'master' : kind, c, own)] || null : null;
  // PREVIEW: collision marks (one colour per subject). Only the preview's copy carries them: never printed, saved or published.
  const CLC = ['#E8590C', '#7048E8', '#0B7285', '#C2255C', '#2B8A3E', '#1864AB', '#B08900', '#862E9C'];
  const clCls = c => (c && typeof c === 'object' && c.cl != null) ? ` clc clc${c.cl % 8}` : '';
  const clTag = c => (c && typeof c === 'object' && c.cl != null) ? `<span class="cltag clb${c.cl % 8}">⚠ ${esc(c.clk || 'COLLISION')}</span>` : '';
  const bwOn = () => !!store.get('bwView', false);      // BLACK & WHITE on the screen (a choice, remembered on this device)
  const bwBtn = (cls = 'btn small ghost') => `<button class="${cls} bwbtn${bwOn() ? ' on' : ''}" data-act="bwView" aria-pressed="${bwOn()}" aria-label="${bwOn() ? 'Show in colour' : 'Show in black and white'}"><svg class="bwic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor"/></svg> <span class="lbl">${bwOn() ? 'Colour' : 'B&amp;W'}</span></button>`;
  const isXL = c => isLesson(c) && /x/i.test(String(c.s || '')) && /^[\s\-–—_.*xX]+$/.test(String(c.s || ''));   // "-X-", "XXX": no class there
  const hlStyle = (c, kind = 'teachers', own = '') => { if (!isLesson(c)) return ''; if (isXL(c)) return ' data-xl'; const f = colourFor(kind, c, own);
    if (f && bwOn()) return ` data-fc style="--hl:#000000;--fb:#FFFFFF;--ff:#000000;--fd:#000000;--fo:#FFFFFF"`;
    return f ? ` data-fc style="--hl:${subjHue(c.s || '')};--fb:${f[0]};--ff:#000000;--fd:#000000;--fo:#FFFFFF"` : ''; };
  // longest run of lessons with no class after lunch (3 or 4 in a row = a free afternoon)
  function afternoonFree(t, d) {
    const pm = IDX.lessons.filter(j => IDX.P[j].pm); if (!pm.length) return null;
    let best = [], cur = [];
    for (const j of pm) { const c = cellAt(t, d, j); if (c === '' || isOff(c)) { cur.push(j); if (cur.length > best.length) best = cur.slice(); } else cur = []; }
    if (best.length < pm.length) return null;          // free afternoon = the WHOLE afternoon, lunch to end of day
    return { j0: best[0], j1: best[best.length - 1], n: best.length, full: best.length === pm.length };
  }
  const runLabel = r => r.full ? `Whole afternoon · ${IDX.P[r.j0].time.split('-')[0]}–${IDX.P[r.j1].time.split('-')[1] || ''}` : `${IDX.P[r.j0].label}–${IDX.P[r.j1].label} · ${r.n} free`;
  // Cover order: 0 = teaches the class and has NOT been / will not be with it today; 1 = teaches the class and is with
  // it once today; 2 = same subject, another class; 3 = teaches the class but is already with it twice today - the
  // class would see that teacher a 3rd time: never suggested (shown last, "not advised").
  function meetsToday(t, d, cls) {
    // every LESSON counts: a double with the class is 2 lessons. A lesson of many classes together does not count.
    let n = 0, at = [], run = false;
    for (const j of IDX.lessons) { const c = (t.grid[d] || [])[j];
      if (c === '^') { if (run) { n++; at[at.length - 1] = at[at.length - 1].replace(/–.*$/, '') + '–' + IDX.P[j].label; } continue; }
      const cs = String(c && c.c || '').split(',').map(x => x.trim()).filter(Boolean);
      run = isLesson(c) && !isXL(c) && cs.length === 1 && cls.includes(cs[0]);
      if (run) { n++; at.push(IDX.P[j].label); } }
    return { n, at };
  }
  // WHO MAY COVER: only a subject a teacher teaches ALONE counts. Where two or more teachers teach the same subject
  // in one class (together, or sharing its lessons), that class + subject qualifies none of them.
  // P.E. and LIFE SKILLS do not count: a teacher known to a class, or to a subject, only through them is never offered for cover
  const LIGHTW = '(?:PHE|P E|PE|PHY(?:S|SICAL)? ?ED(?:UC|UCATION)?|L S E|LSE|L S|LS|L(?:IFE)? ?SK(?:ILLS?)?(?: ED(?:UC|UCATION)?)?)';
  const LIGHT1 = new RegExp('^' + LIGHTW + '(?: (?:AND )?(?:' + LIGHTW + '|SPORTS?|GAMES))*(?: ?(?:D|DBL|DOUBLE|\\d+))?$');
  const isLight = s => LIGHT1.test(String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim());
  const LIGHTT = new WeakMap();
  function lightOnly(t) {                                // teaches nothing but P.E. / Life Skills
    let M = LIGHTT.get(B); if (!M) { M = new Set(); B.teachers.forEach(x => { let n = 0, l = 0; (x.grid || []).forEach(row => (row || []).forEach(c => { if (isLesson(c) && !isXL(c) && c.s) { n++; if (isLight(c.s)) l++; } })); if (n && n === l) M.add(x.code); }); LIGHTT.set(B, M); }
    return M.has(t.code);
  }
  const SOLO = new WeakMap();
  function soloOf(t) {
    let M = SOLO.get(B);
    if (!M) {
      const who = {}, rows = [];
      B.teachers.forEach(tc => (tc.grid || []).forEach(row => (row || []).forEach(c => {
        if (!isLesson(c) || isXL(c) || !c.s || isLight(c.s)) return;
        const sj = baseSubj(c.s);
        tokS(c.c).forEach(cl => { const k = nU(cl) + '|' + sj; (who[k] || (who[k] = new Set())).add(tc.code); rows.push([tc.code, cl, sj, k]); });
      })));
      M = {};
      rows.forEach(([code, cl, sj, k]) => { if (who[k].size !== 1) return;
        const m = M[code] || (M[code] = { classes: new Set(), subjects: new Set() }); m.classes.add(cl); m.subjects.add(sj); });
      SOLO.set(B, M);
    }
    return M[t.code] || { classes: new Set(), subjects: new Set() };
  }
  // "Same subject first": any lesson in that subject counts, shared ones too.
  const teachesSubj = (t, subj) => !isLight(subj) && (t.grid || []).some(row => (row || []).some(c => isLesson(c) && !isXL(c) && c.s && baseSubj(c.s) === subj));
  function coverTag(t, d, cls, subj, team) {
    const solo = soloOf(t), knows = cls.some(x => solo.classes.has(x)), same = !!subj && (team ? teachesSubj(t, subj) : solo.subjects.has(subj));
    const m = meetsToday(t, d, cls);
    const tier = !knows && !same ? 4 : m.n >= 2 ? 3 : knows ? m.n : 2;
    return { t, knows, same, team: !!team, seen: m.n, seenAt: m.at, tier, load: lessonsOnDay(t, d) };
  }
  // Teachers 1-3 (mostly administrators) are never given lessons to cover. A teacher with 7 or more lessons that day
  // comes after everyone else: fewest lessons first within each group.
  const isAdminCode = t => /^(1|2|3)$/.test(String(t && t.code || '').trim());
  const HEAVY = 7;
  // order: teachers of the class first (then the subject's), FEWEST LESSONS THAT DAY FIRST; with equal lessons, one who is
  // not with the class that day comes before one who is. 7+ lessons that day: after everyone else.
  const grpOf = x => x.tier <= 1 ? 0 : x.tier === 2 ? 1 : x.tier;
  const subjFirst = x => x.team && x.same ? 0 : 1;
  const byTier = (a, b) => ((a.load >= HEAVY) - (b.load >= HEAVY)) || (subjFirst(a) - subjFirst(b)) || (grpOf(a) - grpOf(b)) || (a.load - b.load) || (a.tier - b.tier) || natural(a.t.code, b.t.code);
  const tierBadge = (x, cl) => x.tier === 0 ? `<i class="bd g">Not with ${esc(cl)} today</i>` : x.tier === 1 ? `<i class="bd y">With ${esc(cl)} today · ${esc(x.seenAt.join(', '))}</i>`
    : x.tier === 3 ? `<i class="bd r">Already ${x.seen} lessons with ${esc(cl)} today</i>` : '';

  function candidates(item, d, j, c) {
    let span = 1; while ((item.grid[d] || [])[j + span] === '^') span++;
    const slots = Array.from({ length: span }, (_, k) => j + k);
    const subj = baseSubj(c.s || '');
    let cls = (c.c || '').split(',').map(x => x.trim()).filter(Boolean);
    if (!cls.length && item.kind === 'classes') cls = [item.name];
    const ex = new Set(); if (item.kind === 'teachers') ex.add(item.id);
    String(c.t || '').split(',').map(x => x.trim()).filter(Boolean).forEach(cd => { const t = IDX.tByCode[cd]; if (t) ex.add(t.id); });
    const free = B.teachers.filter(t => !ex.has(t.id) && !isAdminCode(t) && slots.every(k => isFree(t, d, k)))
      .map(t => ({ ...coverTag(t, d, cls, subj), pmfree: IDX.P[j].pm ? afternoonFree(t, d) : null }))
      .filter(x => !x.pmfree && x.tier < 3)             // must qualify (teaches alone), and not a 3rd time with the class today
      .sort(byTier);
    const both = new Set(free.map(x => x.t.id));
    const parts = span > 1 ? slots.map(k => B.teachers.filter(t => !ex.has(t.id) && !both.has(t.id) && !isAdminCode(t) && isFree(t, d, k))
      .map(t => ({ ...coverTag(t, d, cls, subj), pmfree: null, half: k }))
      .filter(x => (x.knows || x.same) && x.tier !== 3).sort(byTier)) : [];
    return { span, slots, subj, cls, free, parts };
  }
  function coverRows(free, d, j, absent, freeTxt, cl = '') {
    const pair = j != null && absent && absent.length;
    return free.map(x => `<li><button class="row" ${pair ? `data-go="pair/${esc(absent.concat(x.t.id).join(','))}/${d}/${x.half != null ? x.half + '/1' : j}"` : `data-go="view/${esc(x.t.id)}"${j != null ? ` data-vfocus="${d}|${j}"` : ''}`}><span class="av av-teachers">${esc(String(x.t.code).slice(0, 4))}</span>
      <span class="nm"><b>${esc(teacherLabel(x.t))}</b><small>${plural(x.load, 'lesson')} on ${esc(dayLabel(d))}</small>
      <span class="badges"><i class="bd fr">✓ FREE${freeTxt ? ' · ' + esc(freeTxt) : ''}</i>${x.same ? '<i class="bd g">Same subject</i>' : ''}${x.knows ? '<i class="bd b">Teaches this class</i>' : ''}${x.knows ? tierBadge(x, cl || 'the class') : ''}${x.pmfree ? '<i class="bd y">Free afternoon</i>' : ''}<i class="bd see">${pair ? 'See both timetables ›' : 'See in timetable ›'}</i></span></span>${icon('chev', 'chev')}</button>${CVX ? `<button class="btn small" data-assign="${esc(x.t.code)}|${x.half != null ? x.half : ''}">＋ Will cover this lesson</button>` : ''}</li>`).join('') || '<li class="empty">No teacher is free at that time.</li>';
  }
  // Cover: two buttons side by side - teachers of THAT class who are free, and teachers of the same subject (another
  // class) who are free. Tap one to see its teachers. Nobody else is listed.
  function coverSplit(free, d, cls, j, absent, r) {
    const same = free.filter(x => x.knows && x.tier < 3);          // best first: not with the class today, then once
    const avoid = free.filter(x => x.tier === 3);                     // would see the class a 3rd time: not advised
    const team = free.filter(x => !x.knows && x.same);
    const tab = state.cvTab === 'subj' || (state.cvTab !== 'cls' && !same.length && team.length) ? 'subj' : 'cls';
    const cl = cls.join(', ') || 'this class';
    const span = r ? r.span : 1, last = j + span - 1;
    const tTxt = (a, b) => bTime(a, b);
    // how long is it? one lesson, or a double (2 lessons)
    const len = span > 1 ? `<div class="cvlen two">DOUBLE LESSON · ${span} lessons · ${esc(IDX.P[j].label)}–${esc(IDX.P[last].label)} · ${esc(tTxt(j, last))}<small>Teachers below are free for ${span === 2 ? 'BOTH lessons' : 'ALL ' + span + ' lessons'}.</small></div>`
      : `<div class="cvlen one">ONE LESSON · ${esc(IDX.P[j].label)} · ${esc(IDX.P[j].time || '')}</div>`;
    const halves = span > 1 && r.parts ? r.slots.map((k, i) => `<h4 class="cvhalf">${i === 0 ? '1st' : i === 1 ? '2nd' : (i + 1) + 'th'} lesson · ${esc(IDX.P[k].label)} · ${esc(IDX.P[k].time || '')}</h4>
      <ul class="list cvlist">${r.parts[i].length ? coverRows(r.parts[i], d, k, absent, IDX.P[k].label + ' only', cls.join(', ')) : `<li class="empty">Nobody who teaches ${esc(cl)} or this subject is free for ${esc(IDX.P[k].label)}.</li>`}</ul>`).join('') : '';
    if (span > 1 && !same.length && !team.length) {    // nobody can take the whole double: two teachers needed
      return `${len.replace(/<small>.*?<\/small>/, '')}<div class="cvneed2">⚠ Nobody is free for ${span === 2 ? 'both lessons' : 'all ' + span + ' lessons'}. You need ${span} teachers — one for each lesson.<small>Choose one teacher for each lesson below.</small></div>${halves}
        <p class="muted small">Tap a teacher to see both timetables. Press <b>Back</b> to come here and pick another.</p>`;
    }
    const split = halves ? `<details class="cvsplit"><summary>Or share it between ${span} teachers (one for each lesson)</summary>${halves}</details>` : '';
    return `${len}<div class="seg wide-seg cvseg"><button class="${tab === 'cls' ? 'on' : ''}" data-cvtab="cls">Teach ${esc(cl)} · ${same.length}</button><button class="${tab === 'subj' ? 'on' : ''}" data-cvtab="subj">Same subject, other classes · ${team.length}</button></div>
      <div data-cvpane="cls"${tab === 'cls' ? '' : ' hidden'}><p class="muted small">They teach ${esc(cl)} and are free at this lesson. <b>${same.length}</b> can cover without a clash — first those not with ${esc(cl)} today, then those with ${esc(cl)} once today.</p><ul class="list cvlist">${same.length ? coverRows(same, d, j, absent, span > 1 ? 'both lessons' : '', cl) : `<li class="empty">No teacher of ${esc(cl)} is free without seeing ${esc(cl)} a 3rd time today.</li>`}</ul>
        ${'' && avoid.length ? `<details class="cvavoid"><summary>Not advised · ${avoid.length} · ${esc(cl)} would see them a 3rd time today</summary><ul class="list cvlist">${coverRows(avoid, d, j, absent, '', cl)}</ul></details>` : ''}</div>
      <div data-cvpane="subj"${tab === 'subj' ? '' : ' hidden'}><p class="muted small">They teach the same subject (not ${esc(cl)}) and are free at this lesson.</p><ul class="list cvlist">${team.length ? coverRows(team, d, j, absent, span > 1 ? 'both lessons' : '', cl) : '<li class="empty">No teacher of this subject is free at that time.</li>'}</ul></div>${split}
      <p class="muted small">Tap a teacher to see ${absent && absent.length ? 'both timetables' : 'their timetable'}. Press <b>Back</b> to come here and pick another.</p>`;
  }
  // A lesson taught by several teachers together (shared subject): nobody is offered to swap or cover
  function sharedTeachers(item, d, j) {
    let p = j; const row = item.grid[d] || []; while (p > 0 && row[p] === '^') p--;
    const L = swapModel().find(l => l.d === d && l.p === p && (item.kind === 'teachers' ? l.t.includes(item.code) : item.kind === 'rooms' ? l.r.includes(item.name) : l.c.includes(item.name)));
    return L && L.t.length > 1 ? L.t : null;
  }
  const sharedNote = codes => `<div class="sharedbox"><b>Shared lesson · ${codes.length} teachers</b><span>${esc(codes.map(swT).join(', '))}</span><small>This subject is taught by several teachers together, so no swap is offered for it.</small><em class="liaise">Kindly liaise with the subject teachers.</em></div>`;
  // SUBJECT COMBINATIONS: the subjects a teacher is known by. Taken from the teacher's "comb" in the school's data,
  // or written in brackets after the name - "MR. KAMAU (BIO/AGRI)" - and if neither, from what the timetable shows
  // the teacher teaching under a single subject.
  const subjParts = s => baseSubj(s || '').split(/[\/,+&]/).map(x => nU(baseSubj(x.trim()))).filter(x => x && x !== 'UNNAMED');
  function combOf(t) {
    const given = t.comb || (String(t.name || '').match(/\(([^()]*[A-Za-z][^()]*)\)/) || [])[1];
    if (given) return [...new Set(String(given).split(/[\/,+&]/).map(x => nU(baseSubj(x.trim()))).filter(Boolean))];
    const out = new Set();
    (t.grid || []).forEach(row => (row || []).forEach(c => { if (!isLesson(c) || isXL(c)) return; const p = subjParts(c.s); if (p.length === 1) out.add(p[0]); }));
    return [...out];
  }
  // A lesson with several teachers or subjects: the free teachers, listed subject by subject. The lesson's own
  // subjects come first and open; every other subject is below, closed, so anyone can look up their own.
  function bySubjectHTML(item, d, j, c) {
    let p = j; while (p > 0 && (item.grid[d] || [])[p] === '^') p--;
    let span = 1; while ((item.grid[d] || [])[p + span] === '^') span++;
    const slots = Array.from({ length: span }, (_, k) => p + k);
    const inLesson = new Set(tokS(c.t));
    const free = B.teachers.filter(t => !inLesson.has(t.code) && !isAdminCode(t) && slots.every(k => isFree(t, d, k)) && !(IDX.P[p].pm && afternoonFree(t, d)))
      .map(t => ({ t, comb: combOf(t).filter(x => !isLight(x)), load: lessonsOnDay(t, d), same: false, knows: false, pmfree: null }))
      .sort((a, b) => a.load - b.load || natural(a.t.code, b.t.code));
    const mine = subjParts(c.s).filter(x => !isLight(x));
    const all = [...new Set(B.teachers.flatMap(combOf))].filter(x => !isLight(x)).sort();
    const group = (sj, open) => {
      const list = free.filter(x => x.comb.includes(sj));
      const rows = list.length ? coverRows(list.map(x => ({ ...x, t: { ...x.t, name: x.comb.length && !/\(/.test(x.t.name || '') ? `${x.t.name || x.t.code} (${x.comb.join('/')})` : x.t.name } })), d, p, null, span > 1 ? 'both lessons' : '')
        : '<li class="empty">No teacher of this subject is free at this time.</li>';
      return `<details class="cvsplit"${open ? ' open' : ''}><summary>${esc(sj)} · ${list.length} free</summary><ul class="list cvlist">${rows}</ul></details>`;
    };
    const others = all.filter(x => !mine.includes(x));
    return `<h4 class="cvh">Free teachers by subject</h4>${mine.map(sj => group(sj, true)).join('')}
      ${others.length ? `<h4 class="cvh">Other subjects</h4>${others.map(sj => group(sj, false)).join('')}` : ''}`;
  }
  // CHOSEN TO COVER: the lesson goes into that teacher's timetable (on this phone) until the day it is taught
  let CVX = null;                                        // the lesson whose cover sheet is being drawn
  const nextDateOf = d => { const x = IDX.D[d] || {}; if (x.date) return x.date; if (x.wd == null || x.wd < 0) return NEVER;
    const t = new Date(); t.setDate(t.getDate() + ((x.wd - t.getDay() + 7) % 7)); return isoDay(t); };
  function assignCover(code, half) {
    const L = state.cvLesson; if (!L) return;
    const item = IDX.byId[L.id], t = IDX.tByCode[code]; if (!item || !t) return;
    let p = L.j; while (p > 0 && (item.grid[L.d] || [])[p] === '^') p--;
    let span = 1; while ((item.grid[L.d] || [])[p + span] === '^') span++;
    const c = cellAt(item, L.d, p);
    const j = half !== '' ? +half : p, n = half !== '' ? 1 : span;
    const absent = item.kind === 'teachers' ? [item.code] : tokS(c.t);
    const cls = c.c || (item.kind === 'classes' ? item.name : '');
    const tt = state.data.tt, today = isoDay(new Date()), until = nextDateOf(L.d);
    const e = { d: L.d, j, span: n, s: c.s || '', c: cls, r: c.r || '', f: absent.join(', ') };
    const add = absent.map(k => ({ id: rid(), kind: 'away', tt, k, f: today, u: until, e: [{ d: e.d, j, span: n, by: t.code }] })).concat({ id: rid(), kind: 'cover', tt, k: t.code, f: today, u: until, e: [e] });
    if ((CFG.preview || DEMO)) { offApply(offMerge(add)((store.get('covTT', []) || []).filter(x => x && x.kind !== 'swap')), 0); store.set(covKey(), true); closeSheet(); toast(`✓ In ${teacherLabel(t)}'s timetable on this computer`, 3000); return render(); }
    offSheet({ title: `${teacherLabel(t)} to cover`, btn: 'Make it official', add, change: offMerge(add), what: `${esc(cvLine(e))}<br>${esc(until === NEVER ? '' : niceDate(until) + '. ')}Every teacher will see it in the app.` });
  }
  function openCoverSheet(id, d, j) {
    const item = IDX.byId[id]; if (!item) return;
    const c = cellAt(item, d, j); if (!isLesson(c)) return;
    const r = candidates(item, d, j, c);
    state.cvLesson = { id, d, j }; CVX = state.cvLesson;
    const L = cellLines(item.kind === 'master' ? 'classes' : item.kind, c, item.name) || ['', ''];
    const tl = item.kind === 'teachers' ? [] : teacherList(c.t);
    const tbox = tl.length ? `<div class="tbox"><small>${tl.length > 1 ? 'Teachers' : 'Teacher'} in this lesson</small>${tl.map(t => `<div class="trow"><i>${esc(t.code)}</i><b>${esc(nameNoCode(t))}</b></div>`).join('')}</div>` : '';
    openSheet(`<div class="grab"></div><h3>${tl.length ? 'Lesson details' : 'Who can be there?'}</h3>
      <div class="cvinfo"><b>${esc(dayLabel(d))} · ${esc(pLabel(j))}${r.span > 1 ? ' · double lesson' : ''}</b><span>${esc(L[0])}${L[1] ? ' — ' + esc(L[1]) : ''}</span></div>
      ${tbox}${(() => { const sh = sharedTeachers(item, d, j); if (sh || subjParts(c.s).length > 1) return (sh ? sharedNote(sh) : '') + bySubjectHTML(item, d, j, c);
        return `${tl.length ? '<h4 class="cvh">Who can cover?</h4>' : ''}
      <button class="btn wide swapbtn" data-swap="${esc(id)}|${d}|${j}">⇄ Who can I swap with? · where can it move</button>
      ${coverSplit(r.free, d, r.cls, j, item.kind === 'teachers' ? [item.id] : teacherList(c.t).map(x => IDX.tByCode[x.code]).filter(Boolean).map(t => t.id), r)}`; })()}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    CVX = null;
    state.reSheet = { k: 'cover', id, d, j, hash: location.hash };
  }

  // ------------------------------------------------------------------ MOVE / SWAP a lesson
  // Shows every day + lesson where the tapped lesson could be taken instead, using the school's own rules
  // (bundle.rules, saved by the Publisher when "Check constraints" is ticked) plus the standard checks.
  const nU = s => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
  const tokS = s => String(s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
  function swapModel() {
    if (IDX.swapLessons) return IDX.swapLessons;
    const out = {}, covered = new Set(), P = IDX.P;
    const span = (row, j) => { let n = 1; while (j + n < row.length && row[j + n] === '^') n++; return n; };
    B.teachers.forEach(t => t.grid.forEach((row, d) => row.forEach((c, p) => {
      if (!isLesson(c)) return;
      const cl = tokS(c.c), key = [d, p, c.s || '', cl.join('|')].join('~');
      const l = out[key] || (out[key] = { d, p, n: span(row, p), c: cl, s: c.s || '', t: [], r: tokS(c.r) });
      if (!l.t.includes(t.code)) l.t.push(t.code);
      for (let k = 0; k < l.n; k++) cl.forEach(x => covered.add(d + '~' + (p + k) + '~' + x));
    })));
    const list = Object.values(out);
    (B.classes || []).forEach(cl => cl.grid.forEach((row, d) => row.forEach((c, p) => {
      if (isLesson(c) && !covered.has(d + '~' + p + '~' + cl.name)) list.push({ d, p, n: span(row, p), c: [cl.name], s: c.s || '', t: [], r: tokS(c.r) });
    })));
    list.forEach((l, i) => { l.i = i; });
    return (IDX.swapLessons = list);
  }
  const swSlots = (l, d = l.d, p = l.p) => Array.from({ length: l.n }, (_, k) => [d, p + k]).filter(([, q]) => q < IDX.P.length);
  const swWhen = (d, p) => `${dayLabel(d)} · ${pLabel(p)}`;
  const swLab = l => [l.c.join(', '), l.s].filter(Boolean).join(' ') || 'a lesson';
  const swT = c => { const t = IDX.tByCode[c]; return t ? teacherLabel(t) : c; };
  function swDayOk(d, toks) { if (!toks.length) return true; const lab = nU(IDX.D[d].label); return toks.some(t => lab.slice(0, 3) === nU(t).slice(0, 3)); }
  function swPerOk(p, toks) { if (!toks.length) return true; const pr = IDX.P[p], names = [nU(pr.label), nU(pr.time || ''), String(pr.n || '')]; return toks.some(t => names.includes(nU(t))); }
  function swSubjOk(spec, s) { spec = nU(spec); return !spec || spec === '*' || spec === 'ALL' || spec === nU(s) || String(s || '').split(/[\/,]/).map(nU).includes(spec); }
  function swTeachers(spec) { spec = nU(spec); return (!spec || spec === '*' || spec === 'ALL') ? B.teachers.map(t => t.code) : B.teachers.filter(t => spec === nU(t.code) || spec === nU(t.name)).map(t => t.code); }
  // All problems for a set of lessons -> Map(key -> message). Same rules as the Publisher's Constraints tab.
  const BLK = new WeakMap();                          // FET time rules of each timetable, ready to look up
  function swProblems(L) {
    const P = IDX.P, rules = (B.rules || []).filter(r => r && r.enabled !== false), M = new Map();
    const add = (k, m) => { if (!M.has(k)) M.set(k, m); };
    const by = { t: {}, c: {}, r: {} };
    const tSlots = {}, cSubj = {}, tOff = {};
    B.teachers.forEach(t => { tOff[nU(t.code)] = t; });
    let blk = BLK.get(B); if (!blk) { blk = (B.blocks || []).map(b => ({ k: b.k, names: new Set((b.n || []).map(nU)), at: new Set((b.s || []).map(x => x[0] + '~' + x[1])) })); BLK.set(B, blk); }
    L.forEach(l => swSlots(l).forEach(([d, p]) => {
      if (P[p].brk) add(`brk~${l.i}~${d}~${p}`, `${swLab(l)} would fall in a break`);
      [['t', l.t], ['c', l.c], ['r', l.r]].forEach(([k, arr]) => arr.forEach(w => { (by[k][`${nU(w)}~${d}~${p}`] = by[k][`${nU(w)}~${d}~${p}`] || []).push([w, l, d, p]); }));
      l.t.forEach(t => { (tSlots[nU(t)] = tSlots[nU(t)] || []).push([d, p]);
        const T = tOff[nU(t)], c = T ? (hidNA(T, d, p) ? 'NA' : cellAt(T, d, p)) : '';   // the teacher is NOT AVAILABLE there (or a break): never offered
        if (isOff(c)) add(`off~${nU(t)}~${d}~${p}`, `${swT(t)} is ${c === 'NA' ? 'not available' : 'on a break'} at ${swWhen(d, p)}`); });
      // FET's time rules: a class not available, a subject / a teacher's or class's lessons kept to certain times
      blk.forEach((b, bi) => { if (!b.at.has(d + '~' + p)) return;
        if (b.k === 'c' || b.k === 'cl') { const hit = l.c.filter(c => b.names.has(nU(c))); if (hit.length)
          add(`blk${bi}~${l.i}~${d}~${p}`, b.k === 'c' ? `${hit.join(', ')} ${hit.length > 1 ? 'are' : 'is'} not available at ${swWhen(d, p)}` : `${hit.join(', ')}: lessons are not allowed at ${swWhen(d, p)}`); }
        else if (b.k === 's') { if (String(l.s || '').split(/\s*[\/,]\s*/).some(x => b.names.has(nU(x))) || b.names.has(nU(l.s)))
          add(`blk${bi}~${l.i}~${d}~${p}`, `${l.s} is not allowed at ${swWhen(d, p)}`); }
        else if (b.k === 'tl') { const hit = l.t.filter(t => b.names.has(nU(t))); if (hit.length)
          add(`blk${bi}~${l.i}~${d}~${p}`, `${hit.map(swT).join(', ')}: lessons are not allowed at ${swWhen(d, p)}`); } });
      l.c.forEach(c => { const k = `${c}~${nU(l.s)}~${d}`; cSubj[k] = (cSubj[k] || { c, s: l.s, d, n: 0, l: l }); cSubj[k].n++; });
    }));
    const dayS = {};                                     // class + subject + day: how many lessons, and is one a double?
    L.forEach(l => { if (!l.s) return; l.c.forEach(c => { const k = `${c}~${nU(baseSubj(l.s))}~${l.d}`; const o = dayS[k] || (dayS[k] = { c, s: baseSubj(l.s), d: l.d, per: 0, les: 0, dbl: false }); o.per += l.n; o.les++; if (l.n > 1) o.dbl = true; }); });
    Object.entries(dayS).forEach(([k, o]) => {
      if (o.dbl && o.les > 1) add(`ds~${k}`, `${o.c} would have a double and a single ${o.s} lesson on ${dayLabel(o.d)}`);
      if (o.per > 2) add(`d3~${k}`, `${o.c} would have ${o.per} ${o.s} lessons on ${dayLabel(o.d)} (2 at most)`);
    });
    // P.E. only goes in the last lesson before a break or lunch
    const isPE = x => /^(P\.?\s*E\.?|PHYSICAL\s+(EDUCATION|ED\.?)|PHYS\.?\s*ED\.?)(\s|$|[\/,])/i.test(String(x || '').trim());
    L.forEach(l => { if (!isPE(l.s)) return; const nx = P[l.p + l.n];
      if (!(nx && nx.brk)) add(`pe~${l.i}~${l.d}~${l.p}`, `P.E. (${l.c.join(', ') || 'this class'}) can only be the last lesson before a break or lunch, not ${swWhen(l.d, l.p)}`); });
    const nm = { t: w => swT(w), c: w => w, r: w => w }, what = { t: 'Teacher', c: 'Class', r: 'Room' };
    Object.entries(by).forEach(([k, g]) => Object.entries(g).forEach(([key, arr]) => { if (arr.length > 1) { const [w, , d, p] = arr[0];
      add(`clash~${k}~${key}`, `${what[k]} ${nm[k](w)} would be in two lessons at ${swWhen(d, p)}`); } }));
    rules.forEach((r, ri) => {
      const mx = +r.max || 0;
      if (r.type === 'teacher_max_day' || r.type === 'teacher_max_week' || r.type === 'teacher_max_consec' || r.type === 'teacher_unavailable') {
        const codes = new Set(swTeachers(r.teacher).map(nU));
        Object.entries(tSlots).forEach(([tc, sl]) => {
          if (!codes.has(tc)) return;
          const tn = swT((B.teachers.find(t => nU(t.code) === tc) || {}).code || tc);
          if (r.type === 'teacher_max_week' && sl.length > mx) add(`r${ri}~${tc}`, `${tn} would have ${sl.length} lessons a week (limit ${mx})`);
          if (r.type === 'teacher_max_day') { const per = {}; sl.forEach(([d]) => { per[d] = (per[d] || 0) + 1; }); Object.entries(per).forEach(([d, n]) => { if (n > mx) add(`r${ri}~${tc}~${d}`, `${tn} would have ${n} lessons on ${dayLabel(+d)} (limit ${mx})`); }); }
          if (r.type === 'teacher_max_consec') { [...new Set(sl.map(x => x[0]))].forEach(d => { const ps = sl.filter(x => x[0] === d).map(x => x[1]).sort((a, b) => a - b); let run = 1, best = 1; for (let i = 1; i < ps.length; i++) { run = ps[i] === ps[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); } if (best > mx) add(`r${ri}~${tc}~${d}`, `${tn} would teach ${best} lessons in a row on ${dayLabel(d)} (limit ${mx})`); }); }
          if (r.type === 'teacher_unavailable') { const days = tokS(Array.isArray(r.days) ? r.days.join(',') : r.days), per = tokS(Array.isArray(r.periods) ? r.periods.join(',') : r.periods);
            sl.forEach(([d, p]) => { if (swDayOk(d, days) && swPerOk(p, per)) add(`r${ri}~${tc}~${d}~${p}`, `${tn} is not available at ${swWhen(d, p)}`); }); }
        });
      } else if (r.type === 'subject_max_day') {
        Object.values(cSubj).forEach(o => { if (swSubjOk(r.subject, o.s) && o.n > mx) add(`r${ri}~${o.c}~${nU(o.s)}~${o.d}`, `${o.c} would have ${o.n} ${o.s || 'lesson'} periods on ${dayLabel(o.d)} (limit ${mx})`); });
      } else if (r.type === 'subject_periods') {
        const per = tokS(Array.isArray(r.periods) ? r.periods.join(',') : r.periods), never = (r.mode || 'never in') === 'never in';
        L.forEach(l => { if (l.s && swSubjOk(r.subject, l.s)) swSlots(l).forEach(([d, p]) => { const inside = swPerOk(p, per); if (never ? inside : !inside) add(`r${ri}~${l.i}~${d}~${p}`, `${swLab(l)} is not allowed at ${swWhen(d, p)}`); }); });
      }
    });
    return M;
  }
  // Work out, for every day + lesson, whether the lesson can go there (move into a gap, or swap with another lesson)
  // a lesson already taught (or going on) this week: earlier days, and earlier today
  // A weekly timetable repeats, so nothing is ever closed: a lesson already gone this week is swapped for NEXT week.
  // Only a dated timetable (which does not repeat) blocks what is over.
  function swPast(d, p) { return nonRep() && (dayPast(d) || swGone(d, p)); }
  function swGone(d, p) {
    const n = nowSlot(); if (n.d < 0) return false;                       // weekend: the whole coming week is still to come
    if (n.status === 'after' && n.d === IDX.D.length - 1) return false;   // the week is over: planning for next week
    if (d < n.d) return true; if (d > n.d) return false;
    const st = IDX.P[p] && IDX.P[p].start; return st != null && st <= nowMinutes();
  }
  const swShared = l => !!l && ((l.t || []).length > 1 || (l.c || []).length > 1 || /\//.test(String(l.s || '')));
  function swapOptions(A) {
    const L = swapModel(), P = IDX.P, base = swProblems(L), res = {};
    const trial = (moves) => { const L2 = L.map(l => moves[l.i] ? { ...l, d: moves[l.i][0], p: moves[l.i][1] } : l);
      const now = swProblems(L2), why = []; now.forEach((m, k) => { if (!base.has(k)) why.push(m); }); return why; };
    IDX.D.forEach((_, d) => IDX.lessons.forEach(p => {
      const key = d + '~' + p;
      if (d === A.d && p === A.p) { res[key] = { st: 'here' }; return; }
      if (swSlots(A, d, p).some(([dd, q]) => swPast(dd, q))) { res[key] = { st: 'past', why: ['Already taught this week'] }; return; }
      if (p + A.n > P.length || swSlots(A, d, p).some(([, q]) => P[q].brk)) { res[key] = { st: 'no', why: ['A lesson this long does not fit here'] }; return; }
      const tgt = swSlots(A, d, p).map(x => x.join('~'));
      const hit = L.filter(l => l.i !== A.i && l.c.some(c => A.c.includes(c)) && swSlots(l).some(x => tgt.includes(x.join('~'))));
      if (!hit.length) { const why = trial({ [A.i]: [d, p] }); res[key] = why.length ? { st: 'no', why } : { st: 'move' }; return; }
      const B2 = hit[0];
      if (!hit.every(l => l.t && l.t.length)) { res[key] = { st: 'no', hidden: true, why: ['This lesson has no teacher, so there is nobody to swap with'] }; return; }   // no teacher = not offered
      if (hit.some(swShared)) { res[key] = { st: 'no', why: ['That lesson is shared by several teachers, classes or subjects, so it cannot be swapped — kindly liaise with the subject teachers'] }; return; }
      // a swap is for a teacher who is busy at that time: with his own lesson he would still be teaching then, so it is never offered
      if (hit.some(l => l.t.some(c => A.t.includes(c)))) { res[key] = { st: 'no', why: [`This is ${A.t.map(swT).join(', ')}'s own lesson. Swapping with it would still leave the teacher in class at ${swWhen(A.d, A.p)}`] }; return; }
      if (hit.length > 1 || B2.n !== A.n || B2.d !== d || B2.p !== p) { res[key] = { st: 'no', why: ['It overlaps lessons of different length, so a swap is not possible here'] }; return; }
      const why = trial({ [A.i]: [d, p], [B2.i]: [A.d, A.p] });
      res[key] = why.length ? { st: 'no', why, other: B2 } : { st: 'swap', other: B2 };
    }));
    return res;
  }
  function openSwapSheet(id, d, j) {
    const body = swapBody(id, d, j); if (!body) return;
    openSheet(`<div class="grab"></div><h3>⇄ Move or swap this lesson</h3>${body}<button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    state.reSheet = { k: 'swap', id, d, j, hash: location.hash }; reapplySwapSel();
  }
  // coming back from a teacher's timetable: the swap box that was picked is picked again
  function reapplySwapSel() { const S = state.swap, x = state.swapSel; if (S && x && x.id === S.id && x.d === S.d && x.j === S.j) setTimeout(() => { if ($('#swdetail')) swapDetail(x.i, x.p); }, 0); }
  // the swap screen itself (the Swap tile's page and the pop-up from a lesson): the lesson, the week grid, who can swap
  function swapBody(id, d, j) {
    const item = IDX.byId[id]; if (!item) return '';
    const L = swapModel(); let start = j; const row = item.grid[d] || []; while (start > 0 && row[start] === '^') start--;
    const A = L.find(l => l.d === d && l.p === start && (item.kind === 'teachers' ? l.t.includes(item.code) : item.kind === 'rooms' ? l.r.includes(item.name) : l.c.includes(item.name)));
    if (!A) { toast('Could not find that lesson'); return ''; }
    const head = `<div class="cvinfo"><b>${esc(swWhen(A.d, A.p))}${A.n > 1 ? ' · double lesson' : ''}</b><span>${esc(swLab(A))}${A.t.length ? ' — ' + esc(A.t.map(swT).join(', ')) : ''}</span></div>`;
    if (swShared(A)) return `${head}<div class="swstop">⛔ This lesson cannot be swapped.<small>It is shared by ${[(A.t || []).length > 1 ? (A.t || []).length + ' teachers' : '', (A.c || []).length > 1 ? (A.c || []).length + ' classes' : '', /\//.test(A.s) ? 'several subjects' : ''].filter(Boolean).join(', ')}. Moving it would move all of them.</small><em class="liaise">Kindly liaise with the subject teachers.</em></div>`;
    if (swPast(A.d, A.p)) return `${head}<div class="swstop">⏱ This lesson has already been taught this week.<small>Swapping is only for lessons still to come.</small></div>`;
    const opt = swapOptions(A), ND = IDX.D.length, LS = IDX.lessons;
    state.swap = { id, d, j, A, opt, sel: null };
    const nrules = (B.rules || []).filter(r => r && r.enabled !== false).length;
    const cell = (i, p) => { const o = opt[i + '~' + p]; if (o.st === 'past') return '<span class="swcell past" aria-label="already taught">–</span>'; if (o.st === 'move' || o.hidden) return '<span class="swcell" style="visibility:hidden" aria-hidden="true"></span>'; const cls = { here: 'here', move: 'ok', swap: 'sw', no: 'bad' }[o.st];
      let sym = { here: '●', move: '✓', swap: '⇄', no: '✕' }[o.st], tc = '';
      if (o.st === 'swap') { const cs = (o.other.t || []).filter(Boolean); if (cs.length) { sym = esc(String(cs[0])) + (cs.length > 1 ? '+' : ''); tc = ' tc'; } }
      const lab = o.st === 'swap' && tc ? `swap with ${(o.other.t || []).map(swT).join(', ')} · ${swWhen(i, p)}` : `${swWhen(i, p)}: ${o.st}`;
      return `<button class="swcell ${cls}${tc}" ${o.st === 'here' ? '' : `data-swapcell="${i}|${p}"`} aria-label="${esc(lab)}">${sym}</button>`; };
    const horiz = LS.length > 8 && LS.length > ND;
    const lh = (k, p) => `<div class="hd"><b>${esc(IDX.P[p].label)}</b><small>${esc(IDX.P[p].time || '')}</small></div>`;
    const dh = i => `<div class="hd dh"><b>${wb(dayShort(IDX.D[i].label))}</b></div>`;
    const grid = !horiz
      ? `<div class="cvgrid" style="grid-template-columns:minmax(52px,auto) repeat(${ND},minmax(0,1fr))"><div></div>${IDX.D.map((_, i) => dh(i)).join('')}${LS.map((p, k) => lh(k, p) + IDX.D.map((_, i) => cell(i, p)).join('')).join('')}</div>`
      : `<div class="cvscroll"><div class="cvgrid cvh" style="grid-template-columns:minmax(52px,auto) repeat(${LS.length},minmax(48px,1fr))"><div class="hd corner"></div>${LS.map((p, k) => lh(k, p)).join('')}${IDX.D.map((_, i) => dh(i) + LS.map(p => cell(i, p)).join('')).join('')}</div></div>`;
    const nOk = Object.values(opt).filter(o => o.st === 'swap').length;
    return `<div class="cvinfo"><b>${esc(swWhen(A.d, A.p))}${A.n > 1 ? ' · double lesson' : ''}</b><span>${esc(swLab(A))}${A.t.length ? ' — ' + esc(A.t.map(swT).join(', ')) : ''}</span></div>
      ${!nonRep() && swGone(A.d, A.p) ? '<p class="hint-box"><b>Already taught this week.</b> These options are for <b>next week</b>.</p>'
        : !nonRep() && nowSlot().d >= 0 ? '<p class="muted small">Days already gone this week mean next week. If you pick one, make the whole swap next week.</p>' : ''}
      <div class="swkey"><i class="swcell sw tc">CODE</i> teacher you can swap with <i class="swcell bad">✕</i> not allowed ${nonRep() ? '<i class="swcell past">–</i> already taught' : ''}</div>
      ${grid}
      <div id="swdetail" class="swdetail"><b>${nOk} place${nOk === 1 ? '' : 's'} work.</b> Tap a teacher's code to see how the lessons will swap.</div>
`;
  }
  // WHO CAN I SWAP WITH? Every lesson of the same class that can change places with this one without breaking the
  // timetable: the class keeps all its lessons, no teacher / class / room is in two places, no break, no school rule
  // broken. Nearest first: the same day, then the following days. Tap a teacher to see their timetable.
  function swapPartnersHTML(A, opt) {
    const ND = IDX.D.length, dist = d => (d - A.d + ND) % ND;
    const pick = st => Object.entries(opt).filter(([, o]) => o.st === st).map(([k, o]) => { const [d, p] = k.split('~').map(Number); return { d, p, o }; })
      .sort((a, b) => dist(a.d) - dist(b.d) || a.p - b.p);
    const mv = pick('move');
    return `
      ${mv.length ? `<details class="cvmore"><summary>✓ Free times ${esc(A.c.join(', ') || 'the class')} can take this lesson instead · ${mv.length}</summary><ul class="list cvlist">${mv.map(x => `<li class="empty" style="text-align:left">${esc(swWhen(x.d, x.p))}${x.d === A.d ? ' · same day' : ''}</li>`).join('')}</ul></details>` : ''}`;
  }
  // Only the teacher(s) of the box that was tapped; tap the name to see that timetable
  function swapWithHTML(A, d, p, other, when) {
    const ts = other.t.map(c => IDX.tByCode[c]).filter(Boolean);
    const own = other.t.length && other.t.every(c => A.t.includes(c));
    const rows = own ? '' : ts.map(t => `<li><button class="row" data-go="view/${esc(t.id)}" data-vfocus="${d}|${p}"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm"><b>${esc(teacherLabel(t))}</b><small>Tap to see this timetable</small></span>${icon('chev', 'chev')}</button></li>`).join('');
    return `<b>⇄ ${esc(when)}</b> — swap with <b>${esc(swLab(other))}</b>.${own ? ' This is the same teacher’s own lesson.' : !ts.length ? ' No teacher is named for this lesson.' : `<ul class="list cvlist">${rows}</ul>`}${swapCompareHTML(A, other, d, p)}<button class="btn wide" style="margin-top:8px" data-swshare="${d}|${p}">Send this swap on WhatsApp</button>`;
  }
  // SEE IT BEFORE YOU AGREE: once a swap is picked, each teacher's week as it will be after the swap, with the
  // lesson that arrives and the box that becomes free marked, and a check that the teacher really is free there.
  function swapCompareHTML(A, B2, d, p) {
    const LS = IDX.lessons, moves = [[A, d, p], [B2, A.d, A.p]];
    const codes = []; A.t.concat(B2.t).forEach(c => { if (IDX.tByCode[c] && !codes.includes(c)) codes.push(c); });
    if (!codes.length) return '';
    let allOk = true;
    const blocks = codes.map(code => {
      const t = IDX.tByCode[code], g = (t.grid || []).map(r => (r || []).slice());
      const mine = moves.filter(([l]) => l.t.includes(code)), gone = new Set(), came = new Set(), bad = [];
      mine.forEach(([l]) => swSlots(l).forEach(([dd, pp]) => { if (g[dd]) g[dd][pp] = ''; gone.add(dd + '~' + pp); }));
      mine.forEach(([l, dd, pp]) => swSlots(l, dd, pp).forEach(([, q], k) => {
        g[dd] = g[dd] || []; const cur = g[dd][q];
        if (cur !== '' && cur != null) bad.push(swWhen(dd, q));
        g[dd][q] = k === 0 ? { mv: 1, a: l.c.join(', '), b: l.s || '' } : '^'; came.add(dd + '~' + q);
      }));
      const ok = !bad.length; if (!ok) allOk = false;
      const cellH = (dd, pp) => {
        const k = dd + '~' + pp, c = (g[dd] || [])[pp];
        if (came.has(k)) { const go = c && c.mv ? classGo(c.a, dd, pp) : ''; return c && c.mv ? `<td class="to${go ? ' lk' : ''}"${go}><b>${esc(c.a)}</b><i>${esc(c.b)}</i></td>` : '<td class="to cont">↑</td>'; }
        if (c === '^') return '<td class="cont">↑</td>';
        if (isLesson(c)) { const L = cellLines('teachers', c), go = classGo(c.c, dd, pp); return `<td${go ? ' class="lk"' : ''}${go}><b>${esc(classesText(c.c) || L[0])}</b>${c.c && c.s ? `<i>${esc(String(c.s))}</i>` : ''}</td>`; }
        if (isOff(c)) return `<td class="na" title="${offTxt(c)}">✕</td>`;
        return gone.has(k) ? '<td class="from">free</td>' : '<td class="fr"></td>';
      };
      const head = `<tr><th></th>${IDX.D.map(x => `<th>${esc(dayShort(x.label))}</th>`).join('')}</tr>`;
      const rows = LS.map((pp, k) => `<tr><th class="lh"><b>${esc(IDX.P[pp].label)}</b><small>${esc(IDX.P[pp].time || '')}</small></th>${IDX.D.map((_, dd) => cellH(dd, pp)).join('')}</tr>`).join('');
      const mv = mine.map(([l, dd, pp]) => `${esc(swLab(l))}: ${esc(swWhen(l.d, l.p))} → <b>${esc(swWhen(dd, pp))}</b>`).join('<br>');
      const nm = esc(teacherLabel(t));
      const st = ok ? `✓ ${nm} is free at ${mine.map(([, dd, pp]) => esc(swWhen(dd, pp))).join(' and ')}, with nothing else there.` : `⚠ ${nm} is not free at ${bad.map(esc).join(', ')}.`;
      return `<div class="swblk"><div class="who"><span class="swcode">${esc(t.code)}</span>${nm}</div><p class="swmv">${mv}</p><div class="swgw"><table class="swg">${head}${rows}</table></div><p class="swok${ok ? '' : ' warn'}">${st}</p></div>`;
    });
    return `<div class="swcmp"><h4>Check it yourself · the week after the swap</h4>
      <div class="swlg"><span class="lg to"></span> lesson arrives <span class="lg from"></span> lesson leaves, box becomes free · tap a lesson to open that class's timetable</div>
      <div class="swside n${blocks.length}">${blocks.join('')}</div>${allOk ? '<p class="swall">✓ Checked: everyone is free at the new times, so this swap will work.</p>' : ''}</div>`;
  }
  // Send the picked swap to the other teacher (phone share sheet, else WhatsApp)
  async function shareSwap(i, p) {
    const S = state.swap, o = S && S.opt[i + '~' + p]; if (!o || o.st !== 'swap') return;
    const A = S.A, B2 = o.other, names = B2.t.map(swT), who = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : (names[0] || '');
    const text = `Hello${who ? ' ' + who : ''}, hope you are doing well. 😊\n\nI kindly request a swap of our lessons:\n\n• My ${swLab(A)} lesson on ${swWhen(A.d, A.p)} would move to ${swWhen(i, p)}.\n• Your ${swLab(B2)} lesson on ${swWhen(B2.d, B2.p)} would move to ${swWhen(A.d, A.p)}.\n\nKindly let me know if this works for you. Thank you!`;
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    location.href = 'https://wa.me/?text=' + encodeURIComponent(text);
  }
  function swapDetail(i, p) {
    const S = state.swap; if (!S) return; const o = S.opt[i + '~' + p], box = $('#swdetail'); if (!box) return;
    state.swapSel = { id: S.id, d: S.d, j: S.j, i, p };
    const when = swWhen(i, p);
    if (o.st === 'swap') { openSwapView(i, p); return; }
    box.innerHTML = o.st === 'move' ? `<b>✓ ${esc(when)}</b> is free for ${esc(S.A.c.join(', ') || 'this class')} and breaks no rule. The lesson can be taken here.`
      : `<b>✕ ${esc(when)}</b> is not possible${o.other ? ' (swap with ' + esc(swLab(o.other)) + ')' : ''}:<ul>${(o.why || []).slice(0, 6).map(w => `<li>${esc(w)}</li>`).join('')}</ul>`;
  }
  // A SWAP AGREED: each teacher's timetable with the two lessons in their new places, kept on this phone (until
  // removed) and switched on/off there - the published timetable is not changed.
  function swapEntries(A, B2, d, p, code) {
    const moves = [[A, d, p], [B2, A.d, A.p]].filter(([l]) => (l.t || []).includes(code)), e = [];
    const partner = l => (l === A ? B2 : A).t.filter(c => c !== code).join(', ');      // who teaches at that time after the swap
    moves.forEach(([l]) => swSlots(l).forEach(([dd, pp]) => e.push({ d: dd, j: pp, span: 1, del: 1, w: partner(l) })));
    moves.forEach(([l, dd, pp]) => { const sl = swSlots(l, dd, pp); if (sl.length) e.push({ d: dd, j: sl[0][1], span: sl.length, s: l.s || '', c: (l.c || []).join(', '), r: '', f: '', sw: 1 }); });
    return e;
  }
  function swapKeep(v) {
    const [code, i, p] = v.split('|'), S = state.swap, o = S && S.opt[i + '~' + p]; if (!o || o.st !== 'swap') return;
    const e = swapEntries(S.A, o.other, +i, +p, code); if (!e.length) return;
    const a = (store.get('covTT', []) || []).filter(Boolean);
    a.push({ id: Math.random().toString(36).slice(2, 10), kind: 'swap', tt: state.data.tt, k: code, u: NEVER, e, on: true });
    store.set('covTT', a);
    const t = IDX.tByCode[code], me = meTeacher();
    toast(me && t && me.id === t.id ? '✓ Added to My timetable (in use) — remove it on Home when the swap is over' : `✓ Added under ${t ? teacherLabel(t) : 'their'}'s timetables on this phone`, 4000);
    const b = document.querySelector(`[data-swkeep="${CSS.escape(v)}"]`); if (b) { b.disabled = true; b.textContent = '✓ Added'; }
  }
  // Tapping a teacher's code: a page of its own showing how the two lessons change places, each teacher's week after the swap
  function openSwapView(i, p) {
    const S = state.swap, o = S && S.opt[i + '~' + p]; if (!o || o.st !== 'swap') return;
    const keep = state.reSheet, fromSheet = !!(keep && keep.k === 'swap');
    const me = meTeacher(), codes = []; S.A.t.concat(o.other.t).forEach(c => { if (IDX.tByCode[c] && !codes.includes(c)) codes.push(c); });
    codes.sort((a, b) => (me && b === me.code) - (me && a === me.code));
    const keepBtns = codes.map(c => { const t = IDX.tByCode[c], mine = me && me.code === c;
      return `<button class="btn${mine ? '' : ' ghost'}" data-swkeep="${esc(c)}|${i}|${p}">${mine ? '★ Use this swap in My timetable' : '＋ Add under ' + esc(teacherLabel(t)) + '\'s timetables'}</button>`; }).join('');
    openSheet(`<div class="grab"></div><h3>⇄ How the swap will work</h3><div class="swview">${swapWithHTML(S.A, i, p, o.other, swWhen(i, p))}` +
      `<div class="swkeep"><p><b>Agreed?</b> Keep the swapped timetable on this phone — it shows on Home under <b>Cover / swap timetables</b>: switch it on or off there, and remove it when the swap is over. The published timetable is not changed.</p><div class="btnrow">${keepBtns}</div></div>` +
      `${fromSheet ? '<button class="btn ghost wide swback" data-swback="1">← Back to the swap boxes</button>' : ''}</div><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    { const sh = $('.sheet'); if (sh) sh.classList.add('wide2'); }   // a computer: wide enough for both weeks side by side
    state.reSheet = keep;                       // opening a sheet clears it: put it back so coming back from a timetable still works
    state.swapSel = { id: S.id, d: S.d, j: S.j, i, p };
  }
  // A lesson in a preview timetable opens that class's REAL timetable at that day and lesson (Back comes here again)
  function classGo(names, d, p) {
    const nm = String(names || '').split(',').map(x => x.trim()).find(Boolean); if (!nm) return '';
    const k = (B.classes || []).find(x => x.name === nm); if (!k) return '';
    return ` data-go="view/${esc(k.id)}" data-vfocus="${d}|${p}"`;
  }
  // CHECK BEFORE YOU ASK (Find cover): the teacher whose lesson needs someone and the teacher who can stand in, both
  // weeks one under the other, the lesson marked. Tap any lesson to open that class's real timetable.
  function renderPair(r) {
    const ts = r.ids.map(id => IDX.byId[id]).filter(t => t && t.kind === 'teachers');
    const d = r.d, j = r.j;
    if (ts.length < 2 || !IDX.D[d] || !IDX.P[j]) { app.innerHTML = `${topBar('Check both timetables')}<main class="page"><p class="hint-box">Press Back and pick the teacher again.</p></main>`; return; }
    const stand = ts[ts.length - 1], absent = ts.slice(0, -1), LS = IDX.lessons;
    const row0 = absent[0].grid[d] || []; let span = 1; while (!r.one && row0[j + span] === '^') span++;
    const mark = new Set(Array.from({ length: span }, (_, k) => d + '~' + (j + k)));
    let j0 = j; while (j0 > 0 && row0[j0] === '^') j0--;
    const c0 = cellAt(absent[0], d, j0), L0 = cellLines('teachers', c0) || ['', ''];
    const table = t => {
      const head = `<tr><th></th>${IDX.D.map((x, dd) => `<th class="${dd === d ? 'pday' : ''}">${esc(dayShort(x.label))}</th>`).join('')}</tr>`;
      const rows = LS.map((pp, k) => `<tr><th class="lh"><b>${esc(IDX.P[pp].label)}</b><small>${esc(IDX.P[pp].time || '')}</small></th>${IDX.D.map((_, dd) => {
        const c = cellAt(t, dd, pp), on = mark.has(dd + '~' + pp) ? ' need' : '';
        if (c === '^') return `<td class="cont${on}">↑</td>`;
        if (isLesson(c)) { const L = cellLines('teachers', c), go = classGo(c.c, dd, pp);
          return `<td class="${go ? 'lk' : ''}${on}"${go}><b>${nbc(L[0])}</b>${c.c && c.s ? `<i>${wb(String(c.s))}</i>` : ''}</td>`; }
        if (isOff(c)) return `<td class="na${on}" title="${offTxt(c)}">✕</td>`;
        return `<td class="fr${on}">${on ? '<em class="frbig">FREE</em>' : ''}</td>`;
      }).join('')}</tr>`).join('');
      return `<div class="swgw"><table class="swg pairg">${head}${rows}</table></div>`;
    };
    const standFree = [...mark].every(k => { const [dd, pp] = k.split('~').map(Number); const c = cellAt(stand, dd, pp); return !isLesson(c) && c !== '^' && !isOff(c) && !hidNA(stand, dd, pp); });
    const half = r.one && (row0[j] === '^' || row0[j + 1] === '^') ? (row0[j] === '^' ? ' · 2nd lesson of a double' : ' · 1st lesson of a double') : '';
    app.innerHTML = `${topBar('Check both timetables', `${esc(dayLabel(d))} · ${esc(pLabel(j))}${span > 1 ? ' · double' : half}`)}
      <main class="page wide">
        <div class="cvinfo"><b>${esc(dayLabel(d))} · ${esc(pLabel(j))}${span > 1 ? ' · double lesson (both lessons)' : half}</b><span>${esc(L0[0])}${L0[1] ? ' — ' + esc(L0[1]) : ''}</span></div>
        <div class="swlg"><span class="lg need"></span> the lesson that needs someone · tap any lesson to open that class's timetable</div>
        <div class="swside n${absent.length + 1}">${absent.map(t => `<div class="swblk"><div class="who"><span class="swcode">${esc(t.code)}</span>${esc(teacherLabel(t))}</div><p class="swmv">Needs someone at this lesson</p>${table(t)}</div>`).join('')}
        <div class="swblk"><div class="who"><span class="swcode">${esc(stand.code)}</span>${esc(teacherLabel(stand))}</div><p class="swmv">Can stand in</p>${table(stand)}
          <p class="swok${standFree ? '' : ' warn'}">${standFree ? `✓ ${esc(teacherLabel(stand))} is free at this lesson.` : `⚠ ${esc(teacherLabel(stand))} is not free at this lesson.`}</p></div></div>
        <button class="btn wide" data-go="view/${esc(stand.id)}" data-vfocus="${d}|${j}">Open ${esc(teacherLabel(stand))}'s timetable</button>
        <p class="muted small">Press <b>Back</b> to go back and pick another teacher.</p>
      </main>`;
  }
  function teacherSubjects(t) { const s = new Set(); t.grid.forEach(r => r.forEach(c => { if (isLesson(c) && c.s) s.add(baseSubj(c.s)); })); return s; }
  function teacherClasses(t) { const s = new Set(); t.grid.forEach(r => r.forEach(c => { if (isLesson(c) && c.c) c.c.split(',').forEach(x => s.add(x.trim())); })); return s; }

  // ------------------------------------------------------------------ data
  // Each school can have several timetables (e.g. KIANDERI, KIANDERI WEEKDAY, END TERM EXAM).
  const curTT = () => store.get('tt', '') || '';
  const cacheKey = tt => `/__data/${CODE}/${tt || 'main'}.json`;
  async function loadCached(tt = curTT()) {
    try { if ('caches' in self) { const c = await caches.open(DATA_CACHE); const r = await c.match(cacheKey(tt)); if (r) return await r.json(); } } catch { }
    try { const v = localStorage.getItem(`ireri:${CODE}:data3:${tt}`); return v ? JSON.parse(v) : null; } catch { return null; }
  }
  async function saveCached(obj) {
    const tt = obj.tt || '';
    const body = JSON.stringify(obj);
    try { if ('caches' in self) { const c = await caches.open(DATA_CACHE); await c.put(cacheKey(tt), new Response(body, { headers: { 'Content-Type': 'application/json' } })); return; } } catch { }
    try { localStorage.setItem(`ireri:${CODE}:data3:${tt}`, body); } catch { }
  }
  class NotFound extends Error { }
  class Locked extends Error { }
  class NeedJoin extends Error { }

  // ------------------------------------------------------------------ SCHOOL LOCK: only teachers on the school's
  // list (by phone number) open its timetables. The phone gets the school's key once, then works offline too.
  const LK_KEY = `ireri:${CODE}:lk`, PH_KEY = `ireri:${CODE}:ph`;
  const lockKey = () => { try { return localStorage.getItem(LK_KEY) || ''; } catch { return ''; } };
  const DID = (() => { try { let d = localStorage.getItem('ireri:did'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('ireri:did', d); } return d; } catch { return 'x' + Date.now(); } })();
  const PLAT = /android/i.test(navigator.userAgent) ? 'and' : /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'pc';
  const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  // Older iPhones (before iOS 16.4: iPhone 6s, 7, the first SE) and old browsers have no built-in unzip: this does the same by hand.
  const unzip = async z => typeof DecompressionStream === 'function' ? new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).text()
    : new TextDecoder().decode(inflate(new Uint8Array(z)));
  const zip = async u => typeof CompressionStream === 'function' ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()) : zStore(u);
  function inflate(d) {                                    // RFC 1950 / 1951
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    let p = 2, bb = 0, bn = 0, out = new Uint8Array(d.length * 6 + 1024), o = 0, last = 0;
    const room = n => { if (o + n > out.length) { const t = new Uint8Array(Math.max(out.length * 2, o + n)); t.set(out.subarray(0, o)); out = t; } };
    const bits = n => { while (bn < n) { if (p >= d.length) throw new Error('unzip'); bb |= d[p++] << bn; bn += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bn -= n; return v; };
    const tree = L => { const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(L.length); for (const l of L) cnt[l]++; cnt[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + cnt[i - 1]; L.forEach((l, i) => { if (l) sym[off[l]++] = i; }); return { cnt, sym }; };
    const read = T => { let code = 0, first = 0, at = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = T.cnt[l]; if (code - c < first) return T.sym[at + code - first]; at += c; first = (first + c) << 1; code <<= 1; } throw new Error('unzip'); };
    while (!last) {
      last = bits(1); const type = bits(2);
      if (type === 0) { bb = bn = 0; const n = d[p] | d[p + 1] << 8; p += 4; room(n); out.set(d.subarray(p, p + n), o); p += n; o += n; continue; }
      if (type === 3) throw new Error('unzip');
      let lit, dis;
      if (type === 1) { lit = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); dis = tree(new Array(30).fill(5)); }
      else {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Array(19).fill(0); for (let i = 0; i < nc; i++) cl[ORD[i]] = bits(3);
        const T = tree(cl), L = []; while (L.length < nl + nd) { const c = read(T); if (c < 16) L.push(c); else { const v = c === 16 ? L[L.length - 1] : 0; let n = c === 16 ? 3 + bits(2) : c === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) L.push(v); } }
        lit = tree(L.slice(0, nl)); dis = tree(L.slice(nl));
      }
      for (;;) {
        const c = read(lit); if (c === 256) break;
        if (c < 256) { if (o >= out.length) room(1); out[o++] = c; continue; }
        const n = LB[c - 257] + bits(LX[c - 257]), k = read(dis), far = DB[k] + bits(k < 4 ? 0 : (k >> 1) - 1);
        if (far > o) throw new Error('unzip'); room(n); for (let i = 0; i < n; i++, o++) out[o] = out[o - far];
      }
    }
    return out.subarray(0, o);
  }
  function zStore(u) {                                     // a proper "deflate" file without making it smaller
    const n = Math.max(1, Math.ceil(u.length / 65535)), z = new Uint8Array(u.length + n * 5 + 6); z[0] = 0x78; z[1] = 1; let o = 2, a = 1, b = 0;
    for (let i = 0; i < n; i++) { const c = u.subarray(i * 65535, (i + 1) * 65535), L = c.length; z.set([i === n - 1 ? 1 : 0, L & 255, L >> 8, ~L & 255, (~L >> 8) & 255], o); z.set(c, o + 5); o += L + 5; }
    for (let i = 0; i < u.length; i++) { a = (a + u[i]) % 65521; b = (b + a) % 65521; }
    z.set([b >> 8, b & 255, a >> 8, a & 255], o); return z;
  }
  async function openBox(key, box) {
    const k = b64d(key), S = crypto.subtle;
    const mk = new Uint8Array(await S.digest('SHA-256', new Uint8Array([...k, ...new TextEncoder().encode('|mac')])));
    const iv = b64d(box.iv), ct = b64d(box.ct), mac = b64d(box.mac);
    const hk = await S.importKey('raw', mk, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const both = new Uint8Array(iv.length + ct.length); both.set(iv); both.set(ct, iv.length);
    if (!await S.verify('HMAC', hk, mac, both)) throw new NeedJoin('key');
    const ek = await S.importKey('raw', k, 'AES-CTR', false, ['decrypt']);
    const z = await S.decrypt({ name: 'AES-CTR', counter: iv, length: 128 }, ek, ct);
    return JSON.parse(await unzip(z));
  }
  // the other way round: lock something with a key (the same box as PREPFIX makes on the computer)
  const b64e = u => { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
  async function lockBox(key, obj) {
    const k = b64d(key), S = crypto.subtle, iv = crypto.getRandomValues(new Uint8Array(16));
    const mk = new Uint8Array(await S.digest('SHA-256', new Uint8Array([...k, ...new TextEncoder().encode('|mac')])));
    const z = await zip(new TextEncoder().encode(JSON.stringify(obj)));
    const ek = await S.importKey('raw', k, 'AES-CTR', false, ['encrypt']);
    const ct = new Uint8Array(await S.encrypt({ name: 'AES-CTR', counter: iv, length: 128 }, ek, z));
    const both = new Uint8Array(iv.length + ct.length); both.set(iv); both.set(ct, iv.length);
    const hk = await S.importKey('raw', mk, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return { alg: 'A256CTR-HS256-Z1', iv: b64e(iv), ct: b64e(ct), mac: b64e(new Uint8Array(await S.sign('HMAC', hk, both))) };
  }
  function normPhone(s) {
    const raw = String(s || '').trim(); let d = raw.replace(/\D/g, '');
    if (raw.startsWith('+') && d.length >= 9) return d.startsWith('2540') ? '254' + d.slice(4) : d;
    if (d.startsWith('2540')) d = '254' + d.slice(4);
    if (d.length === 10 && d[0] === '0' && '17'.includes(d[1])) return '254' + d.slice(1);
    if (d.length === 9 && '17'.includes(d[0])) return '254' + d;
    if (d.length === 12 && d.startsWith('254') && '17'.includes(d[3])) return d;
    return '';
  }
  async function phoneHash(n, code = CODE) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`prepfix|${code}|${n}`)));
    return Array.from(h, b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  }
  // still this number's phone? Asked when online: every time the app is opened or comes back to the screen, and every
  // 2 minutes while it is open. If the timetable office changed the number, took the teacher off the list or freed
  // the sign-in, this phone forgets the school straight away and asks for the number again.
  async function stillMine(wait = 25e3) {
    if (!CFG.push || CFG.preview || !lockKey()) return;
    const k = 'ireri:chk:' + CODE; try { if (Date.now() - (+localStorage.getItem(k) || 0) < wait) return; } catch { }
    let ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { }
    if (!ph) return;
    try {
      const r = await fetch(CFG.push + '/check', { method: 'POST', body: JSON.stringify({ school: CODE, ph, did: DID }) });
      const j = await r.json();
      try { localStorage.setItem(k, Date.now()); } catch { }
      if (j.pin) {                                          // the PIN was made new on another phone: say so once
        const kp = `ireri:${CODE}:pinat`; let seen = 0; try { const v = localStorage.getItem(kp); seen = v === 'new' ? Infinity : +v || 0; localStorage.setItem(kp, j.pin); } catch { }
        if (j.pin > seen) openSheet(`<div class="grab"></div><h3>Your PIN was changed</h3><p>A new PIN was made for your number on another phone, ${esc(new Date(j.pin).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}.</p>
          <p><b>Was it you?</b> Then all is well.<br><b>Not you?</b> Tell your timetabler, who can remove that phone.</p><button class="btn wide" data-act="closeSheet">OK</button>`);
      }
      else if (j.mine) try { const kp = `ireri:${CODE}:pinat`; if (localStorage.getItem(kp) === 'new') localStorage.setItem(kp, 0); } catch { }
      if (j.ok && j.locked && j.mine === false) {
        try { [LK_KEY, PH_KEY, k].forEach(x => localStorage.removeItem(x)); Object.keys(localStorage).filter(x => x.startsWith(`ireri:${CODE}:data3:`)).forEach(x => localStorage.removeItem(x)); } catch { }
        try { if ('caches' in self) { await caches.delete(DATA_CACHE); await caches.delete('prepfix-voice'); } } catch { }
        state.data = null; B = null; state.error = 'join';
        state.joinMsg = 'You have been signed out: the school\'s timetable administrator changed or removed your number. Sign in with the number now on the teachers\' list, or ask the administrator.';
        render();
      }
    } catch { }
  }
  // THE SCHOOL'S PREPFIX PASSWORD FORGOTTEN: the admin's own signed-in phone gets a 6-figure code from the service (made at random, works
  // once, for 10 minutes).
  async function showCode() {
    let ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { }
    if (!ph || !lockKey()) return toast('Sign in with your number first', 3000);
    openSheet(`<div class="grab"></div><h3>🔑 Code for the PREPFIX password</h3><p id="scMsg">Getting a code…</p>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const say = t => { const m = $('#scMsg'); if (m) m.textContent = t; };
    try {
      const [st, j] = await post('/my-code', { school: CODE, ph, did: DID, purpose: 'adm' });
      const m = $('#scMsg'); if (!m) return;
      if (!j.ok) return say(j.error === 'not-this-phone' ? 'This phone is no longer signed in with your number. Sign in again.' : j.error === 'new-phone' ? 'This phone was signed in with “Forgot PIN?”, so it cannot give this code. Call Cyrus Ireri, 0720872582, for today’s code.' : st === 404 ? 'This is not ready yet. Ask the timetable office.' : j.error === 'too-many' ? 'Too many codes. Wait a minute and try again.' : 'Could not get a code. Try again.');
      const till = new Date(Date.now() + 6e5).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      m.outerHTML = `<p class="opcode" id="admc">${esc(j.code.slice(0, 3))} ${esc(j.code.slice(3))}</p>
        <ol class="altips"><li>On the school’s computer, in PREPFIX, press <b>Forgot password?</b></li><li>Type this code, then the new password twice.</li></ol>
        <p class="muted small">Works once, until <b>${esc(till)}</b>. Only the number saved with the PREPFIX password can use it. Never give this code to anyone.</p><button class="btn wide" data-act="codeCopy">📋 Copy the code</button>`;
    } catch { say('You need the internet to get a code.'); }
  }
  // SIGN OUT (with the member's PIN): this phone forgets the school; the number can sign in again anywhere
  function openSignOut() {
    openSheet(`<div class="grab"></div><h3>Sign out</h3><p>Your number becomes free to sign in on another phone. Type your PIN to sign out.</p>
      <input id="soPin" type="password" inputmode="numeric" maxlength="4" placeholder="Your PIN" style="font:600 20px/1.2 Poppins,Arial,sans-serif;padding:12px;border:2px solid #12284C;border-radius:12px;text-align:center;width:100%">
      <p class="joinmsg" id="soMsg"></p><button class="btn wide" data-act="signOutGo">Sign out</button>
      <button class="btn ghost wide" data-act="newPin">Forgot your PIN? Make a new one</button><button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  // FORGOT PIN: on the phone signed in with the number, the teacher makes a new PIN at once (the phone itself shows it
  // is theirs - no admin needed). On another phone this is not possible: ask the administrator to remove the sign-in.
  function openNewPin() {
    openSheet(`<div class="grab"></div><h3>Make a new PIN</h3><p>This phone is signed in with your number, so you can make a new 4-number PIN now. The old PIN stops working.</p>
      <input id="npPin" type="password" inputmode="numeric" maxlength="4" placeholder="New PIN (4 numbers)" autocomplete="new-password" style="font:600 20px/1.2 Poppins,Arial,sans-serif;padding:12px;border:2px solid #12284C;border-radius:12px;text-align:center;width:100%;margin-bottom:8px">
      <input id="npPin2" type="password" inputmode="numeric" maxlength="4" placeholder="Type it again" autocomplete="new-password" style="font:600 20px/1.2 Poppins,Arial,sans-serif;padding:12px;border:2px solid #12284C;border-radius:12px;text-align:center;width:100%">
      <p class="joinmsg" id="npMsg"></p><button class="btn wide" data-act="newPinGo">Save my new PIN</button><button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  async function newPinGo() {
    const m = $('#npMsg'), pin = ($('#npPin').value || '').replace(/\D/g, ''), pin2 = ($('#npPin2').value || '').replace(/\D/g, '');
    let ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { }
    if (pin.length !== 4) { m.textContent = 'Make a PIN of 4 numbers.'; return; }
    if (pin !== pin2) { m.textContent = 'The two PINs are not the same. Type them again.'; return; }
    m.textContent = 'Saving…';
    try {
      const r = await fetch(CFG.push + '/newpin', { method: 'POST', body: JSON.stringify({ school: CODE, ph, did: DID, pin }) });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) {
        m.textContent = j.error === 'not-this-phone' ? 'This phone is no longer signed in with your number. Sign in again.'
          : r.status === 404 ? 'This is not ready yet on the school\'s service. Ask the timetable administrator.'
          : j.error === 'too-many' ? 'Too many tries. Wait an hour.' : 'Could not save the new PIN. Try again.';
        return;
      }
    } catch { m.textContent = 'You need the internet to make a new PIN.'; return; }
    closeSheet(); toast('✓ New PIN saved. Use it from now on.', 4000);
  }
  async function signOutGo() {
    const m = $('#soMsg'), pin = ($('#soPin').value || '').replace(/\D/g, '');
    let ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { }
    if (pin.length !== 4) { m.textContent = 'Type your 4-number PIN.'; return; }
    m.textContent = 'Signing out…';
    try {
      const r = await fetch(CFG.push + '/signout', { method: 'POST', body: JSON.stringify({ school: CODE, ph, did: DID, pin }) });
      const j = await r.json();
      if (!j.ok) { m.textContent = j.error === 'wrong-pin' ? 'That is not your PIN.' : j.error === 'too-many' ? 'Too many tries. Wait an hour.' : 'Could not sign out. Try again.'; return; }
    } catch { m.textContent = 'You need the internet to sign out.'; return; }
    try { [LK_KEY, PH_KEY].forEach(x => localStorage.removeItem(x)); Object.keys(localStorage).filter(x => x.startsWith(`ireri:${CODE}:data3:`)).forEach(x => localStorage.removeItem(x)); } catch { }
    try { if ('caches' in self) { await caches.delete(DATA_CACHE); await caches.delete('prepfix-voice'); } } catch { }
    closeSheet(); state.data = null; B = null; state.error = 'join'; state.joinMsg = 'You have signed out.'; render();
  }
  function seenPing(put) {                       // so Cyrus sees who uses the app (once in 6 hours, no timetable details), and how many have put it on their phone:
    if (!CFG.push || CFG.preview || CFG.test || isOwner()) return;       // sa = opened from its own icon; put = just installed (iPhones only tell when it is opened from the icon)
    const sa = isStandalone() ? 1 : 0, k = 'ireri:ping:' + CODE + (sa ? ':app' : ''); try { if (!put && Date.now() - (+localStorage.getItem(k) || 0) < 6 * 3600e3) return; localStorage.setItem(k, Date.now()); } catch { }
    fetch(CFG.push + '/hit', { method: 'POST', body: JSON.stringify({ did: DID, ev: put ? 'install' : 'open', sa, school: CODE, name: store.get('myname', '') || '', plat: PLAT }) }).catch(() => { });
  }
  // NOT REGISTERED: a clear page, not a small red line - who to ask, and a ready message to send them
  function renderNotRegistered() {
    const nm = (state.joinSchool || CODE).replace(/</g, ''), num = state.notReg || '';       // no number here: each school has its own timetabler (Cyrus's number is not for this)
    const ask = `Hello, please register my number for the ${nm} timetable app (PREPFIX).\nName: \nPhone: ${num}`;
    app.innerHTML = `<div class="splash joinbox notreg"><div class="nr-icon" aria-hidden="true">!</div>
      <h2>Not registered yet</h2>
      <p class="nr-num">${esc(num)}</p>
      <p>This number is <b>not on ${esc(nm)}'s teachers' list</b>, so the timetables cannot open on this device yet.</p>
      <div class="nr-steps"><p class="nr-big">📞 Contact <b>your school’s timetabler</b> to have your number registered.</p>
        <ol><li>Give the timetabler your <b>name</b> and <b>this phone number</b>.</li>
        <li>When they tell you it is done, come back here and sign in with the same number.</li></ol></div>
      <div class="nr-btns"><button class="btn" data-act="nrSend">💬 Send a message to the timetabler</button>
        <button class="btn ghost" data-act="nrRetry">Try another number</button></div>
      <p class="nr-foot">Typed the number wrongly? Press <b>Try another number</b>.</p></div>`;
    state.notRegAsk = ask;
  }
  async function nrSend() {
    const text = state.notRegAsk || '';
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    location.href = 'https://wa.me/?text=' + encodeURIComponent(text);   // WhatsApp: choose the timetabler
  }
  function renderJoin() {
    if (state.notReg) return renderNotRegistered();
    if ($('#railtab')) $('#railtab').remove();       // (the side menu tab does not cover the sign-in boxes)
    const nm = (state.joinSchool || CODE).replace(/</g, '');
    app.innerHTML = `<div class="splash joinbox"><div class="splash-logo"></div><h2${OWN() ? ' data-act="verTap"' : ''}>${esc(nm)}</h2>
      <p>Enter your phone number and a 4-number PIN. First time? Make your own PIN.</p>
      <form id="joinf" autocomplete="off"><input id="joinph" type="tel" inputmode="tel" placeholder="Phone number, e.g. 0712 345 678" aria-label="Your phone number" required>
      <input id="joinpin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN (4 numbers): make one, or type yours" aria-label="PIN" autocomplete="new-password">
      <input id="joinpin2" type="password" inputmode="numeric" maxlength="4" placeholder="Type the PIN again" aria-label="Type the PIN again" autocomplete="new-password">
      <input id="joincode" type="text" inputmode="numeric" maxlength="4" placeholder="Sign-in code on your slip (4 numbers)" aria-label="Sign-in code on your slip" autocomplete="one-time-code" ${state.needCode ? '' : 'hidden'}>
      <p class="joinmsg" id="joinmsg">${esc(state.joinMsg || '')}</p>
      <button class="btn" type="submit">Open the timetables</button>
      <button class="btn ghost" type="button" id="recbtn">🔑 Forgot PIN?</button></form>
      <p class="muted small">🔒 Your number is kept scrambled. We don't share or sell your details.</p>
      <details class="muted small"><summary>Need help?</summary><p class="muted small">One number works on <b>as many phones and computers as you like</b>: on each new one, type your number and the <b>same PIN</b> you made on the first. <b>Forgot your PIN?</b> Type your number and press <b>Forgot PIN?</b>. A code is sent to the email you added. No email? Your school’s timetabler removes your number and adds it again, then you sign in with a new PIN.</p></details>
      <details class="muted small"><summary>More about privacy</summary><p class="muted small">🔒 Privacy: your number is kept only scrambled, and your name only to show the school which teachers have signed in. If you add an email, it is used only for a forgotten PIN. They are used for this timetable app alone and never shared or sold.</p></details></div>`;
    $('#recbtn').addEventListener('click', () => {
      const n = normPhone($('#joinph').value), msg = $('#joinmsg');
      if (!n) { msg.textContent = 'Type your phone number first, then press “Forgot PIN?”.'; return putCursor($('#joinph'), true); }
      if (!CFG.push) { msg.textContent = 'The timetable service is not ready yet. Please ask the school office.'; return; }
      useCode(n);
    });
    $('#joinf').addEventListener('submit', async ev => {
      ev.preventDefault();
      const msg = $('#joinmsg'), n = normPhone($('#joinph').value);
      if (!n) { msg.textContent = 'That is not a phone number. Type it like 0712 345 678.'; return; }
      if (!CFG.push) { msg.textContent = 'The timetable service is not ready yet. Please ask the school office.'; return; }
      msg.textContent = 'Checking…';
      try {
        const pin = ($('#joinpin').value || '').replace(/\D/g, ''), pin2 = ($('#joinpin2').value || '').replace(/\D/g, '');
        if (pin.length !== 4) { msg.textContent = 'Make a PIN of 4 numbers.'; return; }
        if (pin !== pin2) { msg.textContent = 'The two PINs are not the same. Type them again.'; return; }
        const jc = ($('#joincode').value || '').replace(/\D/g, '');
        const r = await fetch(CFG.push + '/join', { method: 'POST', body: JSON.stringify({ school: CODE, ph: await phoneHash(n), pin, did: DID, plat: PLAT, jc }) });
        const j = await r.json().catch(() => ({}));
        if (j.ok && j.key) { state.needCode = false; return joinDone(j, n); }
        if (j.error === 'need-code' || j.error === 'wrong-code') {   // a number's FIRST sign-in: the code on the teacher's slip
          state.needCode = true; const box = $('#joincode'); box.hidden = false; putCursor(box, true);
          msg.textContent = j.error === 'need-code' ? 'First time on this number: type the 4-number sign-in code on the slip the timetable office gave you.'
            : 'That sign-in code is not right. Check your slip and type it again. (No slip? Ask the timetable office.)';
          return;
        }
        if (j.error === 'second-pin') {             // 2nd device (e.g. a laptop): the PIN must be the one made on the 1st
          msg.innerHTML = 'This number is already signed in on another device. <b>Type the PIN you made there</b> (in both boxes), or press “Forgot PIN?”.'; return;
        }
        if (j.error === 'in-use') {                  // an old sign-in without a PIN: a code lets the teacher in
          msg.innerHTML = 'This number is already signed in on an older phone. Press “Forgot PIN?” to sign in here.'; return;
        }
        if (j.error === 'too-many') { msg.innerHTML = 'Too many tries. Wait an hour, or press “Forgot PIN?”.'; return; }
        if (j.error === 'no-match' || j.error === 'not-registered') {
          state.notReg = $('#joinph').value.trim() || n; state.joinMsg = ''; renderJoin(); return;
        }
        msg.textContent = j.error === 'in-use' ? 'This number is already signed in on another phone. If that is not you, tell the timetable office - they will remove that sign-in.'
          : j.error === 'need-pin' ? 'Make a PIN of 4 numbers.'
          : j.error === 'too-many' ? 'Too many tries. Wait an hour and try again.'
          : j.error === 'not-locked' ? 'Your school has not added its teachers’ phone numbers yet. Ask the school office.' : 'Could not check the number. Try again.';
      } catch { msg.textContent = navigator.onLine ? 'Could not reach the timetable service. Try again.' : 'You are offline. Connect to the internet and try again.'; }
    });
  }
  async function joinDone(j, n) {
    try { localStorage.setItem(LK_KEY, j.key); localStorage.setItem(PH_KEY, await phoneHash(n)); localStorage.setItem(`ireri:${CODE}:pinat`, 'new'); localStorage.setItem('ireri:chk:' + CODE, Date.now()); } catch { }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { }   // keep it: do not let the browser clear it
    if (j.t) store.set('me', j.t);
    if (j.name) store.set('myname', j.name);
    store.set('askInstall', true);                  // the next step after signing in: the email, then install the app
    state.error = null; state.joinMsg = '';
    toast(j.second ? `✓ Signed in here too${j.name ? ', ' + j.name : ''} (2 devices)` : j.name ? `Welcome, ${j.name} ✓` : 'Welcome ✓', 4000);
    closeSheet(); renderEmpty(); sync('manual');
  }
  // ---------------------------------------------------------------- FORGOT PIN / NEW PHONE
  const post = async (path, body) => { const r = await fetch(CFG.push + path, { method: 'POST', body: JSON.stringify(body) }); return [r.status, await r.json().catch(() => ({}))]; };
  const inp = (id, ph, type = 'text', extra = '') => `<input id="${id}" type="${type}" placeholder="${ph}" aria-label="${ph}" ${extra} style="font:600 18px/1.2 Poppins,Arial,sans-serif;padding:12px;border:2px solid #12284C;border-radius:12px;width:100%;margin-bottom:8px;text-align:center">`;
  // the code on the screen -> the phone's clipboard (no spaces), so nobody writes it down or memorizes it
  async function copyCode() {
    const e = $('.sheet .opcode'); if (!e) return; const c = e.textContent.replace(/\s/g, ''); let ok = false;
    try { await navigator.clipboard.writeText(c); ok = true; } catch {
      try { const r = document.createRange(); r.selectNodeContents(e); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ok = document.execCommand('copy'); } catch { } }
    toast(ok ? '✓ Code copied. Now paste it where it is asked.' : 'Press and hold the code to copy it.', 4000);
  }
  // FORGOT PIN: a 6-figure code goes to the email the teacher added; the code and a new PIN, and in. No email: the school's timetabler removes
  // the number and adds it again. Nobody is signed in with the number: it simply signs in with a new PIN.
  const MAIL_BAD = { 'too-many': 'Too many tries. Wait an hour and try again.', 'mail-full': 'Too many emails were sent today. Try again tomorrow, or ask your school’s timetabler.', 'bad-email': 'That does not look like an email. Check it and try again.',
    'wrong-code': 'That code is not right. Look at the email again.', expired: 'That code is too old. Press “Send another code”.', 'no-code': 'That code was already used. Press “Send another code”.', 'not-this-phone': 'This phone is no longer signed in with your number. Sign in again.' };
  const mailBad = j => MAIL_BAD[j && j.error] || 'The email could not be sent just now. Try again in a few minutes.';
  async function useCode(n) {
    const ph = await phoneHash(n);
    openSheet('<div class="grab"></div><h3>🔑 Forgot PIN</h3><p id="rcWait">One moment…</p><button class="btn ghost wide" data-act="closeSheet">Cancel</button>');
    let j; try { [, j] = await post('/recover-start', { school: CODE, ph }); } catch { const w = $('#rcWait'); if (w) w.textContent = 'You need the internet for this.'; return; }
    if (!$('#rcWait')) return;                              // closed meanwhile
    if (j.ok && j.on === false) return rcForm(n, ph, '');
    if (j.ok) return rcForm(n, ph, j.to || 'your email');
    if (j.error === 'no-email') return rcAsk();
    $('#rcWait').textContent = j.error === 'no-match' ? 'This number is not on the school’s teachers’ list. Ask your school’s timetabler to add it.' : mailBad(j);
    if (!/no-match|too-many/.test(j.error || '')) $('#rcWait').insertAdjacentHTML('afterend', '<p>In a hurry? Your school’s timetabler can help: they remove your number and add it again, then you sign in with a new PIN.</p>');
  }
  function rcAsk() {                                        // no email was added: what the timetabler does, and a message ready to send
    const nm = state.joinSchool || CODE;
    state.notRegAsk = `Hello, I forgot my PIN for the ${nm} timetable app (PREPFIX).\nPlease remove my number from Teachers & phones, add it again, and save. Then I can make a new PIN.\nName: \nPhone: ${($('#joinph') || {}).value || ''}`;
    openSheet(`<div class="grab"></div><h3>🔑 Ask your timetabler</h3><p>You have not added an email, so a code cannot be sent to you.</p>
      <ol class="altips"><li>Ask <b>your school’s timetabler</b> to remove your number and add it again.</li><li>Then sign in here with your number and a <b>new PIN</b>.</li></ol>
      <button class="btn wide" data-act="nrSend">💬 Send a message to the timetabler</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function rcForm(n, ph, to) {
    openSheet(`<div class="grab"></div><h3>🔑 Make a new PIN</h3>${to ? `<p>We sent a code to <b>${esc(to)}</b>. Not there? Look in <b>Spam</b>.</p>${inp('rcCode', 'Code from the email', 'text', 'inputmode="numeric" maxlength="7" autocomplete="one-time-code"')}` : '<p>Type 4 numbers you will remember.</p>'}
      ${inp('rcPin', 'New PIN (4 numbers)', 'tel', 'inputmode="numeric" maxlength="4" autocomplete="off"')}
      <p class="joinmsg" id="rcErr" role="alert"></p><button class="btn wide" id="rcGo">Open the timetables</button>${to ? '<button class="btn ghost wide" id="rcMore">Send another code</button>' : ''}<button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
    const er = $('#rcErr'), go = $('#rcGo'), first = $('#rcCode') || $('#rcPin'), bad = t => { er.textContent = t; go.disabled = false; }; first.focus();
    if ($('#rcCode')) $('#rcCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#rcPin').focus(); });
    $('#rcPin').addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
    if ($('#rcMore')) $('#rcMore').addEventListener('click', async ev => { const b = ev.currentTarget; b.disabled = true; er.textContent = 'Sending…';
      try { const [, k] = await post('/recover-start', { school: CODE, ph }); er.textContent = k.ok ? 'Another code was sent. Only the newest one works.' : mailBad(k); } catch { er.textContent = 'You need the internet for this.'; } b.disabled = false; });
    go.addEventListener('click', async () => {
      const code = to ? ($('#rcCode').value || '').replace(/\D/g, '') : '', pin = ($('#rcPin').value || '').replace(/\D/g, '');
      if (to && code.length !== 6) return bad('Type the 6 numbers in the email.');
      if (pin.length !== 4) return bad('Your PIN must be 4 numbers.');
      er.textContent = 'Please wait…'; go.disabled = true;
      try {
        const [, k] = to ? await post('/recover-go', { school: CODE, ph, did: DID, plat: PLAT, pin, code }) : await post('/join', { school: CODE, ph, pin, did: DID, plat: PLAT });
        if (k.ok && k.key) return joinDone(k, n);
        bad(k.error === 'need-code' ? 'First time on this number: press Cancel, fill in the form and use the sign-in code on your slip.' : to ? mailBad(k).replace('The email could not be sent just now. Try again in a few minutes.', 'Could not do it just now. Try again.') : 'Could not sign in. Try again.');
      } catch { bad('You need the internet for this.'); }
    });
  }
  // ---- MY EMAIL: only for a forgotten PIN. Offered right after signing in; "Later" is fine: it waits in ⋮ › My sign-in, and is offered
  // again after a week, three times at most.
  const mailMe = () => { let ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { } return ph && lockKey() && CFG.push && !CFG.preview && !DEMO && !isOwner() ? { school: CODE, ph, did: DID } : null; };
  async function mailOffer(signedIn) {                      // true = the sheet was shown
    const me = mailMe(), a = store.get('mailAsk', null) || { n: 0, at: 0 }; if (!me || navigator.onLine === false) return false;
    if (!signedIn && (a.n >= 3 || Date.now() - a.at < 7 * 864e5)) return false;
    let j; try { [, j] = await post('/email-status', me); } catch { return false; }
    if (!j.ok || !j.mail) return false; state.mail = j.email || '';
    if (j.email) { store.set('mailAsk', { n: 9, at: Date.now() }); return false; }
    if ($('.sheet-bg') || $('.picv') || route().name !== 'home') return false;
    store.set('mailAsk', { n: a.n + 1, at: Date.now() }); mailSheet(true); return true;
  }
  async function mailOpen() {
    const me = mailMe(); if (!me) return toast('Sign in with your number first', 3000);
    openSheet('<div class="grab"></div><h3>📧 My email</h3><p id="mlWait">One moment…</p><button class="btn ghost wide" data-act="closeSheet">Close</button>');
    try { const [, j] = await post('/email-status', me); if (!$('#mlWait')) return; if (!j.ok || !j.mail) { $('#mlWait').textContent = j.error === 'not-this-phone' ? MAIL_BAD['not-this-phone'] : 'This is not ready yet. Try again later.'; return; } state.mail = j.email || ''; }
    catch { const w = $('#mlWait'); if (w) w.textContent = 'You need the internet for this.'; return; }
    if (!state.mail) return mailSheet(false);
    openSheet(`<div class="grab"></div><h3>📧 My email</h3><p><b>${esc(state.mail)}</b> ✓</p><p class="muted small">If you forget your PIN, a code is sent here. It is used for nothing else.</p>
      <button class="btn wide" data-act="mailNew">Use another email</button><button class="btn ghost wide" data-act="mailDel">Remove it</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function mailSheet(offer) {
    openSheet(`<div class="grab"></div><h3>📧 Add your email</h3><p>If you forget your PIN, we send a code to this email and you make a new PIN yourself.</p>
      ${inp('mlTo', 'Your email', 'email', 'inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="200"')}
      <p class="joinmsg" id="mlErr" role="alert"></p><button class="btn wide" id="mlGo">Send me a code</button>
      <button class="btn ghost wide" data-act="${offer ? 'mailLater' : 'closeSheet'}">${offer ? 'Later' : 'Cancel'}</button>
      <p class="muted small">${offer ? 'You can add it any time: ⋮ → My sign-in → My email. ' : ''}Without an email, only your school’s timetabler can help you with a forgotten PIN.</p>`);
    const go = $('#mlGo'), er = $('#mlErr'), to = $('#mlTo'); to.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
    go.addEventListener('click', async () => {
      const email = to.value.trim(); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { er.textContent = MAIL_BAD['bad-email']; return to.focus(); }
      er.textContent = 'Sending…'; go.disabled = true;
      try { const [, j] = await post('/email-start', { ...mailMe(), email }); if (j.ok) return mailCode(email, j.to, offer); er.textContent = mailBad(j); } catch { er.textContent = 'You need the internet for this.'; } go.disabled = false;
    });
  }
  function mailCode(email, to, offer) {
    openSheet(`<div class="grab"></div><h3>📧 Type the code</h3><p>We sent 6 numbers to <b>${esc(email)}</b>. Not there? Look in <b>Spam</b>.</p>
      ${inp('mlCode', 'Code from the email', 'text', 'inputmode="numeric" maxlength="7" autocomplete="one-time-code"')}
      <p class="joinmsg" id="mlErr" role="alert"></p><button class="btn wide" id="mlOk">Save my email</button><button class="btn ghost wide" data-act="mailNew">Change the email or send again</button>
      <button class="btn ghost wide" data-act="${offer ? 'mailLater' : 'closeSheet'}">${offer ? 'Later' : 'Cancel'}</button>`);
    const go = $('#mlOk'), er = $('#mlErr'), c = $('#mlCode'); c.focus(); c.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
    go.addEventListener('click', async () => {
      const code = c.value.replace(/\D/g, ''); if (code.length !== 6) { er.textContent = 'Type the 6 numbers in the email.'; return c.focus(); }
      er.textContent = 'Checking…'; go.disabled = true;
      try { const [, j] = await post('/email-verify', { ...mailMe(), code });
        if (j.ok) { state.mail = j.email; store.set('mailAsk', { n: 9, at: Date.now() }); closeSheet(); toast('✓ Your email is saved', 3500); return mailDone(); }
        er.textContent = (MAIL_BAD[j.error] || 'Could not save it just now. Try again.').replace('Send another code', 'Change the email or send again'); } catch { er.textContent = 'You need the internet for this.'; } go.disabled = false;
    });
  }
  const mailDone = () => { const f = state.afterMail; state.afterMail = null; if (f) f(); };
  async function mailDel(b) {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to remove it'; return; }
    try { const [, j] = await post('/email-remove', mailMe()); if (j.ok) { state.mail = ''; closeSheet(); return toast('Your email was removed', 3000); } } catch { } toast('Not removed. Check the internet and try again.', 3500);
  }
  // ---- DEMO AND TRIAL: nobody is asked for a number. Who wishes sends Cyrus a review as a WhatsApp message; nothing is kept by the app.
  try { localStorage.removeItem('pf:lead'); localStorage.removeItem('pf:leadq'); } catch { }
  const privRev = () => (DEMO || onTrial()) && !CFG.preview && !isOwner();
  const privForm = () => `<div class="rvform"><p><b>What do you think of PREPFIX?</b></p><div class="rvpick" role="radiogroup" aria-label="Stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" aria-label="${n} star${n > 1 ? 's' : ''}" data-act="rvStar" data-n="${n}">☆</button>`).join('')}</div>
      <textarea id="rvText" rows="3" maxlength="600" aria-label="Your review" placeholder="What do you like? What should change?"></textarea>
      <p class="muted small">If you wish, send it to Cyrus Ireri on WhatsApp. WhatsApp opens with your words ready: press Send there.</p>
      <button class="btn lwa wide" data-act="rvPriv">${icon('wa')} Send on WhatsApp</button></div>`;
  function privSend() {
    const text = (($('#rvText') || {}).value || '').trim(), n = $$('.rvpick .on').length, sn = onTrial() && state.data && state.data.school && state.data.school.name;
    if (!n && !text) return toast('Tap the stars or write a few words first', 3000);
    const msg = [`⭐ PREPFIX review (${onTrial() ? 'free trial' : 'demo'})`, n ? `${'★'.repeat(n)}${'☆'.repeat(5 - n)} ${n} of 5` : '', text, sn ? `School: ${sn}` : ''].filter(Boolean).join('\n\n'), u = `https://wa.me/${INTL}?text=${encodeURIComponent(msg)}`;
    closeSheet(); if (isAndroid() || isIOS()) { location.href = u; return; }
    const w = window.open(u, '_blank'); if (w) w.opener = null; else location.href = u;
  }
  const BASE = `/s/${encodeURIComponent(CODE)}/`;
  // ---- DOWNLOAD PROGRESS: a timetable shows 0 → 100 % while it comes down, and says "works offline" only once it
  // is really saved on the phone. Stopped half way? It says so, and the timetable is NOT marked offline.
  const dl = {
    show(name) {
      let el = document.getElementById('dlbox');
      if (!el) { el = document.createElement('div'); el.id = 'dlbox'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
      el.className = 'dlbox'; this.p = 0;
      el.innerHTML = `<b class="dlt">⬇ Downloading${name ? ' · ' + esc(name) : ''}</b><div class="dlbar"><i style="width:0%"></i></div><p class="dlp"><span>0%</span> <small>Keep the internet on until it reaches 100%.</small></p>`;
      clearTimeout(this.t);
    },
    set(p, msg) {
      const el = document.getElementById('dlbox'); if (!el) return;
      p = Math.max(this.p || 0, Math.min(100, Math.round(p))); this.p = p;
      el.querySelector('.dlbar i').style.width = p + '%';
      el.querySelector('.dlp span').textContent = p + '%';
      if (msg) el.querySelector('.dlp small').textContent = msg;
    },
    done(name) {
      const el = document.getElementById('dlbox'); if (!el) return;
      this.set(100); el.className = 'dlbox ok';
      el.innerHTML = `<b class="dlt">✓ 100% · Saved on this phone</b><p class="dlp"><small>${name ? esc(name) + ' now' : 'It now'} works offline — no internet needed to open it.</small></p>`;
      clearTimeout(this.t); this.t = setTimeout(() => el.remove(), 4500);
    },
    hide() { const el = document.getElementById('dlbox'); if (el) el.remove(); clearTimeout(this.t); },
    fail() {
      const el = document.getElementById('dlbox'); if (!el) return;
      const at = this.p || 0; el.className = 'dlbox bad';
      el.innerHTML = `<b class="dlt">✖ Download stopped at ${at}%</b><p class="dlp"><small>It is NOT saved for offline use yet. Connect to the internet, then tap the timetable again.</small></p><button class="dlx" type="button">OK</button>`;
      el.querySelector('.dlx').onclick = () => el.remove();
      clearTimeout(this.t);
    }
  };
  // JUST PUBLISHED: on a school's own address the service gives it at once by itself. On the website's address the app asks the service first.
  async function getRes(name, bust) {
    if (CFG.push && !CFG.preview && !pfCode()) {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 3000);
      try { const f = await fetch(`${CFG.push}/fresh/${encodeURIComponent(CODE)}/${name}?v=${encodeURIComponent(bust)}`, { cache: 'no-store', signal: c.signal }); if (f.status === 200) return f; } catch { } finally { clearTimeout(t); }
    }
    return fetch(`${BASE}${name}?v=${encodeURIComponent(bust)}`, { cache: 'no-store' });
  }
  async function getJsonProgress(name, bust, onp) {            // the same as getJson, counting the bytes as they arrive
    const r = await getRes(name, bust);
    if (r.status === 404) throw new NotFound(name);
    if (!r.ok) throw new Error(`Server said ${r.status}`);
    const len = +r.headers.get('content-length') || 0, zipped = !!r.headers.get('content-encoding');
    if (!r.body || !r.body.getReader) { onp(0.95); return r.json(); }
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      parts.push(value); got += value.length;
      // exact when the size is known; a squeezed (gzip) download counts on a smooth curve that never claims 100%
      onp(len && !zipped ? Math.min(0.99, got / len) : 1 - Math.exp(-got / Math.max(60000, (len || 40000) * 3)));
    }
    const all = new Uint8Array(got); let o = 0; parts.forEach(a => { all.set(a, o); o += a.length; });
    return JSON.parse(new TextDecoder().decode(all));
  }
  // which published timetables are really saved on this phone (and are the latest version)
  state.offl = {};
  async function refreshOffl() {
    const m = {};
    for (const t of (state.tts || [])) { const c = await loadCached(t.id); m[t.id] = c && c.bundle ? (c.version === t.version ? 'ok' : 'old') : ''; }
    state.offl = m;
    document.querySelectorAll('.ttrow[data-tt]').forEach(b => { const e = b.querySelector('.ttoff'); if (e) e.outerHTML = offlBadge(b.dataset.tt); });
  }
  // not saved: red and glowing until it is tapped and really saved. Before the phone has looked (undefined) nothing is said
  const offlBadge = id => { const v = state.offl[id];
    if (state.dlId === id && v !== 'ok') return '<em class="ttoff get">⬇ Downloading…</em>';
    return v === undefined ? '<em class="ttoff wait"></em>' : v === 'ok' ? '<em class="ttoff ok">✓ Offline</em>' : v === 'old' ? '<em class="ttoff old">⬇ Update · tap</em>' : '<em class="ttoff no">⬇ Not saved · tap</em>'; };

  async function getJson(name, bust) {
    const r = await getRes(name, bust);
    if (r.status === 404) throw new NotFound(name);
    if (!r.ok) throw new Error(`Server said ${r.status}`);
    return r.json();
  }
  // SUSPENDED by Cyrus Ireri: no timetable is shown (not even the saved copy) until the school is restored
  const SUSP_KEY = `ireri:${CODE}:suspended`;
  async function lockOut(msg) {
    state.error = 'locked'; state.lockMsg = msg || ''; state.data = null; B = null;
    try { localStorage.setItem(SUSP_KEY, state.lockMsg || '1'); } catch { }
    try { if ('caches' in self) { await caches.delete(DATA_CACHE); await caches.delete('prepfix-voice'); } } catch { }
    try { Object.keys(localStorage).filter(k => k.startsWith(`ireri:${CODE}:data3:`)).forEach(k => localStorage.removeItem(k)); } catch { }
    render();
  }
  const PC_ONLY_MSG = 'This school uses PREPFIX on the school computer only. Timetables on phones are not switched on for this school - ask the school office.';
  async function dirSuspended() {              // Cyrus Ireri's list of schools: suspended, or the mobile app not allowed
    if (CFG.preview) return '';                // the preview / desktop version on the school's own computer
    try { const r = await fetch(DIRECTORY + '?v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return '';
      const j = await r.json(); const me = (j.schools || []).find(x => x.code === CODE);
      if (!me) return '';
      try { if (me.until) localStorage.setItem(`ireri:${CODE}:until`, String(me.until).slice(0, 10)); if (me.registered) localStorage.setItem(`ireri:${CODE}:regd`, String(me.registered).slice(0, 10)); localStorage.setItem(`ireri:${CODE}:trial`, me.trial ? '1' : ''); } catch { }
      if (me.suspended) return 'suspended';
      if (me.until) { const t = new Date(), d = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
        if (d > String(me.until).slice(0, 10)) return me.trial ? "This school's free PREPFIX TRIAL has ended. To keep using the app, the school subscribes: contact Cyrus Ireri, 0720872582."
          : "This school's PREPFIX subscription has ended. Please contact the school office or Cyrus Ireri, 0720872582.";
        const left = Math.round((Date.parse(String(me.until).slice(0, 10) + 'T00:00:00') - Date.parse(d + 'T00:00:00')) / 864e5);
        if (left <= 14 && localStorage.getItem(`ireri:${CODE}:subtold`) !== d) {   // in good time: once a day, the last 14 days
          try { localStorage.setItem(`ireri:${CODE}:subtold`, d); } catch { }
          setTimeout(() => toast(left === 0 ? "This school's PREPFIX subscription ends TODAY. Please remind the school office." :
            me.trial ? `Free TRIAL: ${left + 1 === 1 ? 'last day' : (left + 1) + ' days left'}. To keep the app, the school subscribes (Cyrus Ireri, 0720872582).` :
            `This school's PREPFIX subscription ends in ${left} day${left === 1 ? '' : 's'}. Please remind the school office.`, 9000), 2500);
        } }
      if (me.mobile === false) return PC_ONLY_MSG;
      return ''; } catch { return ''; }
  }
  // The app can be installed only once the school's timetables are open on this phone: for a school locked to its
  // teachers, that is after a registered number has signed in. (index.html carries the manifest switched off.)
  function enableInstall() {
    const l = document.querySelector('link[data-mf]');
    if (!l || l.rel === 'manifest') return;
    const m = document.createElement('link'); m.rel = 'manifest'; m.href = l.getAttribute('href'); document.head.appendChild(m); l.remove();
  }
  function setData(d, opt = {}) { enableInstall(); state.data = d; B = d.bundle;
    try { const old = store.get('me', null); if (old != null && d.tt != null) { if (store.get('me:' + d.tt, null) == null) store.set('me:' + d.tt, old); store.del('me'); } } catch { }   // the older single choice belongs to this timetable
    try { const nm = (d.school && d.school.name) || (d.bundle && d.bundle.school) || ''; if (nm && CODE) { localStorage.setItem(`ireri:${CODE}:sname`, nm); if (self.__splashSchool) self.__splashSchool(); } } catch { } buildIndex(); buildColours(); if (!opt.peek && !state.peek && (remOn() || newsReady())) setTimeout(() => pushSubscribe(false), 1500); if (CFG.preview) pvClashUI();
    if (!CFG.preview && store.get('askInstall', false)) { store.set('askInstall', false); const inst = () => { if (!isStandalone()) setTimeout(openInstallStep, 700); }; setTimeout(async () => { for (let i = 0; i < 16 && ($('#dlbox') || $('.sheet-bg')); i++) await new Promise(r => setTimeout(r, 500)); state.afterMail = inst; if (!await mailOffer(true)) { state.afterMail = null; inst(); } }, 900); } }
  // RIGHT AFTER SIGNING IN: install the app (before signing in there is no way to install it - the manifest is off)
  function openInstallStep() {
    if (isStandalone() || POSTER) return;
    const me = platformName(), name = store.get('myname', '');
    const steps = me === 'ios' ? ['Tap <b>Share ⬆</b> at the bottom of Safari.', 'Choose <b>Add to Home Screen</b>.', 'Tap <b>Add</b>.']
      : state.installEvt ? ['Tap <b>Install the app</b> above, then <b>Install</b>.', 'The app appears on your home screen.']
      : me === 'android' ? ['Tap the Chrome menu <b>⋮</b> (top right).', 'Choose <b>Install app</b> (or <b>Add to Home screen</b>).', 'Tap <b>Install</b>.']
      : ['Click the <b>Install</b> icon at the right end of the address bar (Chrome or Edge),', 'or the browser menu → <b>Install</b>.'];
    openSheet(`<div class="grab"></div><div class="inststep" id="instStep"><div class="instok">✔</div>
      <h3>${name ? `Welcome, ${esc(name)}!` : 'You are signed in'}</h3>
      <p><b>Next: install the app on this ${me === 'desktop' ? 'computer' : 'phone'}.</b> One tap opens your timetable — it works without internet and reminds you before lessons.</p>
      ${state.installEvt ? `<button class="btn wide instbig" data-act="install">${icon('install')} Install the app</button>` : ''}
      <ol class="steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
      <button class="btn ghost wide" data-act="closeSheet">Later</button>
      <p class="muted small center-t">You can install it any time: menu ☰ → Get the app.</p></div>`);
  }
  // PREVIEW: the collisions found, with their colours - shown on this computer only; publishing is still allowed
  function pvClashUI() {
    const list = (B && B.pv_clashes) || [];
    let btn = document.getElementById('pvcl'), box = document.getElementById('pvclbox');
    if (!list.length) { if (btn) btn.remove(); if (box) box.remove(); return; }
    const strip = document.getElementById('pvstrip');
    if (!btn && strip) { btn = document.createElement('button'); btn.type = 'button'; btn.id = 'pvcl'; strip.insertBefore(btn, strip.querySelector('.pvnav')); }
    const nS = list.filter(x => x.k).length, nC = list.length - nS;
    const head = [nC ? `${nC} collision${nC === 1 ? '' : 's'}` : '', nS ? `${nS} subject error${nS === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
    if (btn) btn.textContent = `⚠ ${head}`;
    if (!box) { box = document.createElement('div'); box.id = 'pvclbox'; document.body.appendChild(box); }
    const subs = [...new Map(list.map(x => [x.g, x.s])).entries()];
    const li = x => `<li><i style="background:${CLC[x.g % 8]}"></i>${esc(x.t)}</li>`;
    box.innerHTML = `<div class="pvclhd"><b>⚠ ${head}</b>
        <button type="button" class="pvclx" aria-label="Close">✕</button></div>
      <p class="pvclkey">${subs.map(([g, s]) => `<span class="clkey"><i style="background:${CLC[g % 8]}"></i>${esc(s === 'MIXED' ? 'Different subjects' : s)}</span>`).join('')}</p>
      ${nC ? `<h4 class="pvclh">Collisions — a teacher in two classes at the same time</h4><ol>${list.filter(x => !x.k).map(li).join('')}</ol>` : ''}
      ${nS ? `<h4 class="pvclh">Subject errors — double + single of a subject on one day; a subject with more than 5 lessons a week must have 1 or 2 every day (never 3, never none)</h4><ol>${list.filter(x => x.k).map(li).join('')}</ol>` : ''}
      <p class="pvclnote">The coloured <b>⚠</b> marks appear <b>only in this preview</b>. They are <b>not</b> on printed or saved copies, and <b>not</b> on the teachers' app.<br>
      None of these stop you: you can still publish, or correct them in the timetable program and import again.</p>`;
    box.querySelector('.pvclx').onclick = () => box.classList.remove('open');
    btn.onclick = () => box.classList.toggle('open');
    if (!state.pvclShown) { state.pvclShown = true; box.classList.add('open'); }
  }
  async function sync(reason = '') {
    if (state.syncing || state.peek) return;                 // seeing another of MY timetables: the published one stays
    state.syncing = true; renderStatus();
    const had = !!state.data; let dlOn = false;
    try {
      // the small file (has anything changed?) and the list of schools are asked TOGETHER; the list only every 10 minutes, or it would double the traffic
      const askDir = !had || reason === 'manual' || Date.now() - (state.dirAt || 0) > 10 * 60000, dirP = askDir ? dirSuspended() : Promise.resolve('');
      const meta = await getJson('meta.json', Date.now());
      const dirSays = meta.suspended ? '' : await dirP; if (askDir) state.dirAt = Date.now();
      if (meta.suspended || dirSays) { await lockOut(meta.message || (dirSays === 'suspended' ? '' : dirSays)); return; }
      try { localStorage.removeItem(SUSP_KEY); } catch { }
      const list = Array.isArray(meta.timetables) ? meta.timetables : null;
      state.tts = list || [];
      try { localStorage.setItem(`ireri:${CODE}:tts`, JSON.stringify(state.tts)); } catch { }
      if (list && !list.length) {                      // none published yet, or every one withdrawn: the app still opens
        state.data = null; B = null; state.noneSchool = meta.name || '';
        try { if ('caches' in self) { await caches.delete(DATA_CACHE); await caches.delete('prepfix-voice'); } } catch { }
        try { Object.keys(localStorage).filter(k => k.startsWith(`ireri:${CODE}:data3:`)).forEach(k => localStorage.removeItem(k)); } catch { }
        throw new NotFound('none');
      }
      let tt = '', ver = meta.version, path = 'data.json';
      if (list) {
        const want = curTT();
        const t = list.find(x => x.id === want) || list[0];
        tt = t.id; ver = t.version; path = `t/${encodeURIComponent(t.id)}/data.json`;
        if (want !== tt) store.set('tt', tt);
      }
      state.joinSchool = meta.name || '';
      if ((meta.locked || meta.benc) && !lockKey() && isOwner()) {          // owner mode: open with the owner's keys, no sign-in
        const k = await ownerKeyFor(CODE);
        if (k) { try { localStorage.setItem(LK_KEY, k); localStorage.setItem(`ireri:${CODE}:ownk`, '1'); } catch { } }
        else state.joinMsg = 'Owner mode: to open every school without signing in, turn owner mode on again with your owner password (menu → tap App version 5 times).';
      }
      if (meta.locked && !lockKey() && !CFG.preview) throw new NeedJoin('no key');
      if (!state.data || state.data.tt !== tt || state.data.version !== ver) {
        const switching = state.data && state.data.tt !== tt;
        const tname = (list && (list.find(x => x.id === tt) || {}).name) || '';
        // a timetable already saved on this phone is refreshed QUIETLY in the background (no bar, no message);
        // the 0-100 % bar shows only when a timetable is being saved on the phone for the first time
        const quiet = (had && !switching) || POSTER, D = quiet ? { show() { }, set() { }, done() { }, fail() { } } : dl;
        D.show(tname); dlOn = !quiet;
        const full = await getJsonProgress(path, ver, f => D.set(f * 85));   // the timetable itself: 0 → 85 %
        if (full.benc) {                                             // a locked school: open it with this phone's key
          if (!lockKey() && isOwner()) { const k = await ownerKeyFor(CODE); if (k) { try { localStorage.setItem(LK_KEY, k); localStorage.setItem(`ireri:${CODE}:ownk`, '1'); } catch { } } }
          if (!lockKey()) throw new NeedJoin('no key');
          try { full.bundle = await openBox(lockKey(), full.benc); }
          catch (e) { try { localStorage.removeItem(LK_KEY); } catch { } throw new NeedJoin('key'); }
        }
        let ownk = false; try { ownk = localStorage.getItem(`ireri:${CODE}:ownk`) === '1'; } catch { }
        if ((meta.locked || full.benc || onTrial()) && !ownk) seenPing(); else if (DEMO) seenPing();      // the owner's phone is not counted as a teacher's
        D.set(90, 'Opening it…');
        setData({ tt, ttName: (full.timetable || {}).name || '', version: full.version || ver, school: { ...(full.school || {}), ...meta, note: (full.school || {}).note || '' }, bundle: full.bundle, savedAt: Date.now() });
        D.set(95, 'Saving it on this phone…');
        await saveCached(state.data);
        const back = await loadCached(tt);                           // read it back: only then is it truly offline
        if (back && back.bundle && back.version === state.data.version) D.done(state.data.ttName || tname); else D.fail();
        dlOn = false;
        /* refreshed quietly: no message */
        state.error = null; render();
      } else { state.data.school = { ...state.data.school, ...meta, note: state.data.school.note }; state.data.savedAt = Date.now(); saveCached(state.data); if (onTrial() || DEMO) seenPing(); }   // already up to date: still counts as a phone testing the trial
      if (meta.locked && lockKey()) stillMine();          // signed out here if the number was used on another phone
      state.online = true; state.lastSync = Date.now(); state.error = null;
    } catch (e) {
      // signing in is needed first (the sign-in / QR page shows) or there is nothing published: that is not a failed
      // download, so the red "Download stopped" box is NOT shown — it only shows when the internet really cut it off
      if (dlOn) { if (e instanceof NeedJoin || e instanceof NotFound) dl.hide(); else dl.fail(); }
      dlOn = false;
      state.online = navigator.onLine && !(e instanceof TypeError);
      if (e instanceof NeedJoin) {                                   // not this phone's school (yet): ask for the number
        state.error = 'join'; state.data = null; B = null;
        try { if ('caches' in self) { await caches.delete(DATA_CACHE); await caches.delete('prepfix-voice'); } } catch { }
        try { Object.keys(localStorage).filter(k => k.startsWith(`ireri:${CODE}:data3:`)).forEach(k => localStorage.removeItem(k)); } catch { }
        render(); return;
      }
      if (e instanceof NotFound) state.error = e.message === 'none' ? 'none' : 'notfound';
      else if (!state.data && state.error !== 'locked') state.error = state.online ? 'failed' : 'offline';
      if (!state.data) render();
      if (reason === 'manual') toast(navigator.onLine ? 'Could not reach the server. Showing saved copy.' : 'You are offline. Showing saved copy.');
    } finally { state.syncing = false; renderStatus(); if (state.data && route().name === 'home') renderBanners(); refreshOffl(); }
  }

  // ------------------------------------------------------------------ shell
  const app = $('#app');
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    if (!h) return { name: 'home' };
    const parts = h.split('/').map(decodeURIComponent);
    if (parts[0] === 'list') return { name: 'list', kind: parts[1] || 'teachers', pick: parts[2] === 'pick' };
    if (parts[0] === 'view') return { name: 'view', id: parts[1] };
    if (parts[0] === 'analysis') return { name: 'analysis', id: parts[1] };
    if (parts[0] === 'meet') return { name: 'meet' };
    if (parts[0] === 'schools') return { name: 'schools' };
    if (parts[0] === 'fetschools') return { name: 'fetschools' };
    if (parts[0] === 'fet') return { name: 'fet', set: parts[1], kind: parts[2] };
    if (parts[0] === 'pages') return { name: 'pages', kind: parts[1] || 'teachers' };
    if (parts[0] === 'pair') return { name: 'pair', ids: String(parts[1] || '').split(','), d: +parts[2] || 0, j: +parts[3] || 0, one: parts[4] === '1' };
    return { name: parts[0] };
  }
  // Navigation: every page knows how deep it is, so the dashboard is always "home"
  let pushing = false;
  let replacing = false;
  const go = (h, rep) => {                            // Back (or the phone's Back) returns to where you were
    if (/^view\//.test(h) && route().name !== 'view') state.vday = state.vfocus ? state.vfocus.d : null;   // a timetable opens on today
    if (rep) { replacing = true; location.replace('#' + h); return; }
    pushing = true; location.hash = h;
  };
  const depthNow = () => (history.state && history.state.d) || 0;
  // Every time the app is opened (with or without internet) it starts on the Home dashboard
  const openReviews = location.hash === '#reviews';      // a review alert was tapped (the app starts fresh just below)
  try { history.replaceState({ d: 0 }, '', location.pathname + location.search); } catch { }
  state.lastDepth = depthNow();
  // Left pop-out menu: tap the tab on the left edge (or swipe from the edge) to jump anywhere
  function railItems() {
    const me = meTeacher();
    return [['home', 'grid', 'Dashboard', ''], ['me', 'star', 'My timetable', me ? `view/${me.id}` : ''], ['teachers', 'teacher', 'Teachers', 'list/teachers'],
      ['classes', 'classes', 'Classes', 'list/classes'], ['master', 'grid', 'Whole school', 'master'], ['rooms', 'lab', 'Labs & Fields', 'list/rooms'],
      ['free', 'free', 'Free teachers', 'free'], ['cover', 'cover', 'Get cover', 'cover'], ['covtt', 'cover', 'Cover list', 'covtt'], ['where', 'pin', 'Find a teacher', 'where'], ['board', 'tv', 'Live board', 'board'],
      ['ask', 'search', 'Ask by voice', '@askOpen'], ['meet', 'classes', 'Meeting', 'meet'], ['analysis', 'chart', 'Staff workload', 'analysis'], ['print', 'print', 'Print', '@printSheet'], ['schools', 'info', 'Schools', 'schools']];
  }
  function ensureRail() {
    if (POSTER || !state.data || $('#railtab')) return;
    const tab = document.createElement('button'); tab.id = 'railtab'; tab.type = 'button'; tab.setAttribute('data-act', 'rail'); tab.setAttribute('aria-label', 'Open menu'); tab.setAttribute('aria-expanded', 'false');
    tab.innerHTML = '<span></span><span></span><span></span><em>MENU</em>';
    const rail = document.createElement('nav'); rail.id = 'rail'; rail.setAttribute('aria-label', 'Go to');
    document.body.append(tab, rail);
  }
  function toggleRail() {
    const rail = $('#rail'); if (!rail) return;
    if (rail.classList.contains('open')) return closeRail();
    const here = route().name;
    rail.innerHTML = railItems().map(([k, ic, label, href]) => `<button type="button" class="ri ${here === k || (k === 'home' && here === 'home') ? 'on' : ''}" ${k === 'home' ? 'data-act="home"' : href.startsWith('@') ? `data-act="${href.slice(1)}"` : href ? `data-go="${href}"` : 'data-act="pickMe"'}>${tico(k, ic)}<span>${label}</span></button>`).join('');
    rail.classList.add('open'); document.body.classList.add('rail-open'); const t = $('#railtab'); if (t) t.setAttribute('aria-expanded', 'true'); pushGuard();
  }
  function pushGuard() { try { if (!(history.state && history.state.sheet)) history.pushState({ ...(history.state || {}), sheet: 1 }, ''); } catch { } }
  function closeRail() { const r = $('#rail'); if (r) r.classList.remove('open'); document.body.classList.remove('rail-open'); const t = $('#railtab'); if (t) t.setAttribute('aria-expanded', 'false'); }
  document.addEventListener('click', e => { if (document.body.classList.contains('rail-open') && !e.target.closest('#rail,#railtab,#dkmenu')) closeRail(); }, true);
  let edgeX = null;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; edgeX = t.clientX < 18 ? t.clientX : null; }, { passive: true });
  document.addEventListener('touchend', () => { edgeX = null; }, { passive: true });   // menu opens from the MENU button only
  function goHome() {
    if (tourAt >= 0) { tourAt = -1; tourBar(); }
    closeSheet(); closeRail(); freshStart();            // Home: what was picked or looked at is put away
    const d = depthNow();
    if (d > 0) { state.homing = true; history.go(-d); } else if (location.hash) { history.replaceState({ d: 0 }, '', location.pathname + location.search); state.curHash = ''; render(); window.scrollTo(0, 0); }
  }
  setTimeout(() => { if (!document.hidden && route().name === 'home' && state.data) mailOffer(false); }, 12000);      // signed in before: the email is offered now and then
  function render() { const r = render0(); try { peekBar(); } catch { } readableSoon(); daytabsInView(); return r; }
  // many days (e.g. 16 dated sessions): the chosen day's tab is scrolled into sight
  function daytabsInView() { setTimeout(() => { try { document.querySelectorAll('.daytabs').forEach(t => { const o = t.querySelector('.on');
    if (o && t.scrollWidth > t.clientWidth + 2) t.scrollLeft = Math.max(0, o.offsetLeft - t.offsetLeft - (t.clientWidth - o.offsetWidth) / 2); }); } catch { } }, 60); }
  // EVERY WORD READABLE, in dark mode too: after each change on the screen, any text that does not stand out clearly
  // from what is behind it (a coloured lesson box, a light card…) is switched to black or white, whichever reads best.
  const rgbOf = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lumOf = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const mix = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const ratio = (x, y) => { const a = lumOf(x), b = lumOf(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  function backOf(el) {
    const layers = []; let e = el;
    while (e && e.nodeType === 1) { const cs = getComputedStyle(e);
      const gi = cs.backgroundImage && cs.backgroundImage !== 'none' && !/url\(/.test(cs.backgroundImage) ? rgbOf((cs.backgroundImage.match(/rgba?\([^)]+\)/) || [''])[0]) : null;
      if (gi && gi.a > 0.5) { layers.push({ ...gi, a: 1 }); break; }
      const c = rgbOf(cs.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; }
      e = e.parentElement; }
    let res = document.documentElement.classList.contains('theme-black') ? { r: 0, g: 0, b: 0, a: 1 } : document.documentElement.classList.contains('theme-dark') ? { r: 11, g: 18, b: 32, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) res = mix(layers[i], res);
    return res;
  }
  function makeReadable(root) {
    const dark = document.documentElement.classList.contains('theme-dark'), need = dark ? 4.5 : 3;
    const BLACK = { r: 11, g: 18, b: 32, a: 1 }, WHITE = { r: 255, g: 255, b: 255, a: 1 };
    const done = new Set(), w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const el = w.currentNode.parentElement; if (!el || done.has(el) || !w.currentNode.textContent.trim()) continue; done.add(el);
      if (el.closest('[aria-hidden="true"], svg, canvas, script, style, #brandsplash, .seal')) continue;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const fg = rgbOf(cs.color); if (!fg) continue;
      const bg = backOf(el), now = ratio(mix(fg, bg), bg);
      if (now >= need) continue;
      const best = ratio(BLACK, bg) >= ratio(WHITE, bg) ? '#0B1220' : '#FFFFFF';
      el.style.setProperty('color', best, 'important'); el.style.setProperty('-webkit-text-stroke', '0', 'important'); el.style.setProperty('text-shadow', 'none', 'important');
    }
  }
  let readT = 0;
  function readableSoon(root) { clearTimeout(readT); readT = setTimeout(() => { try { makeReadable(root); } catch { } try { focusCode(); } catch { } }, 60); }
  // A box for a number, PIN, password or code: the keyboard types straight into it - no need to click the box first
  const CODEBOX = 'input[type="password"], input[inputmode="numeric"], input[autocomplete="one-time-code"], input[type="tel"]';
  const codeBoxes = el => el ? [...el.querySelectorAll(CODEBOX)].filter(x => !x.disabled && !x.readOnly && x.offsetParent) : [];
  const putCursor = (box, all) => { if (!box) return; try { box.focus({ preventScroll: true }); } catch { box.focus(); } if (all) { try { box.select(); } catch { } } };
  function focusCode() {
    const a = document.activeElement, sheet = $('.sheet-bg .sheet');
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && (!sheet || sheet.contains(a))) return;      // already typing here
    const box = codeBoxes(sheet || $('#app')).find(x => !x.value); if (!box) return;
    if (box.id === 'opw') {                              // the owner password at the end of a form: the form comes first
      const first = [...sheet.querySelectorAll('input:not([type="checkbox"]), textarea')].find(x => x.offsetParent);
      if (first !== box) { if (first.id === 'oname' && !first.value) putCursor(first); return; }
    }
    putCursor(box);
  }
  // a wrong PIN or code: the cursor goes back to that box with the old one marked, so typing replaces it
  function wrongCode(ms) {
    const p = ms.map(m => m.target.closest && m.target.closest('.joinmsg')).find(Boolean), t = p ? p.textContent.trim() : '';
    if (!t || /…$|^Could not|internet|Too many|office|another device|Sign in again|ready yet/i.test(t) || !/PIN|code|phone number/i.test(t)) return;
    const L = codeBoxes(p.closest('.sheet') || $('#app')), pins = L.filter(x => x.type === 'password');
    putCursor(/phone number/i.test(t) ? L.find(x => x.type === 'tel') : /two PINs/.test(t) ? pins[1] : /code/i.test(t) ? L.find(x => x.autocomplete === 'one-time-code') : pins[0], true);
  }
  const nextCode = b => { const L = codeBoxes(b.closest('.sheet, form')); return L.slice(L.indexOf(b) + 1).find(x => !x.value); };
  document.addEventListener('input', e => {              // 4 numbers typed: on to the next empty box
    const b = e.target; if (b.matches && b.matches(CODEBOX) && b.maxLength > 0 && b.maxLength <= 6 && b.value.length === b.maxLength) putCursor(nextCode(b));
  });
  document.addEventListener('keydown', e => {            // Enter after the PIN or password = the sheet's button
    const b = e.target, sheet = b.closest && b.closest('.sheet'); if (e.key !== 'Enter' || !sheet || !b.matches(CODEBOX) || b.type === 'number') return;
    e.preventDefault(); const nx = nextCode(b); if (nx) return putCursor(nx);
    const own = [...sheet.querySelectorAll('.btn[data-act^="o"]')];
    const go = b.id === 'opw' ? (own.length === 1 ? own[0] : null) : sheet.querySelector('.btn.wide:not(.ghost)');
    if (go) go.click();
  });
  document.addEventListener('click', () => setTimeout(readableSoon, 120), true);       // anything a tap changes (a sheet, a tab…)
  try { new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.classList.contains('sheet-bg') || n.id === 'toast' || n.id === 'saycap' || n.id === 'peekbar' || n.classList.contains('alarm-bg'))))) readableSoon(); })
    .observe(document.body, { childList: true }); } catch { }
  try { const appEl = document.getElementById('app'); if (appEl) new MutationObserver(ms => { wrongCode(ms); readableSoon(); }).observe(appEl, { childList: true, subtree: true }); } catch { }   // lists redrawn while typing, banners…
  function render0() {
    if (POSTER) return renderPoster();
    if (themeBoard !== onBoard()) applyTheme();
    ensureRail(); ensureAsk();
    document.documentElement.classList.toggle('on-pages', route().name === 'pages');
    document.body.classList.toggle('at-home', route().name === 'home'); trialRibbon();
    document.body.classList.toggle('on-view', gridRoute()); try { if (state.data) sealStyle(); } catch { }
    requestAnimationFrame(() => { const v = document.querySelector('.vtop'); if (v) document.documentElement.style.setProperty('--vtoph', v.offsetHeight + 'px'); });
    document.body.classList.toggle('desk', isDesk());
    document.body.classList.toggle('fillv', fillOn() && gridRoute());
    document.body.classList.toggle('frame', !fillOn() && gridRoute());
    if ((state.full || state.force) && !['view', 'master'].includes(route().name)) releaseRotate();
    if (state.error === 'join') return renderJoin();
    if (state.error === 'none') return renderNone();
    if (state.error === 'locked') return renderMsg('Timetables not available', state.lockMsg || 'This school\'s timetable service is suspended. Please contact the school office.', false);
    if (!state.data) return renderEmpty();
    if (!state.cvChecked) { state.cvChecked = true; setTimeout(() => { try { cvIncoming(); } catch { } }, 500); }
    const r = route();
    if (r.name === 'list') return renderList(r.kind, r.pick);
    if (r.name === 'view' && IDX.byId[r.id]) return renderViewer(r.id);
    if (r.name === 'analysis') { const k = r.id && IDX.byId[r.id] ? IDX.byId[r.id].kind : ''; return k === 'teachers' ? renderProfile(r.id) : k === 'classes' ? renderClassProfile(r.id) : renderAnalysis(); }
    if (r.name === 'meet') return renderMeet();
    if (r.name === 'guide') return renderGuide();
    if (r.name === 'schools') return renderSchools();
    if (r.name === 'fetschools') return renderSchools(true);
    if (r.name === 'fet') return r.set ? renderSample(r.set, r.kind) : renderFet();
    if (r.name === 'master') return renderMaster();
    if (r.name === 'free') return renderFree();
    if (r.name === 'cover') return renderCover();
    if (r.name === 'covtt') return renderCovTT();
    if (r.name === 'swap') return renderSwap();
    if (r.name === 'pair') return renderPair(r);
    if (r.name === 'board') return renderBoard();
    if (r.name === 'where') return renderWhere();
    if (r.name === 'pages') return renderPages(r.kind);
    return renderHome();
  }
  // AS PRINTED: every A4 page exactly as it will print (the same drawing as Print / Save), big on the screen
  let PAGES_OBS = null;
  const PG_AT = {};
  let PG_FIT = () => { };                              // the page each kind was on: Back and the tabs come back to it
  function renderPages(kind) {
    const kinds = [['teachers', 'Teachers', B.teachers.length], ['classes', 'Classes', B.classes.length],
      ['rooms', 'Labs & Fields', (B.rooms || []).length], ['master', 'Master', IDX.D.length]].filter(k => k[2]);
    if (!kinds.some(k => k[0] === kind)) kind = kinds[0] ? kinds[0][0] : 'teachers';
    const bw = !!store.get('pgBW', false);
    const T = kind === 'master' ? IDX.D.map((dd, d) => ({ t: { master: true, d, grade: 'all' }, lab: 'Master — ' + dd.label, no: dayShort(dd.label), nm: 'Master' }))
      : (B[kind] || []).map(x => ({ t: { id: x.id }, lab: kind === 'teachers' ? `${x.code} · ${teacherLabel(x)}` : x.name, no: kind === 'teachers' ? String(x.code) : '', nm: kind === 'teachers' ? teacherLabel(x) : '' }));
    const sch = state.data.school || {};
    const bad = (B.teachers.concat(B.classes)).some(it => (it.grid || []).some(r => r.some(c => c && typeof c === 'object' && c.bad)));
    document.title = (sch.name || 'School') + ' · As printed';
    app.innerHTML = `
      <header class="top pghead"><div class="brandrow">
        <div class="titles"><h1>Print view · A4</h1><p class="sub">${esc(sch.name || '')}${state.data.ttName ? ' · ' + esc(state.data.ttName) : ''} — exactly what the printer gets</p></div></div>
        <nav class="pgtabs">${kinds.map(([k, l, n]) => k === kind ? `<a class="on" href="#pages/${k}">${esc(l)}</a><button type="button" class="pgnum" data-act="pgpick" title="Choose one">☰ ${n}</button>` : `<a href="#pages/${k}">${esc(l)} <small>${n}</small></a>`).join('')}
          ${kind === 'classes' && IDX.grades.length > 1 ? `<span class="pgjump">Go to:${IDX.grades.map(g => `<button type="button" data-pgjump="${B.classes.findIndex(c => gradeOf(c.name) === g)}">${esc(gradeName(g))}</button>`).join('')}</span>` : ''}
          ${kind === 'master' ? `<span class="pgjump">Go to:${IDX.D.map((dd, d) => `<button type="button" data-pgjump="${d}">${esc(dayShort(dd.label))}</button>`).join('')}</span>` : ''}
          <button type="button" class="pgfullb" data-act="pgfull">⛶ Full view</button>
          <button type="button" class="pgbw ${bw ? 'on' : ''}" data-act="pgbw">${bw ? '⚫ Black & white' : '🎨 Colour'}</button>
          <button type="button" class="pgprint" data-act="allSheet">${icon('print')} Print / save…</button></nav>
        <div class="pgpick" id="pgpick" hidden><div class="pghd"><b>Choose ${kind === 'teachers' ? 'a teacher' : kind === 'classes' ? 'a class' : kind === 'rooms' ? 'a lab or field' : 'a day'} (${T.length})</b>${T.length > 12 ? '<input type="search" id="pgfind" placeholder="Type a name or number…" autocomplete="off">' : ''}<button type="button" class="pgx" data-act="pgpick">✕ Close</button></div><div class="pglist">${T.map((x, i) => `<button type="button" data-pgjump="${i}"><b>${esc(x.no || String(i + 1))}</b> ${esc(x.nm || x.lab)}</button>`).join('')}</div></div>
      </header>
      <button type="button" class="pgexit" data-act="pgfull">✕ Exit full view</button>
      <button type="button" class="pgnav l" data-act="pgprev" aria-label="Previous page">‹</button>
      <button type="button" class="pgnav r" data-act="pgnext" aria-label="Next page">›</button>
      <div class="pgcount" id="pgcount">1 / ${T.length}</div>
      <main class="pages h">${T.map((x, i) => `<figure class="pg" data-pg="${i}"><div class="pgsheet"><span class="pgwait">Page ${i + 1}…</span></div>
        <figcaption>${esc(x.lab)} <span>· page ${i + 1} of ${T.length}</span> <button type="button" class="pgsave" data-pgsave="${i}">💾 Save this page</button></figcaption></figure>`).join('')}</main>`;
    state.pgT = T; state.pgBW = bw;
    if (PAGES_OBS) PAGES_OBS.disconnect();
    const drawOne = async (fig) => {
      if (fig.dataset.done) return; fig.dataset.done = '1';
      try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { }
      const logo = await loadLogo();
      const cv = drawTimetablePage(bw, T[+fig.dataset.pg].t, logo, 1.3, !!CFG.preview);
      try {                                       // Full view shows only the timetable part of the page (not the empty space under it)
        const W2 = cv.width, H2 = cv.height, cx2 = cv.getContext('2d'), lim = Math.floor(H2 * 0.86);
        const px = cx2.getImageData(0, 0, W2, lim).data; let last = 0;
        for (let yy = lim - 1; yy > 0 && !last; yy -= 2) for (let xx = 0; xx < W2; xx += 6) { const o = (yy * W2 + xx) * 4; if (px[o] < 235 || px[o + 1] < 235 || px[o + 2] < 235) { last = yy; break; } }
        if (last) fig.style.setProperty('--crop', String(W2 / Math.min(H2, last + Math.round(H2 * 0.03))));
      } catch { }
      const im = new Image(); im.alt = T[+fig.dataset.pg].lab; im.src = cv.toDataURL('image/jpeg', 0.9);
      cv.width = cv.height = 1;
      const sh = fig.querySelector(".pgsheet"); sh.innerHTML = ''; sh.appendChild(im);
    };
    const main = document.querySelector('.pages');
    const fit = () => { const top = main.getBoundingClientRect().top; main.style.height = Math.max(240, innerHeight - top - 30) + 'px'; };
    PG_FIT = () => { const k = PG_AT[kind] || 0; fit(); main.style.scrollBehavior = 'auto'; main.scrollLeft = k * main.clientWidth; main.style.scrollBehavior = ''; };
    fit(); addEventListener('resize', fit, { once: true });
    const count = () => { const k = Math.round(main.scrollLeft / Math.max(1, main.clientWidth)); PG_AT[kind] = k; const c = document.getElementById('pgcount'); if (c) c.textContent = `${k + 1} / ${T.length}`; if (T[k]) document.title = saveName(T[k].t, false).base; };
    main.addEventListener('scroll', () => requestAnimationFrame(count), { passive: true });
    if (PG_AT[kind] > 0) { main.style.scrollBehavior = 'auto'; main.scrollLeft = Math.min(PG_AT[kind], T.length - 1) * main.clientWidth; main.style.scrollBehavior = ''; count(); }
    PAGES_OBS = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { PAGES_OBS.unobserve(e.target); drawOne(e.target); } }), { root: main, rootMargin: '0px 120%' }) : null;
    document.querySelectorAll('.pages .pg').forEach((f, i) => { if (PAGES_OBS) PAGES_OBS.observe(f); else if (i < 3) drawOne(f); });
  }
  // the list of every teacher (class, lab…) opens over the page and closes again: ✕, Esc, a click outside, or a choice
  function pgPick(open) {
    const pk = document.getElementById('pgpick'); if (!pk) return;
    pk.hidden = open === undefined ? !pk.hidden : !open;
    const f = document.getElementById('pgfind');
    if (!pk.hidden && f) { f.value = ''; pk.querySelectorAll('[data-pgjump]').forEach(b => b.hidden = false); setTimeout(() => f.focus(), 30); }
  }
  document.addEventListener('input', e => {
    if (e.target.id !== 'pgfind') return;
    const w = e.target.value.trim().toLowerCase();
    document.querySelectorAll('#pgpick [data-pgjump]').forEach(b => b.hidden = !!w && !b.textContent.toLowerCase().includes(w));
  });
  document.addEventListener('keydown', e => {
    const pk = document.getElementById('pgpick'); if (!pk || pk.hidden) return;
    if (e.key === 'Escape') { pgPick(false); e.stopPropagation(); }
    if (e.key === 'Enter' && e.target.id === 'pgfind') { const b = [...pk.querySelectorAll('[data-pgjump]')].find(x => !x.hidden); if (b) b.click(); }
  }, true);
  document.addEventListener('click', e => {
    const pk = document.getElementById('pgpick');
    if (pk && !pk.hidden && !e.target.closest('#pgpick,.pgnum')) pgPick(false);
  });
  // FULL VIEW: only the timetable page, as big as the screen allows (✕, Esc or a double-click to come back)
  function pgFull(on) {
    const h = document.documentElement; on = on === undefined ? !h.classList.contains('pgfull') : on;
    h.classList.toggle('pgfull', on); if (on) pgPick(false);
    requestAnimationFrame(() => PG_FIT());
  }
  document.addEventListener('dblclick', e => { if (e.target.closest('.pages.h .pgsheet')) pgFull(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.classList.contains('pgfull')) pgFull(false); });
  addEventListener('hashchange', () => { if (route().name !== 'pages') document.documentElement.classList.remove('pgfull'); });
  function pageStep(dir) {                       // one A4 page at a time, left and right
    const m = document.querySelector('.pages.h'); if (!m) return false;
    m.scrollBy({ left: dir * m.clientWidth, behavior: 'smooth' }); return true;
  }

  // PREVIEW on the PREPFIX computer: only what matters - teachers, classes, master (and print them all)
  const ASK_TOP = () => `<button type="button" class="askt${ttsOn() ? ' on' : ''}" data-act="tapRead" aria-pressed="${ttsOn()}" aria-label="Tap to read aloud"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg><em>READ</em></button>`;
  function syncTap() { $$('.askt, #dkask').forEach(x => { const on = ttsOn() || !!GP; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); }
  function toggleTap() {
    const on = !ttsOn(); A11Y.set('tts', on ? '1' : '0'); applyA11y(); syncTap(); tick();
    if (on) say('Tap to read is on. Touch anything and I will read it to you.', true); else { sayStop(); hideCaption(); }
    toast(on ? '🔊 Tap to read is ON. Touch anything to hear it.' : 'Tap to read is off.', 2600);
  }
  function topBar(title, sub = '', right = '', html = '') {
    return `<header class="vtop">
      <div class="vtitles"><h2${html ? ' class="big"' : ''}>${html || esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${right || ''}${ASK_TOP()}</header>`;
  }
  function renderStatus() {
    const el = $('#status'); if (!el || !state.data) return;
    let s = `${state.data.ttName ? esc(state.data.ttName) + ' · ' : ''}Updated ${esc(fmtDate(B?.published || state.data.school?.updated))}`;
    if (state.syncing) s += ` · <span class="pill">checking…</span>`;
    else if (!state.online) s += ` · <span class="pill off">offline · saved copy</span>`;
    else s += ` · <span class="pill ok">✓ latest</span>`;
    el.innerHTML = s;
  }
  function renderEmpty() {
    const msgs = {
      notfound: ['School not found', 'This link does not match any school, or the timetable has not been published yet. Ask your school office for the correct link.'],
      offline: ['You are offline', 'Connect to the internet once to download the timetables. After that they work offline too.'],
      failed: ['Could not load timetables', 'Please check your connection and try again.'],
    };
    const [t, m] = msgs[state.error] || ['Loading timetables…', 'Please wait a moment.'];
    renderMsg(t, m, !!state.error);
  }
  // NO TIMETABLE on the website now (none published yet, or withdrawn): the app opens and says so, and checks again
  function renderNone() {
    const nm = state.noneSchool || state.joinSchool || '';
    document.title = (nm || 'School') + ' · Timetables';
    app.innerHTML = `<div class="splash nonebox"><div class="splash-logo"></div>${nm ? `<h2>${esc(nm)}</h2>` : ''}
      <div class="none-ic" aria-hidden="true">📅</div>
      <h3>No timetable published right now</h3>
      <p>The school has not published a timetable yet, or the last one was withdrawn. When the school publishes one, it appears here by itself.</p>
      <button class="btn" data-act="retry">Check again</button>
      <p class="muted small">${esc(BRAND_LINE)}</p></div>`;
    clearTimeout(state.noneTimer);
    state.noneTimer = setTimeout(() => { if (state.error === 'none' && navigator.onLine) sync('none'); }, 120e3);
  }
  function renderMsg(t, m, retry) {
    app.innerHTML = `<div class="splash"><div class="splash-logo"></div><h2>${esc(t)}</h2><p>${esc(m)}</p>${retry ? '<button class="btn" data-act="retry">Try again</button>' : ''}</div>`;
  }

  // ------------------------------------------------------------------ HOME dashboard
  // MY TIMETABLE IS CHOSEN IN EACH PUBLISHED TIMETABLE: the same teacher can be No. 5 in one and No. 6 or 7 in another.
  function meCode(tt) { const t = tt || (state.data && state.data.tt) || ''; return t ? store.get('me:' + t, null) : null; }
  function setMe(code) { const t = state.data && state.data.tt; if (!t) return;
    if (code == null) { store.del('me:' + t); store.del('men:' + t); } else { store.set('me:' + t, code); const x = IDX && IDX.tByCode[code]; if (x) store.set('men:' + t, teacherLabel(x)); } }
  function meTeacher() { const code = meCode(); return code != null ? IDX.tByCode[code] || null : null; }
  const escBr = t => esc(t).replace(/\/(?=\S)/g, '/<wbr>');
  function nowCard() {
    const n = nowSlot(), me = meTeacher();
    let when;
    if (n.status === 'noday') { const nx = nextDatedIndex(), wk = thisWeekIndex();
      when = wk >= 0 ? `This week: ${dayLabel(wk)}` : nx >= 0 ? `No session today · next: ${dayLabel(nx)}` : datedDone() ? 'All the dated sessions are over' : 'No lessons today'; }
    else if (n.status === 'after') when = `${dayLabel(n.d)} · lessons are over for today`;
    else if (n.status === 'before') when = `${dayLabel(n.d)} · first lesson at ${(IDX.P[n.j]?.time || '').split('-')[0]}`;
    else if (n.status === 'break') when = `${dayLabel(n.d)} · ${IDX.P[n.j].label} (${IDX.P[n.j].time})`;
    else if (n.status === 'between') when = `${dayLabel(n.d)} · next ${pLabel(n.j)}`;
    else when = `${dayLabel(n.d)} · CURRENT: ${pLabel(n.j)}`;
    let mine = '';
    if (me && n.d >= 0) {
      const cur = n.status === 'lesson' ? cellAt(me, n.d, n.j) : null;
      const after = n.status === 'after' ? 999 : n.status === 'before' ? n.j - 1 : n.j;
      const nexts = IDX.lessons.filter(j => j > after && isLesson(cellAt(me, n.d, j)) && !isCont(me, n.d, j)).slice(0, 2);
      const L = cur && isLesson(cur) ? cellLines('teachers', cur) : null;
      const curTxt = cur === null ? '<span>No lesson right now</span>' : L ? `<b>${escBr(L[0])}</b> ${escBr(L[1])}` : isOff(cur) ? offTxt(cur) : '<b class="ok">Free</b>';
      const nextHTML = nexts.map((j, i) => { const N = cellLines('teachers', cellAt(me, n.d, j));
        return `<span class="nx"><i>${i + 1}</i><b>${escBr(N[0])}</b> ${escBr(N[1])} <em>${esc(pLabel(j))}</em></span>`; }).join('');
      mine = `<div class="now-me">
        ${curTxt ? `<div class="nowcur"><small>● CURRENT LESSON</small><span>${curTxt}</span></div>` : ''}
        <div><small>${nexts.length > 1 ? 'NEXT 2 LESSONS' : 'NEXT LESSON'}</small>${nextHTML || '<span>No more lessons today</span>'}</div></div>`;
    } else if (!me) {
      mine = `<button class="now-set" data-act="pickMe">${icon('starO')} Tap here to choose your name</button>`;
    }
    const cl = lesOn();
    const rem = me ? `<button class="remrow ${cl ? 'on' : ''}" data-act="lesSheet"><span>⏰ <b>Lesson reminder</b><small>${cl ? cl.phone ? (icsStale() ? '⚠ Your lessons changed. Tap to update your phone\'s calendar' : cl.phone.ok ? 'In your phone\'s calendar ✓ Works with no internet' : 'Did the test ring? Tap to finish') : 'Tap to move it to your phone\'s calendar' : 'Tap to add your lessons. Works with no internet'}</small></span><i class="remgo">${cl && cl.phone && cl.phone.ok && !icsStale() ? '✓' : '›'}</i></button>` : '';
    return `<section class="now-card"><div class="now-when">${icon('clock', 'tiny')}<span>${esc(when)}</span></div>${mine}${rem}</section>`;
  }

  // ------------------------------------------------------------------ LESSON REMINDER (alarm 10 minutes before a lesson)
  const REMIND_MIN = 10;
  const remOn = () => { const c = lesOn(); return !!(c && !c.phone); };      // (in the phone's own calendar: that one rings)
  const fired = new Set();
  function myLessonsOn(me, d) {           // [{j, start, end, lines}]
    return IDX.lessons.filter(j => isLesson(cellAt(me, d, j)) && !isCont(me, d, j) && IDX.P[j].start != null).map(j => {
      let k = j; while ((me.grid[d] || [])[k + 1] === '^') k++;
      return { j, start: IDX.P[j].start, end: IDX.P[k].end ?? IDX.P[j].end, lines: cellLines('teachers', cellAt(me, d, j)), cell: cellAt(me, d, j) };
    });
  }
  const hm = m => `${Math.floor(m / 60) > 12 ? Math.floor(m / 60) - 12 : Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  function checkReminders() {
    if (!remOn() || !state.data) return;
    const me = meTeacher(), d = todayIndex(); if (!me || d < 0 || (lesOn().from || '') > isoDay(new Date())) return;
    const now = nowMinutes(), day = new Date().toDateString(), min = lesOn().min;
    for (const L of myLessonsOn(me, d)) {
      const key = `${day}|${state.data.tt}|${L.j}`;
      if (fired.has(key) || store.get('fired:' + key)) continue;
      if (now >= L.start - min && now < L.start) { fired.add(key); store.set('fired:' + key, 1); fireReminder(L, L.start - now); }
    }
  }
  // REMINDER SOUND: the teacher chooses the tone (played by the app while it is open; free, works offline)
  const TONES = { beep: 'Beep beep', bell: 'Bell', chime: 'Chime', school: 'School bell', soft: 'Soft', alarm: 'Alarm clock' };
  const toneNow = () => { const t = A11Y.get('tone', 'beep'); return TONES[t] ? t : 'beep'; };
  function playTone(name = toneNow(), times = A11Y.get('toneLong', '0') === '1' ? 3 : 1) {
    try {
      const A = new (window.AudioContext || window.webkitAudioContext)(); let t = A.currentTime + 0.05;
      const note = (f, at, dur, vol = 0.35, type = 'sine', decay = true) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
        if (decay) g.gain.exponentialRampToValueAtTime(0.0001, at + dur); else { g.gain.setValueAtTime(vol, at + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); }
        o.connect(g); g.connect(A.destination); o.start(at); o.stop(at + dur + 0.02); };
      for (let r = 0; r < times; r++) {
        if (name === 'bell') { [0, 0.9, 1.8].forEach(k => { note(1046, t + k, 1.4, 0.32); note(2093, t + k, 0.9, 0.12); note(3136, t + k, 0.5, 0.06); }); t += 2.9; }
        else if (name === 'chime') { [523, 659, 784, 1046].forEach((f, i) => note(f, t + i * 0.28, 1.1, 0.3, 'triangle')); t += 2.0; }
        else if (name === 'school') { for (let i = 0; i < 26; i++) { note(i % 2 ? 1500 : 1900, t + i * 0.075, 0.07, 0.22, 'square', false); } t += 2.3; }
        else if (name === 'soft') { note(587, t, 0.9, 0.18); note(784, t + 0.55, 1.1, 0.18); t += 1.9; }
        else if (name === 'alarm') { for (let i = 0; i < 4; i++) { [0, 0.12, 0.24, 0.36].forEach(k => note(2000, t + i * 0.8 + k, 0.08, 0.3, 'square', false)); } t += 3.3; }
        else { [880, 660, 880, 660, 988].forEach((f, i) => note(f, t + i * 0.38, 0.32)); t += 2.1; }
      }
      setTimeout(() => { try { A.close(); } catch { } }, (t - A.currentTime + 1) * 1000);
    } catch { }
  }
  function beep() { playTone(); }
  const vibOn = () => A11Y.get('toneVib', '1') === '1';
  function openToneSheet() {
    const cur = toneNow();
    openSheet(`<div class="grab"></div><h3>🔔 Lesson reminder sound</h3>
      <p class="muted small">Tap a sound to choose it (it plays once so you can hear it).</p>
      <div class="tonelist">${Object.entries(TONES).map(([k, l]) => `<button type="button" class="tone ${k === cur ? 'on' : ''}" data-tone="${k}" aria-pressed="${k === cur}"><i>${k === cur ? '✓' : ''}</i><b>${l}</b><span>▶</span></button>`).join('')}</div>
      <button type="button" class="remrow easysw ${A11Y.get('toneLong', '0') === '1' ? 'on' : ''}" data-tsw="toneLong" role="switch" aria-checked="${A11Y.get('toneLong', '0') === '1'}"><span><b>Ring longer</b><small>The sound plays 3 times</small></span><i class="sw"><em></em></i></button>
      <button type="button" class="remrow easysw ${vibOn() ? 'on' : ''}" data-tsw="toneVib" role="switch" aria-checked="${vibOn()}"><span><b>Vibrate</b><small>The phone also vibrates</small></span><i class="sw"><em></em></i></button>
      <div class="hint-box tonenote">This sound plays <b>while PREPFIX is open</b>. When it is closed, reminders come with your <b>phone's own notification sound</b>. To change it on Android: <b>Settings → Apps → Chrome</b> (or the timetable app) <b>→ Notifications</b> → choose the sound. On iPhone: Settings → Sounds &amp; Haptics.</div>
      <button class="btn ghost wide" data-act="closeSheet">Done</button>`);
    const sh = $('.sheet'); if (!sh) return;
    sh.addEventListener('click', e => {
      const b = e.target.closest('[data-tone]'), w = e.target.closest('[data-tsw]');
      if (b) { A11Y.set('tone', b.dataset.tone); $$('[data-tone]', sh).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.querySelector('i').textContent = on ? '✓' : ''; });
        playTone(b.dataset.tone, 1); }
      else if (w) { const on = !w.classList.contains('on'); w.classList.toggle('on', on); w.setAttribute('aria-checked', on); A11Y.set(w.dataset.tsw, on ? '1' : '0');
        if (w.dataset.tsw === 'toneVib' && on) try { navigator.vibrate && navigator.vibrate([300, 120, 300]); } catch { } }
    });
  }
  const remByService = () => state.pushSt === 'ok' && navigator.onLine;      // the phone is being woken by the service for the same lesson: not twice
  function fireReminder(L, mins) {
    const title = `⏰ Lesson in ${mins} minute${mins === 1 ? '' : 's'} — ${IDX.P[L.j].label} at ${hm(L.start)}`;
    const body = `${L.lines[0]}${L.lines[1] ? ' · ' + L.lines[1] : ''}${L.cell.r ? ' · ' + L.cell.r : ''}`;
    try { if (vibOn() && !(document.hidden && remByService())) navigator.vibrate && navigator.vibrate([400, 150, 400, 150, 800]); } catch { }
    try {
      if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker && !remByService()) {
        navigator.serviceWorker.ready.then(reg => reg.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', tag: `lesson-${IDX.D[todayIndex()]?.wd}-${L.start}`, renotify: true, requireInteraction: true, vibrate: vibOn() ? [400, 150, 400, 150, 800] : [], data: { url: location.href } })).catch(() => { });
      }
    } catch { }
    if (document.visibilityState === 'visible') {
      beep();
      $$('.alarm-bg:not(.evb)').forEach(n => n.remove());     // its own layer, above anything else on screen
      const box = document.createElement('div'); box.className = 'alarm-bg';
      box.innerHTML = `<div class="alarm" role="alertdialog"><div class="abell">⏰</div><h3>Lesson in ${mins} minute${mins === 1 ? '' : 's'}</h3>
        <p class="alesson"><b>${esc(L.lines[0])}</b>${L.lines[1] ? `<span>${esc(L.lines[1])}</span>` : ''}</p>
        <p class="awhen">${esc(IDX.P[L.j].label)} · ${esc(IDX.P[L.j].time)}${L.cell.r ? ' · ' + esc(L.cell.r) : ''}</p>
        <button class="btn wide" type="button">OK</button></div>`;
      box.querySelector('button').addEventListener('click', () => box.remove());
      document.body.appendChild(box);
    }
  }
  // ---- reminders that arrive when the app is CLOSED: the phone registers with the reminder service
  const PUSH = (CFG.push || '').replace(/\/$/, '');
  const pushPossible = () => !!(PUSH && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  const b64ToBytes = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  // WHAT RINGS WHEN PREPFIX IS CLOSED: a web app cannot wake itself, so the reminder service wakes the phone at these minutes and the phone
  // itself knows (from this list, kept on it) which lesson or event it is. The service gets only the times, never a subject, class or event name.
  function remPlan() {
    const me = meTeacher(), sets = store.get('remSets', {}) || {}, known = lesAll(), today = isoDay(new Date()), c0 = lesOn(), c = c0 && !c0.phone ? c0 : null, now = Date.now();
    if (state.data) { delete sets[state.data.tt];
      if (me && c) { const lessons = [], dated = [];
        IDX.D.forEach((dd, d) => { if (!lesKnown(dd)) return; for (const L of myLessonsOn(me, d)) {
          const x = { start: L.start, min: c.min, label: IDX.P[L.j].label, title: L.lines[0], body: [L.lines[1], L.cell.r].filter(Boolean).join(' · ') };
          if (dd.date) { const at = new Date(dd.date + 'T00:00:00').getTime() + L.start * 6e4; if (at > now && (!c.end || dd.date <= c.end) && dd.date >= (c.from || '')) dated.push({ ...x, kind: 'les', id: 'l' + at, when: at, at: at - c.min * 6e4 }); }
          else { lessons.push({ ...x, wd: dd.wd, end: c.end || '', from: c.from || '' });
            if ((c.from || '') > today) { const f = new Date(c.from + 'T00:00:00'); f.setDate(f.getDate() + (dd.wd - f.getDay() + 7) % 7); if (isoDay(f) <= c.end) { const at = f.getTime() + L.start * 6e4; dated.push({ ...x, kind: 'les', id: 'l' + at, when: at, at: at - c.min * 6e4 }); } } } } });      // holidays now: the first week goes as dates, and from then on the phone itself makes it weekly
        sets[state.data.tt] = { end: c.end || '', lessons, dated }; } }
    for (const k of Object.keys(sets)) if (!(state.data && k === state.data.tt) && (!known[k] || (sets[k].end && sets[k].end < today))) delete sets[k];
    store.set('remSets', sets);
    const S = Object.values(sets), lessons = S.flatMap(x => x.lessons), ev = calAll().filter(x => !x.done && x.r != null).map(x => { const when = new Date(x.d + 'T' + (x.h || '08:00')).getTime(); return { kind: 'ev', id: x.id, when, at: when - calMins(x) * 6e4, title: x.t, body: niceDate(x.d) + (x.h ? ' · ' + x.h : '') }; });
    return { lessons, dates: S.flatMap(x => x.dated).concat(ev).filter(x => x.at > now && x.at < now + 365 * 864e5).sort((a, b) => a.at - b.at).slice(0, 60) };
  }
  const remWm = (wd, m) => (((wd * 1440 + m + new Date().getTimezoneOffset()) % 10080) + 10080) % 10080;
  const remAlarms = L => [...new Set(L.filter(x => (x.from || '') <= isoDay(new Date())).map(x => remWm(x.wd, x.start - x.min)))];
  const remHas = () => { const P = remPlan(); return !!(P.lessons.length || P.dates.length); };
  async function saveReminderCache(plan, off, R = { lessons: [], dates: [] }, dated = false) {
    try { const c = await caches.open('prepfix-rem'), mine = '/__reminders/' + encodeURIComponent(CODE || 'x');
      const legacy = await c.match('/__reminders').then(r => r ? r.json() : null).catch(() => null);
      if (off) { await c.delete(mine); if (!legacy || legacy.code === CODE) await c.delete('/__reminders'); return; }
      const body = JSON.stringify({ min: REMIND_MIN, url: location.origin + location.pathname, push: PUSH, code: CODE, teacher: plan ? teacherLabel(plan.me) : '', school: state.data?.school?.name || '', lessons: R.lessons, dates: R.dates, dated, alarms: remAlarms(R.lessons), who: plan ? plan.me.code : '', news: newsOn() });
      await c.put(mine, new Response(body, { headers: { 'Content-Type': 'application/json' } }));                 // this school's own list
      await c.put('/__reminders', new Response(body, { headers: { 'Content-Type': 'application/json' } }));      // for phones still on the older helper
    } catch { }
  }
  // a reminder was added, changed or taken away: ask for permission if needed, tell the service, and say plainly whether it will ring when closed
  async function remChanged(ask) {
    if (CFG.preview) return;
    let perm = 'Notification' in window ? Notification.permission : 'denied'; try { if (ask && perm === 'default') perm = await Notification.requestPermission(); } catch { }
    state.pushSt = 'wait'; remShow(); await pushSubscribe(true, perm); remShow();
  }
  function remLine() {
    if (CFG.preview || !remHas()) return '';
    const st = state.pushSt === 'wait' || state.pushSt === 'ok' ? state.pushSt : !pushPossible() ? 'unsupported' : isIOS() && !isStandalone() ? 'ios-install' : Notification.permission === 'default' ? 'ask' : Notification.permission !== 'granted' ? 'blocked' : state.pushSt === 'error' ? 'error' : 'wait';
    if (st === 'ok') return '<p class="okline">✓ Reminders come even when PREPFIX is closed or the phone is locked. The phone needs internet at that time. With no internet, use <b>your phone’s calendar</b>.</p><button class="txt-btn" data-act="alertTest">Test it with the phone locked</button>';
    if (st === 'wait') return '<p class="muted small">Setting up reminders for when PREPFIX is closed…</p>';
    if (st === 'ask') return '<p class="warnline">⚠ Now it rings only while PREPFIX is open.</p><button class="btn small" data-act="remAllow">🔔 Let it ring when closed too</button>';
    return `<p class="warnline">⚠ It rings only while PREPFIX is open. ${esc(PUSH_BAD[st])}.</p>${st === 'error' || st === 'blocked' ? '<button class="btn small" data-act="remAllow">Try again</button>' : ''}`;
  }
  function remShow() { const b = $('#remSt'); if (b) b.innerHTML = remLine(); }
  function newsOn() { return store.get('ttNews', true) !== false; }   // alerts for NEW TIMETABLES (on unless the teacher switched them off)
  // the answer is kept and shown (a phone that cannot get alerts must never look as if it can); no answer = tried again by itself
  async function pushSubscribe(force, perm) {
    const was = state.pushSt, r = await pushRegister(force, perm); state.pushSt = r;
    if (r === 'error') { clearTimeout(pushSubscribe.t); pushSubscribe.t = setTimeout(() => pushSubscribe(true), Math.min(10, pushSubscribe.n = (pushSubscribe.n || 0) + 1) * 60e3); } else pushSubscribe.n = 0;
    if (r !== was && state.data && route().name === 'home') { const c = $('.now-card'); if (c) c.outerHTML = nowCard(); }
    return r;
  }
  const PUSH_BAD = { blocked: 'Notifications are blocked on this phone', 'ios-install': 'Add the app to your Home Screen first (alerts need iOS 16.4 or newer)', unsupported: 'This browser cannot give alerts when closed', error: 'Not registered yet. Check the internet' };
  const pushBad = () => PUSH_BAD[state.pushSt] || '';
  // TEST: the service sends a real alert a minute later, so that the teacher can lock the phone and see it come
  const lastPush = async () => { try { const r = await (await caches.open('prepfix-rem-log')).match('/__lastpush'); return r ? (await r.json()).at || 0 : 0; } catch { return 0; } };
  const ALERT_TIPS = () => isIOS() ? '<ol class="altips"><li><b>Settings → Notifications → PREPFIX</b>: allow, with sound and Lock Screen.</li><li>Turn off <b>Focus / Do Not Disturb</b> during school hours.</li></ol>'
    : `<ol class="altips"><li><b>Settings → Apps → Chrome → Battery → Unrestricted</b> (or “No restrictions”). Do the same for PREPFIX if it is in the list.</li>
      <li><b>Settings → Apps → Chrome → Notifications</b>: allow, with sound.</li><li><b>Tecno, Infinix, itel, Xiaomi, Oppo, Vivo</b>: allow Chrome in <b>Auto-start</b> (in Phone Master, Security or Settings). <b>Samsung</b>: add Chrome to <b>Never sleeping apps</b>.</li>
      <li>Turn off <b>Do Not Disturb</b> and <b>Battery saver</b> during school hours.</li></ol>`;
  async function alertTest(b) {
    b.disabled = true; b.textContent = 'Getting ready…';
    let perm = 'default'; try { perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); } catch { }
    const st = await pushSubscribe(true, perm); let ok = false;
    if (st === 'ok') try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); ok = (await (await fetch(PUSH + '/test', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) })).json()).ok; } catch { }
    if (!ok) { openSheet(`<div class="grab"></div><h3>⚠ This phone cannot get alerts yet</h3><p class="warnline">${esc(PUSH_BAD[st] || 'The alert service did not answer. Try again in a minute')}.</p>${st === 'blocked' ? ALERT_TIPS() : ''}<button class="btn wide" data-act="alertTest">Try again</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`); return; }
    store.set('alTest', Date.now());
    openSheet('<div class="grab"></div><h3>Now lock your phone</h3><p class="hint-box">Press the power button, or open another app. The test alert comes in <b>1 to 2 minutes</b>, with sound.</p><p class="muted small">Then open PREPFIX again: it tells you whether the alert came.</p><button class="btn ghost wide" data-act="closeSheet">Close</button>');
  }
  async function alertResult() {
    const at = +store.get('alTest', 0) || 0; if (!at || !state.data) return;
    const got = await lastPush(), hh = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (got > at) { store.del('alTest'); openSheet(`<div class="grab"></div><h3>✓ Alerts work on this phone</h3><p class="okline">The test was asked for at ${hh(at)} and arrived at ${hh(got)}.</p>${got - at > 3 * 60e3 ? `<p class="warnline">It came late. Your phone is holding alerts back to save battery:</p>${ALERT_TIPS()}` : '<p class="muted small">Lesson, event and new timetable alerts come the same way.</p>'}<button class="btn wide" data-act="closeSheet">Done</button>`); }
    else if (Date.now() - at > 3.5 * 60e3) { store.del('alTest'); openSheet(`<div class="grab"></div><h3>⚠ The test alert has not come</h3><p>It was sent for, but it did not reach this phone. Most often the phone is saving battery. Do these once, then test again:</p>${ALERT_TIPS()}<button class="btn wide" data-act="alertTest">Test again</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`); }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(alertResult, 600); });
  setTimeout(alertResult, 4000);
  const remSum = R => { let h = 7; for (const c of JSON.stringify([R.lessons, R.dates])) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
  async function pushRegister(force, perm) {
    if (DEMO) return 'none';
    // The reminder service wakes the phone for NEW TIMETABLES, for the lessons and events in the app's calendar (times only), and Cyrus for reviews.
    const me = meTeacher(), plan = me ? { me } : null, news = newsOn(), R = remPlan(), any = !!(R.lessons.length || R.dates.length);
    if (!news && !any) { if (store.get('pushSig')) await pushUnsubscribe(); return 'none'; }
    await saveReminderCache(plan, false, R, store.get('pushDated', false));
    if (!pushPossible()) return 'unsupported';
    if (isIOS() && !isStandalone()) return 'ios-install';
    if ((perm || Notification.permission) !== 'granted') return 'blocked';
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      // checked again every day, and whenever the phone's push address changes: a lost registration mends itself
      const sig = `${state.data.tt}|${state.data.version}|${plan ? plan.me.code : ''}|${remSum(R)}|${news ? 'N' : 'n'}|${sub ? sub.endpoint.slice(-24) : '-'}|${new Date().toDateString()}`;
      if (!force && sub && store.get('pushSig') === sig) return 'ok';
      if (!sub) { const k = await (await fetch(PUSH + '/vapid')).json(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.key) }); }
      const r = await fetch(PUSH + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), alarms: remAlarms(R.lessons), dates: R.dates.map(x => x.at), school: CODE, teacher: plan ? plan.me.code : '', news }) });
      if (!r.ok) throw new Error('service');
      const dated = (await r.json().catch(() => ({}))).dates != null, near = R.dates.filter(x => x.at < Date.now() + 6 * 864e5);
      if (dated !== store.get('pushDated', false)) { store.set('pushDated', dated); await saveReminderCache(plan, false, R, dated); }
      if (!dated && near.length) {                        // an older service knows only weekly times: the events of the next 6 days go as those
        const r2 = await fetch(PUSH + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), alarms: remAlarms(R.lessons).concat(near.map(x => { const d = new Date(x.at); return d.getUTCDay() * 1440 + d.getUTCHours() * 60 + d.getUTCMinutes(); })), school: CODE, teacher: plan ? plan.me.code : '', news }) }); if (!r2.ok) throw new Error('service'); }
      store.set('pushSig', sig.replace(/\|[^|]*\|[^|]*$/, '') + '|' + sub.endpoint.slice(-24) + '|' + new Date().toDateString()); return 'ok';
    } catch { return 'error'; }
  }
  async function pushUnsubscribe() {
    store.del('pushSig'); await saveReminderCache(null, true);
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub) { fetch(PUSH + '/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, school: CODE }) }).catch(() => { });
        const left = await caches.open('prepfix-rem').then(c => c.keys()).then(k => k.filter(q => /\/__reminders\/./.test(q.url)).length).catch(() => 0);
        if (!left) await sub.unsubscribe(); } } catch { }   // another school on this phone still uses the alerts: keep them
  }
  async function newsToggle() {
    if (newsOn() && store.get('ttNewsAsked', false) && pushPossible() && Notification.permission === 'granted') {
      store.set('ttNews', false); remHas() ? pushSubscribe(true) : pushUnsubscribe(); toast('New timetable alerts OFF'); render(); return; }
    store.set('ttNews', true); store.set('ttNewsAsked', true);
    let perm = 'default';
    try { if ('Notification' in window) perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); } catch { }
    const ps = !pushPossible() ? 'unsupported' : perm === 'granted' ? await pushSubscribe(true, perm) : 'blocked';
    render();
    toast({ ok: '🔔 You will be told when a new timetable is published', 'ios-install': 'On iPhone: add this app to your Home Screen first, open it from there, then turn alerts on. Alerts need iOS 16.4 or newer; everything else works without them.',
      blocked: 'Notifications are blocked: allow them for this app in your phone settings, then try again.', unsupported: 'This browser cannot show alerts. Use Chrome or the installed app.',
      error: 'Could not reach the alert service now (check internet). It will try again next time.' }[ps] || '', 5000);
  }
  function newsReady() { return pushPossible() && 'Notification' in window && Notification.permission === 'granted' && newsOn() && store.get('ttNewsAsked', false); }
  // MY LESSONS IN THE APP'S OWN CALENDAR: every lesson on its day until the last day of term, with a pop-up and sound before it while
  // PREPFIX is open. They are read from the timetable itself, so when it is published again the calendar and the reminders follow.
  const lesKnown = dd => dd.date ? true : B.layout !== 'weeks' && dd.wd >= 0 && IDX.D.filter(x => x.wd === dd.wd).length === 1;      // ("SAT 1, SAT 2" with no dates: which Saturday is not known, so left out)
  const lesAll = () => store.get('calLesT', {}) || {};      // each published timetable has its own { end, min }
  const lesOf = id => { const c = lesAll()[id]; return c && c.end >= isoDay(new Date()) ? { end: c.end, from: c.from || '', min: +c.min || REMIND_MIN, phone: c.phone || null } : null; };
  const lesOn = () => state.data ? lesOf(state.data.tt) || (store.get('remind', false) && !lesAll()[state.data.tt] ? { end: '', min: REMIND_MIN } : null) : null;      // (remind: switched on in an older version)
  function lesDay(iso) {                                    // my lessons on a date
    const me = meTeacher(), c = lesAll()[(state.data || {}).tt]; if (!me || !state.data || (c && c.end && iso > c.end) || (c && c.from && iso < c.from)) return [];
    const wd = new Date(iso + 'T12:00:00').getDay(), d = IDX.D.findIndex(x => lesKnown(x) && (x.date ? x.date === iso : x.wd === wd));
    return d < 0 ? [] : myLessonsOn(me, d);
  }
  const lesIcon = L => `${hm(L.start)}${L.end ? '–' + hm(L.end) : ''} · <b>${esc(L.lines[0])}</b> ${esc(L.lines[1] || '')}`;
  // the lessons of one day as they stand in the calendar (today, or the next day that has lessons)
  const lesBox = (iso, head) => { const L = lesDay(iso), c = lesOn(); return L.length ? `<div class="lesl"><b>${esc(head)}</b>${L.map(x => `<span>${c ? '⏰ ' : ''}${lesIcon(x)}</span>`).join('')}</div>` : ''; };
  function lesNext() {
    const now = nowMinutes();
    for (let i = 0; i < 8; i++) { const x = new Date(); x.setDate(x.getDate() + i); const iso = isoDay(x), L = lesDay(iso);
      if (L.length && (i || L.some(l => (l.end || l.start) > now))) return lesBox(iso, `My lessons ${i === 0 ? 'today' : i === 1 ? 'tomorrow' : niceDate(iso)}`); }
    return '';
  }
  function lesSheet() {
    const me = meTeacher();
    if (!me) { openSheet(`<div class="grab"></div><h3>📅 My lessons</h3><p>First choose your own timetable: Home, then <b>My timetable</b>.</p><button class="btn wide" data-act="pickMe">Choose my name</button><button class="btn ghost wide" data-act="calBack">‹ Back to calendar</button>`); return; }
    const c = lesOn(), t = new Date(); t.setDate(t.getDate() + 13 * 7);
    const n = IDX.D.reduce((a, dd, d) => a + (lesKnown(dd) ? myLessonsOn(me, d).length : 0), 0), dated = IDX.D.some(dd => dd.date), today = isoDay(new Date()), end = (c && c.end) || isoDay(t), min = c ? c.min : REMIND_MIN;
    openSheet(`<div class="grab"></div><h3>⏰ Remind me of my lessons</h3>
      ${state.tts && state.tts.length > 1 ? `<p class="lestt">${esc(state.data.ttName || '')}</p>` : ''}
      ${!c ? '' : c.phone ? (icsStale() ? '<p class="warnline">⚠ Your lessons have changed since you added them. Press the green button again, and delete the old ones in your phone’s calendar if they show twice.</p>' : c.phone.ok ? '<p class="okline">✓ Your lessons are in your phone’s own calendar, and the test rang.</p>' : '<p class="warnline">Did the test ring on this phone?</p><div class="btnrow"><button class="btn small" data-act="icsOk">✓ Yes, it rang</button></div><p class="muted small">No? Press the green button again and follow the steps.</p>') : '<p class="warnline">Reminders now come from your phone’s own calendar. Press the green button; the old reminder then stops.</p>'}
      <p>Your phone’s own calendar rings before each lesson, <b>with no internet and PREPFIX closed</b>.</p>
      <div class="lesf"><label>First day of lessons<input id="lesFrom" type="date" value="${(c && c.from) || today}" max="${end}"></label><label>Last day of term<input id="lesEnd" type="date" value="${end}" min="${today}"></label>
      <label>Remind me<select id="lesMin">${[5, 10, 15, 20, 30].map(m => `<option value="${m}"${m === min ? ' selected' : ''}>${m} minutes before</option>`).join('')}</select></label></div>
      <button class="btn wide" data-act="lesPhone" ${n ? '' : 'disabled'}>📅 ${c && c.phone ? 'Add them again to' : `Add my ${n} lesson${n === 1 ? '' : 's'}${dated ? '' : ' a week'} to`} my phone’s calendar</button>
      ${gcalTip(min)}
      ${c && c.phone ? '<button class="btn ghost wide" data-act="lesOff">I removed them from my phone’s calendar</button>' : c ? '<button class="btn ghost wide" data-act="lesOff">Turn the reminder off</button>' : ''}
      <button class="btn ghost wide" data-act="calBack">‹ Back to calendar</button>`);
  }
  // LESSONS IN THE PHONE'S OWN CALENDAR: one file with every lesson repeating each week from the first to the last day, each with its reminder. The phone
  // rings by itself: no internet, no PREPFIX. A test in the same file rings about 3 minutes later, so the teacher knows at once that this phone does it.
  // Google Calendar does not take the minutes from a file: it uses its own usual time (30 minutes) until the teacher changes it there, once for all.
  const gcalSteps = min => `<ol class="ohow"><li>Open <b>Google Calendar</b> → <b>☰</b> → <b>Settings</b>.</li><li>Under your account, tap <b>Events</b> (or <b>My calendar</b>).</li><li>Under <b>Default notifications</b>, tap <b>30 minutes before</b> and choose <b>${min} minutes before</b>.</li></ol>`;
  const gcalTip = min => isIOS() ? '' : `<details class="gcal"><summary>Does it ring 30 minutes before?</summary><p>Google Calendar uses its own time. Change it once:</p>${gcalSteps(min)}<p class="muted small">Lessons already added should follow it. So do your other events in that calendar.</p></details>`;
  const icsLes = () => { const me = meTeacher(), o = []; if (me && state.data) IDX.D.forEach((dd, d) => { if (lesKnown(dd)) for (const L of myLessonsOn(me, d)) o.push({ d, wd: dd.wd, date: dd.date || '', start: L.start, end: L.end || L.start + 40, label: IDX.P[L.j].label, t: L.lines.filter(Boolean).join(' · '), r: L.cell.r || '' }); }); return o; };
  const icsSig = L => remSum({ lessons: L.map(x => [x.wd, x.date, x.start, x.end, x.t, x.r]), dates: [] });
  const icsStale = () => { const c = lesOn(); return !!(c && c.phone && c.phone.sig !== icsSig(icsLes())); };
  const icsT = ms => new Date(ms).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', icsEsc = t => String(t).replace(/([\\,;])/g, '\\$1').replace(/\n/g, ' ');
  const icsFold = l => { let o = '', n = 0; for (const c of l) { const b = c.codePointAt(0) < 128 ? 1 : c.codePointAt(0) < 2048 ? 2 : c.codePointAt(0) < 65536 ? 3 : 4; if (n + b > 73) { o += '\r\n '; n = 1; } o += c; n += b; } return o; };
  function icsEvent(x) {                                    // { id, at, to, t, note, min, until, seq, gone }
    return ['BEGIN:VEVENT', 'UID:' + x.id + '@prepfix', 'DTSTAMP:' + icsT(Date.now()), 'SEQUENCE:' + x.seq, 'DTSTART:' + icsT(x.at), 'DTEND:' + icsT(x.to), ...(x.until ? ['RRULE:FREQ=WEEKLY;UNTIL=' + icsT(x.until)] : []), 'SUMMARY:' + icsEsc(x.t), ...(x.note ? ['DESCRIPTION:' + icsEsc(x.note)] : []),
      ...(x.gone ? ['STATUS:CANCELLED'] : ['STATUS:CONFIRMED', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(x.t), 'TRIGGER:-PT' + x.min + 'M', 'END:VALARM']), 'END:VEVENT'].map(icsFold);
  }
  const icsFile = ev => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PREPFIX//Timetable//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  function icsOpen(txt, name) {                             // Android and computers: saved, then opened with the calendar. iPhone: Safari shows "Add All" itself
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' })); if (!isIOS()) a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function lesPhone() {
    if (DEMO) return toast('In a real school, the teacher\'s lessons go into the phone\'s calendar and it rings before each one. The demo adds nothing to your phone.', 7000);
    const me = meTeacher(), end = ($('#lesEnd') || {}).value || '', from = ($('#lesFrom') || {}).value || '', min = +(($('#lesMin') || {}).value || REMIND_MIN), today = isoDay(new Date()), tt = state.data.tt;
    if (!me) return; if (!/^\d{4}-\d\d-\d\d$/.test(end) || end < today) return toast('Choose the last day of term', 2500); if (from > end) return toast('The first day must be before the last day', 3000);
    const L = icsLes(), first = from > today ? from : today, seq = Math.floor(Date.now() / 6e4) - 29e6, now = Date.now(), ev = [], ids = [], base = 'les-' + (CODE + '-' + tt).replace(/[^A-Za-z0-9-]/g, '') + '-' + String(me.code).replace(/[^A-Za-z0-9]/g, '');
    for (const x of L) {
      const f = new Date((x.date || first) + 'T00:00:00'); if (x.date) { if (x.date < first || x.date > end) continue; } else f.setDate(f.getDate() + (x.wd - f.getDay() + 7) % 7);
      if (isoDay(f) > end) continue; const at = f.getTime() + x.start * 6e4, id = `${base}-${x.date ? x.date.replace(/-/g, '') : x.wd}-${x.start}`;
      ids.push([id, at]); ev.push(...icsEvent({ id, at, to: at + (x.end - x.start) * 6e4, t: x.t, note: [x.label, x.r, 'PREPFIX: ' + (state.data.ttName || 'Timetable')].filter(Boolean).join(' · '), min, until: x.date ? 0 : new Date(end + 'T23:59:00').getTime(), seq }));
    }
    if (!ids.length) return toast('No lessons between those days', 3000);
    const old = (lesAll()[tt] || {}).phone; if (old) for (const [id, at] of old.ids || []) if (!ids.some(x => x[0] === id)) ev.push(...icsEvent({ id, at, to: at + 24e5, t: 'Old lesson (delete)', min, until: 0, seq, gone: 1 }));      // a lesson no longer there: calendars that can, take it away
    const test = now + (min + 3) * 6e4; ev.push(...icsEvent({ id: 'test-' + now, at: test, to: test + 3e5, t: 'PREPFIX test: your reminders work', note: 'You can delete this one.', min, until: 0, seq }));
    store.set('calLesT', { ...lesAll(), [tt]: { end, min, ...(from > today ? { from } : {}), phone: { sig: icsSig(L), ids, ok: 0 } } }); store.set('remind', false); store.set('lesMoved', true); markSeen(tt); remChanged(); render();
    const t = new Date(now + 3 * 6e4).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const g1 = !isIOS() ? `<p><b>First, once only:</b> make Google Calendar ring ${min} minutes before.</p>${gcalSteps(min)}<p><b>Then add the lessons:</b></p>` : '';
    const how = isIOS() ? ['The lessons open on the screen. Tap <b>Add All</b>, then <b>Done</b>.', 'If they do not open: use Safari, not the Home Screen app, for this one step.'] : isAndroid() ? ['Tap the file <b>My lessons</b> in your notifications, or in <b>Files → Downloads</b>.', 'Choose <b>Google Calendar</b> (or your phone’s Calendar), then <b>Add</b>.'] : ['Open the file <b>My lessons</b> from your Downloads.', 'Your calendar asks you: press <b>Import</b> or <b>Add</b>.'];
    openSheet(`<div class="grab"></div><h3>Now add them to your calendar</h3>${g1}<ol class="ohow">${how.map(x => `<li>${x}</li>`).join('')}<li>Lock the phone. A <b>test</b> rings at about <b>${t}</b>. Add the lessons before then.</li></ol>
      <p class="hint-box"><b>No ring at ${t}?</b> ${isIOS() ? 'Settings → Notifications → Calendar: allow, with sound.' : `Check the first step above, and allow Calendar’s notifications in the phone’s settings, with sound.`}</p>
      <button class="btn wide" data-act="icsOk">✓ Yes, it rang</button><button class="btn ghost wide" data-act="icsAgain">Open the file again</button><button class="btn ghost wide" data-act="calBack">Later</button>`);
    state.icsNow = icsFile(ev); icsOpen(state.icsNow, 'My lessons.ics');
  }
  function lesOff() { const a = { ...lesAll() }; delete a[state.data.tt]; store.set('calLesT', a); store.set('remind', false); remChanged(); render(); calSheet(); toast('Lesson reminder: OFF', 2500); }
  function schoolsCount() {
    try { const j = JSON.parse(localStorage.getItem('ireri:schools') || 'null'); const n = j && j.schools ? j.schools.length : 0; if (n) return `${n} school${n === 1 ? '' : 's'}`; } catch { }
    fetchSchools().then(j => { const el = document.querySelector('.t-schools small'); if (el && j && j.schools) el.textContent = `${j.schools.length} school${j.schools.length === 1 ? '' : 's'}`; });
    return 'See all schools';
  }
  // QUOTE OF THE DAY: a new word of encouragement for teachers every day (same for everyone on that day; works offline)
  const QUOTES = [
    'Every lesson you teach today plants a seed someone will harvest for a lifetime.',
    'You do not need a perfect day to make a difference. Show up, teach, and the difference follows.',
    'A learner who leaves your class a little braver is a lesson well taught.',
    'Small steps in class add up to big journeys in life.',
    'Your patience today is the confidence your learners will carry tomorrow.',
    'Teach with heart; the timetable only tells you where, you decide how well.',
    'The best lessons are not only in the notes; they are in how you make learners feel.',
    'One kind word from a teacher can outlast a whole term of marks.',
    'Prepared teachers make calm classrooms. Prepare, perfect, present.',
    'Some days you teach a subject; every day you teach a person.',
    'Progress, not perfection: celebrate every learner who improved today.',
    'Your voice in the classroom may be the encouragement a learner did not get at home.',
    'Great teaching is quiet work with loud results.',
    'When the day feels long, remember the learner who finally understood.',
    'Curiosity is contagious. Bring yours to every lesson.',
    'Rest is part of the work. A refreshed teacher teaches better.',
    'Be the teacher you would have wanted to sit in front of.',
    'Plan the lesson, but teach the learners in front of you.',
    'Every question a learner asks is a door you get to open.',
    'Consistency beats intensity: the same care, every lesson, every day.',
    'You are building more than results; you are building futures.',
    'Mistakes are where learning lives. Make your classroom a safe place to make them.',
    'A smile at the door sets the tone for the whole lesson.',
    'What you do on an ordinary Tuesday shapes an extraordinary future.',
    'Teamwork among teachers makes the whole school stronger. Lend a hand today.',
    'The chalk dust settles, but the lessons stay.',
    'Encourage effort, and achievement will follow.',
    'Listen as much as you speak; learners teach us too.',
    'Today is a fresh page. Write a good lesson on it.',
    'Your dedication is noticed, even on days no one says it.',
    'Clear goals, kind words, firm steps: that is how a class moves forward.',
    'Believe in every learner, especially the one who has stopped believing in themselves.',
    'A well-kept timetable is respect for everyone\'s time. Thank you for keeping yours.',
    'Teach today as if one of your learners will change the world, because one might.',
    'Strong foundations are built one lesson at a time.',
    'Energy is borrowed by the class from the teacher. Bring a little extra today.',
    'The difference between trying and triumph is a little more effort.',
    'Feedback is a gift. Give it kindly and receive it gladly.',
    'A calm teacher is a learner\'s safe place.',
    'Hard work in the classroom is never wasted; it simply waits to bloom.',
    'Make it simple, make it clear, make it stick.',
    'You may not see the fruit today, but you are planting the orchard.',
    'Every learner has a gift. Your job is to help them find it.',
    'Arrive prepared, leave proud.',
    'A good teacher explains; a great teacher inspires.',
    'Start strong, finish strong, and be kind in between.',
    'The future sits in your classroom every day.',
    'Turn "I can\'t" into "I can\'t yet" for at least one learner today.',
    'Your example teaches louder than your words.',
    'Thank you for showing up. Schools run on people like you.',
  ];
  function quoteCard() {
    const d = new Date(), day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
    const q = QUOTES[(day + d.getFullYear()) % QUOTES.length];
    return `<figure class="qotd" aria-label="Quote of the day"><span class="qmark" aria-hidden="true">“</span><figcaption>✦ Quote of the day</figcaption><blockquote>${esc(q)}</blockquote></figure>`;
  }
  const DEMO_TOUR = [['me', 'My timetable', 'The lesson now, the next one and the whole week', 'view/ME'], ['board', 'Live board', 'Every class at this moment', 'board'], ['cover', 'Get cover', 'Tap a lesson: who can stand in', 'cover'],
    ['swap', 'Swap a lesson', 'Where it can go, and with whom', 'swap'], ['meet', 'Meeting', 'When all the chosen teachers are free', 'meet'], ['analysis', 'Staff workload', 'Each teacher\'s lessons and subjects', 'analysis'],
    ['print', 'Print or save', 'Clear A4 pages, coloured or black and white', '@printSheet'], ['ask', 'Ask by voice', '"Who is free now?"', '@askOpen'], ['info', 'Bigger text, colours, reading aloud', 'Light, Dark and Black', '@easy']];
  function demoBox() {
    return `<section class="demobx" aria-label="About this demo"><b>👋 This is a demo</b><p>A made-up school with made-up names. Touch anything: nothing can go wrong.${DEMO_SHIFT ? ` The demo's clock stands at ${esc(NOW().toLocaleDateString('en-GB', { weekday: 'long' }))} morning, so that lessons are going on. The Live board shows the real time.` : ''}</p>
      <div class="btnrow"><button class="btn small" data-act="demoTour">${tourLeft() < DEMO_TOUR.length && tourLeft() ? `▶ What to try (${tourLeft()} left)` : '▶ What to try'}</button>${isStandalone() ? '' : `<button class="btn small" data-act="getapp">${icon('install')} Put the demo on this ${platformName() === 'desktop' ? 'computer' : 'phone'}</button>`}<button class="btn small ghost" data-act="review">⭐ Tell us what you think</button><a class="btn small ghost" href="https://${NAME_DOMAIN}/#trial"${isStandalone() ? ' target="_blank" rel="noopener"' : ''}>Get it for my school</a></div></section>`;
  }
  // the things already tried, and the small strip (LIST / NEXT) that stays while the visitor looks at one of them
  const tourDone = () => new Set(store.get('tourDone', []) || []);
  function tourLeft() { const D = tourDone(); return DEMO_TOUR.filter(x => !D.has(x[0])).length; }
  let tourAt = -1, tourIn = false, tourD = 0;              // tourIn: on the way to the chosen page; tourD: how deep that page is
  const tourPage = i => { const me = meTeacher(); return DEMO_TOUR[i][3].replace('ME', me ? me.id : (B.teachers[0] || {}).id); };
  function tourBar() {
    let b = document.getElementById('tourbar'); const on = DEMO && tourAt >= 0;
    document.body.classList.toggle('touron', on);
    if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'tourbar'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'What to try'); document.body.appendChild(b); }
    const left = tourLeft();
    b.innerHTML = `<button type="button" data-act="demoTour">☰ LIST</button><span><small>${tourAt + 1} of ${DEMO_TOUR.length}</small><b>${esc(DEMO_TOUR[tourAt][1])}</b></span><button type="button" class="nx" data-act="tourNext">${left ? 'TRY NEXT ›' : '✓ DONE'}</button><button type="button" class="tx" data-act="tourEnd" aria-label="Close this strip">✕</button>`;
  }
  function tourGo(i) {
    const it = DEMO_TOUR[i]; if (!it) return; const D = tourDone(); D.add(it[0]); store.set('tourDone', [...D]); tourAt = i; closeSheet(); tourBar();
    tourIn = it[3][0] !== '@' && tourPage(i) !== decodeURIComponent(location.hash.slice(1)); if (!tourIn) tourD = depthNow();
    const b = document.createElement('button'); b.hidden = true; if (it[3][0] === '@') b.dataset.act = it[3].slice(1); else b.dataset.go = tourPage(i);
    freshStart(); document.body.appendChild(b); b.click(); b.remove();                    // opened just as if its own tile was tapped
  }
  function tourNext() { const D = tourDone(), n = DEMO_TOUR.length; for (let k = 1; k <= n; k++) { const i = (tourAt + k) % n; if (!D.has(DEMO_TOUR[i][0])) return tourGo(i); } demoTour(); }
  // BACK (the phone's or the app's) from the thing being tried: the list again, to choose another. HOME ends it and shows the home page.
  function tourList() {
    const away = !!location.hash; if (away) goHome(); tourAt = -1; tourBar();
    let n = 0; const open = () => { if (location.hash && n++ < 20) return setTimeout(open, 60); if (!location.hash && !$('.sheet-bg')) demoTour(); }; setTimeout(open, away ? 120 : 60);
  }
  addEventListener('hashchange', () => setTimeout(() => {  // (after the page itself has changed)
    if (tourAt < 0) return; if (tourIn) { tourIn = false; tourD = depthNow(); return; }
    if (!location.hash || depthNow() < tourD) tourList();
  }, 0));
  // the same for the things that open as a pop-up (print, ask, bigger text): closed = the list again
  function tourShut() { if (tourAt < 0 || DEMO_TOUR[tourAt][3][0] !== '@') return; setTimeout(() => { if (tourAt >= 0 && !$('.sheet-bg') && !$('.picv')) { tourAt = -1; tourBar(); demoTour(); } }, 120); }
  function demoTour() {
    store.set('toured', 1); const me = meTeacher(), D = tourDone(), left = tourLeft(), nx = DEMO_TOUR.findIndex(x => !D.has(x[0]));
    openSheet(`<div class="grab"></div><h3>${left ? '👋 See what PREPFIX does' : '🎉 You have tried them all'}</h3><p class="muted small">${!left ? 'Tap any to see it again.' : D.size ? `${DEMO_TOUR.length - left} of ${DEMO_TOUR.length} tried. Tap any one.` : `You are ${esc(me ? teacherLabel(me) : 'a teacher')} at a made-up school. Tap any one. <b>☰ LIST</b> at the bottom brings you back here.`}</p>
      ${left ? '' : `<a class="btn wide" style="text-align:center;text-decoration:none" href="https://${NAME_DOMAIN}/#trial"${isStandalone() ? ' target="_blank" rel="noopener"' : ''}>Get it for my school</a>`}
      <div class="demotr">${DEMO_TOUR.map(([ic, t, d], i) => `<button class="mrow t-${ic}${D.has(ic) ? ' tried' : ''}${i === nx && D.size ? ' trnx' : ''}" data-act="tourGo" data-i="${i}">${tico(ic, ic)}<span>${esc(t)}<small>${esc(d)}</small></span>${D.has(ic) ? '<i class="tdn" aria-label="Tried">✓</i>' : ''}</button>`).join('')}</div>
      <button class="btn ghost wide" data-act="${tourAt >= 0 ? 'closeSheet' : 'tourEnd'}">${tourAt >= 0 ? 'Close the list' : 'Look around by myself'}</button>`);
  }
  function demoStart() {                                  // the visitor is one of the teachers from the first moment
    if (!DEMO || !state.data || !IDX) return; const dk = 'demoMe:' + (state.data.tt || ''); if (!meTeacher() && !store.get(dk, 0)) { store.set(dk, 1); const n = nowSlot(), L = B.teachers.filter(x => !isAdminCode(x)), t = L.find(x => n.j >= 0 && isLesson(cellAt(x, n.d, n.j)) && isLesson(cellAt(x, n.d, n.j + 1))) || L.find(x => n.j >= 0 && isLesson(cellAt(x, n.d, n.j))) || L[0] || B.teachers[0]; if (t) setMe(t.code); }
    if (!store.get('toured', 0) && route().name === 'home') { store.set('toured', 1); setTimeout(() => { if (!$('.sheet-bg')) demoTour(); }, 900); }
  }
  function renderHome() {
    demoStart();
    const sch = state.data.school || {};
    const name = sch.name || B.school || 'School';
    const me = meTeacher();
    document.title = name + ' · Timetables';
    const groups = [
      ['Timetables', [
        ['me', 'star', 'My timetable', me ? teacherLabel(me) : 'Tap to set up', me ? `view/${me.id}` : ''],
        ['teachers', 'teacher', 'Teachers', `${B.teachers.length}`, 'list/teachers'],
        ['classes', 'classes', 'Classes', `${B.classes.length}`, 'list/classes'],
        ['master', 'grid', 'Whole school', 'Day by day', 'master'],
        ['rooms', 'lab', 'Labs & Fields', `${B.rooms.length}`, 'list/rooms'],
        ...(CFG.preview ? [['pages', 'print', 'Print view', 'As it prints', 'pages/teachers']] : []),
      ]],
      ['Find', [
        ['free', 'free', 'Free teachers', 'Now & afternoon', 'free'],
        ['cover', 'cover', 'Get cover', 'Who can stand in', 'cover'],
        ['covtt', 'cover', 'Cover list', 'Who covers whom', 'covtt'],
        ['swap', 'swap', 'Swap', 'Move a lesson', 'swap'],
        ['where', 'pin', 'Find a teacher', 'Where are they?', 'where'],
        ['board', 'tv', 'Live board', 'All classes now', 'board'],
        ['meet', 'classes', 'Meeting', 'All free together', 'meet'],
        ['analysis', 'chart', 'Staff workload', 'Load & subjects', 'analysis'],
        ['ask', 'search', 'Ask', 'By voice', '@askOpen'],
      ]],
      ['More', [
        ...(isOwner() ? [['schools', 'grid', 'My schools', 'All links', 'schools']] : []),
        ['cal', 'clock', 'Calendar', 'Add your events', '@calOpen'],
        ['review', 'star', privRev() ? 'Your review' : 'Reviews', isOwner() ? 'Read and reply' : privRev() ? 'Tell Cyrus on WhatsApp' : 'Read or give one', '@review'],
        ['print', 'print', 'Print', 'View or print all', '@printSheet'],
      ]],
    ];
    const lastTile = store.get('lastTile', '');
    const all = groups.flatMap(([, list]) => list), DAILY = ['me', 'teachers', 'classes', 'master', 'rooms', 'board', 'pages'];
    const daily = all.filter(x => DAILY.includes(x[0])).sort((a, b) => (a[0] === 'pages') - (b[0] === 'pages')), rest = all.filter(x => !DAILY.includes(x[0]));
    const tile = ([k, ic, t, sub, href]) => `<button class="tile t-${k}${k === lastTile ? ' lastt' : ''}" data-tile="${k}" ${href.startsWith('@') ? `data-act="${href.slice(1)}"` : href ? `data-go="${href}"` : 'data-act="pickMe"'}><span class="tic">${tico(k, ic)}</span><strong>${esc(t)}</strong><small>${esc(sub)}</small></button>`;
    const hr = NOW().getHours(), greet = hr < 12 ? 'Good morning' : hr < 16 ? 'Good afternoon' : 'Good evening';
    const today = NOW().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    app.innerHTML = `
      <header class="top htop"><div class="brandrow">
        ${homeTop(name)}</div>
      </header>
      <main class="home">
        ${DEMO ? demoBox() : ''}<div id="testbar"></div>
        <div class="hello"><b>${greet}${me ? ', ' + esc(teacherLabel(me)) : ''}</b><span>${esc(today)}</span></div>
        ${nowCard()}
        ${quoteCard()}
        ${ttSwitcher()}
        ${myRows()}
        <div id="banners"></div>
        <nav class="tiles apps" aria-label="Daily tools">${daily.map(tile).join('')}</nav>
        <details class="homemore"${state.moreOpen ? ' open' : ''}><summary style="min-height:48px;display:flex;align-items:center;justify-content:center;font-weight:700;cursor:pointer"><span>🧰 More tools (${rest.length})</span><i aria-hidden="true"></i></summary>
          <nav class="tiles apps" aria-label="More tools">${rest.map(tile).join('')}</nav></details>
        <footer class="foot">${esc(BRAND_LINE)}</footer>
      </main>`;
    renderStatus(); renderBanners(); reviewWatch(); if (isOwner() && navigator.onLine) ownerAlerts();
    if (store.get('remind', false) && !store.get('lesMoved', false)) { store.set('lesMoved', true);  }      // had the older alerts: told once
    const fold = $('.ttfold'); if (fold) fold.addEventListener('toggle', () => { state.ttOpen = fold.open; });
    const more = $('.homemore'); if (more) more.addEventListener('toggle', () => { state.moreOpen = more.open; });
    const on = $('.ttchip.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  // The school's name and term exactly as in FET, e.g. ST. BARBARA KIANDERI SEN. SCHOOL / TERM 1 2027 TIMETABLE
  function instLines() {
    // the school's name, then ONE line for the timetable's name (the first given; repeats like a 2nd/3rd
    // "TERM 1 2027 TIMETABLE" are left out)
    if (B && Array.isArray(B.institution_lines) && B.institution_lines.length > 1) {
      const L = B.institution_lines.map(x => String(x || '').trim()).filter(Boolean);
      const sub = L.slice(1).find(x => x.toUpperCase() !== L[0].toUpperCase());
      return sub ? [L[0], sub] : [L[0]];
    }
    const whole = String((B && B.institution) || state.data?.school?.institution || '').replace(/\bSCH\b\.?/g, 'SCHOOL').toUpperCase();
    if (!whole) return [];
    const m = whole.match(/\s(TERM\b.*|END\b.*|\d{4}\b.*TIMETABLE.*)$/);
    return m ? [whole.slice(0, m.index).trim(), m[1].trim()] : [whole];
  }
  // Home top: the school, the timetable ON THE SCREEN (changes when another one is picked) and how it was made. No logo here — the logo shows when the app opens.
  function homeTop(name) {
    const L = instLines(), school = L[0] || String(name || '').toUpperCase();
    const tn = (state.data && state.data.ttName) || L[1] || '';
    const og = B && B.origin && B.origin.text ? B.origin.text : '';
    return `<div class="logo" aria-hidden="true"></div>
      <div class="titles hmain"><h1>${esc(school)}</h1>
        <div class="hsub"><div class="htxt">${tn ? `<span class="htt">${esc(tn)}</span>` : ''}${og ? `<em class="hog">${esc(og)}</em>` : ''}<p class="sub" id="status" hidden></p></div>
          <div class="hbtns">${ASK_TOP()}${daysPill('dp-h')}<button class="icon-btn hdots" data-act="menu" aria-label="Menu">${icon('more')}</button></div></div></div>`;
  }
  function instBlock(extra = '', owner = null) {
    const L = instLines();
    if (!L.length) return '';
    const og = B && B.origin && B.origin.text ? `<p class="origin o-${esc(B.origin.path || 'A')}">${esc(B.origin.text)}</p>` : '';
    return `<div class="inst ${extra}${owner ? ' has-owner' : ''}"><img class="inst-logo" src="/brand/prepfix-logo-600.png" alt="PREPFIX Timetable Toolkit"><b>${esc(L[0])}</b>${L.slice(1).map(x => `<span>${esc(x)}</span>`).join('')}${owner ? `<div class="owner"><i>${esc(owner.tag)}</i><strong>${esc(owner.name)}</strong></div>` : ''}${og}</div>`;
  }
  // ALL published timetables stay listed on Home (Got it only clears the NEW mark). The one on the screen is unmistakable.
  function ttSwitcher() {
    const list = (state.tts && state.tts.length) ? state.tts : (state.data && state.data.tt ? [{ id: state.data.tt, name: state.data.ttName || 'Timetable', updated: B && B.published, version: state.data.version }] : []);
    if (!list.length) return '';
    const one = list.length === 1;
    const cur = list.find(t => t.id === state.data.tt), fresh = list.filter(t => t.id !== state.data.tt && isNewTT(t)).length;
    const rows = `<div class="ttlist tl2" role="list" aria-label="Timetables published">${list.map((t, k) => { const on = t.id === state.data.tt;
      return `<button class="ttrow ${on ? 'on' : 'off'}" data-tt="${esc(t.id)}" role="listitem" aria-current="${on}"><span class="ttno">${k + 1}.</span><span class="ttn"><b>${esc(t.name || 'Timetable')}</b>${t.updated ? `<small>${esc(String(fmtDate(t.updated)).replace(/^[A-Za-z]{3}, /, '').replace(/ \d{4},/, ','))}</small>` : ''}</span>${isNewTT(t) ? '<em class="ttnew">NEW</em>' : ''}${on ? '<em class="ttshow">ON SCREEN</em>' : ''}${offlBadge(t.id)}</button>`; }).join('')}</div>`;
    if (one) return rows;
    return `<details class="ttfold"${state.ttOpen ? ' open' : ''}><summary style="min-height:48px;cursor:pointer;font-weight:700;padding:12px 4px"><span>📅 Timetables: ${esc((cur && cur.name) || state.data.ttName || 'Timetable')} · Change (${list.length})${fresh ? ` · ${fresh} NEW` : ''}</span><i aria-hidden="true"></i></summary>${rows}</details>`;
  }
  const seenMap = () => store.get('seenTT', {}) || {};
  const isNewTT = t => seenMap()[t.id] !== t.version;
  const markSeen = id => { const t = (state.tts || []).find(x => x.id === id) || { id: state.data.tt, version: state.data.version }; if (t.id === id) store.set('seenTT', { ...seenMap(), [id]: t.version }); };
  // the message after EVERY publish, new or published again: add this timetable's lessons to the app's calendar, for the reminders
  async function lesFor(id) {
    if (id && state.data && id !== state.data.tt) await switchTT(id);
    if (!state.data || (id && id !== state.data.tt)) return;          // (it could not be opened: the message stays)
    if (meTeacher()) markSeen(state.data.tt);                          // (no name chosen yet: the message stays)
    renderBanners(); lesSheet();
  }
  async function switchTT(id) {
    if (state.peek) { if (state.data && state.data.tt === id) { state.peek = null; store.set('tt', id); render(); return; } peekEnd(); }
    if (!id || state.dlId === id) return;
    const here = state.data && state.data.tt === id; if (here && state.offl[id] !== '') return;      // on the screen but not saved: the tap saves it
    if (!here) { state.ttOpen = false; store.set('tt', id); }
    if (state.offl[id] === '') { state.dlId = id; document.querySelectorAll('.ttrow[data-tt]').forEach(b => { const e = b.querySelector('.ttoff'); if (e && b.dataset.tt === id) e.outerHTML = offlBadge(id); }); }
    try {
      for (let i = 0; state.syncing && i < 75; i++) await new Promise(z => setTimeout(z, 200));      // a check is running: the tap waits for it, it is never lost
      if (!here && store.get('tt', '') !== id) return;                // another one was tapped meanwhile
      const cached = await loadCached(id);
      if (!here && cached && cached.bundle && cached.bundle.format === 2 && cached.tt === id) { setData(cached); render(); if (state.offl[id] === 'ok') toast('✓ Saved on this phone · works offline', 1800); }
      await sync('switch');
      if (state.dlId === id) { state.dlId = ''; await refreshOffl(); }
    } finally { if (state.dlId === id) state.dlId = ''; }
    render();
  }
  // ---- PREPFIX app updates: teachers get every improvement without reinstalling
  async function remoteBuild() {
    try { const t = await (await fetch('/config.js?v=' + Date.now(), { cache: 'no-store' })).text(); const m = t.match(/"build"\s*:\s*"([^"]+)"/); return m ? m[1] : ''; } catch { return ''; }
  }
  // Has the website got newer app files than this phone is running? (cheap header check, nothing is downloaded)
  async function shellChanged() {
    try {
      if (!self.caches) return false;
      const tag = r => r ? (r.headers.get('etag') || r.headers.get('last-modified') || '').replace(/^W\//, '') : '';
      for (const f of ['/app.js', '/app.css']) {
        const hit = await caches.match(f); if (!hit) continue;
        const net = await fetch(f + '?u=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
        const a = tag(hit), b = tag(net);
        if (net.ok && a && b && a !== b) return true;
      }
    } catch { }
    return false;
  }
  async function updateReady() {
    const rb = await remoteBuild();
    if (rb && CFG.build && rb !== CFG.build && rb !== state.sameBuild) return true;
    return shellChanged();
  }
  // SAFE UPDATE: the new app files are downloaded FIRST. Only when every one has arrived are the saved copies
  // replaced. No internet, or a file fails? Nothing is touched — the app stays exactly as it was and works offline.
  // Returns 'new' (the app is really different), 'same' (only the website's labels changed: nothing to restart for) or '' (could not).
  // look: only find out. stay: put the new files in place, but do not restart (they start the next time the app is opened).
  async function applyAppUpdate(look, stay, base = '') {
    if (!navigator.onLine) return '';                       // all quietly in the background: no pop-up, no message
    const fail = () => '';                                     // stays exactly as it was; tries again later
    try {
      const files = ['/app.js', '/app.css', '/config.js', '/qrcode.js'];
      const get = async u => {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
        try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'u=' + Date.now(), { cache: 'reload', signal: ctl.signal }); if (!r.ok) throw 0; return r; }
        finally { clearTimeout(t); }
      };
      const got = await Promise.all(files.map(f => get(base + f)));
      const page = await get(location.pathname + location.search);
      const words = r => r.clone().text(), sum = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return t.length + '.' + h; };
      const had = self.caches ? await Promise.all(files.slice(0, 2).map(f => caches.match(f))) : [], now2 = await Promise.all(got.slice(0, 2).map(words));
      const old2 = had.length && had.every(Boolean) ? await Promise.all(had.map(words)) : null, sig = sum(now2.join('\n'));
      const same = !!old2 && old2.every((t, k) => t === now2[k]), left = store.get('appLeft', null);
      if (!same && !base && left && left.sig === sig && Date.now() - left.at < 36e5) return '';       // the website still hands out the older copy for some minutes: not an update
      if (look && !same) return 'new';
      if (!same && old2 && !base) store.set('appLeft', { sig: sum(old2.join('\n')), at: Date.now() });
      if (self.caches) {                                    // swap the saved copies in one go
        const keys = await caches.keys(); const name = keys.find(k => k.startsWith('ireri-shell')) || 'ireri-shell-v45';
        const c = await caches.open(name);
        await Promise.all(files.map((f, k) => c.put(f, got[k].clone())));
        await c.put('/__page', page.clone()); await c.put(location.pathname, page);
      }
      try { localStorage.setItem('pf:up', JSON.stringify({ b: Date.now().toString(36), at: Date.now() })); } catch { }      // (see the top of this file)
      if (navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update().catch(() => { });
          const w = reg.waiting || reg.installing;
          if (w) {
            const swap = new Promise(res => { navigator.serviceWorker.addEventListener('controllerchange', res, { once: true }); setTimeout(res, 2500); });
            if (w.state === 'installed') w.postMessage('SKIP_WAITING');
            else w.addEventListener('statechange', () => { if (w.state === 'installed') w.postMessage('SKIP_WAITING'); });
            await swap;
          }
        }
      }
      { const m = (await words(got[2]).catch(() => '')).match(/"build"\s*:\s*"([^"]+)"/); state.sameBuild = m ? m[1] : state.sameBuild; }
      if (same) return 'same';
      if (stay) { state.appWaits = true; return 'new'; }
      try { sessionStorage.setItem('prepfix:updated', CFG.build || '1'); } catch { }
    } catch { return fail(); }
    try { history.replaceState({ d: 0 }, '', location.pathname + location.search); } catch { }
    location.reload();
    return 'new';
  }
  async function checkUpdates() {
    if (!state.online) { toast('No internet — try again when you are online'); return; }
    toast('Checking for updates…', 1500);
    if (testSch) { const t = await testCheck(); if (state.testNew) { testNewSheet(); return; } if (t) { toast('✓ You have the newest TEST update'); return; } }
    if (state.appWaits || (await updateReady() && await applyAppUpdate(true) === 'new')) {
      openSheet(`<div class="grab"></div><h3>⬆ PREPFIX has been improved</h3><p>A newer version of the app is ready with the latest improvements. Nothing changes until you tap <b>Update now</b>.</p>
        <button class="btn wide" data-act="appUpdate">Update now</button><button class="btn ghost wide" data-act="closeSheet">Later</button>`);
      return;
    }
    await sync('manual');
    if (state.online) toast('✓ You have the newest PREPFIX and the latest timetables');
  }
  // The app UPDATES ITSELF, quietly. It restarts only when the app files are REALLY different, and never while someone is using it:
  // just opened and not yet touched → at once; otherwise the new files wait until the app is opened again, or is come back to after a minute.
  // ---- TEST SCHOOL: what is new comes here first. It TELLS (nothing changes by itself); after Update it lists what to check.
  // The app of TEST SCHOOL takes the TEST files in its own place, so it is the same icon and the same sign-in. No other school looks there.
  const testHost = /--test\./.test(location.hostname), testSch = /^test/i.test(CODE || '') && !testHost && !CFG.preview;
  // the TEST window shows the app twice (phone and computer): when one has taken the update, the other one opens again with it
  if (testHost) addEventListener('storage', e => { if (e.key === 'pf:up' && e.newValue) setTimeout(() => location.reload(), 300); });
  async function testCheck() {
    if ((!testSch && !(testHost && CFG.test)) || !state.online) return false;
    try {
      const n = await (await fetch('/test/whatsnew.json?u=' + Date.now(), { cache: 'no-store' })).json(); if (!n || !n.fp) { state.testErr = true; return false; } state.testInfo = n;
      if (CFG.test && n.fp === CFG.fp) store.set('testNotes', n);
      if (testHost) {                                                    // the TEST address: opened to see what is new, so it takes it at once
        if (n.fp === CFG.fp) { state.testNew = null; renderBanners(); testSheetOnce(); return true; }
        if (store.get('testTook') !== n.id && !upTouched) { store.set('testTook', n.id); toast('🧪 Getting the newest TEST version…', 6000); if (await applyAppUpdate(false, false, '/test') === 'new') return true; store.set('testTook', ''); }
        state.testNew = n; renderBanners(); if (!$('.sheet-bg')) testNewSheet(); return true;
      }
      const live = ((await (await fetch('/config.js?v=' + Date.now(), { cache: 'no-store' })).text()).match(/"fp"\s*:\s*"([^"]+)"/) || [])[1] || '';
      if (CFG.test && live && live === CFG.fp) {                    // it has been sent to everyone: this phone is an ordinary one again
        if (await applyAppUpdate(false, true) === 'same') { store.set('testNotes', null); CFG.test = false; const t = $('#teststrip'); if (t) t.remove(); }
        state.testNew = null; renderBanners(); return false;
      }
      state.testNew = n.fp !== CFG.fp && n.fp !== live ? n : null;
      renderBanners();
      if (state.testNew && store.get('testAsked') !== n.id && !$('.sheet-bg') && !$('.alarm-bg')) { store.set('testAsked', n.id); testNewSheet(); }
      else testSheetOnce();
      return CFG.test || !!state.testNew;                                // (the ordinary update waits while something is being tested)
    } catch { state.testErr = true; return !!CFG.test; }
  }
  const testList = n => (n.items || []).map(x => `<li><b>${esc(x.t)}</b>${(x.p || []).length ? `<span>${x.p.map(esc).join(' ')}</span>` : ''}</li>`).join('');
  function testNewSheet() {
    const n = state.testNew; if (!n) return;
    openSheet(`<div class="grab"></div><h3>🧪 New update to test</h3><p class="muted small">Only TEST SCHOOL has it. Teachers and schools keep what they have.</p>
      ${(n.items || []).length ? `<p><b>What is new</b></p><ol class="tnew">${testList(n)}</ol>` : ''}
      <button class="btn wide" data-act="testUpdate">Update now</button><button class="btn ghost wide" data-act="closeSheet">Later</button>`);
  }
  async function testUpdate() {
    const b = $('[data-act="testUpdate"]'); if (b) { b.disabled = true; b.textContent = 'Updating…'; }
    const had = store.get('testNotes', null); store.set('testNotes', state.testNew);
    const got = await applyAppUpdate(false, false, '/test');
    if (got === 'same') location.reload(); else if (got !== 'new') { store.set('testNotes', had); if (b) { b.disabled = false; b.textContent = 'Update now'; } toast('It could not be downloaded. Check the internet and try again.', 3500); }
  }
  const testN = () => { const n = CFG.test ? store.get('testNotes', null) : null; return n && (n.items || []).length ? n : null; };
  const testOk = n => { const d = store.get('testDone', {}) || {}; return d.id === n.id ? d.ok || [] : []; };
  function testSheetOnce() { const n = testN(); if (n && store.get('testShown') !== n.id && !$('.sheet-bg')) { store.set('testShown', n.id); testSheet(); } }
  function testSheet() {
    const n = testN(); if (!n) return; const ok = testOk(n), all = ok.length >= n.items.length;
    const h = `<div class="grab"></div><h3>🧪 Updated. What to check</h3><p class="muted small">Try each one, then come back and tick it. Teachers do not have these yet.</p>
      <div class="tchk">${n.items.map((x, i) => `<button type="button" class="${ok.includes(i) ? 'on' : ''}" data-act="testTick" data-i="${i}" aria-pressed="${ok.includes(i)}"><i aria-hidden="true">${ok.includes(i) ? '✓' : ''}</i><span><b>${esc(x.t)}</b>${(x.p || []).map(p => `<small>${esc(p)}</small>`).join('')}</span></button>`).join('')}</div>
      <p class="hint-box">${all ? '<b>✓ All checked.</b> On the computer press <b>4 All is OK</b>, then <b>5</b>.' : 'Something wrong? Leave it without a tick and do not press 4 on the computer.'}</p>
      <button class="btn wide" data-act="closeSheet">${ok.length ? 'Close' : 'Start checking'}</button>${testSch ? '<button class="btn ghost wide" data-act="testBack">Go back to the app teachers have</button>' : ''}`;
    const s = $('.sheet.tsheet'); if (s) { const y = s.scrollTop; s.innerHTML = h; s.scrollTop = y; } else { openSheet(h); const q = $('.sheet'); if (q) q.classList.add('tsheet'); }
  }
  function testTick(i) { const n = testN(); if (!n) return; const ok = testOk(n); store.set('testDone', { id: n.id, ok: ok.includes(i) ? ok.filter(x => x !== i) : [...ok, i] }); testSheet(); renderBanners(); }
  async function testBack() {
    toast('Going back…', 2000); store.set('testNotes', null);
    const got = await applyAppUpdate(false, false); if (got === 'same') location.reload(); else if (!got) toast('It could not be downloaded. Check the internet and try again.', 3500);
  }
  // always there in TEST SCHOOL: when the newest was sent, whether this phone has it, and a button to look now
  function testRow() {
    if (!(testSch || (testHost && CFG.test))) return '';
    const n = state.testInfo, at = n && n.at ? fmtDate(n.at) : '';
    return `<div class="banner tip testrow"><div><span><strong>TEST SCHOOL</strong><br>${!n ? 'Looks for updates by itself. You can also look now.' : state.testNew ? `A newer one was sent ${esc(at)}. This phone does not have it yet.` : `✓ This phone has the newest. Sent ${esc(at)}.`}</span></div><button class="btn small" data-act="testLook">🔄 Check for updates</button></div>`;
  }
  async function testLook() {
    if (!navigator.onLine) { toast('No internet. Try again when you are online.', 3000); return; }
    const b = $('[data-act="testLook"]'); if (b) { b.disabled = true; b.textContent = 'Checking…'; }
    state.testErr = false; await testCheck();
    if (b) { b.disabled = false; b.textContent = '🔄 Check for updates'; }
    if (state.testErr) { toast('The website did not answer. Try again in a minute.', 3500); return; }
    if (state.testNew) { if (!$('[data-act="testUpdate"]')) testNewSheet(); return; }
    const n = state.testInfo;
    openSheet(`<div class="grab"></div><h3>✓ This phone has the newest</h3><p>Sent ${esc(n && n.at ? fmtDate(n.at) : '')}.</p>
      <p class="muted small">Just pressed 1 on the computer? Wait until it says “It is on TEST”, then check again.</p>
      ${testN() ? '<button class="btn wide" data-act="testSheet">What to check</button>' : ''}<button class="btn ghost wide" data-act="testAgain">Download it again</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  async function testAgain() {                               // just in case: the same files once more, then it opens again
    toast('Downloading again…', 4000);
    const got = await applyAppUpdate(false, false, CFG.test ? '/test' : ''); if (got === 'same') location.reload(); else if (!got) toast('It could not be downloaded. Check the internet and try again.', 3500);
  }
  function testBanner() {
    if (state.testNew) return `<div class="banner new"><div><strong>🧪 New update to test</strong><span>${(state.testNew.items || []).length || 'Some'} new. Teachers do not have it yet.</span></div><button class="btn small" data-act="testNew">See it</button></div>`;
    const n = testN(); if (!n) return ''; const k = testOk(n).length;
    return `<div class="banner new"><div><strong>🧪 Testing: ${k} of ${n.items.length} checked</strong><span>${k >= n.items.length ? 'All checked. Press 4 on the computer.' : 'Teachers do not have this yet.'}</span></div><button class="btn small" data-act="testSheet">What to check</button></div>`;
  }
  let upBusy = false, upTouched = false, upHid = 0; const upOpened = Date.now();
  ['pointerdown', 'keydown'].forEach(n => addEventListener(n, () => { upTouched = true; }, { once: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { upHid = Date.now(); return; }
    if (state.appWaits && upHid && Date.now() - upHid > ($('.sheet-bg') || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) ? 10 : 1) * 60000) location.reload();      // (something half done on the screen is not lost)
  });
  async function autoCheckApp(force) {
    if (upBusy || !state.online || CFG.preview || state.appWaits) return;
    if (await testCheck()) return;
    const last = +(store.get('appChk') || 0); if (!force && Date.now() - last < 4 * 60000) return;
    upBusy = true; store.set('appChk', Date.now());
    try {
      state.appNew = await updateReady();
      if (!state.appNew) return;
      const busy = GP || $('.sheet-bg') || $('.alarm-bg') || document.body.classList.contains('rail-open') || SAYING || (window.speechSynthesis && speechSynthesis.speaking)
        || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) || document.visibilityState !== 'visible';
      const lastAuto = +(store.get('appAuto') || 0), looped = Date.now() - lastAuto < 10 * 60000;   // never restart over and over
      const stay = busy || looped || (!CFG.test && (upTouched || Date.now() - upOpened > 30000));
      if (await applyAppUpdate(false, stay) === 'new' && !stay) store.set('appAuto', Date.now());
    } finally { upBusy = false; }
  }
  function renderBanners() {
    const box = $('#banners'); if (!box || !state.data) return;
    { const t = $('#testbar'); if (t) t.innerHTML = testBanner() + testRow(); }
    const out = [];
    if (state.rvFresh) out.push(`<div class="banner new"><div><strong>⭐ ${state.rvFresh} new review${state.rvFresh === 1 ? '' : 's'}</strong><span>Read and reply.</span></div><button class="btn small" data-act="review">Open</button></div>`);
    if (state.rvReply) out.push('<div class="banner new"><div><strong>⭐ Cyrus Ireri replied to your review</strong></div><button class="btn small" data-act="review">Read</button></div>');
    if (false && state.appNew) out.push(`<div class="banner new"><div><strong>⬆ PREPFIX has been improved</strong><span>Tap Update to get the newest version — your timetables stay as they are.</span></div><div class="banner-actions"><button class="btn small" data-act="appUpdate">Update</button></div></div>`);
    const fresh = (state.tts && state.tts.length ? state.tts : [{ id: state.data.tt, version: state.data.version, name: state.data.ttName, updated: B.published, note: state.data.school?.note }]).filter(isNewTT);
    if (fresh.length) {
      const again = t => seenMap()[t.id] != null, here = t => { const c = state.data.tt === t.id ? lesOn() : lesOf(t.id); return !!c && !!c.phone && state.data.tt === t.id && !icsStale(); };
      const todo = fresh.filter(t => !here(t)).length;      // folded: one line, and whoever wishes opens it
      out.push(`<details class="banner new pubnew"${state.pubOpen ? ' open' : ''}><summary><span><strong>🆕 ${fresh.length > 1 ? `${fresh.length} timetables published` : again(fresh[0]) ? 'Timetable published again' : 'New timetable published'}</strong>${todo ? '<small>⏰ Add for reminders</small>' : ''}</span><i aria-hidden="true"></i></summary><div>
        ${fresh.map(t => `<div class="ttn1"><span><b>${esc(t.name || 'Timetable')}</b> · ${esc(fmtDate(t.updated))}${t.note ? ' — ' + esc(t.note) : ''}${here(t) ? '<br>✓ Your reminders are right for it.' : ''}</span>${here(t) ? '' : `<button class="btn small" data-act="lesFor" data-id="${esc(t.id)}">⏰ ${lesOf(t.id) ? 'Update reminders' : 'Add for reminders'}</button>`}</div>`).join('')}</div>
        <button class="txt-btn" data-act="seen">${fresh.every(here) ? 'Got it' : 'Not now'}</button></details>`);
    }
    if (pushPossible() && !newsReady() && 'Notification' in window && Notification.permission !== 'denied' && !(isIOS() && !isStandalone())
      && Date.now() - +(store.get('ttNewsLater', 0) || 0) > 7 * 864e5)
      out.push(`<div class="banner tip"><div><span><strong>🔔 Get told when a new timetable is published</strong> — an alert on this phone, even when the app is closed.</span></div><div class="banner-actions"><button class="btn small" data-act="newsToggle">Turn on</button><button class="txt-btn" data-act="newsLater">Later</button></div></div>`);
    if (!isStandalone() && !store.get('hideInstallTip')) {
      if (state.installEvt) out.push(`<div class="banner tip"><div>${icon('install')}<span><strong>Install this app</strong> for one-tap access, even offline.</span></div><div class="banner-actions"><button class="btn small" data-act="install">Install</button><button class="txt-btn" data-act="getapp">Other devices</button><button class="txt-btn" data-act="hideInstall">Later</button></div></div>`);
      else out.push(`<div class="banner tip"><div>${icon('install')}<span><strong>Get the app</strong> on your Android, iPhone or computer — one tap, works offline.</span></div><div class="banner-actions"><button class="btn small" data-act="getapp">Get the app</button><button class="txt-btn" data-act="hideInstall">Later</button></div></div>`);
    }
    box.innerHTML = out.join('');
    const pf = $('.pubnew', box); if (pf) pf.addEventListener('toggle', () => { state.pubOpen = pf.open; });
  }

  // ------------------------------------------------------------------ LISTS with filters
  const KIND = {
    teachers: { title: 'Teachers', ph: 'Search by number or name…' },
    classes: { title: 'Classes', ph: 'Search a class…', one: 'Class' },
    rooms: { title: 'Labs & Fields', ph: 'Search a lab or field…' },
  };
  function listItems(kind) {
    const q = (state.query[kind] || '').trim().toLowerCase();
    let list = B[kind] || [];
    if (kind === 'classes' && state.grade !== 'all') list = list.filter(c => gradeOf(c.name) === state.grade);
    if (q) list = list.filter(x => (kind === 'teachers' ? `${x.code} ${x.name}` : x.name).toLowerCase().includes(q));
    return list;
  }
  function gradeChips() {
    return IDX.grades.length > 1 ? `<div class="chips" id="chips">${['all', ...IDX.grades].map(g => `<button class="chip ${state.grade === g ? 'on' : ''}" data-grade="${esc(g)}">${g === 'all' ? 'All' : esc(gradeName(g))}</button>`).join('')}</div>` : '';
  }
  // TEACHERS page: everyone affected by cover, in one place - no need to open each teacher
  function teachersCover() {
    const by = {};
    covAll().filter(covHere).forEach(x => (x.e || []).forEach(e => {
      const t = IDX.tByCode[x.k]; if (!t || e.del) return;
      const c = cellAt(t, e.d, e.j), cls = e.c || (c && c.c) || '', sj = e.s || (c && c.s) || '';
      const what = x.kind === 'swap' ? 'Swap: now takes this lesson' : x.kind === 'away'
        ? (e.sh ? 'Shared lesson' : e.nc ? '<b style="color:#B3261E">NOT COVERED</b>' : 'Covered by <b>' + esc(byTxt(e.by)) + '</b>')
        : 'Covers for <b>' + esc(byTxt(e.f)) + '</b>';
      const last = IDX.P[e.j + (e.span || 1) - 1];
      const when = dayLabel(e.d) + ' · ' + IDX.P[e.j].label + ((e.span || 1) > 1 && last ? '–' + last.label : '');
      const dates = (x.f && x.f > isoDay(new Date()) ? 'from ' + niceDate(x.f) + ' ' : '') + untilTxt(x.u);
      const g = by[t.id] || (by[t.id] = { t, rows: new Map() });
      g.rows.set([e.d, e.j, x.kind, what, dates].join('|'), { d: e.d, j: e.j, html: `<li style="margin:4px 0"><b>${esc(when)}</b> ${esc([classesText(cls), sj].filter(Boolean).join(' '))}<br>${what} <small>· ${esc(dates)}</small></li>` });
    }));
    const all = Object.values(by).sort((a, b) => natural(a.t.code, b.t.code));
    if (!all.length) return '';
    return `<details open style="margin:8px 0;border:3px solid #12284C;border-radius:14px;padding:8px 10px;background:#FFF4CC;color:#12284C">
      <summary style="min-height:40px;cursor:pointer;font-weight:800">Cover: ${all.length} teacher${all.length > 1 ? 's' : ''} affected</summary>
      ${all.map(g => `<div style="background:#fff;border:2px solid #12284C;border-radius:10px;padding:8px;margin-top:8px"><button data-go="view/${esc(g.t.id)}" style="background:none;border:0;padding:0;font-weight:800;font-size:16px;color:#12284C;cursor:pointer">${esc(g.t.code)} · ${esc(teacherLabel(g.t))} ›</button>
        <ul style="margin:4px 0 0;padding-left:18px">${[...g.rows.values()].sort((a, b) => a.d - b.d || a.j - b.j).map(r => r.html).join('')}</ul></div>`).join('')}
    </details>`;
  }
  function renderList(kind, pick) {
    const k = KIND[kind] || KIND.teachers;
    app.innerHTML = `${topBar(pick ? 'Choose your timetable' : k.title, `${(B[kind] || []).length} timetables`)}
      <main class="page">
        ${pick ? '<p class="hint-box">Tap <b>your name</b>. It becomes your timetable and shows the lesson going on now and the rest of your day.</p>' : ''}
        <div class="searchbox">${icon('search')}<input id="q" type="search" autocomplete="off" placeholder="${esc(k.ph)}" value="${esc(state.query[kind] || '')}"></div>
        ${kind === 'classes' ? gradeChips() : ''}
        ${kind === 'teachers' && !pick ? teachersCover() : ''}
        <ul class="list" id="list"></ul>
      </main>`;
    const last = store.get('last:' + kind, '');
    const sug = kind === 'teachers' && meCode() == null ? mySuggest() : [];
    const draw = () => {
      const me = String(meCode());
      let rows = listItems(kind);
      if (kind === 'teachers') {                       // ★ My timetable always comes first
        const mine = rows.find(x => String(x.code) === me);
        if (mine) rows = [mine, ...rows.filter(x => x !== mine)];
      }
      const tiles = kind === 'classes' && state.grade !== 'all';
      $('#list').classList.toggle('ctiles', tiles);
      if (tiles) { $('#list').innerHTML = rows.map(x => `<li class="${x.id === last ? 'lastseen' : ''}"><button class="ctile" data-go="view/${esc(x.id)}"><b>${esc(x.name)}</b></button></li>`).join('') || `<li class="empty">Nothing matches.</li>`; return; }
      const sugH = sug.length && !(state.query[kind] || '') ? `<li class="sugli"><p class="sughd">★ You chose these in your other timetables — is this you?</p>${sug.map(x => `<button class="row sugme" data-go="view/${esc(x.t.id)}" data-pickme="${esc(x.t.code)}">
          <span class="av av-teachers">${esc(String(x.t.code).slice(0, 4))}</span><span class="nm">${esc(teacherLabel(x.t))}<small>No. ${esc(x.t.code)} here · ${esc(x.why)}</small></span><span class="me-tag">Tap: this is me</span></button>`).join('')}</li>` : '';
      $('#list').innerHTML = sugH + (rows.length ? rows.map(x => `
        <li class="${kind === 'teachers' && String(x.code) === me ? 'mine' : ''}${x.id === last ? ' lastseen' : ''}"><button class="row" data-go="view/${esc(x.id)}"${pick ? ` data-pickme="${esc(x.code)}"` : ''}>
          <span class="av av-${kind}">${kind === 'teachers' ? esc(String(x.code).slice(0, 4)) : kind === 'rooms' ? icon('lab') : esc(classAv(x.name))}</span>
          <span class="nm">${esc(kind === 'teachers' ? teacherLabel(x) : x.name)}${kind === 'teachers' ? `<small>${x.name ? 'No. ' + esc(x.code) + ' · ' : ''}${plural(x.load || 0, 'lesson')} a week</small>` : ''}</span>
          ${x.id === last ? '<span class="last-tag">Opened last</span>' : ''}${kind === 'teachers' && String(x.code) === me ? '<span class="me-tag">★ Me</span>' : ''}
          ${icon('chev', 'chev')}</button></li>`).join('') : `<li class="empty">Nothing matches.</li>`);
    };
    draw();
    const ls = $('#list li.lastseen'); if (ls) requestAnimationFrame(() => { try { ls.scrollIntoView({ block: 'center' }); } catch { } });
    $('#q').addEventListener('input', e => { state.query[kind] = e.target.value; draw(); });
    $$('#chips .chip').forEach(b => b.addEventListener('click', () => { state.grade = b.dataset.grade; $$('#chips .chip').forEach(x => x.classList.toggle('on', x === b)); draw(); }));
  }

  // ------------------------------------------------------------------ CURRENT LESSON — focus it once when a timetable opens
  // Scrolls to the lesson in progress (or the next one) a single time per opening; after that the person scrolls freely.
  function focusCurrent(key, layout) {
    if (state.focusKey === key) return;                 // already focused for this opening: never snap back
    state.focusKey = key;
    if (!state.data || !IDX || !IDX.P) return;
    const n = nowSlot();
    const looking = layout === 'day' ? n.d === state.vday : true;
    setTimeout(() => {
      if (state.focusKey !== key) return;
      let msg = '';
      if (n.status === 'noday') msg = 'No lessons today — showing the timetable from the start';
      else if (n.status === 'after') msg = 'Lessons are over for today';
      else if (n.status === 'before') msg = 'School has not started — showing the first lesson';
      else if (n.status === 'between') msg = 'No lesson in progress — showing the next lesson';
      msg = '';                                         // no message when a timetable opens or the next one is shown
      if (!looking) return;
      let el = null;
      if (layout === 'day') el = document.querySelector('.dayview li.now') || document.querySelector('.dayview li.next');
      else el = document.querySelector('#wk td.now') || document.querySelector('#wk th.nowcol');
      const gw = layout === 'day' ? null : document.getElementById('gridwrap');
      if (el && gw) {                                    // week / master: slide ONLY the table, never the page, and keep every direction free afterwards
        try {
          const wr = gw.getBoundingClientRect(), er = el.getBoundingClientRect();
          const rh = gw.querySelector('tbody th'), hh = gw.querySelector('thead th');
          const sx = rh ? rh.getBoundingClientRect().width : 0, sy = hh ? hh.getBoundingClientRect().height : 0;
          gw.scrollLeft += (er.left + er.width / 2) - (wr.left + sx + (wr.width - sx) / 2);
          gw.scrollTop += (er.top + er.height / 2) - (wr.top + sy + (wr.height - sy) / 2);
        } catch (e) { }
      } else if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: layout === 'day' ? 'center' : 'nearest', inline: 'center', behavior: 'auto' }); } catch (e) { el.scrollIntoView(); } }
      if (msg) toast(msg, 2600);
    }, 120);
  }

  // ------------------------------------------------------------------ VIEWER — one timetable at a time
  function siblings(item) {
    const list = ['classes', 'teachers', 'rooms'].includes(item.kind) ? listItems(item.kind) : B[item.kind];
    return list.some(x => x.id === item.id) ? list : B[item.kind];
  }
  const isDesk = () => matchMedia('(pointer: fine)').matches && innerWidth >= 1000;
  const fillOn = () => state.full || isDesk();
  const effectiveLayout = () => state.layout === 'auto' ? (isDesk() ? 'week' : 'day') : state.layout;
  function renderViewer(id) {
    const item0 = IDX.byId[id], kind = item0.kind;
    const covE = kind === 'teachers' ? covEntries(item0.code) : [], item = covE.length ? withCover(item0, covE) : item0;   // cover lessons kept on this phone, until their date
    const sib = siblings(item), idx = sib.findIndex(x => x.id === id);
    const isMe = kind === 'teachers' && String(meCode()) === String(item.code);
    const title = kind === 'teachers' ? teacherLabel(item) : item.name;
    const sub = `${KIND[kind]?.title || 'Master'} · ${idx + 1} of ${sib.length}${kind === 'teachers' && item.name ? ' · No. ' + esc(item.code) : ''}`;
    const titleHTML = kind === 'teachers' ? `<span class="tcode">${esc(item.code)}</span>${esc(title)}` : '';
    if (state.vday == null) state.vday = defaultDay();
    const layout = effectiveLayout();
    document.title = saveName({ id }, false).base;
    const tcls = kind === 'teachers' ? analyse(item).classes : [];
    store.set('last:' + kind, id);                                      // the list outlines it next time
    app.innerHTML = `
      <div class="vbar vtopbar">
        <button class="icon-btn fv-only fv-nav" data-act="prev" ${idx <= 0 ? 'disabled' : ''} aria-label="Previous">${icon('prev')}</button>
        <span class="fv-only fv-title">${kind === 'teachers' ? `<i class="sc">${esc(item.code)}</i>` : ''}<b>${esc(kind === 'teachers' ? teacherLabel(item) : item.name)}</b><small>${idx + 1}/${sib.length}</small></span>
        <button class="icon-btn fv-only fv-nav" data-act="next" ${idx >= sib.length - 1 ? 'disabled' : ''} aria-label="Next">${icon('next')}</button>
        <div class="seg"><button class="${layout === 'day' ? 'on' : ''}" data-layout="day">Day</button><button class="${layout === 'week' ? 'on' : ''}" data-layout="week">Week</button></div>
        <div class="vtrio"><button class="btn small rot" data-act="rotate" aria-label="Rotate">${icon('rotate')} <span>${state.full ? 'Exit full screen' : 'Rotate'}</span></button><button class="btn small ghost" data-act="save" aria-label="Save">${icon('save')} <span class="lbl">Save</span></button>${bwBtn()}</div>
        <i class="vbreak"></i>${kind === 'teachers' ? `<button class="btn small ghost myprof" data-go="analysis/${esc(item.id)}">${icon('chart')} <span class="lbl">My Profile</span></button>` : ''}${zoomCtl('ztool')}${ASK_TOP()}
      </div>
      <div class="vhead2">${ttNow()}
        <div class="vname${isMe ? ' mine' : ''}">
          <button class="vnv fvn" data-act="prev" ${idx <= 0 ? 'disabled' : ''} aria-label="Previous">${icon('prev')}</button>
          <button class="vnm" ${isMe ? 'data-act="myDay"' : 'data-act="noop"'}><h2>${kind === 'teachers' ? `<span class="tcode">${esc(item.code)}</span>` : ''}<span class="vnt">${esc(title)}</span></h2><p>${sub}${isMe ? ' · <b>tap for your day</b>' : ''}</p></button>
          <button class="vnv fvn" data-act="next" ${idx >= sib.length - 1 ? 'disabled' : ''} aria-label="Next">${icon('next')}</button>
          ${kind === 'teachers' ? daysPill('dp-v') : ''}${kind === 'teachers' ? `<button class="vnv star ${isMe ? 'on' : ''}${!isMe && !store.get('starTouched') ? ' pulse' : ''}" data-act="me" aria-label="My timetable">${icon(isMe ? 'star' : 'starO')}</button>` : ''}
        </div>
        ${layout === 'day' ? dayTabs(state.vday) : ''}
      </div>
      ${kind === 'teachers' && covFor(item0.code).some(x => covStarted(x) && (x.e || []).length) ? `<div class="covbanner${covViewOn() ? '' : ' off'}">${covViewOn() ? '📅 <b>With cover</b> · ' + esc(untilTxt(covUntilAll())) : 'Normal timetable (a cover timetable is on this phone)'}<button class="btn small ghost" data-act="${covViewOn() ? 'covNormal' : 'covUse'}">${covViewOn() ? 'See the normal one' : 'See with cover'}</button></div>` : ''}
      ${false && covE.length ? `<div class="covbanner">★ Cover / swap lessons shown in gold · ${esc(untilTxt(covFor(item0.code).filter(x => x.on !== false).map(x => x.u).sort().pop()))}<button class="btn small ghost" data-covall="${esc(item0.code)}|0">It is over · normal timetable</button></div>`
        : false && kind === 'teachers' && covFor(item0.code).length ? `<div class="covbanner off">Normal timetable (cover / swap not in use)<button class="btn small ghost" data-covall="${esc(item0.code)}|1">Use cover / swap</button></div>` : ''}
      <main class="tt" id="tt">${layout === 'day' ? dayView(item) : weekGrid(item)}${tcls.length ? lessonSummary(item) : ''}${notesHTML(item)}<div class="instfoot">${instBlock('small slimv', ownerLine(kind, item))}</div></main>
      <div class="vtools">
        <button class="icon-btn" data-act="prev" ${idx <= 0 ? 'disabled' : ''} aria-label="Previous">${icon('prev')}</button>
        <span class="vcur">${kind === 'teachers' ? `<i class="sc">${esc(item.code)}</i>` : ''}<b>${esc(kind === 'teachers' ? teacherLabel(item) : item.name)}</b><small>${idx + 1} of ${sib.length}</small></span>
        <button class="icon-btn" data-act="next" ${idx >= sib.length - 1 ? 'disabled' : ''} aria-label="Next">${icon('next')}</button>
      </div>${zoomCtl('zfloat')}`;
    if (layout === 'week') { fitGrid(); requestAnimationFrame(() => fitGrid()); }
    if (state.vfocus) {                                  // opened from Find cover / Where is: show that exact day and lesson
      const f = state.vfocus; state.vfocus = null; state.focusKey = 'view:' + id + ':' + layout + ':' + state.vday + ':' + (state.full ? 'f' : 'n');
      setTimeout(() => { let el = null; for (let k = f.j; k >= 0 && !el; k--) el = document.querySelector(`[data-dj="${f.d}|${k}"]`); if (!el) return; el.classList.add('vfocus');
        try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch { } }, 140);
    } else focusCurrent('view:' + id + ':' + layout + ':' + state.vday + ':' + (state.full ? 'f' : 'n'), layout);
    if (state.myDay && isMe) { state.myDay = false; setTimeout(() => openMyDay(item), 250); }
  }
  // MY DAY: the lesson going on now, then the rest of today, with what to do
  function openMyDay(item) {
    const n = nowSlot(), d = n.d, LS = IDX.lessons;
    if (d < 0) { openSheet(`<div class="grab"></div><h3>★ ${esc(teacherLabel(item))}</h3><p class="hint-box">No lessons today. Your timetable opens from <b>My timetable</b> on Home.</p>${myTips()}<button class="btn wide" data-act="closeSheet">Open my timetable</button>`); return; }
    const row = j => { const c = cellAt(item, d, j), L = cellLines('teachers', c);
      return `<li class="${L ? 'has' : ''}"${hlStyle(c, 'teachers')}><div class="pt${ptw(IDX.P[j]) ? ' ptw' : ''}"><b>${esc(IDX.P[j].label)}</b>${ptw(IDX.P[j]) ? ptw(IDX.P[j]).map(x => `<em>${x.w ? `<small>${esc(x.w)}</small>` : ''}${esc(x.t)}</em>`).join('') : `<em>${esc(IDX.P[j].time)}</em>`}</div><div class="pc">${L ? `<strong>${esc(L[0])}</strong>${L[1] ? `<small class="sj">${esc(L[1])}</small>` : ''}` : isOff(cellAt(item, d, j)) ? `<span class="muted">${offTxt(cellAt(item, d, j))}</span>` : '<span class="freec">Free</span>'}</div></li>`; };
    const cur = n.status === 'lesson' ? n.j : -1;
    const after = LS.filter(j => n.status === 'after' ? false : n.status === 'before' ? true : j > (n.j < 0 ? -1 : n.j) && !isCont(item, d, j));
    const curHTML = cur >= 0 ? `<h4 class="cvh">● Now</h4><ul class="dayview myday now1">${row(cur)}</ul>`
      : `<p class="hint-box">${n.status === 'after' ? 'Lessons are over for today.' : n.status === 'before' ? 'School has not started yet.' : n.status === 'break' ? `Now: <b>${esc(IDX.P[n.j].label)}</b> (${esc(IDX.P[n.j].time)})` : 'No lesson is going on right now.'}</p>`;
    openSheet(`<div class="grab"></div><h3>★ ${esc(teacherLabel(item))} · ${esc(dayLabel(d))}</h3>
      ${curHTML}
      ${after.length ? `<h4 class="cvh">Still to come today · ${after.filter(j => isLesson(cellAt(item, d, j))).length} lesson${after.filter(j => isLesson(cellAt(item, d, j))).length === 1 ? '' : 's'}</h4><ul class="dayview myday">${after.map(row).join('')}</ul>` : ''}
      ${myTips()}
      <button class="btn wide" data-act="closeSheet">Open my timetable</button>`);
  }
  const myTips = () => `<div class="mytips"><b>How to use it</b><ol>
      <li>This is now <b>your</b> timetable: tap <b>My timetable</b> on Home to come straight here.</li>
      <li>Tap your name at the top any time to see this again.</li>
      <li>Tap a lesson to see who can cover it or swap with you.</li>
      <li>Tap <b>Lesson reminder</b> on Home: your lessons go into your phone’s own calendar, which rings before each one, with no internet.</li>
      <li>Press <b>Rotate</b> to see the whole week on the full screen.</li></ol></div>`;
  // ROTATE = full-screen landscape, whatever the phone's auto-rotate setting. The whole week fits on the screen.
  function applyForce() {
    if (!state.full) return;
    const portrait = innerHeight > innerWidth;
    state.force = portrait; document.body.classList.toggle('force-land', portrait);
  }
  function releaseRotate() {
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch { }
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { }); } catch { }
    state.full = false; state.force = false; document.body.classList.remove('force-land', 'fullv');
  }
  async function toggleRotate() {
    if (state.full) { releaseRotate(); render(); return; }
    state.full = true; document.body.classList.add('fullv');          // same arrangement — only the viewing angle changes
    // no browser full-screen request (it shows the browser's own "to exit full screen..." notice): the app turns the
    // page on its side itself and fills the whole screen, whatever the phone's auto-rotate setting
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => { }); } catch { }
    applyForce(); render();
    setTimeout(() => { applyForce(); fitGrid(); }, 350);
  }
  const sibName = x => x.kind === 'teachers' ? `<i class="sc">${esc(x.code)}</i><span>${esc(teacherLabel(x))}</span>` : `<span>${esc(x.name)}</span>`;
  const nameOf = x => x.kind === 'teachers' ? tLabel(x) : x.name;
  // SESSIONS THAT DO NOT REPEAT (dated sessions, WEEK 1…7, DAY 1…): one held is ticked ✓ and steps aside. Dated ones
  // tick themselves once their date has passed; any can be ticked by hand ("✓ Taught"). "Show done" brings them back.
  const nonRep = () => !!(B && (B.layout === 'weeks' || IDX.D.some(d => d.date) || (IDX.D.length && IDX.D.every(d => d.wd == null || d.wd < 0))));
  const doneKey = () => 'done:' + ((state.data && state.data.tt) || '');
  const doneHand = () => new Set((store.get(doneKey(), []) || []).map(Number));
  function dayPast(i) {
    const d = IDX.D[i]; if (!d || !d.date) return false;
    const tIso = isoToday();
    if (B && B.layout === 'weeks') return i !== thisWeekIndex() && Date.parse(d.date + 'T00:00:00') + 7 * 864e5 <= Date.parse(tIso + 'T12:00:00');
    return d.date < tIso;
  }
  const dayDone = i => nonRep() && (doneHand().has(i) || dayPast(i));
  function markDone(i, on) {
    const h = doneHand(); on ? h.add(i) : h.delete(i);
    store.set(doneKey(), [...h].sort((a, b) => a - b));
  }
  // which timetable is on the screen (Normal, Saturday Sessions, Remedials…) — always shown, Day and Week view
  function ttNow() {
    const n = String((state.data && state.data.ttName) || '').trim(); if (!n) return '';
    const many = state.tts && state.tts.length > 1;
    return `<div class="ttnow"><span>📅 Viewing</span><b>${esc(n)}${covViewOn() ? ' · WITH COVER' : ''}</b>${many ? '<button class="btn small ghost" data-go="home">Change</button>' : ''}</div>`;
  }
  function dayTabs(sel, attr = 'day') {
    const today = todayIndex(), wk = thisWeekIndex(), nr = nonRep(), show = !!state.showDone;
    const nDone = nr ? IDX.D.filter((_, i) => dayDone(i)).length : 0;
    const tabs = IDX.D.map((d, i) => { const done = nr && dayDone(i);
      if (done && !show && i !== sel) return '';           // taught: out of the way (tap "✓ n done" to see them)
      return `<button class="dc${i % 5} ${i === sel ? 'on' : ''} ${done ? 'dpast' : ''}" data-${attr}="${i}" ${done ? 'title="Taught / held"' : ''}>${done ? '<s class="dtick">✓</s>' : ''}${esc(dayShort(d.label))}${i === today || i === wk ? '<i></i>' : ''}</button>`; }).join('');
    const tog = nDone ? `<button class="dtog" data-act="showDone">${show ? 'Hide done' : `✓ ${nDone} done`}</button>` : '';
    return `<div class="daytabs${nr ? ' nrep' : ''}">${tabs}${tog}</div>`;
  }
  function dayView(item) {
    const d = state.vday, n = nowSlot();
    const rows = IDX.P.map((p, j) => {
      if (isCont(item, d, j)) return '';                // the 2nd half of a double is part of the box above
      let span = 1; while ((item.grid[d] || [])[j + span] === '^') span++;
      const inS = k => k >= j && k < j + span;
      const isNow = n.d === d && inS(n.j) && (n.status === 'lesson' || n.status === 'break');
      const isNext = n.d === d && inS(n.j) && (n.status === 'before' || n.status === 'between');
      if (span > 1) { const q = IDX.P[j + span - 1], t0 = String(p.time || '').split(/\s*[-–]\s*/)[0], t1 = String(q.time || '').split(/\s*[-–]\s*/).pop();
        p = { ...p, label: `${p.label}–${q.label}`, time: t0 && t1 ? `${t0}-${t1}` : p.time }; }
      const tag = isNow ? '<span class="curtag">● CURRENT</span>' : isNext ? '<span class="nexttag">NEXT</span>' : '';
      if (p.brk) return `<li class="brk${isNow ? ' now' : ''}" data-dj="${d}|${j}"><span>${esc(p.label)}${tag}</span><em>${ptw(p) ? ptw(p).map(x => (x.w ? esc(x.w) + ' ' : '') + esc(x.t)).join(' · ') : esc(p.time)}</em></li>`;
      const cls = (isNow ? 'now' : isNext ? 'next' : '') + (p.pm ? ' pm' : '') + (span > 1 ? ' dbl2' : '');
      const c = cellAt(item, d, j), L = cellLines(item.kind, c, item.name);
      return `<li data-dj="${d}|${j}" class="${cls}${L ? ' has tap' : ''}${L && c.mv ? ' mvd' : ''}${L && c.bad ? ' badc' : ''}${L ? clCls(c) : ''}${L && c.cov ? ' covc' : ''}${L && c.by ? ' byc' : ''}"${L && (c.bad || c.clt) ? ` title="${esc(c.bad || c.clt)}"` : ''}${L && !c.cov ? ` data-cv="${esc(item.id)}|${d}|${j}"` : ''}${hlStyle(c, item.kind, item.name)}><div class="pt${span === 1 && ptw(p) ? ' ptw' : ''}"><b>${esc(p.label)}</b>${span === 1 && ptw(p) ? ptw(p).map(x => `<em>${x.w ? `<small>${esc(x.w)}</small>` : ''}${esc(x.t)}</em>`).join('') : `<em>${esc(p.time)}</em>`}</div>
        <div class="pc">${tag}${L ? byTag(c) : ''}${L && c.cov ? `<span class="covtag">${c.sw ? 'SWAPPED' : 'COVER' + (c.cf ? ' · for ' + esc(forTxt(c.cf)) : '')}</span>` : ''}${span > 1 && !hasDbl(L) ? '<span class="dbltag">DOUBLE LESSON</span>' : ''}${L ? clTag(c) : ''}${L && c.bad ? `<span class="badtag">${esc(String(c.bad).split(' · ')[0])}</span>` : ''}${L && c.mv ? '<span class="mvtag">MOVED</span>' : ''}${L ? `<strong>${item.kind === 'teachers' ? nbc(L[0]) : wb(L[0])}</strong>${L[1] ? `<small class="${item.kind === 'teachers' ? 'sj' : 'rm'}">${item.kind === 'teachers' ? wb(L[1]) : nbc(L[1])}</small>` : ''}${L[2] ? `<span class="tn${allThree(c) ? ' tk' : ''}">${esc(L[2])}</span>` : ''}` : isOff(c) ? `<span class="muted">${offTxt(c)}</span>` : '<span class="freec">Free</span>'}</div></li>`;
    }).join('');
    const tick = nonRep() ? (dayDone(d) ? `<div class="donebar on"><span>✓ ${esc(dayShort(IDX.D[d].label))} — taught</span>${doneHand().has(d) ? `<button class="btn small ghost" data-act="undoDone">↺ Not yet taught</button>` : ''}</div>`
      : `<div class="donebar"><button class="btn small" data-act="markDone">✓ Taught — hide ${esc(dayShort(IDX.D[d].label))}</button><span class="muted small">it steps aside so only what is still to come shows</span></div>`) : '';
    return `${tick}<ul class="dayview dv-${item.kind}" style="zoom:${zmGet('Day')}">${rows}</ul><p class="swipe-hint"><b>Tap a lesson</b> to see ${item.kind === 'classes' ? 'the teacher\'s name and who can cover' : 'who can be there'} · use ‹ › for the next ${item.kind === 'teachers' ? 'teacher' : item.kind === 'classes' ? 'class' : 'timetable'} · press <b>Rotate</b> for the whole week</p>`;
  }
  function headCells(d, n) {
    return IDX.P.map((p, j) => `<th class="${p.brk ? 'b' : p.pm ? 'pmh' : 'amh'}${n.d === d && n.j === j ? ' nowcol' : ''}">${n.d === d && n.j === j && !p.brk ? '<span class="curtag sm">CURRENT</span>' : ''}${p.brk ? brkHead(p) : `<b>${esc(p.label)}</b>${ptw(p) ? ptw(p).map(x => `<small class="twl">${x.w ? `<i>${esc(x.w)}</i>` : ''}<span class="tm">${esc(x.t)}</span></small>`).join('') : `<small class="tm">${esc(p.time)}</small>`}`}</th>`).join('');
  }
  // Breaks: name written downwards, one letter per line, sized to fit the column height
  function stackText(label, nrows, rowH) {
    const words = String(label || 'BREAK').toUpperCase().split(/\s+/).filter(Boolean);
    const units = words.reduce((t, w) => t + w.length, 0) + (words.length - 1) * 0.6;
    const px = Math.max(7, Math.min(13, Math.floor((nrows * rowH - 8) / (units * 1.12))));
    return `<div class="stk" style="font-size:${px}px">${words.map(w => [...w].map(ch => `<i>${esc(ch)}</i>`).join('')).join('<i class="sp"></i>')}</div>`;
  }
  const brkTimes = p => { const t = String(p.time || '').split('-'); return t.length === 2 ? `<span class="bt"><b class="tm">${esc(t[0])}-${esc(t[1])}</b></span>` : ''; };
  // Every time the school wrote for this column, with who it is for (e.g. UPPER SENIOR 8:00-8:40 · CAMBRIDGE 8:00-9:00)
  const ptw = p => (p && p.tw && (p.tw.length > 1 || (p.tw[0] && p.tw[0].w))) ? p.tw : null;
  function brkHead(p) {
    const tw = ptw(p);
    if (tw) return tw.map(x => { const t = String(x.t).split('-'); return `<span class="bt btw">${x.w ? `<em>${esc(x.w)}</em>` : ''}<b class="tm">${esc(x.t)}</b></span>`; }).join('');
    return brkTimes(p) || `<span class="bt"><b>—</b></span>`;
  }
  const wb = t => esc(t).replace(/\//g, '/<wbr>');          // a long name may break only after a "/", never inside a word
  const nbc = t => String(t || '').split(' · ').map(part => part.split(/,\s*/).map(x => esc(x).replace(/ /g, '&nbsp;')).join(', ')).join(' · ');   // "11 K" stays together
  function rowCells(item, kind, d, n, ri = 0, nrows = 1, rowH = 46) {
    let tds = '';
    for (let j = 0; j < IDX.P.length; j++) {
      if (IDX.P[j].brk) {
        if (ri === 0) { const bn = n.status === 'break' && n.j === j && n.d >= 0;   // break time NOW: the whole break column is ringed
          tds += `<td class="b bl${bn ? ' now brknow' : ''}" rowspan="${nrows}">${bn ? '<span class="curtag sm">● NOW</span>' : ''}${stackText(IDX.P[j].label, nrows, rowH)}</td>`; }
        continue; }
      if (isCont(item, d, j)) continue;
      let span = 1; while ((item.grid[d] || [])[j + span] === '^') span++;
      tds += lessonTd(item, kind, d, j, span, n, 'colspan');
    }
    return tds;
  }
  // one lesson box of the week grid (sa: 'colspan' when the days run down, 'rowspan' when the days run across)
  function lessonTd(item, kind, d, j, span, n, sa) {
    const c = cellAt(item, d, j), L = cellLines(kind, c, item.name);
    const nowc = n.d === d && n.j >= j && n.j < j + span ? ' now' : '';
    return `<td data-dj="${d}|${j}"${span > 1 ? ` ${sa}="${span}"` : ''}${L && !c.cov ? ` data-cv="${esc(item.id)}|${d}|${j}"` : ''}${hlStyle(c, kind, item.name)} class="${L ? 'l' : isOff(c) ? 'x' : 'f'}${L && c.cov ? ' covc' : ''}${L && c.by ? ' byc' : ''}${IDX.P[j].pm ? ' pmc' : ''}${nowc}${L && c.mv ? ' mvd' : ''}${L && c.bad ? ' badc' : ''}${L ? clCls(c) : ''}"${L && (c.bad || c.clt) ? ` title="${esc(c.bad || c.clt)}"` : ''}>${nowc && n.status === 'lesson' ? '<span class="curtag sm">● CURRENT</span>' : ''}${L ? byTag(c) : ''}${L && c.cov ? `<span class="covtag">${c.sw ? 'SWAPPED' : 'COVER'}</span>` : ''}${L ? clTag(c) : ''}${L && c.bad ? `<span class="badtag">${esc(String(c.bad).split(' · ')[0])}</span>` : ''}${L && c.mv ? '<span class="mvtag">MOVED</span>' : ''}${L ? `<b>${kind === 'teachers' ? nbc(L[0]) : wb(L[0])}</b>${span > 1 && !hasDbl(L) ? '<span class="dbltag">DBL</span>' : ''}${L[1] ? `<small class="${kind === 'teachers' ? 'sj' : 'rm'}${zc(L[1])}">${kind === 'teachers' ? wb(L[1]) : nbc(L[1])}</small>` : ''}${L[2] ? `<small class="tn${zc(L[2])}${allThree(c) ? ' tk' : ''}">${wb(L[2])}</small>` : ''}` : ''}</td>`;
  }
  // WHICH WAY ROUND: the longer list runs ACROSS. Normal timetables: days (MON-FRI) down, lessons L1-L10 across.
  // Many days (dated sessions, SAT 1…SAT 8) or weeks (WEEK 1…7) with fewer sessions: days/weeks across, sessions down.
  const daysAcross = () => IDX.D.length > IDX.P.filter(p => !p.brk).length;
  function weekGridT(item) {
    const n = nowSlot(), kind = item.kind, D = IDX.D.length, P = IDX.P;
    const head = IDX.D.map((dd, d) => `<th class="dh dc${d % 5}${n.d === d ? ' today nowcol' : ''}"><b>${wb(dayShort(dd.label))}</b>${n.d === d ? '<small>today</small>' : ''}</th>`).join('');
    let body = '';
    for (let j = 0; j < P.length; j++) {
      const p = P[j];
      const ph = `<th class="${p.brk ? 'b' : p.pm ? 'pmh' : 'amh'} ph">${p.brk ? `<b>${esc(p.label)}</b>${brkHead(p)}` : `<b>${esc(p.label)}</b>${ptw(p) ? ptw(p).map(x => `<small class="twl">${x.w ? `<i>${esc(x.w)}</i>` : ''}<span class="tm">${esc(x.t)}</span></small>`).join('') : `<small class="tm">${esc(p.time)}</small>`}`}</th>`;
      if (p.brk) { const bn = n.status === 'break' && n.j === j && n.d >= 0;
        body += `<tr class="brow">${ph}<td class="b bl brkrow${bn ? ' now brknow' : ''}" colspan="${D}">${bn ? '<span class="curtag sm">● NOW</span>' : ''}<b>${esc(String(p.label || 'BREAK').toUpperCase())}</b></td></tr>`; continue; }
      let tds = '';
      for (let d = 0; d < D; d++) {
        if (isCont(item, d, j)) continue;
        let span = 1; while ((item.grid[d] || [])[j + span] === '^' && P[j + span] && !P[j + span].brk) span++;
        tds += lessonTd(item, kind, d, j, span, n, 'rowspan');
      }
      body += `<tr class="${n.d >= 0 && n.j === j ? 'nowrow' : ''}">${ph}${tds}</tr>`;
    }
    return `<div class="gridwrap" id="gridwrap"><table class="wk wkT" id="wk"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function weekGrid(item) {
    if (daysAcross()) return weekGridT(item);
    const n = nowSlot();
    const body = IDX.D.map((dd, d) => `<tr class="dc${d % 5} ${n.d === d ? 'today' : ''}"><th>${esc(dayShort(dd.label))}${n.d === d ? '<small>today</small>' : ''}</th>${rowCells(item, item.kind, d, n, d, IDX.D.length, 46)}</tr>`).join('');
    return `<div class="gridwrap" id="gridwrap"><table class="wk" id="wk"><thead><tr><th></th>${headCells(-9, { d: -1 })}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  // ZOOM: pinch with two fingers, or use the + / - / Fit buttons. Week and Master tables zoom the whole table (slide to look
  // around); the Day list zooms its text. The size is remembered on this phone.
  const zmGet = k => { const v = state['zm' + k]; return v == null ? (state['zm' + k] = Number(store.get('zm' + k, 1)) || 1) : v; };
  const zKind = () => (route().name === 'master' || effectiveLayout() === 'week') ? 'Week' : 'Day';
  function zoomCtl(extra = '') { return `<div class="zoomctl ${extra}" role="group" aria-label="Zoom"><button data-act="zoomOut" aria-label="Zoom out">−</button><button class="fit" data-act="zoomFit" aria-label="Fit to screen">Fit</button><button data-act="zoomIn" aria-label="Zoom in">+</button></div>`; }
  function setZoom(v, noSave) {
    const k = zKind(), lim = k === 'Week' ? [fillOn() ? 1 : 0.5, 3.5] : [0.85, 2.2];
    v = Math.round(Math.max(lim[0], Math.min(lim[1], v)) * 100) / 100;
    state['zm' + k] = v; if (!noSave) store.set('zm' + k, v);
    if (k === 'Day') { const u = $('.dayview'); if (u) u.style.zoom = v; return; }
    const wrap = $('#gridwrap'); if (!wrap) return;
    const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / (wrap.scrollWidth || 1), cy = (wrap.scrollTop + wrap.clientHeight / 2) / (wrap.scrollHeight || 1);
    fitGrid();
    wrap.scrollLeft = cx * wrap.scrollWidth - wrap.clientWidth / 2; wrap.scrollTop = cy * wrap.scrollHeight - wrap.clientHeight / 2;
  }
  function applyUserZoom() {
    // Large / Extra large text: the week stays big (slide it sideways) instead of being shrunk to the screen's width
    const fsx = fillOn() ? 1 : ({ l: 1.2, xl: 1.42 })[A11Y.get('fs', 'n')] || 1;
    const wrap = $('#gridwrap'), tb = $('#wk'); const m = zmGet('Week') * fsx; if (!wrap || !tb || Math.abs(m - 1) < 0.01) return;
    const W = wrap.clientWidth - 2, z0 = parseFloat(tb.style.zoom) || 1, z = z0 * m;
    $$('tbody tr', tb).forEach(r => { r.style.height = ''; });
    tb.style.zoom = z; tb.style.width = ''; tb.style.minWidth = (W / z) + 'px'; wrap.classList.add('scroll2');
  }
  // Lesson boxes with free room: make the writing bigger so it fills the box (never taller than the row, never wider than the column)
  function growCellText() {                              // gives back the smallest size used (1 = nothing was made smaller)
    let least = 1; const tb = $('#wk'); if (!tb || tb.classList.contains('master')) return least;
    const tds = $$('td.l', tb);
    tds.forEach(td => $$('b,small', td).forEach(e => { if (e.dataset.gz) { e.style.zoom = ''; delete e.dataset.gz; } }));
    tds.forEach(td => {
      const r = td.parentElement, h0 = r.offsetHeight, els = $$('b,small', td); if (!els.length) return;
      const base = els.map(e => parseFloat(getComputedStyle(e).zoom) || 1);
      // the word fits inside its own box too, and the letters themselves (as drawn on the screen) stay inside the lesson's box
      const inside = () => { const q = td.getBoundingClientRect(), g = document.createRange(); return els.every(e => { g.selectNodeContents(e); const w = g.getBoundingClientRect(); return !w.width || (w.left >= q.left + 1 && w.right <= q.right - 1); }); };
      const fitsW = () => td.scrollWidth <= td.clientWidth + 1 && els.every(e => e.scrollWidth <= e.clientWidth + 1) && inside();
      let best = 1;
      // the writing may grow a little, but never beyond the size of the day names
      const dth = $('tbody>tr>th', tb), dayPx = dth ? parseFloat(getComputedStyle(dth).fontSize) || 15 : 15;
      const maxK = Math.min(1.3, ...els.map((e, i) => dayPx * 0.92 / ((parseFloat(getComputedStyle(e).fontSize) || 12) * base[i])));
      for (const k of [1.3, 1.2, 1.12, 1.06].filter(k => k <= maxK)) {
        els.forEach((e, i) => { e.style.zoom = base[i] * k; });
        if (r.offsetHeight <= h0 + 0.5 && td.scrollHeight <= td.clientHeight + 1 && fitsW()) { best = k; break; }
      }
      if (best === 1) {
        for (const k of [0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.45]) {
          if (fitsW()) break;
          els.forEach((e, i) => { e.style.zoom = base[i] * k; }); best = k;
        }
        least = Math.min(least, best);
      }
      els.forEach((e, i) => { if (best !== 1) { e.style.zoom = base[i] * best; e.dataset.gz = '1'; } else e.style.zoom = ''; });
    });
    return least;
  }
  function fitGrid() {
    // re-fitting must never throw the person back to the start: remember where they were sliding and put them back there
    const wrap = $('#gridwrap'); let sl = 0, st = 0, sw = 1, sh = 1;
    if (wrap) { sl = wrap.scrollLeft; st = wrap.scrollTop; sw = wrap.scrollWidth || 1; sh = wrap.scrollHeight || 1; }
    fitGridBase(); applyUserZoom(); let least = growCellText();
    // a tall screen made the table so big that long class names no longer fit across: a smaller table gives every column more room
    for (let k = 0, tb = $('#wk'); k < 4 && tb && fillOn() && least < 0.9; k++) { const z = parseFloat(tb.style.zoom) || 1; if (z <= 1) break; fitGridBase(Math.max(1, z * 0.87)); applyUserZoom(); least = growCellText(); }
    if (wrap && (sl || st)) { wrap.scrollLeft = sl * (wrap.scrollWidth || 1) / sw; wrap.scrollTop = st * (wrap.scrollHeight || 1) / sh; }
  }
  function fitGridBase(top = 1.5) {
    const wrap = $('#gridwrap'), tb = $('#wk'); if (!wrap || !tb) return;
    tb.style.minWidth = ''; wrap.classList.remove('scroll2');
    tb.style.zoom = 1; tb.style.width = '';
    if (fillOn()) {                                     // whole week on one screen: fill the width, fit the height
      const W = wrap.clientWidth - 2, H = wrap.clientHeight - 18, rows = $$('tbody tr', tb);   // a little room so nothing is cut off
      rows.forEach(r => { r.style.height = ''; });
      const at = z => { tb.style.zoom = z; tb.style.width = (W / z) + 'px'; return tb.offsetHeight * z; };
      let lo = 0.2, hi = top;                            // largest size at which the whole week still fits
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (at(mid) <= H) lo = mid; else hi = mid; }
      const MIN = state.full ? 0.6 : 0.85;                                  // never too small to read: below this, scroll instead
      const scrollMode = () => { rows.forEach(r => { r.style.height = ''; }); tb.style.zoom = MIN; tb.style.width = ''; tb.style.minWidth = (W / MIN) + 'px'; wrap.classList.add('scroll2');
        const hh = tb.offsetHeight * MIN; if (rows.length && hh < H - 4) { const ex = (H - hh) / MIN / rows.length; rows.forEach(r => { r.style.height = (r.offsetHeight + ex) + 'px'; }); } };
      if (lo < MIN) { scrollMode(); return; }
      wrap.classList.remove('scroll2'); tb.style.minWidth = '';
      const z = lo, h = at(z);
      if (h < H - 4 && rows.length) {                   // spread the rows to use the whole height
        const extra = (H - h) / z / rows.length;
        rows.forEach(r => { r.style.height = (r.offsetHeight + extra) + 'px'; });
      }
      // Safety check on what is really on screen: if any day or period is still cut off, switch to scrolling (both directions)
      if (wrap.scrollHeight > wrap.clientHeight + 2 || wrap.scrollWidth > wrap.clientWidth + 2) scrollMode();
      return;
    }
    const z = Math.min(1, (wrap.clientWidth - 2) / tb.scrollWidth);
    if (z < 1) tb.style.zoom = Math.max(isLandscape() ? 0.55 : 0.62, z);
    if (document.body.classList.contains('frame')) {         // phone: spread the days over the whole height (no empty space below)
      const zz = parseFloat(tb.style.zoom) || 1, rows = $$('tbody tr', tb), H = wrap.clientHeight - 14, h = tb.offsetHeight * zz;
      if (rows.length && h < H - 4) { const extra = (H - h) / zz / rows.length; rows.forEach(r => { r.style.height = (r.offsetHeight + extra) + 'px'; }); }
    }
  }

  // ------------------------------------------------------------------ MASTER — day by day
  const masterDay = () => store.get('mView', 'table') === 'day';
  const gridRoute = () => route().name === 'view' || (route().name === 'master' && !masterDay());
  function renderMaster() {
    if (state.day == null) state.day = defaultDay();
    const d = state.day, n = nowSlot();
    const list = B.master.filter(m => state.grade === 'all' || gradeOf(m.name) === state.grade);
    const body = list.map((m, i) => `<tr class="${i > 0 && gradeOf(list[i - 1].name) !== gradeOf(m.name) ? 'gstart' : ''}"><th>${esc(m.name)}</th>${rowCells(m, 'master', d, n, i, list.length, 34)}</tr>`).join('');
    document.title = saveName({ master: true, d, grade: state.grade }, false).base;
    const mseg = `<div class="seg mseg"><button class="${masterDay() ? 'on' : ''}" data-mview="day">Day</button><button class="${masterDay() ? '' : 'on'}" data-mview="table">Week</button></div>`;
    if (masterDay()) {                                  // DAY VIEW: the day from top to bottom, lesson by lesson, every class in boxes
      const clsOf = nm => B.classes.find(x => x.name === nm);
      const secs = IDX.P.map((p, j) => {
        if (p.brk) return `<div class="mdbrk">${esc(p.label || 'Break')} <small>${esc(p.time || '')}</small></div>`;
        const isNow = n.d === d && n.j === j && n.status === 'lesson';
        const cards = list.map(m => {
          const row = m.grid[d] || []; let k = j; while (k > 0 && row[k] === '^') k--;
          const c = row[k], cl = clsOf(m.name);
          if (!isLesson(c)) return `<div class="mdc off"><b>${esc(m.name)}</b><span>${isOff(c) ? offTxt(c) : 'No lesson'}</span></div>`;
          let e = k; while (row[e + 1] === '^') e++;
          const dbl = e > k ? `<i>DBL${j > k ? ' 2nd' : ''}</i>` : '';
          return `<button class="mdc"${cl ? ` data-go="view/${esc(cl.id)}" data-vfocus="${d}|${k}"` : ''}${hlStyle(c, 'classes', m.name)}><b>${esc(m.name)}${dbl}</b><span>${esc(c.s || 'Lesson')}</span>${c.t ? `<small>${esc(teachersText(c.t))}</small>` : ''}${c.r ? `<small>${esc(c.r)}</small>` : ''}</button>`;
        }).join('');
        return `<section class="mdsec${isNow ? ' now' : ''}" id="md${j}"><h4><b>${esc(p.label)}</b><small>${esc(p.time || '')}</small>${isNow ? '<span class="curtag sm">● CURRENT</span>' : ''}</h4><div class="mdgrid">${cards}</div></section>`;
      }).join('');
      app.innerHTML = `<div class="mdhead">${topBar('Whole school timetable', esc(dayLabel(d)) + ' · all classes', `<button class="icon-btn" data-act="save" aria-label="Save">${icon('save')}</button>`)}
        <div class="mbar">${ttNow()}${dayTabs(d)}${mseg}${gradeChips()}</div></div>
        <main class="page wide mdpage">${secs}<p class="swipe-hint"><b>Tap a class</b> to open its timetable · <b>Week</b> shows the table</p></main>`;
      const hd = $('.mdhead'); if (hd) document.documentElement.style.setProperty('--mdh', hd.offsetHeight + 'px');   // days + Day/Week stay on top
      const goTo = n.d === d && n.status === 'lesson' ? document.getElementById('md' + n.j) : null;
      if (goTo && state.mdFocus !== d + ':' + n.j) { state.mdFocus = d + ':' + n.j; setTimeout(() => goTo.scrollIntoView({ block: 'start' }), 60); }
      return;
    }
    app.innerHTML = `${topBar('Whole school timetable', esc(dayLabel(d)) + ' · all classes', `<button class="btn small rot" data-act="rotate" aria-label="Rotate">${icon('rotate')} <span>${state.full ? 'Exit' : 'Rotate'}</span></button><button class="icon-btn" data-act="save" aria-label="Save">${icon('save')}</button>${bwBtn('icon-btn')}`)}
      <div class="mbar">${ttNow()}${dayTabs(d)}${mseg}${gradeChips()}${zoomCtl()}</div>
      <main class="tt"><div class="gridwrap" id="gridwrap"><table class="wk master dc${d % 5}" id="wk"><thead><tr><th>Class</th>${headCells(d, n)}</tr></thead><tbody>${body}</tbody></table></div>
      <p class="swipe-hint"><b>Tap a lesson</b> to see the teacher · slide the table sideways · press Rotate for the whole day on one screen</p></main>${zoomCtl('zfloat')}`;
    if (fillOn() || Math.abs(zmGet('Week') - 1) > 0.01) { fitGrid(); requestAnimationFrame(() => fitGrid()); }
    focusCurrent('master:' + state.grade + ':' + d + ':' + (state.full ? 'f' : 'n'), 'week');
  }

  // ------------------------------------------------------------------ FREE TEACHERS + FREE AFTERNOON
  function slotPicker(sel) {
    const n = nowSlot(), sd = (state.slot || {}).d;
    const curJ = n.status === 'lesson' && n.d === sd ? n.j : -1;
    return `<div class="chips periods">${IDX.lessons.map(j => `<button class="chip ${sel === j ? 'on' : ''}${curJ === j ? ' cur' : ''}" data-slot="${j}">${curJ === j ? '<em>CURRENT</em>' : ''}${esc(IDX.P[j].label)}<small>${esc(IDX.P[j].time)}</small></button>`).join('')}</div>`;
  }
  function renderFree() {
    if (!state.slot) state.slot = defaultSlot();
    const { d, j } = state.slot;
    const tab = store.get('freeTab', 'now');
    let inner;
    if (tab === 'now') {
      const free = freeAt(d, j).sort((a, b) => lessonsOnDay(a, d) - lessonsOnDay(b, d) || natural(a.code, b.code));
      inner = `${dayTabs(d, 'sday')}${slotPicker(j)}
        <h3 class="sect">${free.length} free · ${esc(dayLabel(d))} · ${esc(pLabel(j))}</h3>
        <ul class="list">${free.map(t => `<li><button class="row" data-go="view/${t.id}"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span>
          <span class="nm">${esc(teacherLabel(t))}<small>${plural(lessonsOnDay(t, d), 'lesson')} on ${esc(dayLabel(d))}</small></span>${icon('chev', 'chev')}</button></li>`).join('') || '<li class="empty">No teacher is free at this lesson.</li>'}</ul>`;
    } else {
      const me = meTeacher();
      const byDay = IDX.D.map((_, dd) => B.teachers.map(t => ({ t, r: afternoonFree(t, dd) })).filter(x => x.r)
        .sort((x, y) => (y.r.full - x.r.full) || (y.r.n - x.r.n) || natural(x.t.code, y.t.code)));
      const none = B.teachers.filter(t => !IDX.D.some((_, dd) => afternoonFree(t, dd)));
      const myFA = me ? IDX.D.map((_, dd) => dd).filter(dd => afternoonFree(me, dd)) : null;
      const nm = t => esc(t.name || 'Tr ' + t.code);
      // one day at a time: tap MON, TUE … and that afternoon's free teachers are all there (no scrolling past other days)
      if (state.pmday == null || state.pmday >= IDX.D.length) state.pmday = defaultDay();
      const pd = state.pmday, ti = todayIndex();
      inner = `${myFA ? `<div class="hint-box">Your free afternoons: <b>${myFA.length ? myFA.map(dayLabel).join(', ') : 'none this week'}</b></div>` : ''}
        <div class="daytabs pmtabs">${IDX.D.map((dd, i) => `<button class="dc${i % 5} ${i === pd ? 'on' : ''}" data-pmday="${i}">${esc(dayShort(dd.label))}${i === ti ? '<i></i>' : ''}<small>${byDay[i].length} free</small></button>`).join('')}</div>
        <h3 class="sect dsect dc${pd % 5}">${esc(IDX.D[pd].label)} afternoon · ${byDay[pd].length} free</h3>
        <div class="namegrid">${byDay[pd].map(x => `<button data-go="view/${x.t.id}" class="${x.r.full ? 'full' : ''} ${me && me.id === x.t.id ? 'me' : ''}"><b>${nm(x.t)}</b><small>${esc(runLabel(x.r))}</small></button>`).join('') || '<span class="muted">Nobody has a free afternoon on this day</span>'}</div>
        ${none.length ? `<h3 class="sect warn">No free afternoon this week · ${none.length}</h3><div class="namegrid">${none.map(t => `<button data-go="view/${t.id}"><b>${nm(t)}</b></button>`).join('')}</div>` : ''}
        <p class="muted small">A free afternoon = no class at all from after lunch to the end of the day (${IDX.lessons.filter(j => IDX.P[j].pm).map(j => esc(IDX.P[j].label)).join(', ')}).</p>`;
    }
    app.innerHTML = `${topBar('Free teachers', 'At any lesson, and free afternoons')}
      <button class="btn wide freeprint" data-act="freePrint">${icon('print')} Print / save: free teachers at every lesson${hasPM() ? ' + free afternoons' : ''}</button>
      <div class="seg wide-seg"><button class="${tab === 'now' ? 'on' : ''}" data-freetab="now">Free at a lesson</button><button class="${tab === 'pm' ? 'on' : ''}" data-freetab="pm">Free afternoon</button></div>
      <main class="page">${inner}</main>`;
  }

  // ------------------------------------------------------------------ FIND COVER
  // By day & time: one grid, days against Lesson 1 … last lesson. Tap a box = that day and lesson.
  // Days run across and lessons down; if there are too many lessons to fit the screen that way, the grid is laid
  // out the other way round (lessons across, days down) and can be slid sideways.
  function renderCoverByTime() {
    if (state.cday == null) state.cday = defaultDay();
    const d = state.cday, n = nowSlot(), LS = IDX.lessons, ND = IDX.D.length;
    let j = state.coverTime != null && LS.includes(state.coverTime) ? state.coverTime : (n.d === d && LS.includes(n.j) ? n.j : LS[0]);
    const free = coverFree(d, j).map(t => ({ t, same: false, knows: false, load: lessonsOnDay(t, d), pmfree: null }))
      .sort((a, b) => a.load - b.load || natural(a.t.code, b.t.code));
    const horiz = LS.length > 8 && LS.length > ND;
    const lh = (k, jj) => `<div class="hd"><b>${esc(IDX.P[jj].label)}</b><small>${esc(IDX.P[jj].time || '')}</small></div>`;
    const dh = (i) => `<div class="hd dh stick ${i === todayIndex() ? 'today' : ''}"><b>${esc(dayShort(IDX.D[i].label))}</b></div>`;
    const cell = (i, jj) => { const c = coverFree(i, jj).length;
      return `<button class="cvcell ${i === d && jj === j ? 'on' : ''} ${n.d === i && n.j === jj ? 'cur' : ''} ${c ? '' : 'zero'}" data-covercell="${i}|${jj}" aria-label="${esc(dayLabel(i))} lesson ${LS.indexOf(jj) + 1}: ${c} free">${c}</button>`; };
    let grid;
    if (!horiz) {
      grid = `<div class="cvgrid" style="grid-template-columns:minmax(58px,auto) repeat(${ND},minmax(0,1fr))"><div></div>${IDX.D.map((_, i) => dh(i)).join('')}
        ${LS.map((jj, k) => lh(k, jj) + IDX.D.map((_, i) => cell(i, jj)).join('')).join('')}</div>`;
    } else {
      grid = `<div class="cvscroll"><div class="cvgrid cvh" style="grid-template-columns:minmax(52px,auto) repeat(${LS.length},minmax(48px,1fr))"><div class="hd corner"></div>${LS.map((jj, k) => lh(k, jj)).join('')}
        ${IDX.D.map((_, i) => dh(i) + LS.map(jj => cell(i, jj)).join('')).join('')}</div></div>`;
    }
    app.innerHTML = `${topBar('Get cover', 'By day and lesson')}
      <div class="seg wide-seg cvmodes"><button data-covermode="teacher">By teacher</button><button class="on" data-covermode="time">By day &amp; time</button><button data-covermode="plan">Absent teachers</button></div>
      <main class="page">
        <h3 class="sect">Tap a day and lesson <small class="muted">· the number is how many teachers are free</small></h3>${grid}
        <h3 class="sect">${free.length} teacher${free.length === 1 ? ' is' : 's are'} free · ${esc(dayLabel(d))} · ${esc(pLabel(j))}</h3>
        <ul class="list cvlist">${coverRows(free, d, j, null, IDX.P[j].label)}</ul>
      </main>`;
  }
  // ---------------- COVER PLAN: one or more teachers are away. Every lesson they have that day, who is free for it,
  // a suggested teacher for each (nobody is given two lessons at the same time), and what cannot be covered.
  function cpPlan(d, absIn, prior = {}) {
    // absIn: [{id, slots:Set of lessons away}] (plain ids = away the whole day)
    const abs = absIn.map(a => typeof a === 'string' ? { id: a, slots: new Set(IDX.lessons) } : a).filter(a => IDX.byId[a.id]);
    const absIds = abs.map(a => a.id), away = {}; abs.forEach(a => { away[a.id] = a.slots; });
    const awayAt = (tid, ks) => !!away[tid] && ks.some(k => away[tid].has(k));
    const absent = { has: tid => !!away[tid] }, items = {}, P = IDX.P;
    const first = {}; abs.forEach(a => { first[a.id] = a.subj || []; });
    // NO COLLISIONS with cover / swaps already saved on this phone for any of the same dates
    const codes = new Set(abs.map(a => String(IDX.byId[a.id].code))), from = cpFrom(), to = cpUntil();
    const kept = covAll().filter(x => covHere(x) && x.on !== false && x.u >= from && (!x.f || x.f <= to));
    const hits = (e, ks) => e.d === d && ks.some(k => k >= e.j && k < e.j + (e.span || 1));
    const taken = (t, ks) => kept.some(x => (x.e || []).some(e => {
      if (e.del || !hits(e, ks)) return false;
      if (x.kind === 'away') return !codes.has(String(x.k)) && (String(x.k) === String(t.code) || String(e.by || '').split(/\s*,\s*/).includes(String(t.code)));
      if (String(x.k) !== String(t.code)) return false;
      const f = String(e.f || '').split(/\s*,\s*/).filter(Boolean);
      return !(x.kind === 'cover' && f.length && f.every(c => codes.has(c)));   // the same absence planned again
    }));
    abs.map(a => IDX.byId[a.id]).forEach(t => IDX.lessons.forEach(j => {
      const c = cellAt(t, d, j); if (!isLesson(c) || isCont(t, d, j) || isXL(c)) return;
      let span = 1; while ((t.grid[d] || [])[j + span] === '^') span++;
      if (!Array.from({ length: span }, (_, k) => j + k).some(k => away[t.id].has(k))) return;     // not away at this lesson
      const key = [d, j, c.s || '', c.c || ''].join('|');
      const it = items[key] || (items[key] = { key, d, j, span, slots: Array.from({ length: span }, (_, k) => j + k), c, abs: [] });
      if (!it.abs.includes(t)) it.abs.push(t);
    }));
    const order = absIds.filter(id => IDX.byId[id]);
    Object.values(items).forEach(it => { it.own = Math.min(...it.abs.map(t => order.indexOf(t.id))); });   // the first of them who is away
    const list = Object.values(items).sort((a, b) => a.own - b.own || a.j - b.j || natural(a.c.c || '', b.c.c || ''));
    list.forEach(it => {
      const subj = baseSubj(it.c.s || ''), cls = tokS(it.c.c);
      it.subj = subj; it.cls = cls;
      it.co = tokS(it.c.t).map(cd => IDX.tByCode[cd]).filter(t => t && !awayAt(t.id, it.slots));   // a teacher of this lesson who is here
      it.shared = tokS(it.c.t).length > 1;                       // taught by several teachers together: no cover, no swap
      const freeAt = ks => B.teachers.filter(t => !awayAt(t.id, ks) && !isAdminCode(t) && ks.every(k => isFree(t, d, k)) && !taken(t, ks)).map(t => coverTag(t, d, cls, subj, it.abs.some(a => first[a.id].includes(subj))));
      const all = freeAt(it.slots);
      it.good = all.filter(x => x.tier <= 2).sort(byTier);            // the class's own teachers first, then the subject's
      it.avoid = [];                                                   // with the class twice today on their own: never given it
      it.other = [];                                                   // nobody outside the class or subject may cover
      it.halves = it.span > 1 && !it.good.length ? it.slots.map(k => { const f = freeAt([k]); return { k, good: f.filter(x => x.tier <= 2).sort(byTier), avoid: [], other: [] }; }) : null;
    });
    // the jobs to fill: a whole lesson, or each lesson of a double that nobody can take whole
    const jobs = [];
    list.forEach(it => { if (it.co.length || it.shared) return;
      if (it.halves) it.halves.forEach(h => jobs.push({ id: it.key + '#' + h.k, it, slots: [h.k], good: h.good, avoid: h.avoid, other: h.other }));
      else jobs.push({ id: it.key, it, slots: it.slots, good: it.good, avoid: it.avoid, other: it.other }); });
    const busy = {}, count = {}, pick = state.cpPick || {};
    const isBusy = (tid, ks) => ks.some(k => busy[k] && busy[k].has(tid));
    const take = (job, x) => { job.got = x; job.slots.forEach(k => (busy[k] || (busy[k] = new Set())).add(x.t.id)); count[x.t.id] = (count[x.t.id] || 0) + 1; };
    jobs.filter(j => pick[j.id]).forEach(job => { const x = job.good.concat(job.avoid, job.other).find(y => y.t.id === pick[job.id]); if (x && !isBusy(x.t.id, job.slots)) { take(job, x); job.manual = true; } });
    // teacher by teacher: the FIRST teacher away gets all their lessons filled first, then the next teacher, and so on
    // ONE cover lesson per teacher, so nobody feels overloaded: first pass gives each teacher at most one.
    const MAXCOV = 2, room = x => (prior[x.t.id] || 0) + (count[x.t.id] || 0) < MAXCOV;   // never more than 2 cover lessons in all
    const order1 = jobs.filter(j => !j.got).sort((a, b) => a.it.own - b.it.own || a.good.length - b.good.length || a.slots[0] - b.slots[0]);
    order1.forEach(job => {
      // with equal suitability, a teacher with no cover yet on the other days chosen comes first (shared out fairly)
      const ok = job.good.filter(x => !isBusy(x.t.id, job.slots) && !count[x.t.id] && room(x))
        .sort((a, b) => ((a.load >= HEAVY) - (b.load >= HEAVY)) || (subjFirst(a) - subjFirst(b)) || (grpOf(a) - grpOf(b)) || ((prior[a.t.id] || 0) - (prior[b.t.id] || 0)) || byTier(a, b));
      if (ok.length) take(job, ok[0]);
    });
    // still nobody? any other free teacher who has no cover lesson yet (fewest lessons first) before anyone gets a 2nd
    order1.filter(j => !j.got).forEach(job => {
      const ok = (job.other || []).filter(x => !isBusy(x.t.id, job.slots) && !count[x.t.id] && x.load < HEAVY && room(x)).sort((a, b) => ((prior[a.t.id] || 0) - (prior[b.t.id] || 0)) || byTier(a, b));
      if (ok.length) take(job, ok[0]);
    });
    // only a lesson that would otherwise have NOBODY goes to a teacher who already has one - the least loaded, marked
    order1.filter(j => !j.got).forEach(job => {
      const ok = job.good.concat(job.other || []).filter(x => !isBusy(x.t.id, job.slots) && x.load < HEAVY && room(x)).sort((a, b) => (((prior[a.t.id] || 0) + (count[a.t.id] || 0)) - ((prior[b.t.id] || 0) + (count[b.t.id] || 0))) || byTier(a, b));
      if (ok.length) { take(job, ok[0]); job.second = true; }
    });
    const who = {}; jobs.forEach(j => { if (j.got) j.slots.forEach(k => { (who[j.got.t.id] || (who[j.got.t.id] = {}))[k] = j; }); });
    const has = {}; jobs.forEach(j => { if (j.got) (has[j.got.t.id] || (has[j.got.t.id] = [])).push(j); });
    // other choices: free, no clash, and not already covering another lesson that day (one each) - best first
    const okList = job => job.good.filter(x => !(has[x.t.id] || []).some(o => o !== job));
    const canTake = job => okList(job).length;
    return { list, jobs, canTake, okList, order, has, busyWith: (tid, k) => who[tid] && who[tid][k], n: { lessons: list.length, need: jobs.length, done: jobs.filter(j => j.got).length } };
  }
  const cpWhen = it => `${IDX.P[it.j].label}${it.span > 1 ? '–' + IDX.P[it.j + it.span - 1].label : ''} · ${bTime(it.j, it.j + it.span - 1)}`;
  // ---------- WHO IS AWAY, WHEN: days (one or many) and, for each teacher, the whole day, morning, afternoon or chosen lessons
  const cpNorm = a => (Array.isArray(a) ? a : []).map(x => typeof x === 'string' ? { id: x, days: null, les: 'all' } : x).filter(x => x && IDX.byId[x.id]);
  const cpAbsGet = () => cpNorm(store.get('cpAbs', []));
  const cpAbsSet = a => { store.set('cpAbs', a); state.cpPick = {}; };
  function cpDaysG() {
    let v = store.get('cpDays', null);
    if (!Array.isArray(v) || !v.length) v = [state.cday != null ? state.cday : defaultDay()];
    let out = [...new Set(v.map(Number))].filter(d => d >= 0 && d < IDX.D.length && cpInRange(d)).sort((a, b) => a - b);
    if (!out.length) out = IDX.D.map((_, d) => d).filter(d => cpDatesOf(d).length).slice(0, 1);
    return out;
  }
  const cpSlots = les => les === 'am' ? IDX.lessons.filter(j => !IDX.P[j].pm) : les === 'pm' ? IDX.lessons.filter(j => IDX.P[j].pm) : Array.isArray(les) && les.length ? les.filter(j => IDX.lessons.includes(j)) : IDX.lessons;
  const cpLesTxt = les => les === 'am' ? 'morning' : les === 'pm' ? 'afternoon' : Array.isArray(les) && les.length ? les.map(j => IDX.P[j] ? IDX.P[j].label : '').filter(Boolean).join(', ') : 'whole day';
  const cpTeachDays = a => (a.days && a.days.length ? a.days : cpDaysG()).filter(d => d < IDX.D.length).sort((x, y) => x - y);
  const cpDaysTxt = ds => ds.map(d => dayShort(IDX.D[d].label)).join(', ');
  // the cover lasts until this date; after it, every teacher's timetable is back to normal
  const isoDay = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  function cpUntilDefault() {
    const lastWd = Math.max(...IDX.D.map(x => x.wd).filter(w => w != null), 5), dt = new Date();
    let wd = dt.getDay(); if (wd === 0 || wd > lastWd) { dt.setDate(dt.getDate() + ((8 - wd) % 7 || 1)); wd = dt.getDay(); }
    dt.setDate(dt.getDate() + Math.max(0, lastWd - wd)); return isoDay(dt);
  }
  // COVER DATES: from … to … (one day, a few days or several weeks). The days to cover are the timetable days that fall
  // between the two dates; each shows its date(s), e.g. "WED 24/12 · 31/12".
  const cpFrom = () => { const v = store.get('cpFrom', ''), t = isoDay(new Date()); return v && v >= t ? v : t; };
  const cpUntil = () => { const v = store.get('cpUntil', ''), f = cpFrom(); const u = v && v >= isoDay(new Date()) ? v : cpUntilDefault(); return u < f ? f : u; };
  const pIso = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d); };
  const shortD = iso => { const x = pIso(iso); return `${x.getDate()}/${x.getMonth() + 1}`; };
  // the dates (ISO) of timetable day d between from and until: a dated day is its own date; a weekday repeats weekly
  function cpDatesOf(d, f = cpFrom(), u = cpUntil()) {
    const dd = IDX.D[d]; if (!dd) return [];
    if (dd.date) return dd.date >= f && dd.date <= u ? [dd.date] : [];
    if (dd.wd == null || dd.wd < 0) return [];
    const out = [], x = pIso(f), end = pIso(u);
    while (x.getDay() !== dd.wd) x.setDate(x.getDate() + 1);
    for (; x <= end && out.length < 60; x.setDate(x.getDate() + 7)) out.push(isoDay(x));
    return out;
  }
  const cpDatesTxt = d => { const a = cpDatesOf(d); return !a.length ? '' : a.length <= 3 ? a.map(shortD).join(' · ') : `${shortD(a[0])} · ${shortD(a[1])} … ${shortD(a[a.length - 1])} (${a.length}×)`; };
  const cpInRange = d => cpDatesOf(d).length > 0 || (IDX.D[d] && !IDX.D[d].date && (IDX.D[d].wd == null || IDX.D[d].wd < 0));   // "WEEK 1"/"DAY 1": no date to check
  const cpRangeTxt = (f = cpFrom(), u = cpUntil()) => f === u ? niceDate(f) : `${niceDate(f)} to ${niceDate(u)}`;
  // a new date range: the days to cover become the timetable days that fall within it
  function cpSetRange(f, u) {
    if (f) store.set('cpFrom', f); if (u) store.set('cpUntil', u);
    if (cpUntil() < cpFrom()) store.set('cpUntil', cpFrom());
    const ds = IDX.D.map((_, d) => d).filter(d => cpDatesOf(d).length);
    if (ds.length) store.set('cpDays', ds);
    const A = cpAbsGet(); A.forEach(a => { if (a.days) a.days = a.days.filter(d => ds.includes(d)); if (a.days && !a.days.length) a.days = null; });
    cpAbsSet(A);
  }
  const niceDate = iso => { try { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); } catch { return iso; } };
  // every chosen day, one plan each; a teacher who already covers on an earlier day comes after others of equal suitability
  function cpBuild() {
    const A = cpAbsGet(), all = new Set(cpDaysG()); A.forEach(a => cpTeachDays(a).forEach(d => all.add(d)));
    const days = [...all].sort((a, b) => a - b), prior = {}, out = [];
    days.forEach(d => {
      const abs = A.filter(a => cpTeachDays(a).includes(d)).map(a => ({ id: a.id, slots: new Set(cpSlots(a.les)), subj: Array.isArray(a.subj) ? a.subj : [] }));
      const R = abs.length ? cpPlan(d, abs, prior) : null;
      if (R) R.jobs.forEach(j => { if (j.got) prior[j.got.t.id] = (prior[j.got.t.id] || 0) + 1; });
      out.push({ d, R });
    });
    return { A, days, out, cnt: prior };
  }
  // the cover lessons each teacher would take: [{d, j, span, s, c, r, f (teachers away)}]
  // one switch for each subject the absent teacher has on the days (and lessons) chosen
  function subjSwitches(a, t) {
    const slots = cpSlots(a.les), on = Array.isArray(a.subj) ? a.subj : [], subs = new Set();
    cpTeachDays(a).forEach(d => slots.forEach(j => { const c = cellAt(t, d, j); if (isLesson(c) && !isXL(c) && c.s) subs.add(baseSubj(c.s)); }));
    if (!subs.size) return '';
    return `<div style="margin-top:12px;text-align:left"><small><b>${esc(t.code)}</b> · same subject first for:</small><div style="display:flex;flex-wrap:wrap;gap:6px">${[...subs].sort(natural).map(x => `<button class="btn small${on.includes(x) ? '' : ' ghost'}" role="switch" aria-checked="${on.includes(x)}" data-act="cpSubj" data-id="${esc(a.id)}" data-s="${esc(x)}">${esc(x)}: <b>${on.includes(x) ? 'ON' : 'OFF'}</b></button>`).join('')}</div></div>`;
  }
  function cpCoverMap(P) {
    const m = {};
    P.out.forEach(({ d, R }) => R && R.jobs.forEach(j => { if (!j.got) return;
      (m[j.got.t.id] || (m[j.got.t.id] = [])).push({ d, j: j.slots[0], span: j.slots.length, s: j.it.c.s || '', c: j.it.c.c || '', r: j.it.c.r || '', f: j.it.abs.map(t => t.code).join(', ') }); }));
    Object.values(m).forEach(a => a.sort((x, y) => x.d - y.d || x.j - y.j));
    return m;
  }
  // a teacher's timetable WITH the cover lessons in it (nothing is changed in the real timetable)
  // "COVERED BY 12 · MR. OTIENO" / "SWAPPED · NOW 7 · MRS. WANJIKU" on the lesson of the teacher who is away / swapped
  const byTxt = codes => String(codes || '').split(/\s*,\s*/).filter(Boolean).map(c => { const t = IDX.tByCode[c]; return t ? `${c} · ${teacherLabel(t)}` : `Tr ${c}`; }).join(', ');
  const byTag = c => c && c.by ? `<span class="bytag">${c.byk === 'swap' ? 'SWAPPED · NOW ' : 'COVERED BY '}${esc(byTxt(c.by))}</span>` : c && c.nc ? '<span class="bytag nc">NOT COVERED</span>' : '';
  const byLine = c => !c ? '' : c.cov ? (c.sw ? 'SWAPPED' : 'COVER' + (c.cf ? ' · for ' + forTxt(c.cf) : '')) : c.by ? (c.byk === 'swap' ? 'SWAPPED · NOW ' : 'COVERED BY ') + byTxt(c.by) : c.nc ? 'NOT COVERED' : c.sh ? 'SHARED LESSON' : '';
  function withCover(item, entries) {
    if (!item || !entries || !entries.length) return item;
    const grid = IDX.D.map((_, d) => (item.grid[d] || []).slice());
    entries.filter(e => e.del).forEach(e => { const row = grid[e.d]; if (!row) return;      // a swap: the lesson that leaves
      if (e.w && isLesson(row[e.j])) { row[e.j] = { ...row[e.j], by: e.w, byk: 'swap' }; return; }   // … shows who has that time now
      for (let k = 0; k < (e.span || 1); k++) row[e.j + k] = ''; });
    entries.filter(e => e.by).forEach(e => { const row = grid[e.d]; if (!row || !isLesson(row[e.j])) return;   // away: who covers it
      row[e.j] = { ...row[e.j], by: e.by, byk: 'cover' }; });
    entries.filter(e => e.nc).forEach(e => { const row = grid[e.d]; if (!row || !isLesson(row[e.j])) return;   // away: nobody covers it
      row[e.j] = { ...row[e.j], nc: 1 }; });
    entries.filter(e => e.sh).forEach(e => { const row = grid[e.d]; if (row && isLesson(row[e.j])) row[e.j] = { ...row[e.j], sh: 1 }; });   // away: shared lesson
    entries.filter(e => !e.del && !e.by && !e.nc && !e.sh).forEach(e => { const row = grid[e.d]; if (!row) return;
      if (isLesson(row[e.j]) || row[e.j] === '^') return;                        // never on top of a lesson they already have
      row[e.j] = { s: e.s, c: e.c, r: e.r, t: item.code, cov: 1, sw: e.sw ? 1 : 0, cf: e.f };
      for (let k = 1; k < (e.span || 1); k++) if (!isLesson(row[e.j + k])) row[e.j + k] = '^'; });
    return { ...item, grid, covN: entries.length };
  }
  // CHANGED TIMETABLES kept on THIS phone: cover lessons (until their end date) and swaps (until removed). Each belongs to
  // one published timetable (tt) and can be switched on (in use) or off (the normal timetable) - or removed.
  const NEVER = '9999-12-31';
  function covAll() {
    let a = (store.get('covTT', []) || []).filter(x => x && x.k != null), ch = false;
    a.forEach(x => { if (!x.id) { x.id = Math.random().toString(36).slice(2, 10); ch = true; } if (!x.kind) { x.kind = 'cover'; ch = true; } });
    if (ch) store.set('covTT', a);
    return a.filter(x => x.u >= isoDay(new Date()) && offTeam(x));
  }
  const curBaseTT = () => state.peek ? state.peek.prev.tt : (state.data && state.data.tt);
  const covHere = x => !x.tt || x.tt === (state.data && state.data.tt);                 // for the timetable on the screen
  const covFor = code => covAll().filter(x => String(x.k) === String(code) && covHere(x));
  const covStarted = x => !x.f || x.f <= isoDay(new Date());                 // a cover that starts later: not shown yet
  // ONE COVER TIMETABLE per published timetable: the normal timetable with EVERYTHING kept on this phone (cover
  // lessons, who covers whose lessons, swaps) - the same as what is saved and printed. The normal one stays: the
  // teacher picks Normal or With cover; the cover one goes away by itself after its last day.
  const covKey = () => 'covView:' + ((state.data && state.data.tt) || '');
  const covAny = () => covAll().some(x => covHere(x) && covStarted(x));
  const covViewOn = () => covAny() && store.get(covKey(), true) !== false;
  const covUntilAll = () => covAll().filter(x => covHere(x)).map(x => x.u).sort().pop() || '';
  const covEntries = code => covViewOn() ? covFor(code).filter(x => covStarted(x)).flatMap(x => x.e || []) : [];
  const covSet = (pred, f) => { const a = (store.get('covTT', []) || []).filter(Boolean); a.forEach(x => { if (pred(x)) f(x); }); store.set('covTT', a.filter(x => !x.drop).map(x => { delete x.drop; return x; })); };
  const untilTxt = u => u === NEVER ? 'until you remove it' : 'until ' + niceDate(u);
  const covWhat = x => x.kind === 'away' ? `${plural((x.e || []).length, 'lesson')} covered by others` : x.kind === 'swap' ? `swap · ${plural((x.e || []).filter(e => !e.del).length, 'lesson')} moved` : plural((x.e || []).length, 'cover lesson');
  function covRow(x, withName) {
    const t = IDX.tByCode[x.k], on = x.on !== false, nm = t ? `${t.code} · ${teacherLabel(t)}` : String(x.k);
    const days = cpDaysTxt([...new Set((x.e || []).filter(e => !e.del).map(e => e.d))].sort());
    return `<div class="covrow sub ${on ? 'on' : 'off'}" role="listitem"><button class="covck" data-covtog="${esc(x.id)}" aria-pressed="${on}" aria-label="Use it">${on ? '✓' : ''}</button>
      <button class="covnm" data-covopen="${esc(x.id)}"><b>${withName ? '★ ' + esc(nm) + ' · ' : '↳ '}${x.kind === 'swap' ? 'with my swap' : x.kind === 'away' ? 'who covers my lessons' : 'with cover lessons'}</b><small>${esc(covWhat(x))}${days ? ' · ' + esc(days) : ''} · ${esc(x.f && x.u !== NEVER ? cpRangeTxt(x.f, x.u) : untilTxt(x.u))} · ${!covStarted(x) ? 'starts ' + esc(niceDate(x.f)) : on ? '<b>IN USE</b>' : 'not in use (normal timetable)'}</small></button>
      <button class="covdel" data-covdel="${esc(x.id)}" aria-label="Remove">✕</button></div>`;
  }
  // HOME: only the cover / swap timetables kept on this phone for THIS published timetable (tick = in use, ✕ = remove).
  // There is one "My timetable": the teacher's own timetable in the published timetable chosen above.
  function myRows() {
    const here = covAll().filter(x => covHere(x));
    if (!here.length) return '';
    const on = covViewOn(), u = covUntilAll(), soon = !covAny();
    const nm = (state.data && state.data.ttName) || 'Timetable';
    return `<div class="covpick"><p class="covp-h">📅 ${esc(nm)} has a <b>cover timetable</b> ${u === NEVER ? '(swap)' : esc(untilTxt(u))}${soon ? ' · it starts ' + esc(niceDate(here.map(x => x.f).filter(Boolean).sort()[0] || '')) : ''}</p>
      <div class="seg wide-seg covseg"><button class="${on ? '' : 'on'}" data-act="covNormal">Normal timetable</button><button class="${on ? 'on' : ''}" data-act="covUse"${soon ? ' disabled' : ''}>With cover</button></div>
      <p class="muted small">${here.some(x => x.kind !== 'swap') ? 'The cover is official: every teacher sees it. After the last day it goes back to normal by itself.<button class="txt-btn" data-go="covtt">See the cover list</button>' : 'Your swap is shown on this phone only.'}${here.some(x => x.kind === 'swap') ? '<button class="txt-btn" data-act="covClear">Remove my swap</button>' : ''}</p></div>`;
  }
  // SEE ANOTHER OF MY TIMETABLES (e.g. SATURDAY) WITHOUT CHANGING THE PUBLISHED ONE: it opens on the screen with every
  // feature; "Back to …" returns to the timetable that was there. Nothing is saved as the published timetable.
  // Adding another of MY timetables: the teacher I chose in the other published timetables - same name (from the
  // teachers' list), else the same number - is offered at the top, ready to tap (the number may differ here)
  function mySuggest() {
    const key = s => String(s || '').toUpperCase().replace(/^\s*\d+\s*[·.\-]\s*/, '').replace(/[^A-Z0-9]/g, '');
    const out = [], seen = new Set(), cur = state.data && state.data.tt;
    (state.tts || []).forEach(t => { if (t.id === cur) return;
      const code = store.get('me:' + t.id, null); if (code == null) return;
      const nm = store.get('men:' + t.id, ''), k = /^\s*teacher\s+\S+\s*$/i.test(nm) ? '' : key(nm);   // "Teacher 5" = no real name
      let hit = k && k.length > 3 ? B.teachers.find(x => x.name && key(teacherLabel(x)) === k) : null, why = `same name as in ${t.name || 'another timetable'}`;
      if (!hit) { hit = IDX.tByCode[code]; why = `No. ${code} in ${t.name || 'another timetable'}`; }
      if (hit && !seen.has(hit.id)) { seen.add(hit.id); out.push({ t: hit, why }); } });
    return out;
  }
  async function peekTT(id) {
    if (!state.data) return false;
    const base = state.peek ? state.peek.prev : state.data;
    if (base.tt === id) { if (state.peek) peekEnd(); return true; }
    if (state.data.tt === id) return true;
    let d = await loadCached(id);
    if (!(d && d.bundle && d.bundle.format === 2 && d.tt === id)) {          // not on this phone yet: fetch it once
      if (!navigator.onLine) { toast('That timetable is not on this phone yet — open it once with internet'); return false; }
      const keep = store.get('tt'); state.peek = null;
      store.set('tt', id); try { await sync('switch'); } catch { } store.set('tt', keep);
      d = state.data && state.data.tt === id ? state.data : await loadCached(id);
      if (!d || d.tt !== id) { setData(base); toast('Could not open that timetable now'); return false; }
    }
    state.peek = { prev: base }; setData(d, { peek: true });
    return true;
  }
  function peekEnd(openMine) {
    if (!state.peek) return; const p = state.peek.prev; state.peek = null; setData(p);
    const me = meTeacher(); if (openMine && me) go('view/' + me.id); else render();
  }
  function peekBar() {
    let b = document.getElementById('peekbar');
    if (!state.peek || !state.data) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'peekbar'; document.body.appendChild(b); }
    b.innerHTML = `<span>📅 Seeing <b>${esc(state.data.ttName || 'timetable')}</b></span><button type="button" data-act="peekBack">← Back to ${esc(state.peek.prev.ttName || 'normal')}</button>`;
  }
  const cpWhoName = t => `${t.code} · ${teacherLabel(t)}`;
  const forTxt = f => String(f || '').split(/,\s*/).filter(Boolean).map(cd => { const t = IDX.tByCode[cd]; return t ? cpWhoName(t) : cd; }).join(', ');
  function cvTable(item, entries, mark) {
    const it = withCover(item, entries), cd = new Set((entries || []).map(e => e.d));
    const head = IDX.P.map((p, j) => p.brk ? '' : `<th>${esc(p.label)}<small>${esc(p.time || '')}</small></th>`).join('');
    const rows = IDX.D.map((dd, d) => { let tds = '';
      for (let j = 0; j < IDX.P.length; j++) { if (IDX.P[j].brk || isCont(it, d, j)) continue;
        let span = 1; while ((it.grid[d] || [])[j + span] === '^') span++;
        const sp = span > 1 ? ` colspan="${span - IDX.P.slice(j, j + span).filter(p => p.brk).length}"` : '';
        const c = cellAt(it, d, j);
        if (!isLesson(c)) { tds += `<td${sp} class="${isOff(c) ? 'x' : ''}"${isOff(c) ? ` title="${offTxt(c)}"` : ''}></td>`; continue; }
        tds += `<td${sp} class="${c.cov ? 'cv' : c.by ? 'cvby' : c.nc ? 'cvnc' : ''}">${c.cov ? `<i>${c.sw ? 'SWAP' : 'COVER'}</i>` : c.by ? `<i>${c.byk === 'swap' ? 'NOW' : 'BY'} ${esc(c.by)}</i>` : c.nc ? '<i>NOT COVERED</i>' : ''}<b>${esc(classesText(c.c) || '')}</b><small>${esc(c.s || '')}</small>${c.cov && c.cf ? `<small>for Tr ${esc(c.cf)}</small>` : ''}</td>`; }
      return `<tr class="${cd.has(d) ? 'cday' : ''}"><th>${esc(dayShort(dd.label))}</th>${tds}</tr>`; }).join('');
    return `<table class="cvtt"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  const cvLine = e => `${dayShort(IDX.D[e.d].label)} ${IDX.P[e.j].label}${e.span > 1 ? '–' + IDX.P[e.j + e.span - 1].label : ''} (${bTime(e.j, e.j + (e.span || 1) - 1)}) — ${classesText(e.c) || ''} ${e.s}${e.f ? ' · for ' + forTxt(e.f) : ''}`;
  function cvMsg(t, entries, until) {
    const sch = (state.data.school || {}).name || '';
    return [`*COVER LESSONS — ${cpWhoName(t)}*`, `${sch}${sch ? ' · ' : ''}${cpRangeTxt(cpFrom(), until)}`, '', ...entries.map(cvLine), '',
      'They are in the timetable app: ' + location.origin + location.pathname].join('\n');
  }
  function cvSheet(tid) {
    const P = state.cpLast && state.cpLast.P; if (!P) return;
    const t = IDX.byId[tid], m = cpCoverMap(P), e = m[tid] || [], until = cpUntil(), me = meTeacher();
    openSheet(`<div class="grab"></div><h3>${esc(cpWhoName(t))} · timetable with cover</h3>
      <p class="hint-box"><b>${plural(e.length, 'cover lesson')}</b> · <b>${esc(cpRangeTxt(cpFrom(), until))}</b> · gold boxes. After that date the timetable is back to normal.</p>
      <div class="cvwrap">${cvTable(t, e)}</div>
      <ul class="cvlines">${e.map(x => `<li>${esc(cvLine(x))}</li>`).join('')}</ul>
      <div class="btnrow cpbtns"><button class="btn" data-act="cvSend" data-tid="${esc(tid)}">Send to the teacher (WhatsApp)</button>
      <button class="btn ghost" data-act="cvKeep">Put the cover on the Cover list</button>
      <button class="btn ghost" data-act="cvPrintOne" data-tid="${esc(tid)}">${icon('print')} Print / save</button></div>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  // the teacher who is AWAY: each of their lessons with who covers it [{d, j, span, by}]
  function cpAwayMap(P) {
    const m = {};
    P.out.forEach(({ d, R }) => R && R.jobs.forEach(j => {     // covered: who takes it · not covered: still shown, so it is seen
      j.it.abs.forEach(t => { (m[t.id] || (m[t.id] = [])).push(j.got ? { d, j: j.slots[0], span: j.slots.length, by: j.got.t.code } : { d, j: j.slots[0], span: j.slots.length, nc: 1 }); }); }));
    Object.values(m).forEach(a => a.sort((x, y) => x.d - y.d || x.j - y.j));
    return m;
  }
  // saved / printed pages only: the away teachers' marks plus their shared lessons (which get no cover job)
  function cpAwayPages(P) {
    const m = cpAwayMap(P), away = cpAbsGet();
    P.out.forEach(({ d, R }) => R && R.list.forEach(it => { if (!it.shared) return;
      it.abs.filter(t => away.some(a => a.id === t.id)).forEach(t => (m[t.id] || (m[t.id] = [])).push({ d, j: it.j, span: it.span, sh: 1 })); }));
    return m;
  }
  function cvAwaySheet(tid) {
    const P = state.cpLast && state.cpLast.P; if (!P) return;
    const t = IDX.byId[tid], e = cpAwayMap(P)[tid] || [], until = cpUntil();
    const lines = e.map(x => `${dayShort(IDX.D[x.d].label)} ${cpWhen(x)} · ${x.nc ? 'NOT COVERED' : byTxt(x.by)}`);
    openSheet(`<div class="grab"></div><h3>${esc(cpWhoName(t))} · who covers their lessons</h3>
      <p class="hint-box"><b>${esc(cpRangeTxt(cpFrom(), until))}</b> · each lesson shows who takes it.</p>
      <div class="cvwrap">${cvTable(t, e)}</div><ul class="cvlines">${lines.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="btnrow cpbtns"><button class="btn" data-act="cvAwaySend" data-tid="${esc(tid)}">Send to ${esc(teacherLabel(t))} (WhatsApp)</button>
      <button class="btn ghost" data-act="cvAwayKeep">Put the cover on the Cover list</button>
      <button class="btn ghost" data-act="cvAwayPrint" data-tid="${esc(tid)}">${icon('print')} Save / print (one copy)</button></div>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function cvAwayMsg(t, e) {
    const sch = (state.data.school || {}).name || '';
    return [`*YOUR LESSONS ARE COVERED — ${cpWhoName(t)}*`, `${sch}${sch ? ' · ' : ''}${cpRangeTxt()}`, '',
      ...e.map(x => `${dayShort(IDX.D[x.d].label)} ${cpWhen(x)} · ${x.nc ? 'NOT COVERED' : byTxt(x.by)}`), '',
      'It is in the timetable app: ' + location.origin + location.pathname].join('\n');
  }
  // opened from a cover message: offer to add the lessons to that teacher's timetable on this phone
  function cvIncoming() {
    let raw = null; try { raw = new URLSearchParams(location.search).get('cv'); } catch { }
    if (!raw) return;
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch { }
    let data; try { data = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/'))))); } catch { toast('This cover link is not complete'); return; }
    const t = IDX.tByCode[data.k]; if (!t || !data.u || !Array.isArray(data.e)) { toast('This cover link is not for this timetable'); return; }
    if (data.u < isoDay(new Date())) { toast('That cover is over — your normal timetable is in use'); return; }
    const e = data.a ? data.e.map(a => a[3] ? { d: +a[0], j: +a[1], span: +a[2] || 1, by: String(a[3]) } : { d: +a[0], j: +a[1], span: +a[2] || 1, nc: 1 }).filter(x => IDX.D[x.d] && IDX.P[x.j])
      : data.e.map(a => ({ d: +a[0], j: +a[1], span: +a[2] || 1, s: a[3] || '', c: a[4] || '', r: a[5] || '', f: a[6] || '' })).filter(x => IDX.D[x.d] && IDX.P[x.j]);
    state.cvIn = { id: Math.random().toString(36).slice(2, 10), kind: data.a ? 'away' : 'cover', tt: data.t || state.data.tt, k: t.code, f: data.f || '', u: data.u, e, on: true };
    openSheet(`<div class="grab"></div><h3>${data.a ? 'Who covers the lessons of' : 'Cover lessons'} · ${esc(cpWhoName(t))}</h3>
      <p class="hint-box"><b>${esc(data.f ? cpRangeTxt(data.f, data.u) : 'Until ' + niceDate(data.u))}</b>. ${data.a ? 'Each lesson shows who takes it' : 'They show in gold in the timetable'}; after that date it goes back to normal by itself.</p>
      <div class="cvwrap">${cvTable(t, e)}</div>
      <p class="muted small">It is in the timetable once the timetable office has put it on the Cover list.</p>
      <button class="btn wide" data-go="covtt">See the cover list</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function cpWhenSheet(id) {
    const A = cpAbsGet(), a = A.find(x => x.id === id); if (!a) return;
    const t = IDX.byId[id], ds = cpTeachDays(a), les = a.les || 'all', pick = Array.isArray(les), pm = hasPM();
    openSheet(`<div class="grab"></div><h3>When is ${esc(cpWhoName(t))} away?</h3>
      <h4 class="cvh">Days <small class="muted">· ${esc(cpRangeTxt())}</small></h4><div class="cpdays">${IDX.D.map((dd, d) => cpInRange(d) ? `<button class="${ds.includes(d) ? 'on' : ''}" data-cpwd="${esc(id)}|${d}">${esc(dayShort(dd.label))}<small> ${plural(lessonsOnDay(t, d), 'lesson')}</small>${cpDatesTxt(d) ? `<small class="cpdt">${esc(cpDatesTxt(d))}</small>` : ''}</button>` : '').join('')}</div>
      <h4 class="cvh">Lessons</h4><div class="cples"><button class="${les === 'all' ? 'on' : ''}" data-cples="${esc(id)}|all">Whole day</button>${pm ? `<button class="${les === 'am' ? 'on' : ''}" data-cples="${esc(id)}|am">Morning</button><button class="${les === 'pm' ? 'on' : ''}" data-cples="${esc(id)}|pm">Afternoon</button>` : ''}<button class="${pick ? 'on' : ''}" data-cples="${esc(id)}|pick">Choose lessons</button></div>
      ${pick ? `<div class="cpjs">${IDX.lessons.map(j => `<button class="${les.includes(j) ? 'on' : ''}" data-cpwj="${esc(id)}|${j}">${esc(IDX.P[j].label)}<small>${esc(IDX.P[j].time || '')}</small></button>`).join('')}</div>` : ''}
      <button class="btn wide" data-act="cpWhenDone">Done</button>`);
  }
  function renderCoverPlan() {
    const P = cpBuild(), abs = P.A, gd = cpDaysG(), until = cpUntil();
    const byT = {};                                     // teacher → [{ d, body, les, done }] (shown folded: teacher, then days)
    P.out.filter(o => o.R).forEach(({ d, R }) => {
    const chip = (job, x, k) => { const tid = x.t.id, mine = job.got && job.got.t.id === tid, bw = !mine ? job.slots.map(q => R.busyWith(tid, q)).find(Boolean) : null;
      const other = !mine && !bw ? (R.has[tid] || []).find(o => o !== job) : null;          // already has a cover lesson this day
      const full = !mine && !bw && (P.cnt[tid] || 0) >= 2;                                   // already 2 cover lessons in all
      return `<button class="cpc${mine ? ' on' : ''}${bw || full ? ' busy' : ''}${other ? ' has1' : ''}" data-cppick="${esc(job.id)}|${esc(tid)}"${bw || full ? ' disabled' : ''}><b>${esc(x.t.code)}</b> ${esc(teacherLabel(x.t))}${x.knows ? '<i class="bd b">Teaches class</i>' : ''}${x.same ? '<i class="bd g">Same subject</i>' : ''}${x.knows ? tierBadge(x, job.it.cls.join(', ')) : ''}${bw ? `<small>covering ${esc(classesText(bw.it.c.c) || '')} ${esc(IDX.P[bw.slots[0]].label)}</small>` : full ? '<small>already has 2 cover lessons</small>' : other ? `<small>already covering ${esc(classesText(other.it.c.c) || '')} ${esc(IDX.P[other.slots[0]].label)} · ${plural(x.load, 'lesson')} today</small>` : `<small>${plural(x.load, 'lesson')} today${x.load >= HEAVY ? ' · heavy day' : ''}</small>`}</button>`; };
    const jobBox = (job, label) => { const tot = job.got ? (P.cnt[job.got.t.id] || 0) : 0, alt = job.good.concat(job.other);
      return `<div class="cpjob">${label ? `<h5>${label}</h5>` : ''}
      ${job.got ? `<div class="cpok">✓ <b class="cpcode">${esc(job.got.t.code)}</b> ${esc(teacherLabel(job.got.t))}<small>${job.got.knows ? (job.got.tier === 0 ? 'teaches this class · not with it that day' : 'teaches this class') : job.got.same ? 'same subject' : 'free teacher'} · ${plural(job.got.load, 'lesson')} that day${tot > 1 ? ' · has 2 cover lessons in all (the most)' : ''}${job.manual ? ' · your choice' : ''}</small></div>`
        : `<div class="cpno">⚠ Cannot be covered — ${alt.length ? 'everyone free already has 2 cover lessons or is covering at that time' : 'no teacher is free'}</div>`}
      </div>`; };
    const card = it => {
      const jobs = R.jobs.filter(j => j.it === it), st = it.shared ? 'sh' : it.co.length ? 'co' : jobs.every(j => j.got) ? 'ok' : jobs.some(j => j.got) ? 'part' : 'no';
      return `<section class="cpi ${st}"><header${hlStyle(it.c, 'classes', it.cls[0] || '')}><b>${esc(dayShort(dayLabel(d)))} · ${esc(cpWhen(it))}${it.span > 1 ? ' · DOUBLE' : ''}</b><strong>${esc(classesText(it.c.c) || '')} · ${esc(it.c.s || '')}</strong><span>Away: ${it.abs.map(t => esc(teacherLabel(t))).join(', ')}</span></header>
        ${it.shared ? sharedNote(tokS(it.c.t)) + (it.co.length ? `<div class="cpok co">Here: ${it.co.map(t => esc(teacherLabel(t))).join(', ')}</div>` : '')
          : it.co.length ? `<div class="cpok co">✓ ${it.co.map(t => esc(teacherLabel(t))).join(', ')} also teach${it.co.length === 1 ? 'es' : ''} this lesson and ${it.co.length === 1 ? 'is' : 'are'} here.</div>`
          : it.halves ? `<div class="cpneed2">Nobody is free for both lessons — ${it.span} teachers needed, one for each lesson.</div>${jobs.map((j, i) => jobBox(j, `${i === 0 ? '1st' : '2nd'} lesson · ${esc(IDX.P[j.slots[0]].label)} · ${esc(IDX.P[j.slots[0]].time || '')}`)).join('')}`
          : jobs.map(j => jobBox(j)).join('')}</section>`;
    };
    R.order.forEach((id, n) => {                                  // each teacher's lessons on this day
      const mine = R.list.filter(it => it.own === n); if (!mine.length) return;
      const jobs = R.jobs.filter(j => j.it.own === n), done = mine.filter(it => it.co.length && !it.shared).length + jobs.filter(j => j.got).length;
      const shOnly = mine.filter(it => it.shared).length;
      (byT[id] = byT[id] || []).push({ d, body: mine.map(card).join(''), les: mine.length, done, sh: shOnly });
    });
    });
    // FOLDED: tap a teacher to open their days, tap a day to open its lessons (stays open while choosing)
    const OPEN = state.cpOpen = state.cpOpen || {};
    const folds = abs.map((a, n) => {
      const t = IDX.byId[a.id], rows = byT[a.id] || []; if (!t) return '';
      const les = rows.reduce((s, r) => s + r.les, 0), done = rows.reduce((s, r) => s + r.done, 0), sh = rows.reduce((s, r) => s + r.sh, 0), left = les - done - sh;
      const st = !les ? '' : left > 0 ? (done ? 'part' : 'no') : 'ok';
      const days = rows.map(r => { const k = a.id + '|' + r.d, l = r.les - r.done - r.sh;
        return `<details class="cpfd" data-cpk="${esc(k)}"${OPEN[k] ? ' open' : ''}><summary class="dc${r.d % 5}"><b>${esc(dayLabel(r.d))}</b>${cpDatesTxt(r.d) ? `<small class="cpdt">${esc(cpDatesTxt(r.d))}</small>` : ''}<span class="cpct${l > 0 ? ' r' : ''}">${plural(r.les, 'lesson')} · ${r.done} covered${l > 0 ? ` · ${l} not` : ''}</span></summary>${r.body}</details>`; }).join('');
      return `${subjSwitches(a, t)}<details class="cpft ${st}" data-cpk="${esc(a.id)}"${OPEN[a.id] ? ' open' : ''}><summary><span class="cpn">${n + 1}</span><span class="cpnm"><b>${esc(t.code)} · ${esc(teacherLabel(t))}</b><small>${rows.length ? esc(cpDaysTxt(rows.map(r => r.d))) + ' · ' : ''}${a.les !== 'all' ? esc(cpLesTxt(a.les)) + ' · ' : ''}${les ? `${plural(les, 'lesson')} · ${done} covered${left > 0 ? ` · <em>${left} not</em>` : ''}` : 'no lessons then'}</small></span><i class="cpar">▾</i></summary>${days || '<p class="muted small">No lessons at those times.</p>'}</details>`;
    }).join('');
    const html = folds && `<div class="cpfbar"><span class="muted small">Tap a teacher to open their days · tap a day for its lessons</span><button class="btn small ghost" data-act="cpOpenAll">Open all</button><button class="btn small ghost" data-act="cpCloseAll">Fold all</button></div>${folds}`;
    const T = P.out.reduce((s, o) => { if (!o.R) return s; s.l += o.R.n.lessons; s.c += o.R.n.done + o.R.list.filter(i => i.co.length && !i.shared).length; s.x += o.R.n.need - o.R.n.done; s.sh += o.R.list.filter(i => i.shared).length; return s; }, { l: 0, c: 0, x: 0, sh: 0 });
    const sum = abs.length ? `<div class="cpsum"><span><b>${T.l}</b> lesson${T.l === 1 ? '' : 's'}</span><span class="g"><b>${T.c}</b> covered</span><span class="r"><b>${T.x}</b> cannot be covered</span>${T.sh ? `<span><b>${T.sh}</b> shared · no cover</span>` : ''}</div>` : '';
    const CM = cpCoverMap(P), covT = Object.keys(CM).map(id => IDX.byId[id]).filter(Boolean).sort((a, b) => natural(a.code, b.code));
    const ttList = covT.length ? `<div class="btnrow cpbtns cpend"><button class="btn ghost" data-act="cvSaveAll">${icon('print')} Save / print their timetables</button><button class="btn" data-act="csPlan">🎓 Students' timetables</button></div>
      <p class="muted small">Their usual timetables, with the cover lessons on them: the teachers covering see each cover lesson; the teachers away see who takes each lesson. Until ${esc(niceDate(until))}, then back to normal. <b>Students' timetables</b>: each class, for the cover days only.</p>` : '';
    app.innerHTML = `${topBar('Get cover', 'Teachers who are away')}
      <div class="seg wide-seg cvmodes"><button data-covermode="teacher">By teacher</button><button data-covermode="time">By day &amp; time</button><button class="on" data-covermode="plan">Absent teachers</button></div>
      <main class="page cppage">
        <h3 class="sect">1. Which dates? <small class="muted">· one day, a few days or several weeks</small></h3>
        <div class="cpstep"><div class="cpdates"><label class="cpuntil">From <input type="date" id="cpfrom" value="${esc(cpFrom())}" min="${esc(isoDay(new Date()))}"></label>
          <label class="cpuntil">To <input type="date" id="cpuntil" value="${esc(until)}" min="${esc(cpFrom())}"></label></div>
          <p class="muted small cprange">📅 ${esc(cpRangeTxt())} · the days below fall within these dates — tap to leave one out</p>
          <div class="cpdays">${IDX.D.map((dd, d) => cpInRange(d) ? `<button class="${gd.includes(d) ? 'on' : ''}" data-cpday="${d}">${esc(dayShort(dd.label))}${cpDatesTxt(d) ? `<small class="cpdt">${esc(cpDatesTxt(d))}</small>` : ''}</button>` : '').join('')}</div></div>
        <h3 class="sect">2. Who is away?</h3>
        <div class="cpabs">${abs.map(a => { const t = IDX.byId[a.id]; return `<span class="cpa"><b>${esc(t.code)}</b> ${esc(teacherLabel(t))} <span class="cpw">${esc(cpDaysTxt(cpTeachDays(a)))} · ${esc(cpLesTxt(a.les))}</span><button class="cped" data-cpedit="${esc(a.id)}" aria-label="Change days and lessons">✎ When</button><button data-cpdel="${esc(a.id)}" aria-label="Remove">✕</button></span>`; }).join('')}<button class="btn small" data-act="cpAdd">＋ Add a teacher who is away</button></div>
        ${abs.length ? `<p class="muted small">Tap <b>✎ When</b> to choose a teacher's own days, or only the morning, the afternoon or certain lessons.</p>
          <h3 class="sect">3. Their lessons and who can be there</h3>${sum}
          <div class="btnrow cpbtns">${covT.length ? `<button class="btn" data-act="cvKeepAll">📅 ${CFG.preview || DEMO ? `Keep this cover on this ${DEMO ? 'phone' : 'computer'}` : 'Put on the Cover list (password)'}</button>` : ''}<button class="btn ghost" data-act="cpPrint">${icon('print')} Print / save</button><button class="btn ghost" data-act="cpCopy">Copy for WhatsApp</button>${Object.keys(state.cpPick || {}).length ? '<button class="btn ghost" data-act="cpReset">Undo my choices</button>' : ''}</div>
          ${html || `<p class="hint-box">They have no lessons at those times.</p>`}
          ${covT.length && !CFG.preview && !DEMO ? '<p class="hint-box">This is only a plan on this phone. It becomes official, for every teacher, when it is put on the Cover list with the PREPFIX password.</p>' : ''}
          ${ttList}
          <p class="muted small">One teacher for every lesson. Nobody gets two lessons at the same time or more than 2 cover lessons, so the teachers share them.</p>`
        : '<p class="hint-box">Choose the day(s), then add the teacher (or teachers) who are away. Every lesson they have is listed with who is free, and the most suitable teacher is suggested for each one.</p>'}
      </main>`;
    state.cpLast = { P };
    document.querySelectorAll('details[data-cpk]').forEach(el => el.addEventListener('toggle', () => { const O = state.cpOpen = state.cpOpen || {}; if (el.open) O[el.dataset.cpk] = 1; else delete O[el.dataset.cpk]; }));
    const ui = $('#cpuntil'); if (ui) ui.addEventListener('change', () => { if (ui.value) { cpSetRange(null, ui.value); render(); } });
    const uf = $('#cpfrom'); if (uf) uf.addEventListener('change', () => { if (uf.value) { cpSetRange(uf.value, null); render(); } });
  }
  // COVER LIST: the official cover, the same on every phone. Who is being covered (each lesson and who takes it), and who covers others.
  const offHere = () => covAll().filter(x => x.kind !== 'swap' && covHere(x));
  const offOf = (kind, code) => offHere().filter(x => x.kind === kind && String(x.k) === String(code));
  function offDates(L) { const f = L.map(x => x.f || '').sort()[0], u = L.map(x => x.u).sort().pop(); return f ? cpRangeTxt(f, u) : untilTxt(u); }
  function renderCovTT() {
    const group = kind => { const m = new Map(); offHere().filter(x => x.kind === kind).forEach(x => { const k = String(x.k); m.set(k, (m.get(k) || []).concat(x)); }); return [...m].sort((a, b) => natural(a[0], b[0])); };
    const OPEN = state.ofOpen = state.ofOpen || {}, away = group('away'), cov = group('cover'), one = away.length + cov.length <= 4;
    const card = (kind, [code, L]) => {
      const t = IDX.tByCode[code], key = kind + code, many = new Set(L.map(x => x.f + '|' + x.u)).size > 1;
      const E = L.flatMap(x => (x.e || []).map(e => ({ e, x }))).filter(o => IDX.D[o.e.d] && IDX.P[o.e.j]).sort((a, b) => (a.x.f || '').localeCompare(b.x.f || '') || a.e.d - b.e.d || a.e.j - b.e.j);
      const no = E.filter(o => o.e.nc).length;
      const rows = E.map(({ e, x }) => { const c = kind === 'cover' ? { c: e.c, s: e.s } : (t && cellAt(t, e.d, e.j)) || {};
        return `<li><span class="ofw"><b>${esc(dayShort(IDX.D[e.d].label))} ${esc(IDX.P[e.j].label)}${e.span > 1 ? '–' + esc(IDX.P[e.j + e.span - 1].label) : ''}</b><small>${esc(bTime(e.j, e.j + (e.span || 1) - 1))}${many ? ' · ' + esc(x.f ? cpRangeTxt(x.f, x.u) : untilTxt(x.u)) : ''}</small></span>
          <span class="ofl"><b>${esc([classesText(c.c), c.s].filter(Boolean).join(' · ') || 'Lesson')}</b><small class="${e.nc ? 'r' : 'g'}">${kind === 'away' ? (e.nc ? 'NOT COVERED' : 'Covered by ' + esc(byTxt(e.by))) : 'For ' + esc(forTxt(e.f))}</small></span></li>`; }).join('');
      return `<details class="ofc ${kind}" data-ofk="${esc(key)}"${OPEN[key] || (one && OPEN[key] !== 0) ? ' open' : ''}><summary><span class="av av-teachers">${esc(code.slice(0, 4))}</span><span class="nm"><b>${esc(t ? teacherLabel(t) : 'Teacher ' + code)}</b><small>${plural(E.length, 'lesson')}${kind === 'away' ? ` · ${E.length - no} covered${no ? ` · <em>${no} not</em>` : ''}` : ''} · ${esc(offDates(L))}</small></span><i class="cpar">▾</i></summary>
        <ul class="ofrows">${rows}</ul><div class="btnrow">${t ? `<button class="btn small" data-go="view/${esc(t.id)}">Timetable</button><button class="btn small ghost" data-act="ofPrint" data-tid="${esc(t.id)}">${icon('print')} Print / save</button>` : ''}${kind === 'away' ? `<button class="btn small ghost" data-act="ofDel" data-k="${esc(code)}">Remove</button>` : ''}</div></details>`; };
    // a plan on this phone that is not on the list yet
    const P = cpAbsGet().length ? cpBuild() : null; if (P) state.cpLast = { P };
    const isOn = x => (x.e || []).every(e => offOf('away', x.k).some(y => offMeet(x, y) && (y.e || []).some(z => z.d === e.d && z.j === e.j && String(z.by || '') === String(e.by || ''))));
    const plan = P ? offPlanAdd().filter(x => x.kind === 'away' && !isOn(x)) : [];
    const sect = (t, sub, L, kind) => L.length ? `<h3 class="sect">${t} · ${L.length}</h3><p class="muted small ofs">${sub}</p>${L.map(g => card(kind, g)).join('')}` : '';
    app.innerHTML = `${topBar('Cover list', away.length ? 'Official · every teacher sees it' : 'Official cover')}<main class="page">
      ${plan.length ? `<div class="hint-box"><b>Not on the list yet:</b> your plan for ${plan.map(x => esc(IDX.tByCode[x.k] ? cpWhoName(IDX.tByCode[x.k]) : x.k)).join(', ')}. Only this phone has it.<div class="btnrow"><button class="btn small" data-act="cvKeepAll">Make it official</button><button class="btn small ghost" data-act="ctPlan">Open the plan</button></div></div>` : ''}
      ${away.length ? '<button class="btn wide" data-act="csOff">🎓 Students\' timetables for the cover days</button>' : ''}
      ${sect('Being covered', 'Teachers who are away, and who takes each lesson.', away, 'away')}${sect('Covering others', 'Teachers taking lessons for them.', cov, 'cover')}
      ${away.length + cov.length ? '' : `<p class="hint-box">No teacher is being covered now. ${CFG.preview || DEMO ? 'Plan it in Get cover, then keep it.' : 'Cover shows here for every teacher when the timetable office puts it on this list with the PREPFIX password.'}</p>`}
      ${plan.length ? '' : '<button class="btn ghost wide" data-act="ctPlan">＋ Plan cover for a teacher who is away</button>'}</main>`;
    $$('details[data-ofk]').forEach(el => el.addEventListener('toggle', () => { OPEN[el.dataset.ofk] = el.open ? 1 : 0; }));
  }
  function offRemove(code) {
    const gone = offOf('away', code), t = IDX.tByCode[code]; if (!gone.length) return;
    const change = list => offDrop(list, gone);
    if ((CFG.preview || DEMO)) { offApply(change((store.get('covTT', []) || []).filter(x => x && x.kind !== 'swap')), 0); toast('Removed', 2000); return render(); }
    offSheet({ title: 'Remove this cover', btn: 'Remove for every teacher', change, what: `<b>${esc(t ? cpWhoName(t) : code)}</b> · ${esc(offDates(gone))}. The teachers covering these lessons go back to their normal timetable.` });
  }
  function cpAddSheet() {
    const ds = cpDaysG(), cur = new Set(cpAbsGet().map(a => a.id));
    openSheet(`<div class="grab"></div><h3>Who is away on ${esc(cpDaysTxt(ds))}?</h3><div class="searchbox">${icon('search')}<input id="cpq" type="search" placeholder="Search by number or name…"></div><ul class="wlist" id="cpl"></ul>
      <button class="btn wide" data-act="cpDone">Done</button>`);
    const draw = () => { const q = ($('#cpq').value || '').toLowerCase();
      $('#cpl').innerHTML = B.teachers.filter(t => `${t.code} ${t.name} ${teacherLabel(t)}`.toLowerCase().includes(q)).sort((a, b) => natural(a.code, b.code)).map(t => { const n = ds.reduce((s, d) => s + lessonsOnDay(t, d), 0);
        return `<li><button type="button" data-cpt="${esc(t.id)}"><span class="cpck${cur.has(t.id) ? ' on' : ''}">${cur.has(t.id) ? '✓' : ''}</span><span class="nm"><b>${esc(t.code)} · ${esc(teacherLabel(t))}</b><small>${n ? plural(n, 'lesson') + ' on ' + esc(cpDaysTxt(ds)) : 'no lessons on ' + esc(cpDaysTxt(ds))}</small></span></button></li>`; }).join(''); };
    $('#cpl').addEventListener('click', e => { const b = e.target.closest('[data-cpt]'); if (!b) return; const id = b.dataset.cpt; cur.has(id) ? cur.delete(id) : cur.add(id); draw(); });
    $('#cpq').addEventListener('input', draw); draw();
    state.cpSheetSet = cur;
  }
  function cpText() {
    const L = state.cpLast; if (!L) return '';
    const sch = (state.data.school || {}).name || '', P = L.P, nm = t => `${t.code} · ${teacherLabel(t)}`;
    const lines = [`*COVER — ${cpDaysTxt(P.days)}*${sch ? ' · ' + sch : ''}`, `📅 ${cpRangeTxt()}`];
    P.out.forEach(({ d, R }) => { if (!R) return; lines.push('', `*━━ ${dayLabel(d).toUpperCase()} ━━*`); let own = -1;
      R.list.forEach(it => { const jobs = R.jobs.filter(j => j.it === it);
        if (it.own !== own) { own = it.own; const t = IDX.byId[R.order[own]]; lines.push(`*${own + 1}. ${t ? teacherLabel(t) : ''}*`); }
        const who = it.shared ? 'SHARED LESSON (several teachers) - no cover. Kindly liaise with the subject teachers' : it.co.length ? `${it.co.map(nm).join(', ')} (teaches this lesson too)` : jobs.map(j => (jobs.length > 1 ? IDX.P[j.slots[0]].label + ': ' : '') + (j.got ? nm(j.got.t) : 'NOT COVERED')).join(' · ');
        lines.push(`${cpWhen(it)} — ${classesText(it.c.c) || ''} ${it.c.s || ''} (away: ${it.abs.map(nm).join(', ')}) → ${who}`);
        }); });
    return lines.join('\n');
  }
  function cvPrint(ids) {
    const L = state.cpLast; if (!L) return; const sch = state.data.school || {}, CM = cpCoverMap(L.P), until = cpUntil();
    const blocks = ids.filter(id => CM[id]).map(id => { const t = IDX.byId[id];
      return `<div class="cvblk"><h3>${esc(cpWhoName(t))} · ${plural(CM[id].length, 'cover lesson')} · ${esc(cpRangeTxt(cpFrom(), until))}</h3>${cvTable(t, CM[id])}<ul>${CM[id].map(e => `<li>${esc(cvLine(e))}</li>`).join('')}</ul></div>`; }).join('');
    printReport(`<header class="prh"><h1>${esc(sch.name || 'School')}</h1><h2>Timetables with cover lessons — ${esc(cpDaysTxt(L.P.days))}</h2>
      <p class="prm">Cover lessons are in gold · ${esc(cpRangeTxt(cpFrom(), until))}, then the normal timetable${state.data.ttName ? ' · ' + esc(state.data.ttName) : ''}</p></header>${blocks}<footer class="prf">${esc(BRAND_LINE)}</footer>`);
  }
  function cpPrint() {
    const L = state.cpLast; if (!L) return; const sch = state.data.school || {}, P = L.P;
    const T = { l: 0, c: 0, x: 0 };
    const rows = P.out.map(({ d, R }) => { if (!R) return ''; let own = -1;
      T.l += R.n.lessons; T.c += R.n.done + R.list.filter(i => i.co.length && !i.shared).length; T.x += R.n.need - R.n.done;
      return `<tr class="grp"><td colspan="4"><b>${esc(dayLabel(d).toUpperCase())}</b></td></tr>` + R.list.map(it => { const jobs = R.jobs.filter(j => j.it === it);
      const grp = it.own !== own ? (own = it.own, `<tr class="grp2"><td colspan="4"><b>${own + 1}. ${esc(teacherLabel(IDX.byId[R.order[own]]))}</b></td></tr>`) : '';
      const cl = classesText(it.c.c) || 'the class';
      const why = x => x.tier === 0 ? `not with ${cl} that day` : x.tier === 1 ? `with ${cl} that day (${x.seenAt.join(', ')})` : x.tier === 2 ? 'same subject' : '';
      const who = (x, n) => `<span class="pc">${n ? `<i>${n}.</i> ` : ''}<b>${esc(x.t.code)}</b> · ${esc(teacherLabel(x.t))} <small>— ${esc([why(x), plural(x.load, 'lesson') + ' that day'].filter(Boolean).join(', '))}</small></span>`;
      const cov = it.shared ? '<b>Shared lesson</b> <small>(several teachers) — no cover. Kindly liaise with the subject teachers.</small>' : it.co.length ? `${it.co.map(t => `<b>${esc(t.code)}</b> · ${esc(teacherLabel(t))}`).join(', ')} <small>(teaches this lesson too)</small>`
        : jobs.map(j => `${jobs.length > 1 ? '<b>' + esc(IDX.P[j.slots[0]].label) + ':</b> ' : ''}${j.got ? who(j.got, 0) + (j.second ? ' <small><b>(2nd cover lesson — nobody else free)</b></small>' : '') : '<b class="nc">NOT COVERED</b>'}`).join('<br>');
      return `${grp}<tr><td class="n">${esc(cpWhen(it))}${it.span > 1 ? '<br><small>double</small>' : ''}</td><td><b>${esc(classesText(it.c.c) || '')}</b><br><small>${esc(it.c.s || '')}</small></td><td>${it.abs.map(t => `<b>${esc(t.code)}</b> · ${esc(teacherLabel(t))}`).join('<br>')}</td><td>${cov}</td></tr>`; }).join(''); }).join('');
    const html = `<header class="prh"><h1>${esc(sch.name || 'School')}</h1><h2>Cover — ${esc(cpDaysTxt(P.days))}</h2>
      <p class="prm">Report date: ${esc(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))} · ${esc(cpRangeTxt())}${state.data.ttName ? ' · ' + esc(state.data.ttName) : ''}</p>
      <div class="prs"><span><b>${T.l}</b> lessons</span><span><b>${T.c}</b> covered</span><span><b>${T.x}</b> not covered</span></div></header>
      <table class="prt cvp"><colgroup><col style="width:14%"><col style="width:22%"><col style="width:24%"><col></colgroup><thead><tr><th>Lesson</th><th>Class · subject</th><th>Teacher away</th><th>Cover by (most suitable)</th></tr></thead><tbody>${rows}</tbody></table>
      <footer class="prf">${esc(BRAND_LINE)} · Nobody is given two lessons at the same time, and nobody more than 2 cover lessons.</footer>`;
    printReport(html);
  }
  function printReport(html) {
    let host = document.getElementById('printreport'); if (host) host.remove();
    host = document.createElement('div'); host.id = 'printreport'; host.innerHTML = html; document.body.appendChild(host);
    document.body.classList.add('print-report');
    const done = () => { document.body.classList.remove('print-report'); const h = document.getElementById('printreport'); if (h) h.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { try { window.print(); } catch (e) { done(); toast('Printing is not available here. Use your browser menu → Print.'); } }, 80);
    setTimeout(() => { if (document.body.classList.contains('print-report')) done(); }, 60000);
  }
  function renderCover() {
    if (store.get('coverMode', 'teacher') === 'plan') return renderCoverPlan();
    if (store.get('coverMode', 'teacher') === 'time') return renderCoverByTime();
    const me = meTeacher();
    const who = state.coverPick ? null : (state.coverTeacher ? IDX.byId[state.coverTeacher] : me);
    if (state.cday == null) state.cday = defaultDay();
    const d = state.cday;
    if (!who) {
      app.innerHTML = `${topBar('Get cover', 'Who can stand in for a lesson')}
        <div class="seg wide-seg cvmodes"><button class="on" data-covermode="teacher">By teacher</button><button data-covermode="time">By day &amp; time</button><button data-covermode="plan">Absent teachers</button></div>
        <main class="page"><p class="hint-box">Who needs someone to stand in? Choose the teacher.</p>
        <div class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Search by number or name…"></div>
        <ul class="list" id="list"></ul></main>`;
      const draw = () => { const q = ($('#q').value || '').toLowerCase(); $('#list').innerHTML = B.teachers.filter(t => `${t.code} ${t.name}`.toLowerCase().includes(q)).map(t => `<li><button class="row" data-covert="${t.id}"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm">${esc(teacherLabel(t))}</span>${icon('chev', 'chev')}</button></li>`).join(''); };
      draw(); $('#q').addEventListener('input', draw); return;
    }
    const mine = IDX.lessons.filter(j => isLesson(cellAt(who, d, j)) && !isCont(who, d, j));
    const sel = state.coverSlot != null && mine.includes(state.coverSlot) ? state.coverSlot : mine.length === 1 ? mine[0] : null;
    let cands = '';
    if (sel != null) {
      const c = cellAt(who, d, sel), r = candidates(who, d, sel, c), L0 = cellLines('teachers', c) || ['', ''];
      const A = swapModel().find(l => l.d === d && l.p === sel && l.t.includes(who.code));
      const sh = A && A.t.length > 1 ? A.t : null;
      cands = `<div class="cvsel"${hlStyle(c, 'teachers')}><small>Lesson that needs someone</small><b>${esc(dayLabel(d))} · ${esc(IDX.P[sel].label)} · ${esc(IDX.P[sel].time)}${r.span > 1 ? ' · double' : ''}</b><strong>${esc(L0[0])}</strong>${L0[1] ? `<span>${esc(L0[1])}</span>` : ''}</div>` +
        (sh ? sharedNote(sh) : '') +
        `<h3 class="sect">2. Who can be there</h3>${coverSplit(r.free, d, r.cls, sel, [who.id], r)}`;
    }
    app.innerHTML = `${topBar('Get cover', esc(tLabel(who)), `<button class="txt-btn light" data-act="coverWho">Change</button>`)}
      <div class="seg wide-seg cvmodes"><button class="on" data-covermode="teacher">By teacher</button><button data-covermode="time">By day &amp; time</button><button data-covermode="plan">Absent teachers</button></div>
      <main class="page">
        <div class="stickdays">${dayTabs(d)}</div>
        <h3 class="sect">1. Tap the lesson that needs someone</h3>
        <div class="lessonpick">${mine.map(j => { const L = cellLines('teachers', cellAt(who, d, j)); let sp = 1; while ((who.grid[d] || [])[j + sp] === '^') sp++; const q = IDX.P[j + sp - 1];
          const tt = sp > 1 ? String(IDX.P[j].time).split(/\s*[-–]\s*/)[0] + '-' + String(q.time).split(/\s*[-–]\s*/).pop() : IDX.P[j].time;
          return `<button class="lp2 ${sel === j ? 'on' : ''}" data-coverslot="${j}"${hlStyle(cellAt(who, d, j), 'teachers')}>${lpCells(IDX.P[j].label + (sp > 1 ? '–' + q.label : ''), tt, sp > 1, L[0], L[1])}</button>`; }).join('') || `<p class="muted">No lessons on ${esc(dayLabel(d))}.</p>`}</div>
        ${cands}
      </main>`;
  }

  // ------------------------------------------------------------------ SWAP (its own tile): pick your lesson, see where it can go
  // a lesson to tap in Find cover / Swap: drawn like the day view - the time in its own bordered cell on the left,
  // the class big and the subject in its white box on the right
  const lpCells = (lab, time, dbl, top, sub) => `<span class="lpt"><b>${esc(lab)}</b>${dbl ? '<span class="dbltag">DBL</span>' : ''}<small>${esc(time || '')}</small></span>` +
    `<span class="lps"><span class="lpc">${esc(top || '')}</span>${sub ? `<span class="lpsub">${esc(sub)}</span>` : ''}</span>`;
  function renderSwap() {
    const me = meTeacher();
    if (state.swWho == null && !state.swPick && state.swday == null) { const last = store.get('swLast', null); if (last && IDX.byId[last.who]) { state.swWho = last.who; state.swday = last.d; state.swSlot = last.slot; } }
    const who = state.swPick ? null : (state.swWho ? IDX.byId[state.swWho] : me);
    if (state.swday == null) state.swday = defaultDay();
    const d = state.swday;
    if (!who) {
      app.innerHTML = `${topBar('Swap a lesson', 'Whose lesson?')}
        <main class="page"><p class="hint-box">Whose lesson do you want to swap? Choose the teacher.</p>
        <div class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Search by number or name…"></div>
        <ul class="list" id="list"></ul></main>`;
      const draw = () => { const q = ($('#q').value || '').toLowerCase(); $('#list').innerHTML = B.teachers.filter(t => `${t.code} ${t.name}`.toLowerCase().includes(q)).map(t => `<li><button class="row" data-swwho="${t.id}"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm"><b>${esc(teacherLabel(t))}</b></span>${icon('chev', 'chev')}</button></li>`).join(''); };
      draw(); $('#q').addEventListener('input', draw); return;
    }
    const mine = IDX.lessons.filter(j => isLesson(cellAt(who, d, j)) && !isCont(who, d, j));
    const sel = state.swSlot != null && mine.includes(state.swSlot) ? state.swSlot : null;
    store.set('swLast', { who: who.id, d, slot: sel });
    const body = sel != null ? swapBody(who.id, d, sel) : '';
    app.innerHTML = `${topBar('Swap a lesson', esc(tLabel(who)), `<button class="txt-btn light" data-act="swWho">Change</button>`)}
      <main class="page swpage">
        <div class="stickdays">${dayTabs(d)}</div>
        <h3 class="sect">1. Tap the lesson to swap</h3>
        <div class="lessonpick">${mine.map(j => { const c = cellAt(who, d, j); let sp = 1; while ((who.grid[d] || [])[j + sp] === '^') sp++; const q = IDX.P[j + sp - 1];
          const t0 = sp > 1 ? String(IDX.P[j].time).split(/\s*[-–]\s*/)[0] + '-' + String(q.time).split(/\s*[-–]\s*/).pop() : IDX.P[j].time;
          const cl = classesText(c.c) || '', sb = c.s ? [c.s, c.g].filter(Boolean).join(' ') : '';
          return `<button class="lp2 ${sel === j ? 'on' : ''}" data-swslot="${j}"${hlStyle(c, 'teachers')}>${lpCells(IDX.P[j].label + (sp > 1 ? '–' + q.label : ''), t0, sp > 1, cl || sb, cl ? sb : '')}</button>`; }).join('') || '<p class="muted">No lessons on this day.</p>'}</div>
        ${sel != null ? `<h3 class="sect">2. Where it can go</h3>${body}` : '<p class="hint-box">Tap one of the lessons above.</p>'}
      </main>`;
    if (sel != null) reapplySwapSel();
  }

  // ------------------------------------------------------------------ LIVE BOARD: every class at once, now and next
  // For a phone, a computer or a TV in the office: one tile per class with the lesson going on now and, beneath it,
  // the next lesson. Portrait or landscape, it refreshes itself. Tap a class to open its full timetable (day or week).
  function boardLesson(cls, d, j) {                     // the lesson a class has at day d, lesson j (start, end, cell)
    const row = cls.grid[d] || []; let k = j; while (k > 0 && row[k] === '^') k--;
    const c = row[k]; if (!isLesson(c)) return null;
    let e = k; while (row[e + 1] === '^') e++;
    return { c, k, e };
  }
  function boardNext(cls, d, after) {
    const row = cls.grid[d] || [];
    for (const p of IDX.lessons) { if (p <= after) continue; const c = row[p]; if (isLesson(c)) { let e = p; while (row[e + 1] === '^') e++; return { c, k: p, e }; } }
    return null;
  }
  const bTime = (k, e) => { const a = String(IDX.P[k].time || '').split(/\s*[-–]\s*/)[0], b = String(IDX.P[e].time || '').split(/\s*[-–]\s*/).pop(); return a && b ? a + '–' + b : (IDX.P[k].time || ''); };
  const bWho = c => teacherList(c.t).map(x => x.name).join(', ');
  function whereLine(t, d, cur, after) {               // { st: 'in'|'fr'|'off', now: '…', next: '…' }
    if (d < 0) return { st: 'off', now: 'No lessons today', next: '' };
    const L = cur >= 0 ? boardLesson(t, d, cur) : null;
    const N = boardNext(t, d, L ? L.e : after);
    const nx = N ? `Next: ${IDX.P[N.k].label}${N.e > N.k ? '–' + IDX.P[N.e].label : ''} · ${bTime(N.k, N.e)} · ${[classesText(N.c.c), N.c.s].filter(Boolean).join(' ')}${N.c.r ? ' · ' + N.c.r : ''}` : 'No more lessons today';
    if (L) return { st: 'in', now: `In ${classesText(L.c.c) || 'a lesson'} · ${L.c.s || ''}${L.c.r ? ' · ' + L.c.r : ''} · ${bTime(L.k, L.e)}${L.e > L.k ? ` · double (${cur > L.k ? '2nd' : '1st'} lesson)` : ''}`, short: `${classesText(L.c.c) || 'Lesson'} · ${L.c.s || ''}`, next: nx };
    if (cur >= 0) return { st: 'fr', now: 'Free now', short: 'Free', next: nx };
    return { st: 'off', now: 'No lesson going on now', short: '—', next: nx };
  }
  function boardFind() {                                // all teachers, each with where they are; tap one for the details
    const n = nowSlot(), d = n.d, cur = n.status === 'lesson' ? n.j : -1;
    const after = n.status === 'lesson' ? n.j : n.status === 'before' ? -1 : n.status === 'after' ? IDX.P.length : (n.j - 1);
    openSheet(`<div class="grab"></div><h3>${icon('search')} Find a teacher</h3>
      <div class="searchbox">${icon('search')}<input id="bdq" type="search" autocomplete="off" placeholder="Type a number or name…"></div>
      <div id="bdone"></div><ul class="wlist" id="bdlist"></ul>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const list = $('#bdlist'), one = $('#bdone'), q = $('#bdq');
    const draw = () => { const v = (q.value || '').trim().toLowerCase();
      list.innerHTML = B.teachers.filter(t => `${t.code} ${t.name} ${teacherLabel(t)}`.toLowerCase().includes(v)).sort((a, b) => natural(a.code, b.code)).map(t => { const w = whereLine(t, d, cur, after);
        return `<li><button type="button" data-bdwho="${esc(t.code)}"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm"><b>${esc(teacherLabel(t))}</b><small>${esc(w.st === 'in' ? w.short : w.next)}</small></span><i class="wst ${w.st}">${w.st === 'in' ? 'IN CLASS' : w.st === 'fr' ? 'FREE' : '—'}</i></button></li>`; }).join('') || '<li class="empty">No teacher matches.</li>'; };
    const show = code => { const t = IDX.tByCode[code]; if (!t) return; const w = whereLine(t, d, cur, after);
      one.innerHTML = `<div class="wbig"><h4>${esc(teacherLabel(t))}</h4><div class="wnow ${w.st}">${esc(w.now)}</div><p class="muted">${esc(w.next)}</p>
        <div class="btnrow">${w.st === 'in' ? `<button class="btn" data-act="bdHiOn" data-code="${esc(t.code)}">★ Show on the board</button>` : ''}<button class="btn ghost" data-act="bdOpenT" data-id="${esc(t.id)}">Open timetable</button></div></div>`;
      one.scrollIntoView({ block: 'nearest' }); };
    list.addEventListener('click', e => { const b = e.target.closest('[data-bdwho]'); if (b) show(b.dataset.bdwho); });
    one.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; e.stopPropagation();
      if (b.dataset.act === 'bdHiOn') { state.bdHi = { code: b.dataset.code, until: Date.now() + 60000, jump: true }; state.bdTurn = Date.now() + 50000; closeSheet(); render(); }
      if (b.dataset.act === 'bdOpenT') { closeSheet(); go('view/' + b.dataset.id); } });
    q.addEventListener('input', draw); draw();
  }
  // one border colour for each form / grade, the same for all its streams
  const LV_COL = { 1: '#00838F', 2: '#8D6E00', 3: '#0A8F3C', 4: '#D32F2F', 5: '#5D4037', 6: '#C2185B', 7: '#455A64', 8: '#827717', 9: '#000000', 10: '#1565C0', 11: '#E65100', 12: '#7B1FA2' };
  const lvOf = name => { const p = lvlParts(name); if (!p || !LV_COL[p.n]) return null; const n = +p.n;
    const word = n >= 10 || p.pre.startsWith('G') ? 'Grade' : p.pre.startsWith('F') || n <= 4 ? 'Form' : 'Grade';
    return { col: LV_COL[n], label: `${word} ${n}` }; };
  // ONE CARD of the board: the SUBJECT is always read whole, however many are taught together; nothing is cut or lies over it.
  // Many teachers: their names first, then their numbers, and only in a very small card how many they are.
  function fitCard(x, f) {
    const b = $('b', x), who = $('span[data-who]', x), sm = $('small', x), em = $('em', x); if (!b) return;
    const names = who ? who.textContent : '', codes = who ? who.dataset.who : '', n = codes ? codes.split(',').length : 0;
    const fits = () => x.scrollHeight <= x.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1 && (!who || who.scrollWidth <= who.clientWidth + 1);
    const go = (text, sizes, bare) => { if (who) who.textContent = text; if (sm) sm.style.display = bare ? 'none' : ''; if (em) em.style.display = bare ? 'none' : '';
      return sizes.some(k => { if (k < 1 && f * k < 6.5) return false; x.style.fontSize = k === 1 ? '' : k + 'em'; return fits(); }); };
    if (go(names, n > 3 ? [1, 0.92, 0.85, 0.78] : [1, 0.92, 0.85, 0.78, 0.7, 0.62])) return;
    if (n > 1 && go(codes, [1, 0.92, 0.85, 0.78, 0.7, 0.62, 0.55])) return;
    if (n > 1 && go(codes, [0.85, 0.7, 0.6, 0.5, 0.42], true)) return;
    if (go(n > 1 ? n + ' teachers' : names, [0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.36, 0.3], true)) return;
    x.style.overflowY = 'auto';                          // (never cut: at the very worst it can be slid)
  }
  // (the board's page of one form, grade or year)
  function lvStyles() {
    if (document.getElementById('lvst')) return;
    const st = document.createElement('style'); st.id = 'lvst';
    st.textContent = '.bdrows{display:flex!important;flex-direction:column}.bdrow{flex:1 1 0;min-height:0;display:flex;gap:inherit}.bdrow .bdtile{flex:1 1 0;min-width:0}.bdrow .bdnow{align-items:stretch;justify-content:safe center}.bdrow .bdnow>*{flex:0 0 auto}.bdrow .bdnow b,.bdrow .bdnow span{display:block;-webkit-line-clamp:none;overflow:visible;overflow-wrap:normal;word-break:normal;text-overflow:clip}.bdrow .bdnow b{line-height:1.2}' +
      '.bdtab{border-radius:10px!important;padding:0 14px;height:38px!important;border-color:var(--lv)!important;color:var(--lv)!important;font-size:15px}.bdtab small{font-size:.86em;font-weight:700}@media (max-width:899px){.bdtab:not(.on) small{display:none}}.bdtab.on{background:var(--lv)!important;color:#fff!important}' +
      '.bdshort .bdtab{height:26px!important;font-size:12px;padding:0 9px}' +
      '.bdtile.lv:not(.bdhi){border:4px solid var(--lv)!important}.bdtile.lv h4 span{background:var(--lv);color:#fff;border-radius:6px;padding:0 .45em}' +
      '.bdpager.bdp2{display:flex;flex-wrap:wrap;gap:6px;align-items:stretch;justify-content:flex-start}.bdlv{flex:1 1 100%;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:6px}.bdtools{display:flex;gap:6px;flex:1 1 100%;align-items:center}.bdtools .btn{margin:0}' +
      '.bdlb{min-width:0;min-height:48px;padding:4px 3px;border:2.5px solid var(--lv,#5A6B8F);border-radius:12px;background:#fff;color:#12284C;font-family:Poppins,Arial;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15}.bdlb b{font-size:clamp(13px,3.7vw,18px);font-weight:800;max-width:100%;overflow-wrap:anywhere;text-align:center}.bdlb small{font-size:clamp(10.5px,2.9vw,12px);font-weight:600;white-space:nowrap}' +
      '.bdlb.on:not(.all){background:var(--lv);color:#fff}.bdlb.all.on{background:#12284C;border-color:#12284C;color:#fff}.bdlb.stay{box-shadow:0 0 0 3px #F2C94C}' +
      '@media (min-width:700px){.bdlv{flex:1 1 0}.bdtools{flex:0 0 auto}.bdpager.bdp2{flex-wrap:nowrap}}.bdshort .bdlb{min-height:32px;flex-direction:row;gap:6px}.bdshort .bdlb b{font-size:14px}.bdshort .bdlb small{display:none}' +
      'html.theme-dark .bdlb:not(.on){background:#17233B;color:#F3F5FA}html.theme-dark .bdlb.all.on{background:#C9A227;border-color:#C9A227;color:#12284C}' +
      '.lvkey{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}.lvkey span{border:3px solid var(--lv);border-radius:8px;background:#fff;color:#000;font-size:13px;font-weight:800;padding:1px 8px}';
    document.head.appendChild(st);
  }
  function renderBoard() {
    lvStyles();
    const n = nowSlot(), d = n.d;
    const clock = NOW().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const short = innerHeight < 520;                     // a phone held sideways: little height, so less on each tile
    const head = (sub) => `<header class="vtop bdtop${short ? ' bdshort' : ''}"><div class="vtitles"><h2>Live board</h2><p>${sub}</p></div><b class="bdclock">${esc(clock)}</b>
      <button class="btn small ghost" data-act="boardFull">${icon('rotate')} <span>${document.fullscreenElement ? 'Exit full screen' : 'Full screen'}</span></button></header>`;
    // demo, outside lessons: the truth first, and one button to see how the board looks while lessons are going on
    const exTxt = NOW().toLocaleDateString('en-GB', { weekday: 'long' }), ex = !DEMO_SHIFT ? '' : BD_EX ? `<div class="bdex on"><span><b>EXAMPLE</b> · ${esc(exTxt)} ${esc(clock)}, not the time now</span><button class="btn small" data-act="bdEx">Show what is happening now</button></div>`
      : n.status === 'lesson' ? '' : `<div class="bdex"><span>This is the real time: no lesson is going on now.</span><button class="btn small" data-act="bdEx">▶ See it during lessons</button></div>`;
    if (d < 0) { app.innerHTML = `${head(`${esc(NOW().toLocaleDateString('en-GB', { weekday: 'long' }))} · no lessons today`)}<main class="page">${ex}<p class="hint-box">There are no lessons today. The board fills in by itself on a school day.</p></main>`; state.bdShown = Date.now(); return; }
    const cur = n.status === 'lesson' ? n.j : -1;
    const after = n.status === 'lesson' ? n.j : n.status === 'before' ? -1 : n.status === 'after' ? IDX.P.length : (n.j - 1);
    const nowTxt = n.status === 'lesson' ? `${esc(IDX.P[n.j].label)} · ${esc(IDX.P[n.j].time || '')}`
      : n.status === 'break' ? `${esc(IDX.P[n.j].label || 'Break')} · until ${esc(String(IDX.P[n.j].time || '').split(/\s*[-–]\s*/).pop())}`
      : n.status === 'before' ? 'Before the first lesson' : n.status === 'after' ? 'Lessons are over for today' : 'Between lessons';
    let busy = 0;
    const HI = state.bdHi && Date.now() < state.bdHi.until ? IDX.tByCode[state.bdHi.code] || null : null;
    if (!HI) state.bdHi = null;
    const tile = cls => {
      const L = cur >= 0 ? boardLesson(cls, d, cur) : null;
      const hi = L && HI && String(L.c.t || '').split(',').map(x => x.trim()).includes(String(HI.code));
      const nowH = L ? `<div class="bdnow"${hlStyle(L.c, 'classes', cls.name)}>${hi ? `<span class="bdhitag">★ ${esc(teacherLabel(HI))}</span>` : ''}<small>NOW · ${esc(bTime(L.k, L.e))}</small><b>${esc(L.c.s || 'Lesson').replace(/\/(?=\S)/g, '/<wbr>')}</b><span data-who="${esc(String(L.c.t || '').split(',').map(x => x.trim()).filter(Boolean).join(', '))}">${esc(bWho(L.c) || '—')}</span>${L.c.r ? `<em>${esc(L.c.r)}</em>` : ''}</div>`
        : `<div class="bdnow bdfree"><small>NOW</small><b>${n.status === 'break' ? 'Break' : n.status === 'lesson' ? 'No lesson' : n.status === 'after' ? 'Done for today' : '—'}</b></div>`;
      const dbl = L && L.e > L.k ? `<i class="bddbl">DOUBLE${cur > L.k ? ' · 2nd' : ' · 1st'}</i>` : '';      // a double shows it on both of its lessons
      const lv = lvOf(cls.name);
      return `<button class="bdtile${hi ? ' bdhi' : ''}${lv ? ' lv' : ''}"${` style="${lv ? `--lv:${lv.col};` : ''}${L && String(L.c.s || '').length > 22 ? 'flex-grow:1.5' : ''}"`} data-go="view/${esc(cls.id)}"${cur >= 0 ? ` data-vfocus="${d}|${cur}"` : ''}><h4><span>${esc(cls.name)}</span>${dbl}</h4>${nowH}</button>`;
    };
    // EACH form, grade or year has a page of its own, named as the school writes it, and its classes fill that page: few classes = big
    // cards. Only a group too large to be read on this screen goes on to a second page. The pages turn by themselves.
    const tl = c => { const g = gradeOf(c.name), q = lvlParts(c.name); return /\|\*$/.test(g) && q ? q.pre + '|' + q.n : g; };
    let gs = [...new Set([...(IDX.grades || []), ...B.classes.map(c => gradeOf(c.name))])].map(g => ({ g, c: B.classes.filter(c => gradeOf(c.name) === g) })).filter(x => x.c.length);
    { const f = x => /^\s*f(orm|\s*\d)/i.test(gradeName(x.g)) ? 1 : 0; gs.sort((a, b) => f(a) - f(b)); }      // G10, G11 …, then FORM 3, FORM 4
    const LV = gs.flatMap(({ g, c }) => [...new Set(c.map(tl))].map(k => { const own = c.filter(x => tl(x) === k), q = lvlParts(own[0].name); return { lv: k, n: q ? +q.n : 0, all: own.length, lab: k === g ? gradeName(g) : (q.pre + q.sep + q.n).trim(), col: (lvOf(own[0].name) || {}).col || '#12284C' }; }).sort((a, b) => a.n - b.n));
    if (state.bdStay != null && LV.some(q => q.lv === state.bdStay)) gs = gs.flatMap(x => { const own = x.c.filter(c => tl(c) === state.bdStay); return own.length ? [{ g: state.bdStay, c: own }] : [x]; });      // a tapped level is alone on its page
    const most = Math.max(4, Math.floor((innerWidth - 16) / (innerWidth < 600 ? 112 : 150)) * Math.max(1, Math.floor((innerHeight - (short ? 110 : 230)) / (short ? 95 : 92))));
    const PG = gs.flatMap(({ g, c }) => { const k = Math.ceil(c.length / most), per = Math.ceil(c.length / k); return Array.from({ length: k }, (_, q) => ({ lv: g, k, q, all: c.length, lab: gradeName(g), name: gradeName(g) + (k > 1 ? ` (${q + 1})` : ''), of: c.length, c: c.slice(q * per, q * per + per), col: (lvOf(c[0].name) || {}).col || '#12284C' })); });
    const pages = state.bdPages = Math.max(1, PG.length);
    if (state.bdPage == null || state.bdPage >= pages || (state.bdPage < 0 && state.bdStay == null)) state.bdPage = 0;
    if (HI && state.bdHi.jump) {                         // a teacher was picked: go to the page with the class they are in
      state.bdHi.jump = false; let hit = null; const at = PG.findIndex(q => q.c.some(c => { const L = cur >= 0 ? boardLesson(c, d, cur) : null; const y = L && String(L.c.t || '').split(',').map(x => x.trim()).includes(String(HI.code)); if (y) hit = c; return y; }));
      if (at >= 0 && PG[at].lv !== tl(hit)) { state.bdStay = tl(hit); state.bdPage = -1; return renderBoard(); }
      if (at >= 0) { state.bdPage = at; state.bdStay = PG[at].lv; }
    }
    if (state.bdStay != null) { const own = PG.map((q, i) => i).filter(i => PG[i].lv === state.bdStay); if (!own.length) state.bdStay = null; else if (!own.includes(state.bdPage)) state.bdPage = own[0]; }      // a level was tapped: its page stays
    const pg = state.bdPage, here = PG[pg] || { name: '', of: 0, c: [], col: '#12284C' }, list = here.c;
    B.classes.forEach(c => { if (cur >= 0 && boardLesson(c, d, cur)) busy++; });
    const secs = store.get('bdSecs', 10);
    const FIND = `<button class="btn small" data-act="bdFind">${icon('search')} Find a teacher</button>`;
    // EVERY LEVEL IN ONE STRAIGHT ROW, as the school names it: one tap opens its page and stays there; "All" lets the pages turn by themselves again
    const n1 = LV.length + 1, per = innerWidth >= 700 || n1 <= 5 ? n1 : Math.min(5, Math.ceil(n1 / 2)), many = LV.length > 1 || pages > 1, stay = state.bdStay;
    const pager = many ? `<div class="bdpager bdp2"><div class="bdlv" style="--n:${per}" role="group" aria-label="Forms, grades and years"><button class="bdlb all ${stay == null ? 'on' : ''}" data-bdlv="" aria-pressed="${stay == null}"><b>${stay == null ? '⏵ All' : 'All'}</b><small>turning</small></button>
      ${LV.map(q => { const on = here.c.some(c => tl(c) === q.lv), multi = on && here.k > 1; return `<button class="bdlb ${on ? 'on' : ''}${on && stay != null ? ' stay' : ''}" style="--lv:${q.col}" data-bdlv="${esc(q.lv)}" aria-pressed="${on}" aria-label="${esc(q.lab)}, ${q.all} class${q.all === 1 ? '' : 'es'}"><b>${esc(q.lab)}</b><small>${multi ? `page ${here.q + 1} of ${here.k}` : `${q.all} class${q.all === 1 ? '' : 'es'}`}</small></button>`; }).join('')}</div>
      <div class="bdtools">${FIND}<button class="btn small ghost bdsecs" data-act="bdSecs">⏱ ${secs} s a page</button></div></div>` : '';
    const count = cur >= 0 ? ` · ${busy} of ${B.classes.length} classes in a lesson` : '';
    app.innerHTML = `${head(`${esc(dayLabel(d))} · ${nowTxt}${count}`)}
      <main class="page wide bdpage${short ? ' bdshort' : ''}">${ex}${HI || !many ? `<div class="bdfind">${!many ? FIND : ''}${HI ? `<div class="bdhibar"><b>★ ${esc(teacherLabel(HI))}</b><span>${esc(whereLine(HI, d, cur, after).now)}</span><button class="btn small ghost" data-act="bdHiOff" aria-label="Stop showing">✕</button></div>` : ''}</div>` : ''}${pager}<div class="bdgrid bdfit bdrows"></div></main>`;
    const g = $('.bdfit');
    if (g && list.length) {                             // the classes of this page fill the screen: no scrolling, letters as big as they can be
      const bar = document.getElementById('brandbar'), bottom = bar && bar.offsetHeight ? innerHeight - bar.getBoundingClientRect().top : 0, N = list.length;
      const W = g.clientWidth, h = Math.max(short ? 48 : 70, innerHeight - g.getBoundingClientRect().top - bottom - 6);
      let best = { f: 0, rows: 1 };                      // the number of rows that gives the biggest letters; a full last row is preferred
      for (let rows = 1; rows <= N; rows++) { const cols = Math.ceil(N / rows), f = Math.min(h / rows / (short ? 4.2 : 6.4), W / cols / 10) * (N % rows ? 0.93 : 1); if (f > best.f) best = { f, rows }; }
      const { rows } = best, base = Math.floor(N / rows), more = N % rows; let at = 0;
      g.style.height = h + 'px';
      g.innerHTML = Array.from({ length: rows }, (_, q) => { const k = base + (q < more ? 1 : 0), part = list.slice(at, at + k); at += k; return `<div class="bdrow">${part.map(tile).join('')}</div>`; }).join('');
      const cols = base + (more ? 1 : 0); let f = Math.max(8, Math.min(h / rows / (short ? 4.2 : 6.4), W / cols / 7.6, 74));
      const over = () => $$('.bdtile h4 span', g).some(e => e.scrollWidth > e.clientWidth + 1);
      for (let q = 0; q < 14; q++) { g.style.fontSize = f.toFixed(1) + 'px'; if (f <= 9 || !over()) break; f = Math.max(9, f * 0.92); }      // the class name is whole
      $$('.bdnow', g).forEach(x => { fitCard(x, f); const t = $('small', x); if (t) for (const k of [0.6, 0.52, 0.45, 0.38]) { if (t.scrollWidth <= t.clientWidth + 1) break; t.style.fontSize = k + 'em'; } });
    }
    state.bdShown = Date.now(); if (!state.bdTurn) state.bdTurn = Date.now();
    boardAwake(true);
  }
  let BOARD_LOCK = null;                                 // keep the screen on while the board is showing (TV, office PC)
  async function boardAwake(on) {
    try {
      if (on && !BOARD_LOCK && navigator.wakeLock && document.visibilityState === 'visible') { BOARD_LOCK = await navigator.wakeLock.request('screen'); BOARD_LOCK.addEventListener('release', () => { BOARD_LOCK = null; }); }
      if (!on && BOARD_LOCK) { const l = BOARD_LOCK; BOARD_LOCK = null; await l.release(); }
    } catch { BOARD_LOCK = null; }
  }

  // ------------------------------------------------------------------ WHERE IS… : all teachers first, pick one, see where they are
  function renderWhere() {
    if (!state.slot) state.slot = defaultSlot();
    const { d, j } = state.slot, n = nowSlot();
    const W = (state.whereSet || []).map(id => IDX.byId[id]).filter(Boolean);
    const t = W[0] || null;
    if (!t || state.wherePick) {
      app.innerHTML = `${topBar('Find a teacher', W.length ? 'Add another teacher' : 'Pick a teacher', W.length ? `<button class="txt-btn light" data-act="wBack">Done</button>` : '')}
        <main class="page">
          <div class="wstick"><div class="searchbox">${icon('search')}<input id="q" type="search" autocomplete="off" placeholder="Type a teacher's number or name…" value="${esc(state.query.where || '')}"></div></div>
          <ul class="list wpick" id="list"></ul>
        </main>`;
      const draw = () => {
        const q = (state.query.where || '').trim().toLowerCase();
        $('#list').innerHTML = B.teachers.filter(x => `${x.code} ${x.name}`.toLowerCase().includes(q)).sort((a, b) => natural(a.code, b.code))
          .map(x => `<li><button class="row" data-wwho="${esc(x.id)}"><span class="av av-teachers">${esc(String(x.code).slice(0, 4))}</span><span class="nm"><b>${esc(teacherLabel(x))}</b>${W.some(y => y.id === x.id) ? '<small class="wadded">✓ already in your list</small>' : ''}</span>${icon('chev', 'chev')}</button></li>`).join('') || '<li class="empty">No teacher matches.</li>';
      };
      draw();
      $('#q').addEventListener('input', e => { state.query.where = e.target.value; draw(); });
      return;
    }
    const one = tt => { let jj = j; while (jj > 0 && cellAt(tt, d, jj) === '^') jj--; const c = cellAt(tt, d, jj);
      const cls = isLesson(c) ? classesText(c.c) : '', subj = isLesson(c) ? [c.s, c.g].filter(Boolean).join(' ') : '';
      return `<li class="wli"><button class="row wrow" data-go="view/${esc(tt.id)}" data-vfocus="${d}|${j}"><span class="av av-teachers">${esc(String(tt.code).slice(0, 4))}</span>
          <span class="nm"><b class="wname">${esc(teacherLabel(tt))}</b>
          ${isLesson(c) ? `<span class="wh"><i class="wcls">${icon('classes')}${nbc(cls || '—')}</i><i class="wsub"${hlStyle(c, 'teachers')}>${esc(subj || 'Lesson')}</i>${c.r ? `<i class="wroom">${esc(c.r)}</i>` : ''}</span>`
            : isOff(c) ? `<span class="wh"><i class="wx">${offTxt(c)}</i></span>` : '<span class="wh"><i class="wfree">Free</i></span>'}
          <small class="wno">Tap to see the full timetable</small></span>${icon('chev', 'chev')}</button>${W.length > 1 ? `<button class="wdel" data-wdel="${esc(tt.id)}" aria-label="Remove">✕</button>` : ''}</li>`; };
    app.innerHTML = `${topBar('Find a teacher', W.length > 1 ? W.length + ' teachers' : esc(tLabel(t)), `<button class="txt-btn light" data-act="wAll">Clear</button>`)}
      <main class="page">
        <h3 class="sect">${esc(dayLabel(d))} · ${esc(pLabel(j))}${n.d === d && n.j === j && n.status === 'lesson' ? ' <span class="curtag">● CURRENT LESSON</span>' : ''}</h3>
        <ul class="list wmulti">${W.map(one).join('')}</ul>
        <button class="btn wide ghost" data-act="wAdd">＋ Add another teacher</button>
        <h3 class="sect">Another day or lesson</h3>
        ${dayTabs(d, 'sday')}${slotPicker(j)}
      </main>`;
  }


  // ------------------------------------------------------------------ STAFF ANALYSIS (principal's view)
  const baseSubj0 = x => { let v = String(x || '').trim(); for (let i = 0; i < 2; i++) v = v.replace(/\s*\d+$/, '').replace(/(?:\s+|\s*[-(]\s*)(?:D\s*\/\s*D(?:BL|OUBLE)|DBL|DOUBLE|D)\s*\)?\.?$/i, '').trim(); return v || String(x || '').trim() || 'Unnamed'; };
  // A double written stuck to the name (GHCD, TECHD, PHD, ...THRDOUBLE) is the SAME subject as the single the same teacher
  // teaches the same class(es) (GHC, TECH, PH, ...THR): worked out once per timetable from the teachers' own lessons.
  let SUBJ_CANON = {};
  function buildCanon() {
    const m = {}, grp = {};
    (B && B.teachers || []).forEach(t => (t.grid || []).forEach(row => (row || []).forEach(c => { if (!c || typeof c !== 'object' || !c.s) return;
      const k = t.code + '|' + String(c.c || '').split(',').map(x => x.trim()).sort().join(','); (grp[k] || (grp[k] = new Set())).add(baseSubj0(c.s)); })));
    Object.values(grp).forEach(set => { const L = [...set];
      L.forEach(x => { const mm = x.match(/^(.*?[A-Z.)])(?:DOUBLE|DBL|D)$/i); if (!mm) return; const stem = mm[1].trim();
        const y = L.find(z => z !== x && (z.toUpperCase() === stem.toUpperCase() || (z.toUpperCase().startsWith(stem.toUpperCase()) && z.length - stem.length <= 2 && !/(?:DOUBLE|DBL|D)$/i.test(z))));
        if (y) m[x] = y; }); });
    return m;
  }
  const baseSubj = x => { const v = baseSubj0(x); return SUBJ_CANON[v] || v; };
  const classOrder = () => { const m = {}; B.classes.forEach((c, i) => { m[c.name] = i; }); return m; };
  function analyse(t) {
    if (t._an) return t._an;
    const subj = {}, cls = {}, perDay = IDX.D.map(() => 0), grp = {}; let total = 0, doubles = 0;
    const ord0 = classOrder(), rank0 = n => ord0[n] ?? 99999;
    IDX.D.forEach((_, d) => IDX.lessons.forEach(j => {
      const c = cellAt(t, d, j); if (!isLesson(c) || isXL(c)) return;
      total++; perDay[d]++;
      const sn = baseSubj(c.s);
      // one GROUP = one subject taught to one class or one set of classes together (CHEM 4L1-4L5 = ONE class, not five)
      const gcl = String(c.c || '').split(',').map(x => x.trim()).filter(Boolean).sort((a, b) => rank0(a) - rank0(b));
      const gk = sn + '|' + gcl.join(','); const G = grp[gk] || (grp[gk] = { s: sn, cl: gcl, n: 0, dbl: 0, dp: 0 }); G.n++;
      const S = subj[sn] || (subj[sn] = { name: sn, periods: 0, doubles: 0, classes: {}, g: {} });
      S.periods++; S.g[gk] = G;
      if (!isCont(t, d, j) && isDoubleStart(t, d, j)) { S.doubles++; doubles++; let sp = 1; while ((t.grid[d] || [])[j + sp] === '^') sp++; G.dbl++; G.dp += sp; S.dp = (S.dp || 0) + sp; }
      String(c.c || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => {
        S.classes[x] = (S.classes[x] || 0) + 1;
        const C = cls[x] || (cls[x] = { name: x, periods: 0, subjects: {} });
        C.periods++; C.subjects[sn] = (C.subjects[sn] || 0) + 1;
      });
    }));
    const ord = classOrder(), rank = n => ord[n] ?? 99999;
    const subjects = Object.values(subj).sort((a, b) => b.periods - a.periods || natural(a.name, b.name));
    subjects.forEach(S => { S.list = Object.entries(S.classes).sort((a, b) => rank(a[0]) - rank(b[0])); S.groups = Object.values(S.g).sort((a, b) => rank(a.cl[0]) - rank(b.cl[0])); });
    const classes = Object.values(cls).sort((a, b) => rank(a.name) - rank(b.name));
    const groups = Object.values(grp).sort((a, b) => rank(a.cl[0]) - rank(b.cl[0]) || natural(a.s, b.s));
    return (t._an = { total, doubles, perDay, subjects, classes, groups });
  }
  // TEACHER'S LESSONS, to confirm: "1. CHEM 3V - 5 lessons" … "Total - 13 lessons" (a combined lesson is one line, counted once)
  function lessonSummary(t) {
    const m = {}, ord = classOrder(), rank = n => ord[n] ?? 99999; let total = 0;
    IDX.D.forEach((_, d) => IDX.lessons.forEach(j => {
      const c = cellAt(t, d, j); if (!isLesson(c)) return; total++;
      const cl = String(c.c || '').split(',').map(x => x.trim()).filter(Boolean).sort((a, b) => rank(a) - rank(b));
      const sn = baseSubj(c.s), k = sn + '|' + cl.join(',');
      (m[k] || (m[k] = { s: sn, cl, n: 0 })).n++;
    }));
    const rows = Object.values(m).sort((a, b) => rank(a.cl[0]) - rank(b.cl[0]) || natural(a.s, b.s));
    const ls = n => `${n} lesson${n === 1 ? '' : 's'}`;
    return `<div class="tclasses lsum"><b>Lessons taught</b><ol>${rows.map(r => `<li><span class="lsj">${escBr(String(r.s || '').toUpperCase())}</span> <span class="lcl">${esc(r.cl.map(classShort).join(', ') || '—')}</span> – <b>${ls(r.n)}</b></li>`).join('')}</ol><p class="ltot">Total – <b>${ls(total)}</b></p></div>`;
  }
  const hueStyle = n => ` style="--hl:${subjHue(n)}"`;
  const clsText = list => list.map(([n, k]) => `${esc(n)} <i>(${k})</i>`).join(', ') || '<span class="muted">—</span>';
  const brk = G => G.dbl ? ` = ${G.n - G.dp} single + ${G.dbl} double${G.dbl > 1 ? 's' : ''} (${G.dp})` : '';
  const grpText = groups => (groups || []).map(G => `<span class="gtx"><b>${nbc(G.cl.join(', ') || '—')}</b> <i>(${G.n})</i></span>`).join('') || '<span class="muted">—</span>';
  function subjectIndex() {
    const m = {};
    B.teachers.forEach(t => analyse(t).subjects.forEach(S => {
      const e = m[S.name] || (m[S.name] = { name: S.name, periods: 0, teachers: [], classes: new Set() });
      e.periods += S.periods; e.teachers.push({ t, S }); S.list.forEach(([n]) => e.classes.add(n));
    }));
    return Object.values(m).sort((a, b) => natural(a.name, b.name));
  }
  function renderAnalysis() {
    const A = state.an, rows = B.teachers.map(t => ({ t, a: analyse(t) }));
    const loads = rows.map(r => r.a.total), max = Math.max(1, ...loads), sum = loads.reduce((x, y) => x + y, 0);
    const avg = rows.length ? Math.round(sum / rows.length * 10) / 10 : 0;
    const subs = subjectIndex();
    document.title = 'Staff analysis';
    app.innerHTML = `${topBar('Staff workload', 'Subjects, classes and teaching load', `<button class="icon-btn" data-act="csv" aria-label="Download Excel">${icon('save')}</button>`)}
      <main class="page wide">
        <div class="stats"><div><b>${rows.length}</b><small>teachers</small></div><div><b>${sum}</b><small>lessons / week</small></div><div><b>${avg}</b><small>average load</small></div><div><b>${max}</b><small>highest load</small></div></div>
        <div class="seg wide-seg four"><button class="${A.tab === 'teachers' ? 'on' : ''}" data-antab="teachers">Teachers</button><button class="${A.tab === 'subjects' ? 'on' : ''}" data-antab="subjects">Subject analysis</button><button class="${A.tab === 'classes' ? 'on' : ''}" data-antab="classes">Classes</button></div>
        <div class="anbtns"><button class="btn small" data-act="csv">${icon('save')} Teachers (CSV)</button><button class="btn small" data-act="printReport">${icon('print')} Print staff report</button><button class="btn small ghost" data-act="print">${icon('print')} Print this view</button></div>
        <div id="anbody"></div>
      </main>`;
    const draw = () => {
      const box = $('#anbody'); if (!box) return;
      if (A.tab === 'sessions') A.tab = 'teachers';
      if (A.tab === 'classes') return drawClassList(box);
      if (A.tab === 'subjects') {
        const CM = classModel();
        const sumOf = x => { const cl = CM.classes.filter(c => c.subj[x.name]); return { cl, les: cl.reduce((a, c) => a + c.subj[x.name].periods, 0) }; };
        box.innerHTML = `<div class="sachips">${[...subs].sort((a, b) => (a.name.length > 14) - (b.name.length > 14)).map(x => `<button class="${[x.name.length > 14 ? 'long' : '', A.q && A.q.toLowerCase() === x.name.toLowerCase() ? 'on' : ''].join(' ').trim()}" data-sapick="${esc(x.name)}">${esc(x.name).replace(/\//g, '/<wbr>')}</button>`).join('')}</div>
          <div class="searchbox">${icon('search')}<input id="aq" type="search" placeholder="Search a subject… or tap one above" value="${esc(A.q)}"></div><div id="alist"></div>`;
        const dr = () => {
          const q = (A.q || '').toLowerCase();
          $('#alist').innerHTML = subs.filter(x => !q || x.name.toLowerCase().includes(q)).map(x => { const Z = sumOf(x); return `<section class="subcard"${hueStyle(x.name)}>
            <h3>${esc(x.name)}<span>${x.teachers.length} teacher${x.teachers.length === 1 ? '' : 's'} · ${Z.cl.length} class${Z.cl.length === 1 ? '' : 'es'} · ${Z.les} class lessons / week</span></h3>
            <h4 class="sah">Who teaches ${esc(x.name)}</h4>
            <table class="atable"><thead><tr><th>Teacher</th><th>Classes (lessons each)</th><th>Singles</th><th>Doubles</th><th>Total</th></tr></thead><tbody>${x.teachers.sort((a, b) => b.S.periods - a.S.periods).map(({ t, S }) => `<tr data-go="analysis/${esc(t.id)}"><td><b>${esc(teacherLabel(t))}</b></td><td>${grpText(S.groups)}</td><td class="n">${S.periods - (S.dp || 0)}</td><td class="n">${S.doubles || '–'}</td><td class="n"><b>${S.periods}</b></td></tr>`).join('')}</tbody></table>
            <details class="sacls"><summary>Classes taking ${esc(x.name)} · ${Z.cl.length}</summary><table class="atable"><thead><tr><th>Class</th><th>Lessons / week</th><th>Teacher(s)</th></tr></thead><tbody>${Z.cl.map(c => `<tr data-go="view/${esc(c.id)}"><td><b>${esc(c.name)}</b></td><td class="n">${c.subj[x.name].periods}</td><td>${teachersOf(c, x.name, true)}</td></tr>`).join('')}</tbody></table></details></section>`; }).join('') || '<p class="muted">Nothing matches.</p>';
        };
        dr(); $('#aq').addEventListener('input', e => { A.q = e.target.value; dr(); });
        $$('[data-sapick]').forEach(b => b.addEventListener('click', () => { A.q = A.q === b.dataset.sapick ? '' : b.dataset.sapick; draw(); }));
        return;
      }
      box.innerHTML = `<div class="searchbox">${icon('search')}<input id="aq" type="search" placeholder="Search teacher or subject…" value="${esc(A.q)}"></div>
        ${A.subj === 'all' ? `<h3 class="sect">All subjects · ${subs.length} <small class="muted">· tap one to see who teaches it</small></h3>
          <ol class="svlist" id="schips">${subs.map(x => `<li><button data-s="${esc(x.name)}"><span class="svn">${esc(x.name)}</span><small>${x.teachers.length} teacher${x.teachers.length === 1 ? '' : 's'} · ${x.periods} lessons</small><i class="svgo">Show teachers ›</i></button></li>`).join('')}</ol>`
        : (() => { const x = subs.find(y => y.name === A.subj); return `<div class="svpick"><button class="btn small ghost" data-s="all" id="svback">‹ All subjects</button><div><b>${esc(A.subj)}</b><small>${x ? `${x.teachers.length} teacher${x.teachers.length === 1 ? '' : 's'} · ${x.periods} lessons a week` : ''}</small></div></div>`; })()}
        <div class="sortrow">Sort by <select id="asort"><option value="name">Teacher number / name</option><option value="high">Load: highest first</option><option value="low">Load: lowest first</option><option value="subj">Main subject</option></select></div>
        <div id="alist"></div>`;
      $('#asort').value = A.sort;
      const dr = () => {
        const q = (A.q || '').toLowerCase();
        let list = rows.filter(r => (A.subj === 'all' || r.a.subjects.some(S => S.name === A.subj)) &&
          (!q || `${r.t.code} ${r.t.name} ${r.a.subjects.map(S => S.name).join(' ')}`.toLowerCase().includes(q)));
        list = list.slice().sort((x, y) => A.sort === 'high' ? y.a.total - x.a.total : A.sort === 'low' ? x.a.total - y.a.total :
          A.sort === 'subj' ? natural(x.a.subjects[0]?.name || 'zzz', y.a.subjects[0]?.name || 'zzz') || natural(x.t.code, y.t.code) : natural(x.t.code, y.t.code));
        $('#alist').innerHTML = list.map(({ t, a }) => `<button class="acard" data-go="analysis/${esc(t.id)}">
          <div class="ahead"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm"><b>${esc(teacherLabel(t))}</b><small>${t.name ? 'No. ' + esc(t.code) + ' · ' : ''}${a.subjects.length} subject${a.subjects.length === 1 ? '' : 's'} · ${a.groups.length} class${a.groups.length === 1 ? '' : 'es'}</small></span>
          <span class="load"><b>${a.total}</b><small>lessons/wk</small></span></div>
          <div class="bar"><i style="width:${Math.round(a.total / max * 100)}%"></i></div>
          <div class="asubj">${a.subjects.map(S => `<em${hueStyle(S.name)}>${esc(S.name)} <b>${S.periods}</b></em>`).join('') || '<span class="muted">No lessons</span>'}</div>
          <div class="acls"><b>Classes:</b> ${a.classes.map(C => esc(C.name)).join(', ') || '—'}</div></button>`).join('') || '<p class="muted">No teacher matches.</p>';
      };
      dr();
      $('#aq').addEventListener('input', e => { A.q = e.target.value; dr(); });
      $('#asort').addEventListener('change', e => { A.sort = e.target.value; dr(); });
      $$('#schips [data-s], #svback').forEach(b => b.addEventListener('click', () => { A.subj = b.dataset.s; A.q = ''; draw(); window.scrollTo(0, 0); }));
    };
    draw();
    $$('[data-antab]').forEach(b => b.addEventListener('click', () => { A.tab = b.dataset.antab; A.q = ''; renderAnalysis(); }));
  }

  // ------------------------------------------------------------------ SESSIONS per subject, FORM-wise and CLASS-wise + CLASS profiles
  const tShort = cd => { const t = IDX.tByCode[cd]; return t ? (t.name || (/^\d+$/.test(cd) ? 'Tr ' + cd : cd)) : cd; };
  function classModel() {
    if (IDX.cm) return IDX.cm;
    const subjSet = new Set();
    const classes = B.classes.map(c => {
      const subj = {}; let total = 0;
      IDX.D.forEach((_, d) => IDX.lessons.forEach(j => {
        const c0 = cellAt(c, d, j); if (!isLesson(c0) || isXL(c0)) return;
        total++; const sn = baseSubj(c0.s); subjSet.add(sn);
        const S = subj[sn] || (subj[sn] = { name: sn, periods: 0, teachers: {} }); S.periods++;
        String(c0.t || '').split(',').map(x => x.trim()).filter(Boolean).forEach(cd => { S.teachers[cd] = (S.teachers[cd] || 0) + 1; });
      }));
      return { item: c, id: c.id, name: c.name, grade: gradeOf(c.name), subj, total };
    });
    const grades = [...IDX.grades]; if (classes.some(c => !c.grade)) grades.push('');
    const groups = grades.map(g => ({ g, label: gradeName(g), cls: classes.filter(c => c.grade === g) })).filter(x => x.cls.length);
    return (IDX.cm = { classes, groups, subjects: [...subjSet].sort(natural) });
  }
  const sess = (c, sn) => c.subj[sn] ? c.subj[sn].periods : 0;
  const teachersOf = (c, sn, withN) => { const S = c.subj[sn]; if (!S) return '<span class="muted">—</span>'; const e = Object.entries(S.teachers).sort((a, b) => b[1] - a[1]);
    return e.map(([cd, n]) => `<b>${esc(tShort(cd))}</b>${withN && e.length > 1 ? ` <i>(${n})</i>` : ''}`).join(', ') || '<span class="muted">not assigned</span>'; };
  function drawSessions(box) {
    const A = state.an, M = classModel();
    if (A.sub !== 'all' && !M.subjects.includes(A.sub)) A.sub = 'all';
    box.innerHTML = `<div class="seg wide-seg"><button class="${A.sm === 'form' ? 'on' : ''}" data-sm="form">Form-wise</button><button class="${A.sm === 'class' ? 'on' : ''}" data-sm="class">Class-wise</button></div>
      <div class="chips" id="schips">${['all', ...M.subjects].map(n => `<button class="chip ${A.sub === n ? 'on' : ''}" data-sub="${esc(n)}">${n === 'all' ? 'All subjects' : esc(n)}</button>`).join('')}</div>
      <div class="anbtns"><button class="btn small" data-act="csv2">${icon('save')} Sessions per class (CSV)</button></div>
      <div id="sbody" class="gridwrap2"></div>`;
    const body = $('#sbody'), sn = A.sub;
    const head = '<p class="muted small keyline"><b class="redkey">Red</b> = some classes in that form have fewer sessions than the others · numbers are lessons per week (a double counts as 2)</p>';
    if (sn === 'all' && A.sm === 'form') {
      body.innerHTML = `<table class="atable mx"><thead><tr><th>Subject</th>${M.groups.map(x => `<th class="c">${esc(x.label)}<small>${x.cls.length} class${x.cls.length > 1 ? 'es' : ''}</small></th>`).join('')}</tr></thead><tbody>
        ${M.subjects.map(n => `<tr><th class="sj"${hueStyle(n)}>${esc(n)}</th>${M.groups.map(({ cls }) => {
          const v = cls.map(c => sess(c, n)), mx = Math.max(...v), mn = Math.min(...v);
          if (!mx) return '<td class="z">–</td>';
          return `<td class="c ${mn < mx ? 'warn' : ''}" data-asub="${esc(n)}"><b>${mn < mx ? mn + '–' + mx : mx}</b></td>`; }).join('')}</tr>`).join('')}
        <tr class="tot"><td>All lessons / week</td>${M.groups.map(({ cls }) => { const v = cls.map(c => c.total); const mn = Math.min(...v), mx = Math.max(...v); return `<td class="c">${mn < mx ? mn + '–' + mx : mx}</td>`; }).join('')}</tr></tbody></table>${head}<p class="muted small">Tap a number to see that subject class by class.</p>`;
    } else if (sn === 'all') {
      body.innerHTML = `<table class="atable mx"><thead><tr><th rowspan="2">Subject</th>${M.groups.map((x, gi) => `<th class="c gs g${gi % 2}" colspan="${x.cls.length}">${esc(x.label)}</th>`).join('')}<th rowspan="2" class="c">Total</th></tr>
        <tr>${M.groups.map((x, gi) => x.cls.map((c, k) => `<th class="c ${k === 0 ? 'gs' : ''} g${gi % 2}">${esc(c.name)}</th>`).join('')).join('')}</tr></thead><tbody>
        ${M.subjects.map(n => `<tr><th class="sj"${hueStyle(n)}>${esc(n)}</th>${M.groups.map((x, gi) => { const mx = Math.max(...x.cls.map(c => sess(c, n)));
          return x.cls.map((c, k) => { const v = sess(c, n); const w = mx > 0 && v < mx; return `<td class="c ${k === 0 ? 'gs' : ''} g${gi % 2} ${w ? 'warn' : ''}" data-asub="${esc(n)}">${v ? `<b>${v}</b>` : w ? '<b>0</b>' : '–'}</td>`; }).join(''); }).join('')}
          <td class="c tot2"><b>${M.classes.reduce((a, c) => a + sess(c, n), 0)}</b></td></tr>`).join('')}
        <tr class="tot"><td>All lessons</td>${M.groups.map(x => x.cls.map((c, k) => `<td class="c ${k === 0 ? 'gs' : ''}">${c.total}</td>`).join('')).join('')}<td class="c">${M.classes.reduce((a, c) => a + c.total, 0)}</td></tr></tbody></table>${head}`;
    } else if (A.sm === 'form') {
      body.innerHTML = `<h3 class="sect">${esc(sn)} · form by form</h3><table class="atable"><thead><tr><th>Form</th><th>Classes</th><th>Sessions per class</th><th>Total sessions</th><th>Teachers (classes)</th></tr></thead><tbody>
        ${M.groups.map(({ label, cls }) => { const v = cls.map(c => sess(c, sn)), mx = Math.max(...v), mn = Math.min(...v);
          const tm = {}; cls.forEach(c => Object.keys((c.subj[sn] || { teachers: {} }).teachers).forEach(cd => (tm[cd] = tm[cd] || []).push(c.name)));
          const less = cls.filter((c, i) => v[i] < mx).map(c => `${esc(c.name)} (${sess(c, sn)})`);
          return `<tr class="${mn < mx ? 'warnrow' : ''}"><th class="gh">${esc(label)}</th><td>${cls.map(c => esc(c.name)).join(', ')}</td>
          <td class="c"><b>${mx ? (mn < mx ? mn + '–' + mx : mx) : '–'}</b>${less.length && mx ? `<small class="redt">Less: ${less.join(', ')}</small>` : ''}</td><td class="c"><b>${v.reduce((a, b) => a + b, 0)}</b></td>
          <td>${Object.entries(tm).map(([cd, cn]) => `<b>${esc(tShort(cd))}</b> <i>(${cn.map(esc).join(', ')})</i>`).join('<br>') || '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table>${head}`;
    } else {
      body.innerHTML = `<h3 class="sect">${esc(sn)} · teachers class by class</h3><table class="atable"><thead><tr><th>Form</th><th>Class</th><th>Sessions</th><th>Teacher(s)</th><th>Status</th></tr></thead><tbody>
        ${M.groups.map(({ label, cls }) => { const mx = Math.max(...cls.map(c => sess(c, sn)));
          return cls.map((c, k) => { const v = sess(c, sn), w = mx > 0 && v < mx;
            return `<tr class="${k === 0 ? 'gs' : ''} ${w ? 'warnrow' : ''}">${k === 0 ? `<th class="gh" rowspan="${cls.length}">${esc(label)}</th>` : ''}<td><b>${esc(c.name)}</b></td><td class="c"><b>${v || '–'}</b></td><td>${teachersOf(c, sn, true)}</td>
            <td>${!mx ? '<span class="muted">not taught</span>' : v === mx ? '<span class="okt">✓ full</span>' : `<span class="redt">⚠ ${v ? (mx - v) + ' less than rest of form' : 'not on timetable'}</span>`}</td></tr>`; }).join(''); }).join('')}
        <tr class="tot"><td colspan="2">Total sessions</td><td class="c">${M.classes.reduce((a, c) => a + sess(c, sn), 0)}</td><td colspan="2"></td></tr></tbody></table>${head}`;
    }
    $$('[data-sm]', box).forEach(b => b.addEventListener('click', () => { A.sm = b.dataset.sm; drawSessions(box); }));
    $$('[data-sub]', box).forEach(b => b.addEventListener('click', () => { A.sub = b.dataset.sub; drawSessions(box); }));
    $$('[data-asub]', box).forEach(b => b.addEventListener('click', () => { A.sub = b.dataset.asub; drawSessions(box); window.scrollTo(0, 0); }));
  }
  function drawClassList(box) {
    const A = state.an, M = classModel();
    box.innerHTML = `<div class="chips" id="gchips">${['all', ...IDX.grades].map(g => `<button class="chip ${A.gr === g ? 'on' : ''}" data-g="${esc(g)}">${g === 'all' ? 'All' : esc(gradeName(g))}</button>`).join('')}</div><div id="alist"></div>`;
    const dr = () => {
      const list = M.classes.filter(c => A.gr === 'all' || c.grade === A.gr);
      $('#alist').innerHTML = list.map(c => { const subs = Object.values(c.subj).sort((a, b) => b.periods - a.periods);
        const tset = new Set(); subs.forEach(S => Object.keys(S.teachers).forEach(x => tset.add(x)));
        return `<button class="acard" data-go="analysis/${esc(c.id)}"><div class="ahead"><span class="av av-classes">${esc(String(c.name).replace(/\s+/g, '').slice(0, 4))}</span>
          <span class="nm"><b>Class ${esc(c.name)}</b><small>${subs.length} subjects · ${tset.size} teachers</small></span><span class="load"><b>${c.total}</b><small>lessons/wk</small></span></div>
          <div class="asubj">${subs.map(S => `<em${hueStyle(S.name)}>${esc(S.name)} <b>${S.periods}</b></em>`).join('')}</div></button>`; }).join('') || '<p class="muted">No classes.</p>';
    };
    dr(); $$('#gchips .chip').forEach(b => b.addEventListener('click', () => { A.gr = b.dataset.g; $$('#gchips .chip').forEach(x => x.classList.toggle('on', x === b)); dr(); }));
  }
  function renderClassProfile(id) {
    const M = classModel(), c = M.classes.find(x => x.id === id), grp = M.classes.filter(x => x.grade === c.grade);
    document.title = 'Class ' + c.name;
    const names = [...new Set([...Object.keys(c.subj), ...grp.flatMap(x => Object.keys(x.subj))])];
    const rows = names.map(n => { const v = sess(c, n), mx = Math.max(...grp.map(x => sess(x, n))); return { n, v, mx }; }).sort((a, b) => (b.v - a.v) || natural(a.n, b.n));
    const tm = {}; Object.values(c.subj).forEach(S => Object.entries(S.teachers).forEach(([cd, k]) => { const e = tm[cd] || (tm[cd] = { subs: {}, total: 0 }); e.subs[S.name] = k; e.total += k; }));
    const trs = Object.entries(tm).sort((a, b) => b[1].total - a[1].total);
    const flags = rows.filter(r => r.v < r.mx).length;
    app.innerHTML = `${topBar('Class ' + c.name, 'Teachers and subjects' + (c.grade ? ' · Grade ' + esc(c.grade) : ''), `<button class="icon-btn" data-act="print" aria-label="Print">${icon('print')}</button>`)}
      <main class="page wide">
        <div class="stats big"><div class="hi"><b>${c.total}</b><small>lessons / week</small></div><div><b>${Object.keys(c.subj).length}</b><small>subjects</small></div><div><b>${trs.length}</b><small>teachers</small></div><div class="${flags ? 'bad' : ''}"><b>${flags}</b><small>fewer than form</small></div></div>
        <h3 class="sect">Subjects, teachers and sessions</h3>
        <div class="gridwrap2"><table class="atable"><thead><tr><th>Subject</th><th>Teacher(s)</th><th>Sessions</th><th>Other classes in form</th></tr></thead><tbody>
          ${rows.map(r => `<tr${hueStyle(r.n)} class="sr ${r.v < r.mx ? 'warnrow' : ''}"><td><b>${esc(r.n)}</b></td><td>${teachersOf(c, r.n, true)}</td><td class="n">${r.v}</td>
            <td>${r.v < r.mx ? `<span class="redt">⚠ ${r.v ? (r.mx - r.v) + ' fewer than' : 'missing, others have'} ${r.mx}</span>` : '<span class="okt">✓</span>'}</td></tr>`).join('')}
          <tr class="tot"><td colspan="2">TOTAL</td><td class="n">${c.total}</td><td></td></tr></tbody></table></div>
        <h3 class="sect">All teachers of this class</h3>
        <div class="gridwrap2"><table class="atable"><thead><tr><th>Teacher</th><th>Subjects taught (sessions)</th><th>Sessions</th></tr></thead><tbody>
          ${trs.map(([cd, e]) => { const t = IDX.tByCode[cd]; return `<tr ${t ? `data-go="analysis/${esc(t.id)}"` : ''}><td><b>${esc(tShort(cd))}</b></td><td>${Object.entries(e.subs).map(([n, k]) => `<em class="sx"${hueStyle(n)}>${esc(n)} <b>${k}</b></em>`).join(' ')}</td><td class="n">${e.total}</td></tr>`; }).join('') || '<tr><td colspan="3" class="muted">No teachers found</td></tr>'}</tbody></table></div>
        <div class="anbtns"><button class="btn" data-go="view/${esc(c.id)}">Open class timetable</button><button class="btn ghost" data-go="analysis">Back to analysis</button></div>
      </main>`;
  }
  function downloadSessionsCsv() {
    const M = classModel(), q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const out = [['Subject', 'Grade', 'Class', 'Sessions per week', 'Most sessions in this grade', 'Teachers'].map(q).join(',')];
    M.subjects.forEach(n => M.groups.forEach(({ g, cls }) => { const mx = Math.max(...cls.map(c => sess(c, n))); if (!mx) return;
      cls.forEach(c => out.push([n, g, c.name, sess(c, n), mx, Object.keys((c.subj[n] || { teachers: {} }).teachers).map(tShort).join(' / ')].map(q).join(','))); }));
    const blob = new Blob(['\ufeff' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(state.data.school?.name || 'School').replace(/[^\w\- ]+/g, '').trim()}-sessions-per-class - ${stampNow()}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Saved to your Downloads ✓');
  }

  function renderProfile(id) {
    const t = IDX.byId[id], a = analyse(t), max = Math.max(1, ...a.perDay);
    document.title = teacherLabel(t) + ' · Profile';
    const busy = a.perDay.indexOf(Math.max(...a.perDay));
    app.innerHTML = `${topBar(teacherLabel(t), 'Teaching profile' + (t.name ? ' · No. ' + esc(t.code) : ''), `<button class="icon-btn" data-act="print" aria-label="Print">${icon('print')}</button>`)}
      <main class="page wide">
        <div class="stats big"><div class="hi"><b>${a.total}</b><small>total lessons / week</small></div><div><b>${a.subjects.length}</b><small>subjects</small></div><div><b>${a.groups.length}</b><small>classes</small></div><div><b>${a.doubles}</b><small>double lessons</small></div></div>
        <h3 class="sect">Subjects taught · lessons per subject</h3>
        <div class="gridwrap2"><table class="atable"><thead><tr><th>Subject</th><th>Classes (lessons each)</th><th>Singles</th><th>Doubles</th><th>Total lessons</th></tr></thead><tbody>
          ${a.subjects.map(S => `<tr${hueStyle(S.name)} class="sr"><td><b>${esc(S.name).replace(/\//g, '/<wbr>')}</b></td><td>${grpText(S.groups)}</td><td class="n">${S.periods - (S.dp || 0)}</td><td class="n">${S.doubles || '–'}</td><td class="n"><b>${S.periods}</b></td></tr>`).join('') || '<tr><td colspan="5" class="muted">No lessons</td></tr>'}
          <tr class="tot"><td colspan="2">TOTAL LOAD</td><td class="n">${a.subjects.reduce((n, S) => n + S.periods - (S.dp || 0), 0)}</td><td class="n">${a.doubles || '–'}</td><td class="n">${a.total}</td></tr></tbody></table></div>
        <h3 class="sect">Classes taught</h3>
        <div class="gridwrap2"><table class="atable"><thead><tr><th>Class</th><th>Subject</th><th>Lessons</th></tr></thead><tbody>
          ${a.groups.map(G => `<tr><td><b>${esc(G.cl.map(classShort).join(', ') || '—')}</b></td><td><em class="sx"${hueStyle(G.s)}>${esc(G.s).replace(/\//g, '/<wbr>')}</em></td><td class="n">${G.n}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No classes</td></tr>'}</tbody></table></div>
        <h3 class="sect">Load per day</h3>
        <div class="daybars">${IDX.D.map((dd, i) => `<div class="dc${i % 5}"><span>${esc(dayShort(dd.label))}</span><i style="height:${Math.round(a.perDay[i] / max * 80) + 4}px"></i><b>${a.perDay[i]}</b></div>`).join('')}</div>
        <p class="muted small">Busiest day: <b>${esc(dayLabel(busy))}</b> (${a.perDay[busy]} lessons). Double lessons count as 2 lessons.</p>
        <div class="anbtns"><button class="btn" data-go="view/${esc(t.id)}">Open timetable</button><button class="btn ghost" data-go="analysis">All teachers</button></div>
      </main>`;
  }
  // ------------------------------------------------------------------ PRINT: staff analysis report (A4, all teachers in one table)
  function printStaffReport() {
    if (!state.data || !B) return;
    const A = state.an || {};
    const q = (A.q || '').toLowerCase();
    let rows = B.teachers.map(t => ({ t, a: analyse(t) })).filter(r => r.a.total > 0 || true);
    const tab = A.tab === 'teachers' || !A.tab;
    if (tab) {
      if (A.subj && A.subj !== 'all') rows = rows.filter(r => r.a.subjects.some(S => S.name === A.subj));
      if (q) rows = rows.filter(r => `${r.t.code} ${r.t.name} ${r.a.subjects.map(S => S.name).join(' ')}`.toLowerCase().includes(q));
    }
    rows.sort((x, y) => A.sort === 'high' ? y.a.total - x.a.total : A.sort === 'low' ? x.a.total - y.a.total :
      A.sort === 'subj' ? natural(x.a.subjects[0]?.name || 'zzz', y.a.subjects[0]?.name || 'zzz') || natural(x.t.code, y.t.code) : natural(x.t.code, y.t.code));
    const loads = rows.map(r => r.a.total), sum = loads.reduce((s, v) => s + v, 0);
    const avg = rows.length ? Math.round(sum / rows.length * 10) / 10 : 0, max = loads.length ? Math.max(...loads) : 0;
    const sch = state.data.school || {};
    const filt = tab && ((A.subj && A.subj !== 'all') || q) ? `Filter: ${[(A.subj && A.subj !== 'all') ? A.subj : '', q ? '“' + A.q + '”' : ''].filter(Boolean).join(' · ')}` : 'All teachers';
    const dayHead = IDX.D.map(d => `<th class="n">${esc(String(d.label).slice(0, 3))}</th>`).join('');
    const body = rows.map(({ t, a }) => `<tr>
      <td class="n">${esc(t.code)}</td><td><b>${esc(t.name || ('Teacher ' + t.code))}</b></td>
      <td>${a.subjects.map(S => `${esc(S.name)} (${S.periods})`).join(', ') || '—'}</td>
      <td>${a.classes.map(C => esc(C.name)).join(', ') || '—'}</td>
      ${a.perDay.map(v => `<td class="n">${v || ''}</td>`).join('')}
      <td class="n tot">${a.total}</td><td class="n">${a.doubles || ''}</td></tr>`).join('');
    const html = `<header class="prh"><h1>${esc(sch.name || 'School')}</h1>
      <h2>Staff analysis — teaching load</h2>
      <p>${esc(B.institution || sch.institution || '')}${state.data.ttName ? ' · ' + esc(state.data.ttName) : ''}</p>
      <p class="prm">Report date: ${esc(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))} · Timetable updated: ${esc(fmtDate(B.published || sch.updated))} · ${esc(filt)}</p></header>
      <div class="prs"><span><b>${rows.length}</b> teachers</span><span><b>${sum}</b> lessons / week</span><span><b>${avg}</b> average load</span><span><b>${max}</b> highest load</span></div>
      <table class="prt"><thead><tr><th class="n">No.</th><th>Teacher</th><th>Subjects (lessons / week)</th><th>Classes</th>${dayHead}<th class="n">Total</th><th class="n">Dbl</th></tr></thead><tbody>${body}</tbody></table>
      <footer class="prf">${esc(BRAND_LINE)} · Lessons per day columns show how many lessons each teacher has on that day. “Dbl” = double lessons.</footer>`;
    let host = document.getElementById('printreport');
    if (host) host.remove();
    host = document.createElement('div'); host.id = 'printreport'; host.innerHTML = html;
    document.body.appendChild(host);
    document.body.classList.add('print-report');
    const done = () => { document.body.classList.remove('print-report'); const h = document.getElementById('printreport'); if (h) h.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { try { window.print(); } catch (e) { done(); toast('Printing is not available here. Use your browser menu → Print.'); } }, 80);
    setTimeout(() => { if (document.body.classList.contains('print-report')) done(); }, 60000);
  }

  function downloadCsv() {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const out = [['Teacher No', 'Teacher Name', 'Subject', 'Class', 'Lessons per week (subject+class)', 'Subject total', 'Teacher total load'].map(q).join(',')];
    B.teachers.forEach(t => { const a = analyse(t);
      if (!a.subjects.length) out.push([t.code, t.name, '', '', 0, 0, 0].map(q).join(','));
      a.subjects.forEach(S => { if (!S.list.length) out.push([t.code, t.name, S.name, '', S.periods, S.periods, a.total].map(q).join(','));
        S.list.forEach(([c, k]) => out.push([t.code, t.name, S.name, c, k, S.periods, a.total].map(q).join(','))); }); });
    const blob = new Blob(['\ufeff' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const nm = `${(state.data.school?.name || 'School').replace(/[^\w\- ]+/g, '').trim()}-teacher-analysis - ${stampNow()}.csv`;
    dlLink(blob, nm); toast('Saved to your Downloads ✓');
  }


  // ------------------------------------------------------------------ SCHOOLS using the app
  async function renderSchools(fetOnly) {
    if (fetOnly || !isOwner()) {                   // the schools using FET - for everyone, the owner too (his own list is "My schools")
      const rn = route().name;
      document.title = 'Schools using FET';
      app.innerHTML = `${topBar('Schools using FET', 'Loading…')}<main class="page wide"><p class="muted center-t">Loading…</p></main>`;
      const F = await fetPageHTML();
      if (route().name !== rn) return;
      app.innerHTML = `${topBar('Schools using FET', `${F.n} school${F.n === 1 ? '' : 's'}`)}<main class="page wide">${F.html}
        <p class="center-t"><button type="button" class="btn ghost" data-go="fet">⭐ See what FET does — its features</button></p></main>`;
      F.wire(); return;
    }
    // OWNER: one numbered list - school, teachers and classes, phones and laptops, Open. Totals on top.
    document.title = 'My schools';
    // the list seen last time shows AT ONCE (kept on this phone, no numbers of people in it); the newest one takes its place when it arrives
    let j = state.oDir || null; const kept = j ? null : oKept();
    if (kept) { if (!state.oCounts) state.oCounts = kept.c || null; if (!state.oHealth && !state.oHfresh) state.oHealth = kept.h || null; let ok; state.oWait = new Promise(z => { ok = z; }); state.oWait.done = ok; drawSchools(kept.j, kept.canDo, 'old'); }
    else if (!j) app.innerHTML = `${topBar('My schools', 'Loading…')}<main class="page wide"><p class="muted center-t">Loading schools…</p></main>`;
    const w = state.oWait;
    if (!j) { const st = await ownerCall({ op: 'state' }).catch(() => null); j = (st && st.ok && st.dir && st.dir.schools) ? st.dir : kept && kept.canDo ? null : await fetchSchools().catch(() => null); }
    state.oDir = null;
    const OB = await ownerBox(), canDo = !!(OB && OB.op && OB.svc), got = !!(j && j.schools);
    if (route().name !== 'schools') { if (w) w.done(false); return; }
    if (!got && kept) { const e = $('.vtop .vtitles p'); if (e) e.textContent = `${kept.j.schools.length} schools · last list`; toast(navigator.onLine ? 'The newest list did not arrive. This is the last one.' : 'No internet: this is the last list', 3500); if (w) { state.oWait = null; w.done(false); } return; }
    const y = window.scrollY, q0 = ($('#sq') || {}).value || '', typing = document.activeElement && document.activeElement.id === 'sq';
    const rest = drawSchools(j, canDo, '', q0);
    if (kept) { window.scrollTo(0, y); if (typing && $('#sq')) $('#sq').focus(); }
    if (w) { state.oWait = null; w.done(true); }
    if (got) oKeep(j, canDo); await rest;
  }
  const oKept = () => { try { const k = JSON.parse(localStorage.getItem('ireri:olist') || 'null'); return k && k.j && Array.isArray(k.j.schools) ? k : null; } catch { return null; } };
  function oKeep(j, canDo) {                              // only what the list itself shows
    const F = ['code', 'name', 'registered', 'teachers', 'classes', 'until', 'trial', 'self', 'suspended', 'site', 'sub', 'mobile'];
    const pick = x => Object.fromEntries(F.filter(k => x[k] !== undefined && typeof x[k] !== 'object').map(k => [k, x[k]]));
    try { const o = oKept() || {}; if (j) { o.j = { schools: j.schools.map(pick) }; o.canDo = canDo; } if (state.oCounts) o.c = state.oCounts; if (state.oHealth) o.h = state.oHealth; if (o.j && isOwner()) localStorage.setItem('ireri:olist', JSON.stringify(o)); } catch { }
  }
  // draws My schools. old: the kept list, while the newest is on its way
  async function drawSchools(j, canDo, old, q0) {
    state.oSchools = (j && j.schools) || []; state.oJobs = (j && j.jobs) || []; state.oDone = (j && j.jobs_done) || [];
    const list = ((j && j.schools) || []).slice().sort((a, b) => String(a.registered || '').localeCompare(String(b.registered || '')) || natural(a.name, b.name));
    const sum = k => list.reduce((a, x) => a + (Number.isFinite(x[k]) ? x[k] : 0), 0);
    const today = isoDay(new Date()), left = x => { const u = String(x.until || '').slice(0, 10); return u ? Math.round((Date.parse(u) - Date.parse(today)) / 864e5) + 1 : null; };      // a trial counts today too
    const over = x => { const n = left(x); return n != null && n < 1; }, onT = list.filter(x => x.trial && !over(x)), offT = list.filter(x => x.trial && over(x));
    const trialTag = x => { const n = left(x); return over(x) ? ` <i class="me-tag bad">Trial ended ${esc(niceDate(String(x.until).slice(0, 10)))}</i>` : ` <i class="me-tag">🧪 Trial · ${n == null ? '' : n === 1 ? 'last day' : n + ' days left'}</i>`; };
    if (!state.oFilt || (state.oFilt === 'on' && !onT.length) || (state.oFilt === 'off' && !offT.length)) state.oFilt = 'all';
    const draw = (C, done) => {
      const no = done ? '–' : '…', F = state.oFilt;
      $$('#ofilt button').forEach(b => b.classList.toggle('on', b.dataset.v === F));
      const q = (($('#sq') || {}).value || '').toLowerCase();
      const dev = x => { const c = C && C[x.code]; return c ? { n: c.signed || 0, i: Number.isFinite(c.installed) ? c.installed : null } : null; };   // one number = 1, on however many phones
      const tot = C ? list.reduce((a, x) => { const d = dev(x); return a + (d ? d.n : 0); }, 0) : null;
      $('#ototals').innerHTML = `<div><b>${list.length}</b><small>schools</small></div><div><b>${sum('teachers')}</b><small>teachers</small></div><div><b>${sum('classes')}</b><small>classes</small></div>
        <div><b>${tot != null ? tot : no}</b><small>signed in</small></div>`;
      const dm = C && C.demo, dn = $('#odemou'); if (dn) dn.innerHTML = !C ? (done ? '' : '👁 … opened') : `👁 <b>${(dm && dm.opened) || 0}</b> opened` + (dm && Number.isFinite(dm.installed) ? ` · 📲 <b>${dm.installed}</b> installed` : !dm ? ' · 📲 <b>0</b> installed' : '');
      $('#olist').innerHTML = list.map((x, i) => ({ x, i })).filter(({ x }) => (!q || String(x.name).toLowerCase().includes(q)) && (F === 'all' || (x.trial && over(x) === (F === 'off'))))
        .sort((a, b) => F === 'all' ? 0 : String(a.x.until || '').localeCompare(String(b.x.until || ''))).map(({ x, i }) => {
        const d = dev(x), href = schoolHref(x), same = !x.site || x.site.replace(/\/$/, '') === location.origin;
        return `<li class="orow${x.code === CODE ? ' mine' : ''}"><span class="ono">${i + 1}.</span>
          <span class="onm"><b>${esc(x.name)}</b>${x.suspended ? ' <i class="me-tag">Suspended</i>' : ''}${x.trial ? trialTag(x) : ''}
          <small>${x.trial ? (x.self ? 'Started on the website ' : 'Started ') + esc(niceDate(String(x.registered || '').slice(0, 10))) + ' · ' : ''}${Number.isFinite(x.teachers) ? x.teachers : 0} teachers · ${Number.isFinite(x.classes) ? x.classes : 0} classes · <span class="odev">📱 ${d ? d.n : (C ? 0 : no)} signed in</span>${d && d.i != null ? ` · 📲 ${d.i} installed` : ''}</small>${healthTag(x)}</span>
          <span class="obtns"><a class="btn small" href="${esc(href)}"${same ? '' : ' target="_blank" rel="noopener"'}>Open</a>${canDo ? `<button class="btn small ghost" data-act="oManage" data-code="${esc(x.code)}">⚙ Manage</button>` : ''}</span></li>`; }).join('') || '<li class="empty">No school matches.</li>';
    };
    app.innerHTML = `${topBar('My schools', `${list.length} school${list.length === 1 ? '' : 's'} · ${old ? 'checking for changes…' : 'owner mode'}`)}
      <main class="page wide">
        <a class="btn ghost wide oweb" href="https://cbcrevisionhub.co.ke/#home" target="_blank" rel="noopener">🌐 Open my website</a>
        ${canDo ? '<button class="btn ghost wide oweb" data-act="owEdit">✏ Edit website words</button>' + (state.data ? '<button class="btn ghost wide oweb" data-go="guide">✏ Edit the app guide</button>' : '') : ''}
        ${canDo ? `<div class="obar"><button class="btn" data-act="oRegister">＋ Register a school</button><button class="btn ghost" data-act="oFet">⭐ FET list &amp; features</button><button class="btn ghost" data-act="oPcPw">🔑 New password for my PC</button><button class="btn ghost" data-act="oRefresh">🔄 Refresh</button></div>${ownerJobsHTML()}`
          : '<p class="hint-box">To register and manage schools from this phone: open PREPFIX on your computer once (it gets your phone ready), then turn owner mode on again here.</p>'}
        <div id="ovis">${visitHTML(state.oVisits)}</div>
        <div class="stats otot" id="ototals"></div>
        ${list.length > 8 ? `<div class="searchbox">${icon('search')}<input id="sq" type="search" autocomplete="off" placeholder="Search a school…"></div>` : ''}
        ${onT.length + offT.length ? `<div class="seg wide-seg" id="ofilt"><button type="button" data-v="all">All ${list.length}</button>${onT.length ? `<button type="button" data-v="on">On trial ${onT.length}</button>` : ''}${offT.length ? `<button type="button" data-v="off">Trial ended ${offT.length}</button>` : ''}</div>` : ''}
        <ul class="olist odemo"><li class="orow"><span class="ono">🎭</span><span class="onm"><b>PREPFIX DEMO SCHOOL</b> <i class="me-tag">Demo</i>
          <small id="odemon">Anyone can open it · made-up names</small><small id="odemou" class="odu"></small></span>
          <span class="obtns"><a class="btn small" href="https://${NAME_DOMAIN}/s/demo/"${location.hostname === NAME_DOMAIN ? '' : ' target="_blank" rel="noopener"'}>Open</a><a class="btn small ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(demoMsg(`https://${NAME_DOMAIN}/demo`))}">${icon('wa')} Share</a></span></li></ul>
        <ol class="olist" id="olist"></ol>
        <p class="muted small">🎭 The demo is not counted as a school. Choose its timetables in PREPFIX on your computer: Schools › DEMO school.</p>
        <p class="muted small">📱 teachers signed in: a number counts once, even on several phones. Schools on trial are counted the same way. New schools appear here by themselves.<br>📲 installed: phones and computers with the app on them. It counts from the day this was added, and does not go down when someone removes the app.</p>
      </main>`;
    if (q0 && $('#sq')) $('#sq').value = q0;
    draw(state.oCounts || null); if (canDo && !old) oFinishAll();
    fetch(`https://${NAME_DOMAIN}/s/demo/meta.json?u=${Date.now()}`, { cache: 'no-store' }).then(q => q.ok ? q.json() : null).then(m => { const T = (m && m.timetables) || [], b = $('#odemon');
      if (b && T.length) b.innerHTML = `Anyone can open it · made-up names<br>${T.length} timetable${T.length === 1 ? '' : 's'}: ${esc(T.map(t => t.name).join(', '))}`; }).catch(() => { });
    if ($('#sq')) $('#sq').addEventListener('input', () => draw(state.oCounts || null, true));
    if ($('#ofilt')) $('#ofilt').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { state.oFilt = b.dataset.v; draw(state.oCounts || null, true); } });
    if (old) return;
    const here = () => route().name === 'schools' && $('#olist') && !(state.oWait);
    await Promise.all([ownerCounts().then(c => { state.oCounts = c || state.oCounts || null; if (here()) draw(state.oCounts || null, true); }),
      canDo && !state.oHfresh ? ownerCall({ op: 'health', push: CFG.push || '' }).catch(() => null).then(h => { if (h && h.ok && h.schools) { state.oHealth = h.schools; state.oHfresh = true; } else if (!state.oHealth) state.oHealth = {}; if (here()) draw(state.oCounts || null, true); }) : null]);
    ownerVisits().then(v => { if (v) { state.oVisits = v; const e = $('#ovis'); if (e) e.innerHTML = visitHTML(v); } });
    oKeep(null);
  }
  // ---- OWNER CONTROLS ON THE PHONE (owner mode): everything the PC does for schools except publishing. Each change
  // asks the owner password, goes to the timetable service (Google Sheet) with the owner-phone pass and is FINISHED there
  // (oFinish). Cyrus's PC only copies it into its own records when it is next on.
  async function oReady() { if (!state.oWait) return true; toast('One moment…', 1500); return (await state.oWait) || (toast('This needs internet'), false); }      // a button pressed while the kept list still shows
  async function ownerBox() {
    let ok = ''; try { ok = localStorage.getItem('ireri:okey') || ''; } catch { }
    if (!ok) return null;
    if (state.oBox) return state.oBox;
    try { const r = await fetch('/owner-keys.json?u=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return null;
      state.oBox = await openBox(ok, (await r.json()).box); return state.oBox; } catch { return null; }
  }
  async function ownerCall(body) {
    const o = await ownerBox(); if (!o || !o.op || !o.svc) throw new Error('not ready');
    const r = await fetch(o.svc, { method: 'POST', body: JSON.stringify({ action: 'ttPhone', pass: o.op, ...body }) });
    return await r.json();
  }
  function healthTag(x) {
    const h = state.oHealth && state.oHealth[x.code]; if (!state.oHealth) return '';
    if (!h || !h.at) return '<span class="ohl muted">🩺 no check-in yet</span>';
    const bad = h.err || h.error;
    return `<span class="ohl${bad ? ' bad' : ''}" title="${esc(h.pub ? 'Last published: ' + h.pub : '')}">🩺 opened ${esc(ago(+h.at))}${bad ? ' · ⚠ needs a look' : ''}${h.pub ? ' · ' + esc(String(h.pub)) : ''}</span>`;
  }
  const OPTXT = { register: 'Register', rename: 'Rename', suspend: 'Suspend', restore: 'Restore', renew: 'Renew', trial: 'Trial', mobile: 'Phone app', fet: 'FET list', lock: 'Lock' };
  function ownerJobsHTML() {
    const W = (state.oJobs || []).filter(j => !j.fin), D = (state.oDone || []).slice(0, 5), why = state.oWhy || '';
    if (!W.length && !D.length) return '';
    const nm = j => { const x = (state.oSchools || []).find(s => s.code === j.code); return x ? x.name : (j.name || ''); };
    return `<div class="ojobs">${W.length ? `<p class="ojh">${why ? `⚠ Not finished yet (${W.length}) <small>— ${esc(why)}</small>` : `⏳ Finishing now (${W.length}) <small>— no computer needed</small>`}</p><ul>${W.map(j => `<li><b>${esc(OPTXT[j.op] || j.op)}</b> ${esc(nm(j))}${j.until ? ' · until ' + esc(niceDate(j.until)) : ''}${j.days ? ' · ' + j.days + ' days' : ''}${j.op === 'mobile' ? (j.on ? ' · ON' : ' · OFF') : ''}</li>`).join('')}</ul>${why ? '<button class="btn small" data-act="oFinAll">Finish now</button>' : ''}` : ''}
      ${D.length ? `<details class="ojd"><summary>Done recently (${D.length})</summary><ul>${D.map(j => `<li class="${j.ok ? 'ok' : 'bad'}">${j.ok ? '✓' : '⚠'} ${esc(String(j.msg || '').replace(/\b\d{4}-\d\d-\d\d\b/g, d => niceDate(d)))} <small>${esc(j.at ? ago(Date.parse(j.at)) : '')}</small></li>`).join('')}</ul></details>` : ''}</div>`;
  }
  const PWF = '<label class="opw">Owner password <input id="opw" type="password" autocomplete="current-password" placeholder="Type it to confirm"></label>';
  async function ownerPwCheck() {
    const v = ($('#opw') || {}).value || '', o = OWN();
    const back = () => { const b = $('#opw'); if (b) { b.scrollIntoView({ block: 'center' }); putCursor(b, true); } };
    if (!v) { toast('Type your owner password, then press the button again', 4000); back(); return false; }
    if (!o || !(await ownerPwOk(o, v))) { toast('That is not your owner password'); back(); return false; }
    return true;
  }
  async function ownerSend(job, okMsg) {
    if (!(await ownerPwCheck())) return;
    const b = $('.sheet .btn[data-act^="oDo"]'); if (b) { b.disabled = true; b.textContent = 'Sending…'; }
    let r = null; try { r = await ownerCall({ op: 'job', job }); } catch { }
    if (!r || !r.ok) { toast('Not done: ' + ((r && r.error) || 'no internet / service not ready'), 4500); if (b) { b.disabled = false; b.textContent = 'Try again'; } return; }
    if (b) b.textContent = 'Finishing…';
    const f = r.job ? await oFinish(r.job) : { ok: true }; state.oWhy = f.ok ? '' : oWhyText(f.error);
    closeSheet(); toast(f.ok ? okMsg : 'Saved, but not finished yet: ' + state.oWhy, 4500);
    const st = await ownerCall({ op: 'state' }).catch(() => null); if (st && st.ok && st.dir) state.oDir = st.dir;
    await render();
    if (f.open && (job.op === 'renew' || job.op === 'trial')) oPeopleSheet(job.code);      // still open to anyone: its teachers' numbers come next
  }
  // FINISH A REQUEST from here, no computer: the service does the pages; a school's timetables are locked
  // on this phone, because only Cyrus has the schools' keys.
  const oWhyText = e => ({ pc: 'this one needs PREPFIX on your computer', 'unknown op': 'the online service needs its update first', again: 'the website was still changing. Try again in a minute', busy: 'the service was busy. Try again in a minute', key: 'turn owner mode off and on again, then try' }[e]) || e || 'no internet';
  async function oDocs(code, open, key) {
    const get = async p => { const r = await fetch(`/s/${code}/${p}?u=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error('again'); return r.json(); };
    const m = await get('meta.json'), L = m.timetables && m.timetables.length ? m.timetables : m.held || [], docs = {};
    for (const t of L) {
      const d = await get(`t/${encodeURIComponent(t.id)}/data.json`), { bundle, benc, ...rest } = d;
      if (open ? bundle : benc) { docs[t.id] = JSON.stringify(d); continue; }
      if (!key) throw new Error('key');
      docs[t.id] = JSON.stringify(open ? { ...rest, bundle: await openBox(key, benc) } : { ...rest, benc: await lockBox(key, bundle) });
    }
    return docs;
  }
  async function oFinish(j) {
    for (let k = 0; k < 3; k++) try {
      const x = { op: 'finish', id: j.id, push: CFG.push || '' };
      const r = await ownerCall(x); if (r && r.ok) return r;
      if (!r || !/^again$|same moment|busy/.test(String(r.error)) || k === 2) return { error: (r && r.error) || '' };
      await new Promise(z => setTimeout(z, 4000));
    } catch (e) { if (k === 2 || !/again/.test(e.message)) return { error: e.message === 'key' ? 'key' : e.message === 'again' ? 'again' : '' }; await new Promise(z => setTimeout(z, 4000)); }
  }
  // left unfinished (the internet went, or sent from an older app): finished by itself when My schools opens
  async function oFinishAll(hand) {
    const W = (state.oJobs || []).filter(j => !j.fin); if (!W.length || state.oFinBusy || (state.oTried && !hand)) return;
    state.oFinBusy = state.oTried = true; state.oWhy = ''; const box = $('.ojobs'); if (box && hand) box.outerHTML = ownerJobsHTML();
    let bad = ''; try { for (const j of W) { const r = await oFinish(j); if (!r.ok) bad = oWhyText(r.error); } } finally { state.oFinBusy = false; }
    state.oWhy = bad; const st = await ownerCall({ op: 'state' }).catch(() => null); if (st && st.ok && st.dir) state.oDir = st.dir;
    if (route().name === 'schools' && !$('.sheet-bg')) render();
  }
  // a school that is still open to anyone (a trial begun before trials were locked): its first teachers are saved and it is locked to them, in one step
  async function oLockNow(code, P, ok) {
    let o = await ownerBox(), key = ((o || {}).keys || {})[code], r = null;
    const sk = key || !(oSchool(code) || {}).self ? null : await ownerCall({ op: 'schoolkey', code }).catch(() => null);      // begun on the website: the key its own PREPFIX has
    for (let k = 0; k < 3; k++) {
      let extra = {};
      if (!key || extra.keys) { const B = await ownerCall({ op: 'begin' }); if (!B || !B.ok || !B.keys) return B; const box = await openBox(ok, B.keys.box); key = (box.keys || {})[code] || (sk && sk.lock) || b64e(crypto.getRandomValues(new Uint8Array(32)));
        box.keys = { ...(box.keys || {}), [code]: key }; extra = { ksha: B.ksha, keys: { ...B.keys, box: await lockBox(ok, box) } }; o = box; }
      try { r = await ownerCall({ op: 'lock', code, push: CFG.push || '', lock: key, docs: await oDocs(code, false, key), ...P, ...extra }); } catch (e) { r = { error: e.message }; }
      if (r && r.ok) { state.oBox = o; return r; }
      if (!r || !/^again$|same moment|busy/.test(String(r.error))) return r;
      if (extra.keys) key = ''; await new Promise(z => setTimeout(z, 4000));
    }
    return r;
  }
  function oSchool(code) { return (state.oSchools || []).find(x => x.code === code); }
  const isoPlusYear = d => { const t = new Date((d || isoDay(new Date())) + 'T12:00:00'); t.setFullYear(t.getFullYear() + 1); return isoDay(t); };
  function oManageSheet(code) {
    const x = oSchool(code); if (!x) return;
    const u = String(x.until || '').slice(0, 10), today = isoDay(new Date());
    const ny = isoPlusYear(u && u >= today ? u : today);
    const left = u ? Math.round((Date.parse(u + 'T00:00:00') - Date.parse(today + 'T00:00:00')) / 864e5) : null;
    openSheet(`<div class="grab"></div><h3>${esc(x.name)}</h3>
      <p class="hint-box">${x.suspended ? '⏸ <b>Suspended</b> · ' : ''}${x.trial ? '🧪 Trial' : 'Paid'}${u ? ` until <b>${esc(niceDate(u))}</b> (${left < 0 ? 'ended' : left + ' days left'})` : ''} · phone app <b>${x.mobile === false ? 'OFF' : 'ON'}</b></p>
      <div class="omgr">
        <section><h4>🔗 App link, teachers and PREPFIX copy</h4><div class="obar">
          <button class="btn ghost" data-act="oDone" data-code="${esc(code)}">Link, QR &amp; WhatsApp</button>
          <button class="btn ghost" data-act="oPeople" data-code="${esc(code)}">👩‍🏫 Teachers</button>
          <button class="btn ghost" data-act="oCopy" data-code="${esc(code)}">💻 School's PREPFIX copy</button></div></section>
        <section><h4>${x.suspended ? '▶ Restore' : '⏸ Suspend'}</h4><p class="muted small">${x.suspended ? 'Teachers see every timetable again at once.' : 'Teachers\' phones show "service suspended" at once; timetables are kept.'}</p>
          <button class="btn ${x.suspended ? '' : 'danger'}" data-act="oDo" data-op="${x.suspended ? 'restore' : 'suspend'}" data-code="${esc(code)}">${x.suspended ? 'Restore' : 'Suspend'}</button></section>
        <section><h4>💳 Renew (paid)</h4><label class="opw">Paid until <input id="ountil" type="date" value="${esc(ny)}" min="${esc(today)}"></label>
          <button class="btn" data-act="oDo" data-op="renew" data-code="${esc(code)}">Renew</button></section>
        <section><h4>🧪 Trial</h4><label class="opw">Days <input id="odays" type="number" min="1" max="60" value="14"></label>
          <button class="btn ghost" data-act="oDo" data-op="trial" data-code="${esc(code)}">Start trial</button></section>
        <section><h4>📱 Teachers' phone app</h4><button class="btn ghost" data-act="oDo" data-op="mobile" data-on="${x.mobile === false ? 1 : 0}" data-code="${esc(code)}">${x.mobile === false ? 'Allow the phone app' : 'Stop the phone app (PC only)'}</button></section>
        <section><h4>✎ Rename</h4><input id="oname" class="oin" value="${esc(x.name)}" maxlength="120">
          <button class="btn ghost" data-act="oDo" data-op="rename" data-code="${esc(code)}">Rename</button></section>
        <section><h4>🔑 Forgot its PREPFIX password</h4><p class="muted small">The school makes a new one with the phone number saved with the password. If it forgot which number, give it today's code.</p>
          <button class="btn ghost" data-act="oReset" data-code="${esc(code)}">Show today's code</button></section>
        <section><h4>🗑 Delete</h4><p class="muted small">Only for a test school or a mistake. To stop a school for some time, use Suspend.</p>
          <button class="btn danger" data-act="oDel" data-code="${esc(code)}">Delete this school…</button></section>
      </div>
      ${PWF}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  // FORGOTTEN PASSWORDS. For Cyrus's own PC: an 8-figure code, another one every 10 minutes, worked out here and there the same way (nothing
  // is sent). For a school: PREPFIX's reset code of the day. Both only after the owner password.
  function oPcPwSheet() {
    openSheet(`<div class="grab"></div><h3>🔑 New password for my PC</h3>
      <p>Forgot the password of PREPFIX on your computer? Get a code here, then on the computer press <b>Forgot password?</b> and type it.</p>
      ${PWF}<button class="btn wide" data-act="oPcGo">Show the code</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  async function oPcGo() {
    if (!(await ownerPwCheck())) return;
    const o = await ownerBox(); if (!o || !o.op) return toast('Connect to the internet and try again', 4000);
    const code = async () => { const h = await sha256hex(`${o.op}|pcpw|${Math.floor(Date.now() / 6e5)}`); return String(parseInt(h.slice(0, 12), 16) % 1e8).padStart(8, '0'); };
    const c = await code();
    openSheet(`<div class="grab"></div><h3>🔑 Type this on your computer</h3><p class="opcode" id="opcode">${c.slice(0, 4)} ${c.slice(4)}</p>
      <ol class="altips"><li>In PREPFIX press <b>Forgot password?</b></li><li>Type this code, then your new password twice.</li></ol>
      <p class="muted small">It changes every 10 minutes. Do not show it to anyone.</p><button class="btn wide" data-act="codeCopy">📋 Copy the code</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const iv = setInterval(async () => { const e = $('#opcode'); if (!e) return clearInterval(iv); const n = await code(); e.textContent = n.slice(0, 4) + ' ' + n.slice(4); }, 5000);
  }
  function oResetSheet(code) {
    const x = oSchool(code); if (!x) return;
    openSheet(`<div class="grab"></div><h3>🔑 ${esc(x.name)}</h3><p>Give this code only to the school's own timetable office.</p>${PWF}
      <button class="btn wide" data-act="oResetGo" data-code="${esc(code)}">Show today's code</button><button class="btn ghost wide" data-act="oManage" data-code="${esc(code)}">‹ Back</button>`);
  }
  async function oResetGo(b) {
    const code = b.dataset.code, x = oSchool(code); if (!x || !(await ownerPwCheck())) return;
    b.disabled = true; b.textContent = 'Getting it…';
    try {
      const o = await ownerBox(), L = await ownerCall({ op: 'licence', code, lock: ((o || {}).keys || {})[code] || '' }); if (!L || !L.ok || !L.licence.skey) throw new Error((L && L.error) || 'no answer');
      const c = (await sha256hex(`${L.licence.skey}|reset|${isoDay(new Date())}`)).slice(0, 6).toUpperCase();
      const t = `${x.name}\nCode for a new PREPFIX password: ${c}\nIn PREPFIX press Forgot password?, type this code, then your new password twice. It works today and tomorrow.`;
      openSheet(`<div class="grab"></div><h3>🔑 ${esc(x.name)}</h3><p class="opcode">${c}</p><p>It works today and tomorrow, only for this school.</p><button class="btn wide" data-act="codeCopy">📋 Copy the code</button>
        <a class="btn lwa wide" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t)}">${icon('wa')} Send it on WhatsApp</a><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    } catch (e) { b.disabled = false; b.textContent = 'Try again'; toast('Not ready: ' + (e.message || 'no internet'), 4500); }
  }
  // DELETE A SCHOOL: its own page, so it is never pressed by mistake; the owner password, then it is gone (the same as on the computer)
  function oDelSheet(code) {
    const x = oSchool(code); if (!x) return;
    const u = String(x.until || '').slice(0, 10), paid = !x.trial && u >= isoDay(new Date());
    openSheet(`<div class="grab"></div><h3>🗑 Delete ${esc(x.name)}?</h3>
      ${paid ? `<p class="warnline">⚠ This school has paid until ${esc(niceDate(u))}.</p>` : ''}
      <ul class="odel"><li>It leaves My schools.</li><li>All its timetables are removed: its teachers can no longer open them.</li><li>Its PREPFIX can no longer publish.</li></ul>
      <p><b>This cannot be undone.</b> Suspend stops a school and keeps everything.</p>
      ${PWF}
      <button class="btn danger wide" data-act="oDelGo" data-code="${esc(code)}">Delete ${esc(x.name)}</button>
      <button class="btn ghost wide" data-act="oManage" data-code="${esc(code)}">‹ No, keep it</button>`);
  }
  async function oDelGo(b) {
    const x = oSchool(b.dataset.code); if (!x || oDelGo.busy || !(await ownerPwCheck())) return;
    oDelGo.busy = true; b.disabled = true; const was = b.textContent; b.textContent = 'Deleting…'; let r = null;
    try {
      for (let k = 0; k < 3; k++) {
        try { r = await ownerCall({ op: 'delschool', code: x.code, name: x.name, push: CFG.push || '' }); } catch (e) { r = null; }
        if (!r || r.ok || !/same moment|busy/.test(String(r.error))) break;
        await new Promise(z => setTimeout(z, 4000));
      }
      if (!r || !r.ok) { b.disabled = false; b.textContent = was; return toast('Not deleted: ' + (r && r.error ? oWhyText(r.error) || r.error : 'no internet. Try again'), 5000); }
      const st = await ownerCall({ op: 'state' }).catch(() => null); if (st && st.ok && st.dir) state.oDir = st.dir;
      closeSheet(); toast(`🗑 ${x.name} is deleted`, 4500); await render();
    } finally { oDelGo.busy = false; }
  }
  function oRegisterSheet() {
    openSheet(`<div class="grab"></div><h3>Register a school</h3>
      <input id="oname" class="oin" placeholder="Full registered name, e.g. MAKINI SEN. SCHOOL" maxlength="120">
      <div class="seg wide-seg" id="oplan"><button class="on" data-v="paid" type="button">Paid · 1 year</button><button data-v="trial" type="button">Free trial</button></div>
      <label class="opw" id="otd" hidden>Trial days <input id="odays" type="number" min="1" max="60" value="14"></label>
      <div id="otw"><p class="easylab">Teachers' names and phone numbers <small class="muted">(or the school adds them in its PREPFIX)</small></p>
        <textarea id="otl" class="ota" rows="5" placeholder="One teacher per line, name and number:&#10;MR. KAMAU 0712 345 678"></textarea><p class="muted small" id="otn">Only these teachers can open the school's timetables.</p></div>
      ${PWF}
      <button class="btn wide" data-act="oDoReg">Register and finish</button>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    $('#oplan').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#oplan button').forEach(x => x.classList.toggle('on', x === b)); $('#otd').hidden = b.dataset.v !== 'trial'; });
    wireList();
  }
  // "MR. KAMAU 0712 345 678", one per line, name and number in any order (pasted from WhatsApp, Excel, a document)
  function readPeople(text) {
    const ok = [], bad = [], seen = new Set();
    String(text || '').split('\n').map(t => t.trim()).filter(Boolean).forEach(line => {
      const m = line.match(/(\+?\d[\d\s\-]{7,15}\d)/), n = m ? normPhone(m[1]) : '';
      const name = (m ? line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length) : line).replace(/^\s*\d{1,3}[.)]\s+/, '').replace(/\s+/g, ' ').replace(/^[ ,;:|\-\t]+|[ ,;:|\-\t]+$/g, '');
      if (!n || !name) { bad.push(line); return; }
      if (seen.has(n)) return; seen.add(n); ok.push({ name: name.slice(0, 90), phone: n });
    });
    return { ok, bad };
  }
  function wireList() {
    const t = $('#otl'); if (!t) return;
    t.addEventListener('input', () => { const r = readPeople(t.value); $('#otn').innerHTML = `<b>${r.ok.length}</b> teacher${r.ok.length === 1 ? '' : 's'} read${r.bad.length ? ` · <b class="bad">⚠ not clear:</b> ${esc(r.bad.slice(0, 3).join(' · '))}` : ''}`; });
  }
  const hashed = (code, list) => Promise.all(list.map(async p => ({ ph: await phoneHash(p.phone, code), name: p.name, t: '' })));
  const oBtn = (b, txt, off) => { if (b) { b.disabled = !!off; b.textContent = txt; } };
  // REGISTER AND FINISH, no computer needed: the school's page, its key, its teachers and its place in the list are all
  // made now. The PC takes the school over (same code, same key) the next time it is on.
  async function oDoReg(btn) {
    const name = (($('#oname') || {}).value || '').trim(), trial = !$('#otd').hidden, L = readPeople(($('#otl') || {}).value);
    if (name.length < 3) return toast('Type the school\'s name first');
    if (L.bad.length) return toast('Not clear: ' + L.bad[0] + ' — write the name and the full number', 5000);
    if (!(await ownerPwCheck())) return;
    let ok = ''; try { ok = localStorage.getItem('ireri:okey') || ''; } catch { }
    oBtn(btn, 'Registering…', true);
    let r = null, B = null;
    try {
      for (let k = 0; k < 3; k++) {                     // (another change at the same moment: read again, try again)
        B = await ownerCall({ op: 'begin', name });
        if (!B || !B.ok) { r = B; break; }
        const box = B.keys && B.keys.box ? await openBox(ok, B.keys.box) : null;
        if (!box || !box.op) { r = { error: 'turn owner mode off and on again, then retry' }; break; }
        const lock = b64e(crypto.getRandomValues(new Uint8Array(32)));
        box.keys = { ...(box.keys || {}), [B.code]: lock };
        r = await ownerCall({ op: 'newschool', code: B.code, name: B.name, lock, ksha: B.ksha, keys: { ...B.keys, box: await lockBox(ok, box) },
          push: CFG.push || '', people: await hashed(B.code, L.ok), ...(trial ? { days: +($('#odays').value || 14) } : {}) });
        if (r && r.ok) { state.oBox = box; break; }
        if (!r || !/^again$|same moment|busy/.test(String(r.error))) break;
      }
    } catch { r = r || null; }
    if (!r || !r.ok) { toast('Not registered: ' + ((r && r.error) || 'no internet / service not ready'), 5500); oBtn(btn, 'Try again'); return; }
    state.oNew = { code: r.code, name: r.name, until: r.until, trial: r.trial, n: L.ok.length };
    const st = await ownerCall({ op: 'state' }).catch(() => null); if (st && st.ok && st.dir) state.oDir = st.dir;
    await render(); oDoneSheet(r.code, true);
  }
  const schoolLink = code => { const x = oSchool(code) || { code }; return schoolShareLink(x, state.oSchools || []); };
  const waText = (x, link) => `*${x.name}*\nYour school timetable is now on your phone.\n\n1. Open: ${link}\n2. Type your phone number and make your own 4-digit PIN.\n3. Tap *Install* to keep it on your phone.\n\nPREPFIX Timetable Toolkit — Cyrus Ireri, 0720872582`;
  async function oDoneSheet(code, fresh) {
    const N = state.oNew && state.oNew.code === code ? state.oNew : null, x = oSchool(code) || N; if (!x) return;
    const link = schoolLink(code), qr = await qrSvg(link);
    openSheet(`<div class="grab"></div><h3>${fresh ? '✅ ' : ''}${esc(x.name)}</h3>
      <p class="muted">${fresh ? 'Registered and ready. ' : ''}${x.trial ? 'Free trial' : 'Paid'}${x.until ? ' until ' + esc(niceDate(x.until)) : ''}${fresh && N ? ` · ${N.n} teacher${N.n === 1 ? '' : 's'} can sign in` : ''}</p>
      <div class="oqr">${qr || ''}</div><p class="center-t"><b class="olink">${esc(link.replace(/^https?:\/\//, ''))}</b></p>
      <a class="btn wide" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(waText(x, link))}">Send to teachers on WhatsApp</a>
      <button class="btn ghost wide" data-act="oLinkCopy" data-link="${esc(link)}">Copy the link</button>
      <button class="btn ghost wide" data-act="oPeople" data-code="${esc(code)}">👩‍🏫 Teachers</button>
      <button class="btn ghost wide" data-act="oCopy" data-code="${esc(code)}">💻 School's PREPFIX copy</button>
      ${fresh ? '<p class="muted small">The new page needs about 2 minutes to open the first time. Timetables appear when the school publishes them in its PREPFIX copy.</p>' : ''}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  // a school's teachers: who may sign in. Numbers are never shown (only a scrambled form is kept); names and sign-ins are.
  async function oPeopleSheet(code, P) {
    if (P) state.oPpl = P;
    const x = oSchool(code) || state.oNew || {}; 
    if (!P) { openSheet(`<div class="grab"></div><h3>Teachers</h3><p class="muted center-t">Loading…</p>`);
      const r = await ownerCall({ op: 'people', code, push: CFG.push || '' }).catch(() => null);
      if (!r || !r.ok) { closeSheet(); return toast('Could not read the list: ' + ((r && r.error) || 'no internet'), 4500); } P = state.oPpl = r; }
    const L = (P.people || []).slice().sort((a, b) => natural(a.name, b.name));
    openSheet(`<div class="grab"></div><h3>👩‍🏫 ${esc(x.name || '')}</h3>
      <p class="muted">${P.lockedweb === false ? '⚠ Still open to anyone with the link. Add the teachers’ numbers: from then on only they can open it.' : `${L.length} teacher${L.length === 1 ? '' : 's'} · ${L.filter(p => p.joined).length} signed in`}</p>
      ${`<p class="easylab">Add teachers</p><textarea id="otl" class="ota" rows="3" placeholder="MR. KAMAU 0712 345 678"></textarea><p class="muted small" id="otn">One per line: name and number.</p>
      ${L.length ? `<details class="ojd"><summary>Remove teachers</summary><p class="muted small">Tick, then Save. Their phones lose the timetables.</p><ul class="opl">${L.map(p => `<li><label><input type="checkbox" class="odrop" value="${esc(p.ph)}"> ${esc(p.name)} <small class="muted">${p.joined ? '✓ signed in' : 'not yet'}</small></label></li>`).join('')}</ul></details>` : ''}
      ${PWF}<button class="btn wide" data-act="oPeopleGo" data-code="${esc(code)}">Save</button>`}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    wireList();
  }
  async function oPeopleGo(btn) {
    const code = btn.dataset.code, L = readPeople(($('#otl') || {}).value), drop = $$('.odrop').filter(c => c.checked).map(c => c.value);
    if (L.bad.length) return toast('Not clear: ' + L.bad[0] + ' — write the name and the full number', 5000);
    if (!L.ok.length && !drop.length) return toast('Add or tick a teacher first');
    if (!(await ownerPwCheck())) return;
    let ok = ''; try { ok = localStorage.getItem('ireri:okey') || ''; } catch { }
    oBtn(btn, 'Saving…', true);
    let r = null; const add = await hashed(code, L.ok), sync = JSON.stringify(await lockBox(ok, { v: 1, add: L.ok, drop })), P0 = state.oPpl || {};
    if (P0.lockedweb === false) {
      const all = new Map([...(P0.people || []).filter(p => !drop.includes(p.ph)).map(p => ({ ph: p.ph, name: p.name, t: '' })), ...add].map(p => [p.ph, p]));
      if (!all.size) { toast('Add the teachers first'); return oBtn(btn, 'Save'); }
      oBtn(btn, 'Locking to these teachers…', true); try { r = await oLockNow(code, { people: [...all.values()], sync }, ok); } catch { }
      if (r && r.ok) r = await ownerCall({ op: 'people', code, push: CFG.push || '' }).catch(() => null) || { ok: true, people: [] };
      else if (r && r.error) r.error = oWhyText(r.error);
      if (r && r.ok) r.lockedweb = true;
    } else try { r = await ownerCall({ op: 'people', code, push: CFG.push || '', add, drop, sync }); } catch { }
    if (!r || !r.ok) { toast('Not saved: ' + ((r && r.error) || 'no internet'), 4500); return oBtn(btn, 'Try again'); }
    toast(`✓ Saved${L.ok.length ? ` · ${L.ok.length} added` : ''}${drop.length ? ` · ${drop.length} removed` : ''}`); oPeopleSheet(code, r);
  }
  // THE SCHOOL'S OWN PREPFIX COPY, made on the phone: the newest signed program from the website + the school's signed
  // licence, in one .zip (the same folder the PC makes; its helpers come from the internet at the first start).
  function oCopySheet(code) {
    const x = oSchool(code) || state.oNew || {};
    openSheet(`<div class="grab"></div><h3>💻 PREPFIX copy</h3><p class="muted">${esc(x.name || '')}</p>
      <ol class="ohow"><li>Make the copy, save it, and send it to the school on WhatsApp (or a flash disk).</li><li>On the school's computer: right-click it → <b>Extract All</b>.</li><li>Open the folder → double-click <b>Start PREPFIX</b>. The first start needs internet.</li></ol>
      <p class="muted small">Give it only to this school: it carries the school's own licence.</p>
      ${PWF}<button class="btn wide" data-act="oCopyGo" data-code="${esc(code)}">Make the copy</button><div id="ocopy"></div>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  const copyText = nm => `*${nm}*\nThis is your school's own PREPFIX Timetable Toolkit (the file comes next).\n\n1. Save the file on the school's computer (Windows).\n2. Right-click it → Extract All.\n3. Open the folder → double-click *Start PREPFIX*. The first start needs internet.\n\nPlease do not share it: it carries your school's own licence.\n\nCyrus Ireri, 0720872582`;
  async function oCopyGo(btn) {
    const code = btn.dataset.code; if (!(await ownerPwCheck())) return;
    oBtn(btn, 'Getting the licence…', true);
    try {
      const o = await ownerBox(); if (!o) throw new Error('turn owner mode on again');
      const L = await ownerCall({ op: 'licence', code, lock: (o.keys || {})[code] || '' });
      if (!L || !L.ok) throw new Error((L && L.error) || 'no answer');
      const file = await programZip(L.licence, (n, all) => oBtn(btn, `Program: ${n} of ${all}…`, true));      // (phones refuse to pass a .zip from a web app to WhatsApp: save it, then attach it there)
      state.oZip = file; btn.hidden = true;
      $('#ocopy').innerHTML = `<p class="center-t"><b>✓ Ready</b> <small class="muted">${esc(file.name)} · ${(file.size / 1048576).toFixed(1)} MB</small></p>
        <button class="btn wide" data-act="oZipSave">1. Save it on this phone</button>
        <a class="btn wide" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(copyText(L.licence.name))}">2. Open WhatsApp</a>
        <p class="muted small">Choose the school and send the message. Then in the same chat tap 📎 → <b>Document</b> → choose <b>${esc(file.name)}</b> → send.<br>Do not use email: Gmail refuses this kind of file. Google Drive or a flash disk also works.</p>`;
    } catch (e) { toast('Not made: ' + (e.message || 'no internet'), 5500); oBtn(btn, 'Try again'); }
  }
  // the website's words and the app guide's words live in ONE file: each editor changes its own and keeps the other's
  async function wordsSave(change) {
    let W; try { W = change(await siteWords(8000)); } catch { return { error: 'the words now on the website could not be read. Check the internet' }; }
    let r = null; try { r = await ownerCall({ op: 'words', words: W }); } catch { }
    if (r && r.ok) try { localStorage.setItem('pf:words', JSON.stringify(W)); localStorage.setItem('pf:wlast', JSON.stringify({ at: Date.now(), W })); } catch { }
    return r;
  }
  const wordsWhy = r => !r ? 'no internet' : r.error === 'unknown op' ? 'the timetable service is not updated yet' : r.error === 'busy' ? 'the website is busy, try again in a minute' : r.error;
  // EDIT WEBSITE WORDS: only what he changed is kept (op 'words' of the timetable service -> site_words.json on the website)
  const owRead = () => { const W = {}; $$('.sheet [data-w]').forEach(t => { const k = t.dataset.w, d = SITE_WORDS.find(x => x[0] === k)[3], v = t.value.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'); if (v && v !== d) W[k] = v; }); return W; };
  const owFive = W => { const n = W.steps ? wLines(W.steps).length : 5; if (n !== 5) toast(`How it works needs 5 lines, one for each picture. Now there ${n === 1 ? 'is 1' : 'are ' + n}.`, 5000); return n === 5; };
  async function owEdit() {
    let W; try { W = await siteWords(8000); } catch { return toast('The words could not be read. Check the internet and try again.', 4000); }
    const parts = [...new Set(SITE_WORDS.map(x => x[1]))];
    openSheet(`<div class="grab"></div><h3>✏ Edit website words</h3>
      <p class="muted small">Change the words, look with <b>See it first</b>, then Save. A box left empty gets its first words back. A word between *stars* is bold.</p>
      ${parts.map((g, i) => `<details class="owg"${i ? '' : ' open'}><summary>${esc(g)}</summary>${SITE_WORDS.filter(x => x[1] === g).map(([k, , l, d]) => { const v = typeof W[k] === 'string' && W[k].trim() ? W[k] : d;
        return `<label class="owl"><span>${esc(l)}</span><textarea class="ota" data-w="${k}" rows="${Math.min(12, v.split('\n').reduce((a, x) => a + Math.ceil(x.length / 36), 0) || 1)}">${esc(v)}</textarea></label>`; }).join('')}</details>`).join('')}
      <button class="btn ghost wide" data-act="owSee">👁 See it first</button>
      ${PWF}
      <button class="btn wide" data-act="owSave">Save</button>
      <button class="btn ghost wide" data-act="owFirst">↩ Put back the first words</button>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function owSee() {
    const W = owRead(); if (!owFive(W)) return;
    try { localStorage.setItem('pf:wdraft', JSON.stringify(W)); } catch { return toast('This phone cannot show it first. Press Save, then open the website.', 4000); }
    window.open(location.origin + '/#homedraft', '_blank');
  }
  async function owSave(b, first) {
    const W = first ? {} : owRead(); if (!owFive(W)) return;
    if (!(await ownerPwCheck())) return;
    const t = b.textContent; b.disabled = true; b.textContent = 'Saving…';
    const r = await wordsSave(all => ({ ...gdOnly(all), ...W }));
    if (!r || !r.ok) { toast('Not saved: ' + wordsWhy(r), 5000); b.disabled = false; b.textContent = t; return; }
    closeSheet(); toast(first ? '✓ The first words are back. The website shows them in a few minutes.' : '✓ Saved. The website shows the new words in a few minutes.', 5500);
  }
  async function oFetSheet() {
    FET = null; const f = (await fetchFet()) || {};
    openSheet(`<div class="grab"></div><h3>FET list &amp; features</h3>
      <p class="easylab">Schools using FET <small class="muted">(one per line)</small></p><textarea id="ofs" class="ota" rows="8">${esc((f.schools || []).join('\n'))}</textarea>
      <p class="easylab">Features <small class="muted">(one per line · a line ending with : is a heading)</small></p><textarea id="off" class="ota" rows="8">${esc((f.features || []).join('\n'))}</textarea>
      ${PWF}
      <button class="btn wide" data-act="oDo" data-op="fet">Save</button>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function oDo(b) {
    const op = b.dataset.op, code = b.dataset.code || '', x = oSchool(code), nm = x ? x.name : '';
    const lines = id => (($(id) || {}).value || '').split('\n').map(t => t.trim()).filter(Boolean);
    if (op === 'register') { const name = (($('#oname') || {}).value || '').trim(), trial = !$('#otd').hidden;
      if (name.length < 3) return toast('Type the school\'s name first');
      return ownerSend({ op, name, ...(trial ? { days: +($('#odays').value || 14) } : {}) }, `✓ ${name.toUpperCase()} is registered`); }   // (older service)
    if (op === 'rename') { const name = (($('#oname') || {}).value || '').trim(); if (name.length < 3 || name.toUpperCase() === nm) return toast('Type the new name first');
      return ownerSend({ op, code, name }, `✓ Renamed. Phones show the new name in about 2 minutes`); }
    if (op === 'renew') { const until = ($('#ountil') || {}).value; if (!until) return toast('Choose the date');
      return ownerSend({ op, code, until }, `✓ ${nm}: paid until ${niceDate(until)} — works at once`); }
    if (op === 'trial') return ownerSend({ op, code, days: +(($('#odays') || {}).value || 14) }, `✓ ${nm}: trial started`);
    if (op === 'mobile') return ownerSend({ op, code, on: b.dataset.on === '1' }, `✓ ${nm}: phone app ${b.dataset.on === '1' ? 'allowed' : 'stopped'}`);
    if (op === 'suspend' || op === 'restore') return ownerSend({ op, code }, op === 'suspend' ? `⏸ ${nm} suspended — teachers see it at once` : `▶ ${nm} restored — every timetable is back`);
    if (op === 'fet') return ownerSend({ op, fet: { schools: lines('#ofs'), features: lines('#off') } }, '✓ FET list saved — teachers see it at once');
  }
  // WEBSITE VISITORS: a card on top of My schools
  function visitHTML(v) {
    if (!v || !v.d7) return '';
    const mx = Math.max(1, ...v.days.map(x => x.people)), m = v.d30, box = (n, t) => `<div><b>${+n || 0}</b><small>${t}</small></div>`;
    return `<section class="ovis"><h3>🌐 Website visitors</h3><div class="stats">${box(v.today.people, 'today')}${box(v.yesterday.people, 'yesterday')}${box(v.d7.people, '7 days')}${box(m.people, '30 days')}</div>
      <div class="ovbars" role="img" aria-label="Visitors on each of the last 14 days: ${v.days.map(x => x.people).join(', ')}">${v.days.map(x => `<span><b>${x.people || ''}</b><i style="height:${x.people ? Math.max(6, Math.round(46 * x.people / mx)) : 2}px"></i><small>${+x.day.slice(8)}</small></span>`).join('')}</div>
      <p class="ovw"><b>In 30 days</b><br>📱 <b>${m.people - m.computers}</b> phones · 💻 <b>${m.computers}</b> computers<br>👁 <b>${m.demo}</b> opened the demo · 🧪 <b>${m.trial}</b> started a trial<br>💬 <b>${m.wa}</b> pressed WhatsApp · 📞 <b>${m.call}</b> pressed Call</p>
      <p class="muted small">${v.since ? `Counted since ${esc(niceDate(v.since))}: ${v.all.people} in all. ` : 'The counting starts with the next visitor. '}A phone or computer counts once in each box. Your own phone in owner mode is not counted.</p></section>`;
  }
  async function ownerVisits() {
    const o = await ownerBox(); if (!o || !o.ct || !CFG.push) return null;
    try { const v = await (await fetch(CFG.push + '/visits', { method: 'POST', body: JSON.stringify({ t: o.ct }) })).json(); return v && v.ok ? v : null; } catch { return null; }
  }
  // phones / laptops per school from the reminder service, with the pass inside owner-keys.json (owner password only)
  async function ownerCounts() {
    let ok = ''; try { ok = localStorage.getItem('ireri:okey') || ''; } catch { }
    if (!ok || !CFG.push) return null;
    try {
      const r = await fetch('/owner-keys.json?u=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return null;
      const o = await openBox(ok, (await r.json()).box); if (!o || !o.ct) return null;
      const c = await (await fetch(CFG.push + '/counts', { method: 'POST', body: JSON.stringify({ t: o.ct }) })).json();
      return c && c.ok ? c.schools : null;
    } catch { return null; }
  }

  // ------------------------------------------------------------------ EASY READING sheet
  async function natTry() {                                 // switched on: heard at once, or told plainly that it is not there
    if (navigator.onLine === false) return toast('No internet now. The natural voice starts when you are online.', 5000);
    natUnlock(); const t = 'Hello. This is the natural voice. I will read the timetable to you.';
    try { const b = await natWait(natGet(t), 12000); if (natOn()) { sayStop(); await natPlay(b, sayRate() / 0.95); } }
    catch (e) { if (e.message === 'stopped') return; NAT.bad = Date.now() + 6e4; toast('The natural voice is not available now. The phone\'s own voice will read.', 5500); say('The natural voice is not available now. I will use this voice.', true); }
  }
  function openEasy() {
    const fs = A11Y.get('fs', 'n'), th = getTheme();
    const seg = (name, cur, opts) => `<div class="seg easyseg" data-easy="${name}">${opts.map(([v, l]) => `<button type="button" class="${v === cur ? 'on' : ''}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
    const sw = (name, on, title, sub) => `<button type="button" class="remrow easysw ${on ? 'on' : ''}" data-easy="${name}" role="switch" aria-checked="${on}"><span><b>${title}</b><small>${sub}</small></span><i class="sw"><em></em></i></button>`;
    openSheet(`<div class="grab"></div><h3>Bigger text and sound</h3>
      <p class="easylab">Text size</p>${seg('fs', fs, [['n', 'Normal'], ['l', 'Large']])}
      <p class="easylab">Colours</p>${seg('theme', th, [['light', 'Light'], ['dark', 'Dark'], ['black', 'Black'], ['auto', 'Like my phone']])}
      ${sw('hc', A11Y.get('hc', '0') === '1', 'Strong contrast', 'Darker text and thicker lines')}
      ${sw('tts', ttsOn(), '🔊 Read aloud when I touch', 'The phone says what you touch, with a soft click')}
      ${sw('sayTyped', A11Y.get('sayTyped', '0') === '1', '🔊 Read typed answers aloud', 'When you type a question in Ask, the answer is also spoken')}
      <p class="easylab">Reading speed</p>${seg('rate', A11Y.get('rate', 'n'), [['s', 'Slow'], ['n', 'Normal'], ['f', 'Fast']])}
      <p class="easylab">Voice</p>
      ${natCan() ? sw('nat', A11Y.get('nat', '0') === '1', '🌐 Natural voice', 'Sounds like a person. Uses the internet; without it, the phone\'s own voice reads') : ''}
      <div class="voicerow"><select id="easyvoice" aria-label="Voice"><option value="">Most natural voice on this device (recommended)</option>${enVoices().map(v => `<option value="${esc(v.name)}" ${A11Y.get('voice', '') === v.name ? 'selected' : ''}>${esc(v.name.replace(/^Microsoft |^Google /, ''))}${/natural|neural|online/i.test(v.name) ? ' ★ natural' : ''}</option>`).join('')}</select>
        <button type="button" class="btn small" id="easyvtest">▶ Test</button></div>
      <p class="muted small">For the clearest voice: on a computer use Microsoft Edge (its "Natural" voices); on Android install "Speech Services by Google" and download a high-quality English voice.</p>
      <button class="btn wide askbig" data-act="askOpen">${MIC} Ask the timetable by voice</button>
      <p class="muted small center-t">These settings are kept on this phone only.</p>
      <button class="btn ghost wide" data-act="closeSheet">Done</button>`);
    const sh = $('.sheet'); if (!sh) return;
    const vsel = $('#easyvoice'); if (vsel) vsel.addEventListener('change', () => { A11Y.set('voice', vsel.value); pickVoice(); say('This is the voice I will use.', true); });
    const vt = $('#easyvtest'); if (vt) vt.addEventListener('click', e => { e.stopPropagation(); const me = meTeacher();
      say(`Good morning${me ? ', ' + teacherLabel(me) : ''}. Lesson 3, 9:30 to 10:10. You have CHEM D in FORM 3 EAST, with MRS. WANJIKU.`, true); });
    sh.addEventListener('click', e => {
      const b = e.target.closest('[data-easy] button[data-v]'), s = e.target.closest('button.easysw');
      if (b) {
        const name = b.parentElement.dataset.easy, v = b.dataset.v;
        $$('button', b.parentElement).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
        if (name === 'theme') { try { localStorage.setItem('ireri:theme', v); } catch { } applyTheme(); if (onBoard()) toast('The live board keeps its own colours. The other pages change.'); }
        else { A11Y.set(name, v); applyA11y(); if (name === 'rate') say('This is how fast I will read to you.', true); }
      } else if (s) {
        const name = s.dataset.easy, on = !s.classList.contains('on');
        s.classList.toggle('on', on); s.setAttribute('aria-checked', on);
        A11Y.set(name, on ? '1' : '0'); applyA11y(); syncTap();
        if (name === 'nat') { NAT.bad = 0; if (on) natTry(); else say('The phone\'s own voice will read.', true); }
        if (name === 'tts') { if (on) { tick(); say('Read aloud is on. Touch anything and I will read it to you.', true); } else { sayStop(); hideCaption(); } }
      }
    });
  }

  // ------------------------------------------------------------------ READ ALOUD (speech on the phone, works offline)
  const SUBJ_WORDS = { ENG: 'English', KIS: 'Kiswahili', KISW: 'Kiswahili', KSW: 'Kiswahili', MAT: 'Mathematics', MATH: 'Mathematics', MATHS: 'Mathematics',
    BIO: 'Biology', CHE: 'Chemistry', CHEM: 'Chemistry', PHY: 'Physics', PHYS: 'Physics', GEO: 'Geography', HIS: 'History', HIST: 'History',
    CRE: 'C R E', IRE: 'I R E', HRE: 'H R E', BST: 'Business Studies', BS: 'Business Studies', BUS: 'Business Studies', AGR: 'Agriculture', AGRI: 'Agriculture',
    AGRIC: 'Agriculture', COMP: 'Computer Studies', CS: 'Computer Science', ICT: 'I C T', HSC: 'Home Science', MUS: 'Music', FRE: 'French', FRN: 'French',
    GER: 'German', ARB: 'Arabic', PE: 'P E', PPI: 'P P I', LIB: 'Library', SST: 'Social Studies', ISC: 'Integrated Science', PTS: 'Pre-Technical Studies',
    CSL: 'Community Service Learning', LS: 'Life Skills', CA: 'Creative Arts', CAS: 'Creative Arts and Sports', ADS: 'Art and Design', TR: 'Teacher',
    KISWA: 'Kiswahili', CO: 'Computer Studies', COM: 'Computer Studies', BSTD: 'Business Studies', HSCI: 'Home Science', DBL: 'double' };
  const h12 = t => { const m = String(t).match(/^(\d{1,2})[:.](\d{2})$/); if (!m) return t; let h = +m[1]; if (h > 12) h -= 12; if (h === 0) h = 12; return `${h}:${m[2]}`; };
  function spoken(t) {
    return String(t || '').replace(/[\r\n]+/g, ', ').replace(/\s+/g, ' ')
      .replace(/\b(L\d{1,2}|Lesson \d{1,2})\s+(?=\d{1,2}[:.]\d{2})/gi, '$1, ')                    // "L9 15:00" → "L9, 15:00"
      .replace(/\bB\s*\/\s*STD\b/g, 'Business Studies')                                       // B/STD
      .replace(/\b(MATHS?|ENG|KISW?A?|CHEM?|PHYS?|BIO|HIST?|GEO|AGRI?|COMP?|CO|BST|BS|HSC)\s*[- ]?\s*(D|DBL)\b/g, '$1 double')   // CHEM D, PHY DBL → … double
      .replace(/(\d{1,2}[:.]\d{2})\s*[-–]\s*(\d{1,2}[:.]\d{2})/g, (m, a, b) => `${h12(a)} to ${h12(b)}`)
      .replace(/\b(\d{1,2}[:.]\d{2})\b/g, (m, a) => h12(a))
      .replace(/\bL(\d{1,2})\b/g, 'Lesson $1').replace(/\blesson (\d)/g, 'Lesson $1')
      .replace(/(^|[^A-Za-z0-9'’])(Mo|Tu|We|WE|Th|Fr|Sa|Su)(?![A-Za-z0-9'’])/g, (m, a, w, at, all) => {
        const next = all.slice(at + m.length), day = `${a}${({ MO: 'Monday', TU: 'Tuesday', WE: 'Wednesday', TH: 'Thursday', FR: 'Friday', SA: 'Saturday', SU: 'Sunday' })[w.toUpperCase()]}`;
        const like = /^\s*($|[·|:;\/)\]–-]|,(?!\s*[a-z])|\.\s*$|\d|(L\d|Lesson|LESSON|Period|PERIOD|Free|FREE|CURRENT|Current|Next|NEXT|Mo|Tu|We|WE|Th|Fr|Sa|Su|MO|TU|TH|FR|SA|SU|and|to|at)(?![A-Za-z]))/.test(next);
        return like || (!/^we$/i.test(w) && !/^\.?\s*[A-Z][A-Za-z]/.test(next)) ? day : w === 'WE' ? a + 'We' : m; })
      .replace(/\b(MONDAY|MON|Mon|MO|TUESDAY|TUES|Tues|TUE|Tue|TU|WEDNESDAY|WED|Wed|THURSDAY|THURS|Thurs|THUR|Thur|THU|Thu|TH|FRIDAY|FRI|Fri|FR|SATURDAY|SAT|Sat|SA|SUNDAY|SUN|Sun|SU)\b/g,
        w => ({ MO: 'Monday', TU: 'Tuesday', WE: 'Wednesday', TH: 'Thursday', FR: 'Friday', SA: 'Saturday', SU: 'Sunday' })[w.slice(0, 2).toUpperCase()])   // MON / MO = Monday ...
      .replace(/\b(MRS|MR|MS|DR|MISS)\b\.?/g, w => ({ MRS: 'Mrs', MR: 'Mr', MS: 'Ms', DR: 'Doctor', MISS: 'Miss' })[w.replace('.', '')])
      .replace(/\b([A-Z]{2,6})\b/g, (m, w) => SUBJ_WORDS[w] || m)
      .replace(/\bRED\b/g, 'Red').replace(/\b([A-Z][A-Z']{3,})\b/g, w => w[0] + w.slice(1).toLowerCase())     // CURRENT LESSON → Current lesson (read, not spelt)
      .replace(/\s*[·|]\s*/g, ', ').replace(/\s*\/\s*/g, ' and ').replace(/[●✓⚠✕✔›‹⇄🔊📞💬📧★☆]/gu, '')
      .replace(/\s*,\s*(,\s*)+/g, ', ').replace(/\s+([,.:])/g, '$1').replace(/^[,.\s]+/, '').trim();
  }
  let VOICE = null, SAY_LAST = { t: '', at: 0 };
  // The most natural English voice this device has (AI / "Natural" / "Neural" / Google voices first), or the one chosen in Easy reading
  const voiceScore = v => (/natural|neural|online|premium|enhanced/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 4 : 0) + (/en[-_]KE/i.test(v.lang) ? 3 : /en[-_](GB|ZA|NG|IN)/i.test(v.lang) ? 2 : 1) + (v.localService ? 0 : 1);
  const enVoices = () => { try { return speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a)); } catch { return []; } };
  function pickVoice() {
    try { const vs = enVoices(), want = A11Y.get('voice', '');
      VOICE = (want && vs.find(v => v.name === want)) || vs[0] || null; } catch { }
  }
  try { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch { }
  // Everything spoken goes through here, sentence by sentence (phones cut a long speech off in the middle)
  let SAYN = 0, SAYING = false;
  function sayStop() { SAYN++; SAYING = false; try { speechSynthesis.cancel(); } catch { } natStop(); }
  function sayBits(t) {
    const out = []; (String(t).match(/[^.!?]+[.!?]*\s*/g) || []).forEach(x => {
      while (x.length > 190) { let k = x.lastIndexOf(',', 180); if (k < 60) k = x.lastIndexOf(' ', 180); if (k < 60) k = 180; out.push(x.slice(0, k + 1)); x = x.slice(k + 1); }
      const L = out.length - 1; if (L >= 0 && out[L].length + x.length < 110) out[L] += x; else out.push(x); });
    return out.map(x => x.trim()).filter(x => /[a-z0-9]/i.test(x));
  }
  const sayRate = () => ({ s: 0.75, f: 1.2 })[A11Y.get('rate', 'n')] || 0.95;
  const sayVoice = u => { let v = VOICE; if (v && !v.localService && navigator.onLine === false) v = enVoices().find(x => x.localService) || null;      // no internet: a voice that is on the phone
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB'; return u; };
  function say(text, force, done, step) {               // text: words, or a list of lines (then step(k) is called when line k starts)
    if ((!('speechSynthesis' in window) && !natOn()) || (!force && !ttsOn())) return;
    const LN = Array.isArray(text), at = [], bits = LN ? text.flatMap((x, i) => sayBits(spoken(x)).map(y => { at.push(i); return y; })) : null;
    const t = LN ? bits.join(' ') : spoken(text).slice(0, 2600); if (!t) return;
    let busy = false; try { busy = speechSynthesis.speaking || speechSynthesis.pending; } catch { }
    const on = k => { if (step && LN && n === SAYN) step(at[k]); };
    sayStop(); const n = SAYN, L = bits || sayBits(t); SAY_LAST = { t, at: Date.now() }; SAYING = true;
    const end = () => { if (n === SAYN) { SAYING = false; if (done) done(); } };
    const local = from => { try { const go = () => { if (n !== SAYN) return; L.slice(from).forEach((x, k, a) => { const u = sayVoice(new SpeechSynthesisUtterance(x)); u.rate = sayRate(); if (step) u.onstart = () => on(from + k); if (k === a.length - 1) { u.onend = end; u.onerror = end; } speechSynthesis.speak(u); SAY_U[k] = u; }); };
      if (busy) setTimeout(go, 80); else go(); } catch { end(); } };
    if (natOn()) natSay(L, () => n === SAYN, end, local, on); else local(0);
  }
  const SAY_U = [];                                      // (kept, or some phones forget to say that a sentence has ended)
  // NATURAL VOICE: made on the internet by the timetable service, kept on the phone so the same words need no internet again.
  // Slow or no internet: the phone's own voice reads at once, so nobody waits in silence.
  const NAT = { bad: 0, au: null, url: '', off: null };
  const natCan = () => !!CFG.push && !CFG.preview;
  const natOn = () => natCan() && A11Y.get('nat', '0') === '1' && Date.now() > NAT.bad;
  const natKey = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    return location.origin + '/voice/' + (a >>> 0).toString(16) + (b >>> 0).toString(16) + '-' + t.length; };
  function natAudio() { if (!NAT.au) { NAT.au = new Audio(); NAT.au.preload = 'auto'; } return NAT.au; }
  function natUnlock() {                                 // iPhones play sound only after a touch: the player is woken by the touch itself
    if (NAT.up || !natOn()) return; NAT.up = true;
    try { const a = natAudio(); a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; const q = a.play(); if (q && q.catch) q.catch(() => { }); } catch { }
  }
  function natStop() { const a = NAT.au; if (NAT.off) { const f = NAT.off; NAT.off = null; f(); } if (a) { try { a.onended = a.onerror = null; a.pause(); } catch { } } if (NAT.url) { URL.revokeObjectURL(NAT.url); NAT.url = ''; } }
  async function natGet(t) {
    const key = natKey(t); let C = null; try { C = await caches.open('prepfix-voice'); const h = await C.match(key); if (h) return await h.blob(); } catch { }
    if (navigator.onLine === false) throw new Error('offline');
    let ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { }
    const r = await fetch(CFG.push + '/say', { method: 'POST', body: JSON.stringify({ school: CODE, ph, did: DID, text: t }) });
    if (!r.ok || !/^audio\//.test(r.headers.get('Content-Type') || '')) { const e = new Error('no voice'); e.hard = r.status !== 429 || (await r.json().catch(() => ({}))).error === 'day'; throw e; }
    const b = await r.blob(); if (b.size < 200) throw new Error('empty');
    try { if (C) { await C.put(key, new Response(b, { headers: { 'Content-Type': b.type } })); if (Math.random() < 0.05) { const K = await C.keys(); for (const k of K.slice(0, Math.max(0, K.length - 500))) await C.delete(k); } } } catch { }
    return b;
  }
  const natWait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
  function natPlay(b, rate) {                             // resolves when it has been heard
    return new Promise((ok, no) => { const a = natAudio(); natStop(); NAT.url = URL.createObjectURL(b); NAT.off = () => no(new Error('stopped')); a.onended = () => { NAT.off = null; ok(); }; a.onerror = () => { NAT.off = null; no(new Error('play')); };
      a.src = NAT.url; try { a.preservesPitch = true; } catch { } a.defaultPlaybackRate = a.playbackRate = rate; const q = a.play(); if (q && q.catch) q.catch(e => { NAT.off = null; no(e); }); });
  }
  async function natSay(L, alive, end, local, on) {
    const got = L.map(() => null), get = k => k < L.length ? got[k] || (got[k] = natGet(L[k]), got[k].catch(() => { }), got[k]) : null;
    for (let k = 0; k < L.length; k++) {
      let b; try { const q = get(k); get(k + 1); b = await natWait(q, k ? 6000 : 3500); } catch (e) { if (!alive()) return; NAT.bad = Date.now() + (e.hard ? 6e5 : 3e4); return local(k); }
      if (!alive()) return;
      if (on) on(k);
      try { await natPlay(b, sayRate() / 0.95); } catch { if (!alive()) return; NAT.bad = Date.now() + 3e4; return local(k); }
      if (!alive()) return;
    }
    end();
  }
  let ACX = null;
  function tick() {                                     // the soft click when a teacher touches something
    try { ACX = ACX || new (window.AudioContext || window.webkitAudioContext)(); if (ACX.state === 'suspended') ACX.resume();
      const o = ACX.createOscillator(), g = ACX.createGain(), t0 = ACX.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(880, t0); o.frequency.exponentialRampToValueAtTime(520, t0 + 0.07);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
      o.connect(g); g.connect(ACX.destination); o.start(t0); o.stop(t0 + 0.1);
      if (navigator.vibrate) navigator.vibrate(12);
    } catch { }
  }
  // "Tuesday, Lesson 9, 3:00 to 3:40. You are free." / "... You have History in 10X." (own timetable)
  function slotSpeech(d, j, withDay = true) { const P = IDX.P[j] || {}; return `${withDay ? dayLabel(d) + ', ' : ''}${P.label || ''}${P.time ? ', ' + P.time : ''}.`; }
  function lessonSpeech(id, d, j) {
    const item = IDX.byId[id]; if (!item) return '';
    const c = cellAt(item, d, j), mine = item.kind === 'teachers' && meTeacher() === item, when = slotSpeech(d, j);
    if (!isLesson(c)) return `${when} ${c === 'NA' ? (mine ? 'You are not available.' : 'Not available.') : c === 'X' ? 'Break.' : (mine ? 'You are free.' : 'Free.')}`;
    const subj = c.s || 'a lesson', room = c.r ? `, room ${c.r}` : '', cl = c.cl != null ? ' Collision.' : '';
    if (item.kind === 'teachers') return `${when} ${mine ? 'You have ' : ''}${subj} in ${classesText(c.c) || 'a class'}${room}.${cl}`;
    return `${when} ${subj}${c.c && item.kind !== 'classes' ? ', ' + classesText(c.c) : ''}${c.t ? ', with ' + teachersText(c.t) : ''}${room}.${cl}`;
  }
  // Touching "My timetable": your current lesson and what follows
  function mySpeech() {
    const me = meTeacher(); if (!me) return 'My timetable. Choose your name first.';
    const n = nowSlot(), out = ['My timetable.'];
    const cur = j => { const c = cellAt(me, n.d, j); return isLesson(c) ? `You have ${c.s || 'a lesson'} in ${classesText(c.c) || 'a class'}${c.r ? ', room ' + c.r : ''}.` : c === 'NA' ? 'You are not available.' : c === 'X' ? 'Break.' : 'You are free.'; };
    if (n.status === 'noday') { out.push('There are no lessons today.'); const nx = nextDatedIndex(); if (nx >= 0) out.push(`The next session is ${dayLabel(nx)}.`); }
    else if (n.status === 'after') out.push('Lessons are over for today.');
    else if (n.status === 'lesson') out.push(`Current lesson: ${slotSpeech(n.d, n.j, false)} ${cur(n.j)}`);
    else if (n.status === 'break') out.push(`It is ${IDX.P[n.j].label} now, ${IDX.P[n.j].time || ''}.`);
    else if (n.status === 'before') out.push('Lessons have not started yet.');
    if (n.d >= 0 && n.status !== 'after') {
      const from = n.status === 'lesson' ? n.j : n.status === 'before' ? -1 : n.j - 1;
      const after = IDX.lessons.find(j => j > from && !isCont(me, n.d, j));
      if (after != null) { out.push(`Next: ${slotSpeech(n.d, after, false)} ${cur(after)}`);
        if (!isLesson(cellAt(me, n.d, after))) { const N = nextLesson(me, n.d, after); if (N) out.push(`Your next class: ${N.d === n.d ? '' : dayLabel(N.d) + ', '}${slotSpeech(N.d, N.j, false)} ${N.c.s || ''} in ${classesText(N.c.c) || 'a class'}.`); } }
      else { out.push('No more lessons today.'); const N = nextLesson(me, n.d, 999); if (N) out.push(`Your next class: ${dayLabel(N.d)}, ${slotSpeech(N.d, N.j, false)} ${N.c.s || ''} in ${classesText(N.c.c) || 'a class'}.`); }
    } else { const N = nextLesson(me, Math.max(0, n.d), 999); if (N) out.push(`Your next class: ${dayLabel(N.d)}, ${slotSpeech(N.d, N.j, false)} ${N.c.s || ''} in ${classesText(N.c.c) || 'a class'}.`); }
    return out.join(' ');
  }
  // Touching a teacher or a class (in a list, or the name at the top of their timetable): the name, what is going on
  // NOW, what comes NEXT - and, if nothing is left today, the next lesson on another day. Also shown big on the screen.
  function itemNowSpeech(item) { return itemNowSpeech0(item).replace(/\.(\s*\.)+/g, '.'); }
  function itemNowSpeech0(item) {
    const n = nowSlot(), isT = item.kind === 'teachers', nm = isT ? teacherLabel(item) : item.name, out = [nm + '.'];
    const what = (d, j) => { const c = cellAt(item, d, j); if (!isLesson(c)) return c === 'NA' ? 'Not available.' : c === 'X' ? 'Break.' : isT ? 'Free.' : 'No lesson.';
      return isT ? `${c.s || 'A lesson'} in ${classesText(c.c) || 'a class'}${c.r ? ', room ' + c.r : ''}.` : `${c.s || 'A lesson'}${c.t ? ', with ' + teachersText(c.t) : ''}${c.r ? ', room ' + c.r : ''}.`; };
    const nextOn = (d, after) => { const N = nextLesson(item, d, after); if (!N) return '';
      return `${isT ? 'Next class' : 'Next lesson'}: ${N.d === n.d && N.k === 0 ? '' : dayLabel(N.d) + ', '}${slotSpeech(N.d, N.j, false)} ${what(N.d, N.j)}`; };
    if (n.status === 'noday') { out.push('There are no lessons today.'); const x = nextOn(Math.max(0, n.d), 999); if (x) out.push(x); return out.join(' '); }
    if (n.status === 'after') { out.push('Lessons are over for today.'); const x = nextOn(n.d, 999); if (x) out.push(x); return out.join(' '); }
    if (n.status === 'lesson') out.push(`Now: ${slotSpeech(n.d, n.j, false)} ${what(n.d, n.j)}`);
    else if (n.status === 'break') out.push(`Now: ${IDX.P[n.j].label}${IDX.P[n.j].time ? ', ' + IDX.P[n.j].time : ''}.`);
    else if (n.status === 'before') out.push('Lessons have not started yet.');
    const from = n.status === 'lesson' ? n.j : n.status === 'before' ? -1 : n.j - 1;
    const nx = IDX.lessons.find(j => j > from && !isCont(item, n.d, j));
    if (nx != null) {
      out.push(`Next: ${slotSpeech(n.d, nx, false)} ${what(n.d, nx)}`);
      if (!isLesson(cellAt(item, n.d, nx))) { const x = nextOn(n.d, nx); if (x) out.push(x); }     // free next: when the next real lesson is
    } else { out.push('No more lessons today.'); const x = nextOn(n.d, 999); if (x) out.push(x); }
    return out.join(' ');
  }
  // FOR TEACHERS WHO CANNOT HEAR WELL (and everyone in a noisy room): what is said is also written big on the screen
  // A SMALL STRIP above the bottom bar: only the line being read, so the page can still be seen, touched and scrolled. Touch its words to
  // open all of it; it stays open (or small) until changed.
  const capBig = () => A11Y.get('capbig', '0') === '1';
  function capLater(ms) { const b = document.getElementById('saycap'); if (b) { clearTimeout(b._t); b._t = setTimeout(hideCaption, ms); } }
  function capAt(k) {
    const b = document.getElementById('saycap'); if (!b || !b._l) return; b._k = k;
    const o = b.querySelector('.sc-one'); if (o) o.textContent = b._l[k] || ''; const P = [...b.querySelectorAll('.sc-all > *')]; P.forEach((x, i) => x.classList.toggle('now', i === k));
    const n = P[k], w = b.querySelector('.sc-all'); if (n && w && capBig()) w.scrollTop = Math.max(0, n.offsetTop - w.clientHeight / 2 + n.offsetHeight / 2);
  }
  function capShow(L, left, a) {
    let b = document.getElementById('saycap');
    if (!b) { b = document.createElement('div'); b.id = 'saycap'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'What is being read'); document.body.appendChild(b); }
    b._l = L; b._a = a; b.innerHTML = `<div class="sc-in"><button type="button" class="sc-tx" data-sc="big"><span class="sc-one"></span><span class="sc-all">${L.map(x => `<span>${esc(x)}</span>`).join('')}</span><i class="sc-tg"></i></button>
      <div class="sc-bt"><button type="button" data-sc="again" aria-label="Say again">🔁<em> Say again</em></button>${left > 0 ? `<button type="button" data-sc="more" class="on" aria-label="More: ${left}">▶ ${left}<em> more</em></button>` : ''}<button type="button" data-sc="stop" aria-label="Stop">✕<em> Stop</em></button></div></div>`;
    capSize(); capAt(0); clearTimeout(b._t); b.classList.add('show'); document.body.classList.add('capon');
  }
  function capSize() { const b = document.getElementById('saycap'), on = capBig(); if (!b) return; b.classList.toggle('big', on); const g = b.querySelector('.sc-tg'); if (g) g.textContent = on ? '▾ Make it small' : '▴ Show all'; capAt(b._k || 0); }
  function hideCaption() { const b = document.getElementById('saycap'); if (b) { clearTimeout(b._t); b.classList.remove('show'); } document.body.classList.remove('capon'); }
  // THE ANSWER, for a teacher who cannot see the page well: {head:[…], items:[…], tail}. Five at a time, then "More".
  function answer(A, from = 0) {
    if (!A) return; const all = (A.items || []).filter(Boolean), N = 5, part = all.slice(from, from + N), left = all.length - from - part.length;
    const L = [...(from ? [] : A.head || []), ...part, left > 0 ? `${left} more. Touch More to hear ${left === 1 ? 'it' : 'them'}.` : A.tail || ''].filter(Boolean).map(x => /[.!?]$/.test(x.trim()) ? x.trim() : x.trim() + '.');
    capShow(L.map(x => x.replace(/\.$/, '')), left, { A, from, left });
    say(L, false, () => capLater(capBig() ? 25000 : 9000), capAt);
  }
  document.addEventListener('click', e => {
    const x = e.target.closest && e.target.closest('#saycap [data-sc]'); if (!x) return; e.stopImmediatePropagation(); e.preventDefault(); tick();
    const b = document.getElementById('saycap'), a = b._a; if (!a) return;
    if (x.dataset.sc === 'big') { A11Y.set('capbig', capBig() ? '0' : '1'); capSize(); if (!SAYING) capLater(capBig() ? 25000 : 9000); return; }
    if (x.dataset.sc === 'stop') { sayStop(); hideCaption(); } else answer(a.A, x.dataset.sc === 'more' ? a.from + 5 : a.from);
  }, true);
  // ---- WHAT TO SAY: the result of the touch, not only the name of the button
  const sayT = t => String(teacherLabel(t)).replace(/\.$/, '');
  const andList = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
  const spanOf = (t, d, j) => { let n = 1; while ((t.grid[d] || [])[j + n] === '^') n++; return n; };
  const sayWhen = (d, j, n = 1) => `${dayLabel(d)}, ${IDX.P[j].label}${n > 1 ? ' to ' + IDX.P[j + n - 1].label : ''}, ${bTime(j, j + n - 1)}`;
  const sayWhat = c => [c.s || 'a lesson', classesText(c.c)].filter(Boolean).join(', ');
  const sayCand = (x, cl) => `${sayT(x.t)}, number ${x.t.code}, ${plural(x.load, 'lesson')} that day${x.knows && x.tier === 1 ? ', already with ' + cl + ' once' : ''}`;
  // GET COVER: who is free for this lesson
  function coverWords(item, d, j, only) {
    let p = j; while (p > 0 && (item.grid[d] || [])[p] === '^') p--;
    const c = cellAt(item, d, p); if (!isLesson(c)) return null;
    const R = candidates(item, d, p, c), cl = R.cls.join(', ') || 'this class', head = [`${sayWhen(d, p, R.span)}${R.span > 1 ? ', a double lesson' : ''}`, sayWhat(c) + (item.kind !== 'teachers' && c.t ? ', with ' + teachersText(c.t) : '')];
    const sh = sharedTeachers(item, d, p); if (sh) return { head: [...head, `This lesson is shared by ${sh.length} teachers: ${andList(sh.map(x => swT(x).replace(/\.$/, '')))}`, 'Please talk to them about it'] };
    const same = R.free.filter(x => x.knows), team = R.free.filter(x => !x.knows && x.same), n = same.length + team.length;
    if (only) { const L = only === 'cls' ? same : team; return { head: [only === 'cls' ? `Teachers of ${cl}` : 'Same subject, other classes', L.length ? `${plural(L.length, 'teacher')} can cover` : 'Nobody is free'], items: L.map(x => sayCand(x, cl)) }; }
    if (!n && R.span > 1) { const items = R.slots.flatMap((k, i) => R.parts[i].length ? R.parts[i].map(x => `For ${IDX.P[k].label}: ${sayCand(x, cl)}`) : [`For ${IDX.P[k].label}: nobody is free`]);
      return { head: [...head, 'Nobody is free for the whole double lesson. You need one teacher for each lesson'], items }; }
    if (!n) return { head: [...head, `Nobody who teaches ${cl} or this subject is free at this time`] };
    const items = same.map((x, i) => (i ? '' : `Teachers of ${cl}: `) + sayCand(x, cl)).concat(team.map((x, i) => (i ? '' : 'Same subject, other classes: ') + sayCand(x, cl)));
    return { head: [...head, `${plural(n, 'teacher')} can cover it`], items, tail: 'Touch a name on the page to choose' };
  }
  // SWAP: where this lesson can go, and with whom
  function swapWords() {
    const S = state.swap; if (!S) return null; const A = S.A, ND = IDX.D.length, dist = d => (d - A.d + ND) % ND;
    const L = Object.entries(S.opt).filter(([, o]) => o.st === 'swap').map(([k, o]) => { const [d, p] = k.split('~').map(Number); return { d, p, o }; }).sort((a, b) => dist(a.d) - dist(b.d) || a.p - b.p);
    const head = [`${sayWhen(A.d, A.p, A.n)}`, `${A.s || 'a lesson'}, ${A.c.join(', ')}`];
    if (!L.length) return { head: [...head, 'There is no teacher this lesson can be swapped with'] };
    return { head: [...head, `${plural(L.length, 'swap')} can work. The nearest first`], items: L.map(x => `${sayWhen(x.d, x.p, A.n)}, with ${x.o.other.t.every(c => A.t.includes(c)) ? 'the same teacher\'s own ' + (x.o.other.s || 'lesson') : andList(x.o.other.t.map(c => swT(c).replace(/\.$/, ''))) + ', ' + (x.o.other.s || '')}`), tail: 'Touch a teacher\'s number in the table to choose' };
  }
  const domWords = sel => { const x = $(sel); return x ? String(x.innerText || '').split(/\n+/).map(y => y.trim()).filter(y => /\w/.test(y)) : []; };
  function swapPageWords() {
    if ($('.swstop')) return { head: domWords('.cvinfo').concat(domWords('.swstop')) };
    return $('.cvgrid') ? swapWords() : null;
  }
  function swapCellWords(d, p) {
    const S = state.swap, o = S && S.opt[d + '~' + p]; if (!o) return null; const A = S.A, B2 = o.other, when = sayWhen(d, p, A.n), me = andList(A.t.map(c => swT(c).replace(/\.$/, ''))) || 'the teacher';
    if (o.st === 'swap') return { head: [`Swap with ${andList(B2.t.map(c => swT(c).replace(/\.$/, '')))}`], items: [`${A.s || 'The lesson'} of ${me} moves to ${when}`, `${B2.s || 'The other lesson'} comes to ${sayWhen(A.d, A.p, A.n)}`, `${A.c.join(', ')} keeps all its lessons, and nobody has two lessons at one time`], tail: 'The buttons on the page keep this swap or send it on WhatsApp' };
    return { head: [`${when}: not possible`], items: (o.why || []).slice(0, 3) };
  }
  // MEETING: the times when everybody chosen is free
  function meetWords(first) {
    const M = state.meet, T = M.ids.map(id => IDX.byId[id]).filter(Boolean), head = first ? [first] : [], part = M.part === 'am' ? ' before lunch' : M.part === 'pm' ? ' after lunch' : '', len = M.k > 1 ? `${M.k} lessons in a row` : '1 lesson';
    if (!T.length) return { head: [...head, `Meeting of ${len}${part}. Nobody is chosen yet`, 'Touch the names of the teachers who must attend'] };
    if (T.length < 2) return { head: [...head, `${sayT(T[0])} is chosen. Choose one more teacher and I will tell you the times`] };
    const all = IDX.D.flatMap((_, d) => meetBlocks(d, T, M.k, M.part).map(w => ({ d, w }))), who = T.length <= 4 ? andList(T.map(sayT)) : T.length + ' teachers';
    const at = x => sayWhen(x.d, x.w[0], x.w[x.w.length - 1] - x.w[0] + 1);
    if (all.length) return { head: [...head, `${who}, ${len}${part}: ${plural(all.length, 'time')} when all are free`], items: all.map(at) };
    // nobody can meet with everyone: the times when only one of them is busy, and what that teacher has
    const LS = IDX.lessons.filter(j => M.part === 'pm' ? IDX.P[j].pm : M.part === 'am' ? !IDX.P[j].pm : true), near = [];
    IDX.D.forEach((_, d) => { for (let i = 0; i + M.k <= LS.length; i++) { const w = LS.slice(i, i + M.k), busy = T.filter(t => !w.every(j => isFree(t, d, j))); if (busy.length === 1 && meetBlocks(d, T.filter(t => t !== busy[0]), M.k, M.part).some(x => x[0] === w[0])) near.push({ d, w, t: busy[0] }); } });
    return { head: [...head, `${who}, ${len}${part}: there is no time when all are free`, near.length ? 'These times have only one teacher busy' : 'Try a shorter meeting, or fewer teachers'], items: near.map(x => `${at(x)}: ${sayT(x.t)} is busy`) };
  }
  function meetBoxWords(d, j) {
    const T = state.meet.ids.map(id => IDX.byId[id]).filter(Boolean);
    const L = T.map(t => { let p = j; while (p > 0 && (t.grid[d] || [])[p] === '^') p--; const c = cellAt(t, d, p); return { t, c, f: isFree(t, d, j) }; }), busy = L.filter(x => !x.f);
    return { head: [sayWhen(d, j), busy.length ? `${busy.length} of ${T.length} are busy` : `All ${T.length} are free. You can meet at this time`], items: busy.map(x => `${sayT(x.t)}: ${isLesson(x.c) ? sayWhat(x.c) : 'not available'}`).concat(busy.length && busy.length < T.length ? [`Free: ${andList(L.filter(x => x.f).map(x => sayT(x.t)))}`] : []), tail: busy.length ? 'Touch a busy teacher to hear who can cover that lesson' : '' };
  }
  // the lessons to choose from, on Get cover and Swap
  function dayWords(title, who, d, tail) {
    const L = IDX.lessons.filter(j => isLesson(cellAt(who, d, j)) && !isCont(who, d, j));
    return { head: [title, `${sayT(who)}, ${dayLabel(d)}: ${L.length ? plural(L.length, 'lesson') : 'no lessons'}`], items: L.map(j => { const n = spanOf(who, d, j); return `${IDX.P[j].label}${n > 1 ? ' to ' + IDX.P[j + n - 1].label : ''}, ${bTime(j, j + n - 1)}: ${sayWhat(cellAt(who, d, j))}`; }), tail: L.length ? tail : 'Touch another day' };
  }
  const freeWords = (d, j, L) => ({ head: [sayWhen(d, j), L.length ? `${plural(L.length, 'teacher')} ${L.length === 1 ? 'is' : 'are'} free` : 'No teacher is free'], items: L.map(t => `${sayT(t)}, ${plural(lessonsOnDay(t, d), 'lesson')} that day`) });
  function planWords(id, only) {                          // teachers who are away: what is covered, and by whom
    const P = state.cpLast && state.cpLast.P; if (!P || !P.A.length) return { head: ['Teachers who are away', 'Touch Add a teacher who is away. I will tell you who can take each lesson'] };
    let les = 0, cov = 0; const items = [];
    P.out.forEach(({ d, R }) => { if (!R || (only != null && d !== only)) return; R.list.forEach(it => { if (id && !it.abs.some(t => t.id === id)) return; les++;
      const J = R.jobs.filter(x => x.it === it), who = it.shared ? 'shared lesson, no cover' : it.co.length ? andList(it.co.map(sayT)) + ' teaches it too' : J.some(x => x.got) ? andList(J.filter(x => x.got).map(x => sayT(x.got.t) + (J.length > 1 ? ' for ' + IDX.P[x.slots[0]].label : ''))) + (J.some(x => !x.got) ? ', part not covered' : ' will cover') : 'not covered. Nobody is free';
      if (it.co.length && !it.shared || J.length && J.every(x => x.got)) cov++;
      items.push(`${sayWhen(d, it.j, it.span)}, ${sayWhat(it.c)}: ${who}`); }); });
    const nm = id ? sayT(IDX.byId[id]) : andList(P.A.map(a => sayT(IDX.byId[a.id])));
    return { head: [`${nm} ${id || P.A.length === 1 ? 'is' : 'are'} away${only != null ? ' on ' + dayLabel(only) : ''}`, les ? `${plural(les, 'lesson')}, ${cov} covered${les - cov ? `, ${les - cov} not covered` : ''}` : 'No lessons at those times'], items };
  }
  function pageWords() {
    const n = route().name;
    if (n === 'cover') { const m = store.get('coverMode', 'teacher'); if (m === 'plan') return planWords(); if (state.cday == null) state.cday = defaultDay();
      if (m === 'time') return { head: ['Get cover by day and time', 'Touch a box in the table. I will tell you who is free'] };
      const who = state.coverPick ? null : state.coverTeacher ? IDX.byId[state.coverTeacher] : meTeacher();
      return who ? dayWords('Get cover', who, state.cday, 'Touch a lesson and I will tell you who can cover it') : { head: ['Get cover', 'Touch the teacher who needs someone to stand in'] }; }
    if (n === 'swap') { const who = state.swPick ? null : state.swWho ? IDX.byId[state.swWho] : meTeacher(); if (who && state.swSlot != null && $('.swpage .cvinfo')) return swapPageWords();
      return who ? dayWords('Swap a lesson', who, state.swday, 'Touch a lesson and I will tell you where it can go') : { head: ['Swap a lesson', 'Touch the teacher whose lesson you want to swap'] }; }
    if (n === 'meet') return meetWords('Meeting finder');
    if (n === 'free') { if ((store.get('freeTab', 'now')) === 'pm') return pmWords(); const x = state.slot || defaultSlot(); return freeWords(x.d, x.j, freeAt(x.d, x.j)); }
    if (n === 'covtt') { const L = [...document.querySelectorAll('.ofc summary')].map(x => x.innerText.replace(/\s*\n+\s*/g, ', ').replace(/▾/g, '')); return { head: ['Cover list', L.length ? plural(L.length, 'teacher') : 'No teacher is being covered now'], items: L, tail: L.length ? 'Touch a teacher to hear the lessons' : '' }; }
    return null;
  }
  function pmWords() { const d = state.pmday == null ? defaultDay() : state.pmday, L = B.teachers.filter(t => afternoonFree(t, d)); return { head: [`${dayLabel(d)} afternoon`, L.length ? `${plural(L.length, 'teacher')} ${L.length === 1 ? 'is' : 'are'} free` : 'No teacher is free'], items: L.map(sayT) }; }
  // which touches have an answer; it is worked out just after the page has changed
  function smartTouch(el) {
    const q = a => { const x = el.closest(a); return x; }, rn = route().name; let x;
    if ((x = q('[data-swap]'))) return swapPageWords;
    if ((x = q('[data-swapcell]'))) { const [d, p] = x.dataset.swapcell.split('|').map(Number); return () => swapCellWords(d, p); }
    if ((x = q('[data-mb]'))) { const [d, j] = x.dataset.mb.split('|').map(Number); return () => meetBoxWords(d, j); }
    if ((x = q('[data-cv]'))) { const [id, d, j] = x.dataset.cv.split('|'), it = IDX.byId[id]; if (it && isLesson(cellAt(it, +d, +j))) return () => $('.sheet-bg .cvinfo') ? coverWords(it, +d, +j) : { head: [lessonSpeech(id, +d, +j)] }; return null; }
    if ((x = q('[data-cvtab]'))) { const t = x.dataset.cvtab, inS = !!x.closest('.sheet-bg'), S = state.cvLesson; return () => { const who = inS ? S && IDX.byId[S.id] : state.coverTeacher ? IDX.byId[state.coverTeacher] : meTeacher(); return who && coverWords(who, inS ? S.d : state.cday, inS ? S.j : state.coverSlot, t); }; }
    if ((x = q('[data-coverslot]'))) { const j = +x.dataset.coverslot; return () => { const who = state.coverTeacher ? IDX.byId[state.coverTeacher] : meTeacher(); return who && coverWords(who, state.cday, j); }; }
    if ((x = q('[data-swslot]'))) return swapPageWords;
    if ((x = q('[data-covercell]'))) { const [d, j] = x.dataset.covercell.split('|').map(Number); return () => freeWords(d, j, coverFree(d, j).sort((a, b) => lessonsOnDay(a, d) - lessonsOnDay(b, d))); }
    if (q('[data-covert],[data-swwho],[data-covermode]') || (/^(cover|swap)$/.test(rn) && q('[data-day]'))) return pageWords;
    if (rn === 'free' && q('[data-slot],[data-sday],[data-freetab],[data-pmday]')) return pageWords;
    if (rn === 'meet') {
      if ((x = q('[data-mt]')) || (x = q('[data-del]'))) { const id = x.dataset.mt || x.dataset.del, t = IDX.byId[id]; return () => meetWords(t ? `${sayT(t)} ${state.meet.ids.includes(id) ? 'added' : 'removed'}` : ''); }
      if (q('[data-addme]')) return () => meetWords('You are added');
      if (q('[data-clear],[data-k],[data-part],[data-jump]')) return () => meetWords();
    }
    if (q('[data-act="cpDone"]') || (rn === 'cover' && q('[data-cpday],[data-cpdel]'))) return () => planWords();
    if ((x = q('summary')) && (x = x.parentElement)) {
      if (x.dataset.cpk && !x.open) { const [id, d] = x.dataset.cpk.split('|'); return () => planWords(id, d != null ? +d : null); }
      if (x.dataset.ff && !x.open) return () => { const t = x.querySelector('summary b').innerText; return { head: [t, x.querySelector('summary small').innerText], items: [...x.querySelectorAll(x.dataset.ff === 'smp' ? '.smp header' : 'li')].map(y => y.innerText.replace(/^[✓\d\s]+/, '').replace(/\s*\n+\s*/g, ', ')), tail: x.dataset.ff === 'smp' ? 'Touch a button to open the pictures' : '' }; };
      if (x.dataset.ofk && !x.open) return () => ({ head: [x.querySelector('summary').innerText.replace(/\s*\n+\s*/g, ', ').replace(/▾/g, '')], items: [...x.querySelectorAll('.ofrows li')].map(y => y.innerText.replace(/\s*\n+\s*/g, ', ')) });
    }
    if ((x = q('[data-bdwho]'))) { const t = IDX.tByCode[x.dataset.bdwho]; if (t) return () => ({ head: [itemNowSpeech(t)] }); }
    if ((x = q('[data-go]')) && /^(cover|swap|meet|free|covtt)$/.test(x.dataset.go)) return pageWords;
    return null;
  }
  // What a touch reads: the WHOLE thing touched (a card, a row, a button) - never just one word of it, never twice
  function speakTarget(el) {
    if (!el || !el.closest) return '';
    if (el.closest('.tile.t-me, .ri[data-tile="me"]')) return mySpeech();
    const cv = el.closest('[data-cv]'); if (cv) { const [id, d, j] = cv.dataset.cv.split('|'); return lessonSpeech(id, +d, +j); }
    const gv = el.closest('[data-go^="view/"]:not([data-vfocus])'); if (gv) { const it = IDX.byId[decodeURIComponent(gv.dataset.go.slice(5))]; if (it) return itemNowSpeech(it); }
    if (route().name === 'view' && el.closest('.vnm, .vname h2, .fv-title, .vcur')) { const it = IDX.byId[route().id]; if (it && it.kind !== 'master') return itemNowSpeech(it); }
    const dj = el.closest('.dayview li[data-dj]'); if (dj && route().name === 'view') { const r = route(), [d, j] = dj.dataset.dj.split('|').map(Number); if (IDX.byId[r.id] && !IDX.P[j].brk) return lessonSpeech(r.id, d, j); }
    const td = el.closest('table td'); if (td && !td.innerText.trim()) return td.classList.contains('x') ? (td.title || 'Break') : 'Free';
    const n = el.closest('button,a,[role="button"],[role="switch"],.now-me>div,.nowcur,.now-when,.row,.tile,.ttrow,.banner,.cvsel,.mal,.sharedbox,.subrow,li,td,th,h1,h2,h3,h4,p,label,.lsum')
      || el.closest('small,b,span,strong,em,i')
      || (el.children.length === 0 ? el : null);                   // any other plain piece of text
    if (!n || n === document.body) return '';
    const al = (n.getAttribute('aria-label') || '').trim();
    let t = al || (n.innerText || n.textContent || '');
    if (n.getAttribute('role') === 'switch') t += n.getAttribute('aria-checked') === 'true' ? ', on' : ', off';
    t = t.replace(/[ \t]+/g, ' ').replace(/\s*\n+\s*/g, ', ').trim();
    t = t.replace(/\b(\w[\w .'-]{0,30}?)(?:,? \1\b)+/gi, '$1');                 // "Home, HOME" → "Home"
    return t.slice(0, 400);
  }
  let SMN = 0, WOKE = false; const SAY_RAW = { t: '', at: 0 };
  // iPhones speak only when the first word comes from the touch itself: a silent word wakes the voice, then the answer follows
  function sayWake() { sayStop(); if (WOKE || natOn()) return; WOKE = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { } }
  document.addEventListener('click', e => {
    if (!ttsOn() || e.target.closest('#gplay, #gphead, [data-act^="gp"], .guide .gd summary') || (GP && route().name === 'guide' && !$('.sheet-bg')) || e.target.closest('button.easysw[data-easy="tts"], [data-act="tapRead"]')) return;
    if (e.target.closest('#saycap')) return;
    natUnlock(); const sm = B && IDX && smartTouch(e.target);
    if (sm) { tick(); sayWake(); const n = ++SMN; setTimeout(() => { if (n !== SMN) return; let A = null; try { A = sm(); } catch (x) { console.warn('read', x); } if (A) answer(A); }, 220); return; }
    SMN++; const t = speakTarget(e.target); tick();
    if (!t || (SAY_RAW.t === t && Date.now() - SAY_RAW.at < 700)) return;             // one touch = said once
    SAY_RAW.t = t; SAY_RAW.at = Date.now();
    if (/\b(Now|Next|Current lesson|No more lessons|Lessons are over|no lessons today)\b/.test(t)) answer({ head: String(t).split(/(?=\b(?:Now|Next class|Next lesson|Next|Current lesson|Your next class|No more lessons|Lessons are over|There are no lessons|Lessons have not started)\b)/).map(x => x.trim()) });   // and written on the screen
    else { hideCaption(); say(t); }
  }, true);

  // ------------------------------------------------------------------ ASK THE TIMETABLE (by voice or typing)
  const MIC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5h-1.8a4.2 4.2 0 0 1-8.4 0H6a6 6 0 0 0 5 5.9V21h2v-3.6a6 6 0 0 0 5-5.9Z"/></svg>';
  const SRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  function ensureAsk() {                                // MENU and ASK live in the bottom bar: nothing floats over the timetable
    const on = !POSTER && !!state.data;
    document.body.classList.toggle('dock', on);
    const f = $('#askfab'); if (f) f.remove();
    syncTap();
  }
  function askExamples() {
    const me = meTeacher(), t1 = B.teachers.find(t => t !== me) || B.teachers[0], t2 = B.teachers.find(t => t !== me && t !== t1), c1 = B.classes[0];
    const nm = t => t ? teacherLabel(t).replace(/\.$/, '') : '';
    return [t1 && `Where is ${nm(t1)} now?`, 'What is my next class?', c1 && `What is ${c1.name} having now?`,
      t1 && t2 && `When can ${nm(t1)} and ${nm(t2)} meet for 2 lessons?`, 'What do I have tomorrow?', 'Who is free now?'].filter(Boolean);
  }
  function openAsk() {
    openSheet(`<div class="grab"></div><h3>${MIC} Ask the timetable</h3>
      <div id="askans" class="askans" aria-live="polite"></div>
      <p class="muted small askhelp">Tap the microphone and speak, or type your question. Speaking needs the internet; the answer comes from the school's timetable on this phone.</p>
      <div class="askrow"><input id="askq" type="search" autocomplete="off" enterkeyhint="go" placeholder="Where is …? My next class? …">
        <button type="button" class="askmic" id="askmic" aria-label="Speak your question">${MIC}</button></div>
      <p class="askhear" id="askhear" hidden></p>
      <button type="button" class="btn wide" id="askgo">Ask</button>
      <button type="button" class="remrow easysw ${A11Y.get('sayTyped', '0') === '1' ? 'on' : ''}" id="asksaytyped" role="switch" aria-checked="${A11Y.get('sayTyped', '0') === '1'}"><span><b>🔊 Read typed answers aloud</b><small>Spoken questions are always answered aloud</small></span><i class="sw"><em></em></i></button>
      <p class="easylab">Try asking</p><div class="askex">${askExamples().map(x => `<button type="button" class="chip" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const q = $('#askq'), mic = $('#askmic'), hear = $('#askhear');
    let voiced = false, rec = null;
    const run = () => { const v = q.value.trim(); if (!v) { q.focus(); return; } showAnswer(askAnswer(v), voiced); voiced = false; };
    $('#askgo').addEventListener('click', run);
    $('#asksaytyped').addEventListener('click', e => { const b = e.currentTarget, on = !b.classList.contains('on');
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on); A11Y.set('sayTyped', on ? '1' : '0'); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    $$('[data-ex]').forEach(b => b.addEventListener('click', () => { q.value = b.dataset.ex; run(); }));
    if (!SRec) { mic.classList.add('off'); }
    mic.addEventListener('click', () => {
      if (!SRec) { toast('This phone cannot listen here. Use the microphone on your keyboard, or type.', 5000); q.focus(); return; }
      if (!navigator.onLine) { toast('Speaking needs the internet. You can type your question.', 5000); q.focus(); return; }
      if (rec) { try { rec.stop(); } catch { } return; }
      sayStop();
      const start = lang => {
        rec = new SRec(); rec.lang = lang; rec.interimResults = true; rec.maxAlternatives = 1;
        mic.classList.add('on'); hear.hidden = false; hear.textContent = '🎤 Listening… speak now';
        rec.onresult = e => { let txt = ''; for (const r of e.results) txt += r[0].transcript; q.value = txt; hear.textContent = '“' + txt + '”';
          if (e.results[e.results.length - 1].isFinal) { voiced = true; } };
        rec.onerror = e => { if (e.error === 'language-not-supported' && lang !== 'en-GB') { rec = null; start('en-GB'); return; }
          hear.textContent = e.error === 'not-allowed' ? (PLAT === 'ios' ? 'The microphone is off for this app. Open Settings → Apps → Safari → Microphone → Allow, then try again.' : PLAT === 'and' ? 'The microphone is off for this app. In Chrome tap ⋮ → Settings → Site settings → Microphone and allow it, then try again.' : 'The microphone is off. Click the sign beside the address at the top → allow the microphone, then try again.') + ' Or type your question.' : e.error === 'no-speech' ? 'I did not hear anything. Tap the microphone and speak.' : 'Could not listen (' + e.error + '). Check the internet, or type.'; };
        rec.onend = () => { mic.classList.remove('on'); rec = null; if (voiced && q.value.trim()) { hear.hidden = true; run(); } };
        try { rec.start(); } catch { mic.classList.remove('on'); rec = null; }
      };
      start('en-KE');
    });
  }
  let ASK_ITEMS = [];                                    // the teachers / classes the last answer was about
  function showAnswer(lines, speak) {
    const box = $('#askans'); if (!box) return;
    const q = $('#askq'); if (q) q.blur();                 // the keyboard goes away so the answer is seen
    const open = ASK_ITEMS.slice(0, 3).map(it => `<button type="button" class="btn askopen" data-askopen="${esc(it.id)}">${icon(it.kind === 'teachers' ? 'teacher' : 'classes')} Open ${esc(it.kind === 'teachers' ? teacherLabel(it) : it.name)}’s timetable</button>`).join('');
    box.innerHTML = `<div class="askcard"><p class="asktag">ANSWER</p>${lines.map((l, i) => i === 0 ? `<p class="askhd">${esc(l)}</p>` : `<p>${esc(l)}</p>`).join('')}
      <div class="askbtns"><button type="button" class="btn ghost" id="asksay">🔊 Read aloud</button>${open}</div></div>`;
    $('#asksay').addEventListener('click', e => { e.stopPropagation(); say(lines.join('. '), true); });
    $$('[data-askopen]', box).forEach(b => b.addEventListener('click', () => { closeSheet(); go('view/' + b.dataset.askopen); }));
    const up = () => { box.scrollIntoView({ block: 'start' }); const sh = box.closest('.sheet'); if (sh) sh.scrollTop = 0; const bg = box.closest('.sheet-bg'); if (bg) bg.scrollTop = 0; };
    up(); setTimeout(up, 120); setTimeout(up, 450);       // again after the phone's keyboard has closed
    box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
    if (speak || ttsOn() || A11Y.get('sayTyped', '0') === '1') say(lines.join('. '), true);
  }
  // --- understanding the question (no outside service: names, classes, days and times from this school's timetable)
  const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, single: 1, double: 2, triple: 3,
    '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, '6th': 6, '7th': 7, '8th': 8, '9th': 9, '10th': 10 };
  const normQ = s => String(s || '').toLowerCase().replace(/double\s*-?\s*u\b/g, 'w').replace(/[^a-z0-9:\s]/g, ' ')
    .split(/\s+/).filter(Boolean).map(w => NUMW[w] != null ? String(NUMW[w]) : w).join(' ');
  const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'madam', 'madame', 'mdm', 'mwalimu', 'tr', 'teacher', 'sir', 'prof', 'rev', 'fr', 'sr', 'pst', 'pastor', 'the', 'of', 'and']);
  const QSTOP = new Set(['where', 'is', 'what', 'when', 'who', 'my', 'next', 'class', 'lesson', 'lessons', 'now', 'today', 'tomorrow', 'having', 'have', 'has', 'does',
    'do', 'i', 'me', 'we', 'can', 'meet', 'meeting', 'for', 'at', 'on', 'in', 'free', 'a', 'an', 'teach', 'teaching', 'period', 'periods', 'with', 'are', 'all', 'and',
    'current', 'currently', 'time', 'times', 'which', 'will', 'be', 'going', 'after', 'before', 'there', 'the', 'this', 'that', 'week', 'am', 'pm', 'clock', 'should',
    'attend', 'tell', 'please', 'show', 'about', 'timetable', 'subject', 'subjects', 'teaches', 'taught', 'did', 'room', 'many', 'how', 'any', 'still', 'right',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'morning', 'afternoon', 'evening', 'lunch', 'break', 'his', 'her', 'their', 'our',
    'take', 'takes', 'taking', 'learn', 'learning', 'learns', 'go', 'class', 'classes', 'teacher', 'teachers', 'mine', 'us', 'he', 'she', 'they', 'it', 'not', 'no', 'yes']);
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 9; const m = []; for (let i = 0; i <= a.length; i++) m[i] = [i];
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }
  function findTeachers(qn, classWords) {
    const words = qn.split(' ').filter(w => !QSTOP.has(w) && !(classWords && classWords.has(w) && w.length < 3)), found = [];
    const codeM = qn.match(/\b(?:teacher|tr|number|no|code)\s+(\w+)/);
    if (codeM && IDX.tByCode[codeM[1].toUpperCase()] ) found.push({ t: IDX.tByCode[codeM[1].toUpperCase()], hit: [codeM[1]], n: 9 });
    else if (codeM && IDX.tByCode[codeM[1]]) found.push({ t: IDX.tByCode[codeM[1]], hit: [codeM[1]], n: 9 });
    B.teachers.forEach(t => {
      const all = normQ(teacherLabel(t)).split(' ').filter(w => w && !TITLES.has(w) && !/^\d+$/.test(w)); if (!all.length) return;
      const toks = all.filter(w => w.length > 1).length ? all.filter(w => w.length > 1) : all;          // initials alone ("B.") are not enough
      const hit = toks.filter(tk => words.some(w => w === tk || (tk.length >= 5 && w.length >= 4 && lev(w, tk) <= 1)));
      if (hit.length && !found.some(f => f.t === t)) found.push({ t, hit, n: hit.length / toks.length + hit.length });
    });
    found.sort((a, b) => b.n - a.n);
    const used = new Set(), out = [];
    found.forEach(f => { if (f.n === 9 || f.hit.some(h => !used.has(h))) { out.push(f); f.hit.forEach(h => used.add(h)); } });
    const pos = f => Math.min(...f.hit.map(h => { const i = words.findIndex(w => w === h || (h.length >= 5 && lev(w, h) <= 1)); return i < 0 ? 99 : i; }));
    return out.sort((a, b) => pos(a) - pos(b)).map(f => f.t);
  }
  function classKeys(c) {
    const comp = normQ(c.name).replace(/\s+/g, ''), keys = new Set([comp]);
    const m = comp.match(/^(?:form|grade|f|g|class|std|standard)(\d.*)$/); if (m) keys.add(m[1]);
    if (/^\d/.test(comp)) { keys.add('form' + comp); keys.add('grade' + comp); }
    return [...keys].filter(k => !/^\d+$/.test(k));
  }
  function findClasses(qn) {
    const w = qn.split(' '), out = [];
    const K = B.classes.map(c => ({ c, keys: classKeys(c) }));
    for (let len = 4; len >= 1; len--) for (let i = 0; i + len <= w.length; i++) {
      const comp = w.slice(i, i + len).join('');
      K.forEach(({ c, keys }) => { if (!out.includes(c) && keys.includes(comp)) out.push(c); });
      if (!out.length) {                               // "form 4 west" for FORM 4 W
        const m = comp.match(/^(?:form|grade)?(\d+)([a-z]{3,})$/);
        if (m) K.forEach(({ c, keys }) => { if (!out.includes(c) && keys.some(k => k === m[1] + m[2][0] || k === 'form' + m[1] + m[2][0])) out.push(c); });
      }
    }
    return out;
  }
  // SUBJECTS named in a question: the code as written in the timetable (CHEM, ENG …) or its full name (chemistry, english …)
  const SUBJ_ALIAS = { maths: 'MATHS', math: 'MATHS', mathematics: 'MATHS', english: 'ENG', kiswahili: 'KIS', swahili: 'KIS', chemistry: 'CHEM', biology: 'BIO',
    physics: 'PHY', geography: 'GEO', history: 'HIST', business: 'BST', agriculture: 'AGR', computer: 'COMP', computers: 'COMP', french: 'FRE', german: 'GER',
    music: 'MUS', arabic: 'ARB', cre: 'CRE', ire: 'IRE', hre: 'HRE', ict: 'ICT', homescience: 'HSC', science: 'ISC', pe: 'PE', pp1: 'PPI', ppi: 'PPI', library: 'LIB' };
  function findSubjects(qn) {
    const all = new Set(); B.teachers.forEach(t => analyse(t).subjects.forEach(S => all.add(S.name)));
    const words = qn.split(' '), comp = words.join(''), out = [];
    const canon = x => String(x).toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (const S of all) {
      const code = canon(S), low = S.toLowerCase(), full = String(SUBJ_WORDS[code] || '').toLowerCase();
      const hit = words.includes(low.replace(/[^a-z0-9]/g, '')) && !QSTOP.has(low)
        || (full && (` ${qn} `).includes(` ${full} `))
        || words.some(w => SUBJ_ALIAS[w] && (canon(SUBJ_ALIAS[w]) === code || String(SUBJ_WORDS[code] || '').toLowerCase() === String(SUBJ_WORDS[SUBJ_ALIAS[w]] || '').toLowerCase()))
        || (low.length > 6 && comp.includes(low.replace(/[^a-z0-9]/g, '')));
      if (hit) out.push(S);
    }
    return out;
  }
  const DAYN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function findDay(qn) {
    const wd = NOW().getDay();
    if (/\btomorrow\b/.test(qn)) return { wd: (wd + 1) % 7, word: 'Tomorrow' };
    if (/\btoday\b|\btonight\b/.test(qn)) return { wd, word: 'Today' };
    for (let i = 0; i < 7; i++) if (new RegExp(`\\b(${DAYN[i]}|${DAYN[i].slice(0, 3)}|${DAYN[i].slice(0, 4)})\\b`).test(qn)) return { wd: i, word: DAYN[i][0].toUpperCase() + DAYN[i].slice(1) };
    return null;
  }
  function findPeriod(qn) {
    let m = qn.match(/\b(?:l|lesson|period)\s*(\d{1,2})\b/) || qn.match(/\b(\d{1,2})\s*(?:lesson|period)\b(?!s)/);
    if (m && !/\b(?:for|meet)\b/.test(qn.slice(Math.max(0, m.index - 6), m.index))) {
      const n = +m[1]; const byLab = IDX.P.findIndex(p => !p.brk && new RegExp(`^(l|lesson|p|period)?\\s*${n}$`, 'i').test(String(p.label).trim()));
      if (byLab >= 0) return byLab; if (IDX.lessons[n - 1] != null) return IDX.lessons[n - 1];
    }
    m = qn.match(/\b(?:at|by|around)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a m|p m|o clock)?\b/) || qn.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a m|p m)\b/) || qn.match(/\b(\d{1,2}):(\d{2})\b()/);
    if (m) {
      let h = +m[1]; const mi = +(m[2] || 0), ap = (m[3] || '').replace(/\s/g, '');
      if (ap === 'pm' && h < 12) h += 12; else if (ap === 'am' && h === 12) h = 0; else if (!ap.endsWith('m') && h >= 1 && h <= 5) h += 12;
      const t = h * 60 + mi, j = IDX.P.findIndex(p => p.start != null && t >= p.start && t < p.end);
      if (j >= 0) return j;
      return { outside: true };
    }
    return null;
  }
  const dayName = d => { const w = IDX.D[d] && IDX.D[d].wd; return w != null && w >= 0 && w < 7 ? DAYN[w][0].toUpperCase() + DAYN[w].slice(1) : dayLabel(d); };
  function dayIndexFor(wd) { return IDX.D.findIndex(d => d.wd === wd); }
  const tr = j => { const p = IDX.P[j]; if (!p) return ''; const lab = String(p.label || '').replace(/^L\s*(\d+)$/i, 'Lesson $1'); return `${lab}${p.time ? ', ' + p.time : ''}`; };
  const nmT = t => teacherLabel(t);
  function teacherSays(t, c) {
    if (!isLesson(c)) return c === 'NA' ? `${nmT(t)} is not available` : c === 'X' ? `${nmT(t)} has a break` : `${nmT(t)} is free`;
    return `${nmT(t)} is with ${classesText(c.c) || 'a class'}, ${c.s || ''}${c.r ? ', in ' + c.r : ''}`;
  }
  function classSays(cl, c) {
    if (!isLesson(c)) return `${cl.name} has no lesson`;
    return `${cl.name} has ${c.s || 'a lesson'}${c.t ? ' with ' + teachersText(c.t) : ''}${c.r ? ', in ' + c.r : ''}`;
  }
  function nextLesson(item, d, after) {                  // the next lesson of a teacher or class after period 'after' of day d
    for (let k = 0; k < IDX.D.length + 1; k++) {
      const dd = (d + k) % IDX.D.length;
      for (const j of IDX.lessons) { if (k === 0 && j <= after) continue; const c = cellAt(item, dd, j); if (isLesson(c) && !isCont(item, dd, j)) return { d: dd, j, c, k, from: d }; }
    }
    return null;
  }
  const whenWord = N => N.from === todayIndex() && N.k === 0 ? 'today' : N.from === todayIndex() && N.k === 1 && dayIndexFor((NOW().getDay() + 1) % 7) === N.d ? 'tomorrow' : 'on ' + dayName(N.d);
  function nextText(item, d, after, who) {
    const N = nextLesson(item, d, after);
    if (!N) return `${who} has no lessons this week.`;
    const what = item.kind === 'teachers' ? `${classesText(N.c.c)}, ${N.c.s || ''}${N.c.r ? ', in ' + N.c.r : ''}` : `${N.c.s || ''}${N.c.t ? ' with ' + teachersText(N.c.t) : ''}`;
    return `${who === 'You' ? 'Your' : who + '’s'} next lesson: ${whenWord(N)} at ${tr(N.j)}: ${what}.`;
  }
  function dayList(item, d, label) {
    const L = IDX.lessons.filter(j => isLesson(cellAt(item, d, j)) && !isCont(item, d, j));
    const name = item.kind === 'teachers' ? nmT(item) : item.name;
    if (!L.length) return [`${label}: ${name} has no lessons.`];
    return [`${label}: ${name} has ${L.length} lesson${L.length > 1 ? 's' : ''}.`,
      ...L.map(j => { const c = cellAt(item, d, j); return `${tr(j)}: ${item.kind === 'teachers' ? `${classesText(c.c)}, ${c.s || ''}` : `${c.s || ''}${c.t ? ' with ' + teachersText(c.t) : ''}`}${c.r ? ', ' + c.r : ''}`; })];
  }
  // which lesson a question is about: {d, j, word} or {msg}
  function whenOf(qn) {
    const day = findDay(qn), per = findPeriod(qn), n = nowSlot();
    if (per && per.outside) return { msg: 'There are no lessons at that time.' };
    if (day) {
      const d = dayIndexFor(day.wd);
      if (d < 0) return { msg: `${day.word} is not a school day.` };
      if (per != null) return { d, j: per, word: `${day.word === 'Today' || day.word === 'Tomorrow' ? day.word : 'On ' + day.word}, ${tr(per)}` };
      return { d, whole: true, word: day.word === 'Today' || day.word === 'Tomorrow' ? day.word : dayName(d) };
    }
    if (per != null) { const d = n.d >= 0 ? n.d : 0; return { d, j: per, word: `${n.d >= 0 ? 'Today' : dayName(d)}, ${tr(per)}` }; }
    if (n.status === 'noday') return { now: true, msg: 'There are no lessons today.' };
    if (n.status === 'after') return { now: true, d: n.d, after: true, msg: 'Lessons are over for today.' };
    if (n.status === 'lesson') return { now: true, d: n.d, j: n.j, word: `Now, ${tr(n.j)}` };
    const nj = IDX.lessons.find(j => j >= Math.max(0, n.j)) ?? IDX.lessons[0];
    return { now: true, d: n.d, j: nj, word: `${n.status === 'break' ? `It is ${IDX.P[n.j].label} now. ` : n.status === 'before' ? 'Lessons have not started. ' : ''}At ${tr(nj)}` };
  }
  function askAnswer(raw) {
    if (!B || !IDX) return ['The timetable is not loaded yet.'];
    const qn = normQ(raw), me = meTeacher();
    const meWord = /\b(my|i|me|mine|us|we)\b/.test(qn);
    const C = findClasses(qn);
    const cw = new Set(); { const w = qn.split(' '); for (let len = 4; len >= 1; len--) for (let i = 0; i + len <= w.length; i++) {
      const comp = w.slice(i, i + len).join(''); if (C.some(c => classKeys(c).includes(comp))) w.slice(i, i + len).forEach(x => cw.add(x)); } }
    const T = findTeachers(qn, cw);
    const rawL = String(raw || '').toLowerCase();
    ASK_ITEMS = [];
    const n = nowSlot();
    const afterNow = n.status === 'after' ? 999 : n.status === 'before' ? -1 : n.status === 'noday' ? 999 : n.j;
    // 1. a meeting: when are these teachers all free?
    if (/\b(meet|meeting|meetings|together|common)\b/.test(qn) || (/\ball\b|\bboth\b/.test(qn) && /\bfree\b/.test(qn) && T.length > 1)) {
      const sel = [...T]; if (meWord && me && !sel.includes(me)) sel.unshift(me);
      ASK_ITEMS = sel.slice();
      if (!sel.length) return ['Which teachers should meet?', 'Say their names, for example: “When can Mrs Jane and Mr Kamau meet for 2 lessons?”'];
      const km = qn.match(/\b(\d)\s*(?:lesson|lessons|period|periods)\b/); const k = Math.max(1, Math.min(4, km ? +km[1] : 1));
      const day = findDay(qn), days = [];
      if (day) { const d = dayIndexFor(day.wd); if (d < 0) return [`${day.word} is not a school day.`]; days.push(d); }
      else for (let i = 0; i < IDX.D.length; i++) days.push(((n.d >= 0 ? n.d : 0) + i) % IDX.D.length);
      const res = [];
      days.forEach((d, i) => meetBlocks(d, sel, k, false).forEach(w => {
        if (!day && i === 0 && n.d === d && w[0] <= afterNow) return;
        res.push(`${!day && i === 0 && n.d === d ? 'Today' : dayName(d)}, ${IDX.P[w[0]].label}${w.length > 1 ? ' to ' + IDX.P[w[w.length - 1]].label : ''}${timeRange(w[0], w[w.length - 1]) ? ' (' + timeRange(w[0], w[w.length - 1]) + ')' : ''}`);
      }));
      const who = sel.map(nmT).join(sel.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1');
      if (!res.length) return [`There is no time when ${who} ${sel.length > 2 ? 'are all' : sel.length > 1 ? 'are both' : 'is'} free for ${k} lesson${k > 1 ? 's' : ''}${day ? ' on ' + dayName(dayIndexFor(day.wd)) : ' this week'}.`, 'Try a shorter meeting, or another day.'];
      return [`${who} ${sel.length > 2 ? 'are all' : sel.length > 1 ? 'are both' : 'is'} free for ${k} lesson${k > 1 ? 's' : ''} at ${res.length} time${res.length > 1 ? 's' : ''}${res.length > 6 ? '. The first 6:' : ':'}`, ...res.slice(0, 6)];
    }
    // 2. who is free?
    if (/\bwho\b/.test(qn) && /\bfree\b/.test(qn) && !T.length) {
      const W = whenOf(qn); if (W.msg) return [W.msg];
      if (W.whole) return ['Ask for one lesson, for example: “Who is free on Monday lesson 3?”'];
      const free = B.teachers.filter(t => isFree(t, W.d, W.j));
      return [`${W.word}: ${free.length} teacher${free.length === 1 ? ' is' : 's are'} free.`, free.slice(0, 25).map(nmT).join(', ') + (free.length > 25 ? ` and ${free.length - 25} more` : '')];
    }
    // 3. a SUBJECT, or a teacher together with a class: list exactly those lessons (nothing else)
    const SB = findSubjects(qn);
    const subjWords = new Set(); SB.forEach(S => { subjWords.add(S.toLowerCase().replace(/[^a-z0-9]/g, '')); Object.entries(SUBJ_ALIAS).forEach(([w, c]) => { if (c === S.toUpperCase().replace(/[^A-Z0-9]/g, '')) subjWords.add(w); }); });
    const rw = rawL.replace(/[^a-z0-9/]/g, ' ').split(/\s+/).filter(Boolean);
    const wantDouble = /\bdoubles?\b|\bd\s*\/\s*doubles?\b|\bdbl\b/.test(rawL) || rw.some((w, i) => (w === 'd' || w === 'd/d') && i > 0 && subjWords.has(rw[i - 1]));
    if (SB.length || ((T.length || meWord) && C.length)) {
      const who1 = T[0] || (meWord ? me : null);
      if (!who1 && !C.length && /\bwho\b/.test(qn)) {                 // who teaches chemistry?
        const ix = subjectIndex().filter(x => SB.includes(x.name));
        return ix.map(x => `${x.name}: ${x.teachers.map(({ t, S }) => `${nmT(t)} (${S.list.map(([c]) => c).join(', ')})`).join('; ')}.`);
      }
      if (!who1 && C.length && /\bwho\b/.test(qn)) {                   // who teaches chemistry in 3V?
        ASK_ITEMS = C.slice(0, 3);
        return C.slice(0, 3).map(cl => { const tt = new Set(); IDX.D.forEach((_, d) => IDX.lessons.forEach(j => { const c = cellAt(cl, d, j); if (isLesson(c) && (!SB.length || SB.includes(baseSubj(c.s)))) String(c.t || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => tt.add(x)); }));
          return `${SB.join(' and ') || 'Lessons'} in ${cl.name}: ${tt.size ? [...tt].map(cd => IDX.tByCode[cd] ? nmT(IDX.tByCode[cd]) : cd).join(', ') : 'nobody'}.`; });
      }
      if (!who1 && meWord && !me) return ['First open Teachers, tap your name and tap the ★ next to the days. Then ask again.'];
      const item = who1 || C[0];
      if (!item) {                                                     // a subject, but no class or teacher found
        const cm = qn.match(/\b(?:form|grade|class)?\s*(\d{1,2})\s*([a-z]{1,2})\b/), ex = B.classes[0] ? B.classes[0].name : '4B';
        if (cm && !C.length) return [`I could not find class ${(cm[1] + ' ' + cm[2]).toUpperCase()} in this timetable.`, `Classes here: ${B.classes.slice(0, 20).map(c => c.name).join(', ')}${B.classes.length > 20 ? ' …' : ''}`];
        return [`Which class or teacher?`, `For example: “When is ${SB[0] || 'CHEM'} double for ${ex}?”`];
      }
      ASK_ITEMS = [item];
      const day = findDay(qn), dd = day ? dayIndexFor(day.wd) : -1;
      if (day && dd < 0) return [`${day.word} is not a school day.`];
      const isMe = item === me && !T.length, name = item.kind === 'teachers' ? (isMe ? 'You' : nmT(item)) : item.name;
      const rows = [];
      IDX.D.forEach((_, d) => { if (dd >= 0 && d !== dd) return; IDX.lessons.forEach(j => {
        const c = cellAt(item, d, j); if (!isLesson(c) || isCont(item, d, j)) return;
        if (SB.length && !SB.includes(baseSubj(c.s))) return;
        if (item.kind === 'teachers' && C.length && !C.some(cl => String(c.c || '').split(',').map(x => x.trim()).includes(cl.name))) return;
        let sp = 1; while ((item.grid[d] || [])[j + sp] === '^') sp++;
        if (wantDouble && sp < 2) return;
        const la = String(IDX.P[j].label), lb = String(IDX.P[j + sp - 1]?.label || ''), na = la.match(/^L\s*(\d+)$/i), nb = lb.match(/^L\s*(\d+)$/i);
        const at = sp > 1 ? `${na && nb ? `Lessons ${na[1]}–${nb[1]}` : `${la} to ${lb}`}${timeRange(j, j + sp - 1) ? ' (' + timeRange(j, j + sp - 1) + ')' : ''}, ${sp === 2 ? 'double' : sp + ' lessons'}` : tr(j);
        rows.push(`${dayName(d)}, ${at}: ${c.s || ''}${item.kind === 'teachers' ? ' in ' + (classesText(c.c) || 'a class') : c.t ? ' with ' + teachersText(c.t) : ''}${c.r ? ', room ' + c.r : ''}.`); }); });
      const what = [SB.join(' and ') + (wantDouble ? ' double' : ''), item.kind === 'teachers' && C.length ? 'in ' + C.map(x => x.name).join(' and ') : ''].filter(Boolean).join(' ');
      const when = day ? ` on ${dayName(dd)}` : ' a week';
      if (!rows.length) return [`${name} ${isMe ? 'have' : 'has'} no ${what || 'lessons'}${day ? ' on ' + dayName(dd) : ''}.`];
      const verb = !SB.length && item.kind === 'teachers' ? (isMe ? 'teach' : 'teaches') + ' ' + C.map(x => x.name).join(' and ') : (isMe ? 'have' : 'has') + ' ' + what;
      return [`${name} ${verb} ${rows.length} time${rows.length > 1 ? 's' : ''}${when}:`, ...rows.map(r => r.replace(/\.\.$/, '.'))];
    }
    // 4. the people / classes the question is about
    let items = T.length ? T : C.length ? C : [];
    if (!items.length && meWord) {
      if (!me) return ['First open Teachers, tap your name and tap the ★ next to the days. Then ask again.'];
      items = [me];
    }
    if (!items.length) return ['Sorry, I did not catch a teacher or class name.', 'Try: “Where is Mrs Jane?”, “What is my next class?”, “What is 10U having now?” or “When can Mrs Jane and Mr Kamau meet for 2 lessons?”'];
    if (items.length > 4) items = items.slice(0, 4);
    ASK_ITEMS = items.slice();
    const out = [];
    const nextAsked = /\bnext\b/.test(qn);
    items.forEach(it => {
      const isT = it.kind === 'teachers', who = isT ? (it === me && meWord && !T.length ? 'You' : nmT(it)) : it.name;
      if (nextAsked) {
        const d = n.d >= 0 ? n.d : 0;
        const N = nextLesson(it, d, n.d >= 0 ? (n.status === 'lesson' ? n.j : afterNow) : 999);
        if (!N) { out.push(`${who} has no lessons this week.`); return; }
        const what = isT ? `${classesText(N.c.c)}, ${N.c.s || ''}${N.c.r ? ', in ' + N.c.r : ''}` : `${N.c.s || ''}${N.c.t ? ' with ' + teachersText(N.c.t) : ''}`;
        out.push(`${who === 'You' ? 'Your' : who + '’s'} next lesson is ${whenWord(N)} at ${tr(N.j)}: ${what}.`);
        return;
      }
      const W = whenOf(qn);
      if (W.whole) { out.push(...dayList(it, W.d, W.word)); return; }
      if (W.msg) { out.push(W.msg + ' ' + nextText(it, n.d >= 0 ? n.d : 0, 999, who)); return; }
      const c = cellAt(it, W.d, W.j);
      let line = isT ? teacherSays(it, c) : classSays(it, c);
      if (who === 'You') line = line.replace(nmT(it) + ' is', 'You are').replace(nmT(it) + ' has', 'You have');
      out.push(`${W.word}: ${line}.`);
    });
    return out;
  }

  // ------------------------------------------------------------------ MEETING FINDER
  function meetBlocks(d, sel, k, part) {
    // windows of k adjacent lessons (not split by lunch) in which every chosen teacher is free
    const L = IDX.lessons.filter(j => part === 'pm' ? IDX.P[j].pm : part === 'am' ? !IDX.P[j].pm : true), out = [];
    const lunchBetween = (a, b) => { for (let x = a + 1; x < b; x++) if (IDX.P[x].brk && /lunch/i.test(IDX.P[x].label || '')) return true; return false; };
    for (let i = 0; i + k <= L.length; i++) {
      const w = L.slice(i, i + k); let ok = true;
      for (let q = 1; q < w.length; q++) if (lunchBetween(w[q - 1], w[q])) ok = false;
      if (ok && w.every(j => sel.every(t => isFree(t, d, j)))) out.push(w);
    }
    return out;
  }
  // ALMOST: for a 2- or 3-lesson meeting, times when everyone is free except a teacher or two who can attend only part of it
  // (e.g. 3 lessons: free for 2 of them). Names who, and which lessons they can be there for.
  function meetAlmost(T, k, part) {
    if (k < 2) return '';
    const L = IDX.lessons.filter(j => part === 'pm' ? IDX.P[j].pm : part === 'am' ? !IDX.P[j].pm : true), out = [];
    const lunchBetween = (a, b) => { for (let x = a + 1; x < b; x++) if (IDX.P[x].brk && /lunch/i.test(IDX.P[x].label || '')) return true; return false; };
    IDX.D.forEach((_, d) => {
      for (let i = 0; i + k <= L.length; i++) {
        const w = L.slice(i, i + k); let ok = true;
        for (let q = 1; q < w.length; q++) if (lunchBetween(w[q - 1], w[q])) ok = false;
        if (!ok) continue;
        const part1 = []; let bad = false;
        for (const t of T) { const fr = w.filter(j => isFree(t, d, j));
          if (fr.length === w.length) continue;
          if (fr.length >= k - 1 && fr.length >= 1) part1.push({ t, fr }); else { bad = true; break; } }
        if (!bad && part1.length) out.push({ d, w, part1 });
      }
    });
    if (!out.length) return '';
    out.sort((a, b) => a.part1.length - b.part1.length || a.d - b.d || a.w[0] - b.w[0]);
    const lab = js => js.map(j => IDX.P[j].label).join(', ');
    return `<h3 class="sect">Almost: ${k} lessons with ${k === 2 ? 'a teacher free for 1' : 'a teacher free for ' + (k - 1)} of them</h3>
      <div class="malmost">${out.slice(0, 12).map(x => `<div class="mal dc${x.d % 5}"><b>${esc(dayShort(IDX.D[x.d].label))} · ${esc(IDX.P[x.w[0]].label)}–${esc(IDX.P[x.w[x.w.length - 1]].label)}</b><small>${esc(timeRange(x.w[0], x.w[x.w.length - 1]))}</small>
        <ul>${x.part1.map(p => `<li><span>${esc(teacherLabel(p.t))}</span> can be there <b>${esc(lab(p.fr))}</b> only</li>`).join('')}</ul></div>`).join('')}</div>
      ${out.length > 12 ? `<p class="muted small">${out.length - 12} more like these.</p>` : ''}`;
  }
  const timeRange = (j0, j1) => { const a = String(IDX.P[j0].time || '').split(/\s*[-–]\s*/)[0], b = String(IDX.P[j1].time || '').split(/\s*[-–]\s*/).pop(); return a && b ? `${a}–${b}` : ''; };
  function renderMeet() {
    const M = state.meet;
    document.title = 'Meeting finder';
    app.innerHTML = `${topBar('Meeting finder', 'Find a time when everyone is free')}
      <main class="page wide">
        <h3 class="sect">1. Meeting length</h3>
        <div class="optrow"><div class="seg" id="mk">${[1, 2, 3, 4].map(k => `<button class="${M.k === k ? 'on' : ''}" data-k="${k}">${k} lesson${k > 1 ? 's' : ''}</button>`).join('')}</div></div>
        <div class="optrow"><div class="seg" id="mpart">${[['all', 'Any time'], ['am', 'Before lunch'], ['pm', 'After lunch']].map(([v, t]) => `<button class="${M.part === v ? 'on' : ''}" data-part="${v}">${t}</button>`).join('')}</div></div>
        <h3 class="sect">2. Who must attend?</h3>
        <div id="mchosen" class="chosen"></div>
        <div class="searchbox">${icon('search')}<input id="mq" type="search" autocomplete="off" placeholder="Search teacher to add…" value="${esc(M.q)}"></div>
        <ul class="list mlist" id="mlist"></ul>
        <h3 class="sect" id="mresh">3. Times when all are free</h3>
        <div id="mres" style="scroll-margin-top:70px"></div>
      </main>`;
    const sel = () => M.ids.map(id => IDX.byId[id]).filter(Boolean);
    const drawChosen = () => {
      const me = meTeacher();
      $('#mchosen').innerHTML = (sel().map(t => `<button class="chosenchip" data-del="${esc(t.id)}">${esc(nameOf(t))} <b>✕</b></button>`).join('') || '<span class="muted">Nobody chosen yet. Search below and tap a name.</span>') +
        (me && !M.ids.includes(me.id) ? `<button class="chip" data-addme="1">+ Add me</button>` : '') + (M.ids.length ? '<button class="txt-btn" data-clear="1">Clear all</button>' : '') +
        (M.ids.length >= 2 ? '<button class="mjump" data-jump="1">↓ See the times when all are free</button>' : '');
    };
    const drawList = () => {
      const q = (M.q || '').toLowerCase();
      const rows = B.teachers.filter(t => !q || `${t.code} ${t.name}`.toLowerCase().includes(q));
      $('#mlist').innerHTML = rows.map(t => { const on = M.ids.includes(t.id);
        return `<li><button class="row" data-mt="${esc(t.id)}"><span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm">${esc(teacherLabel(t))}</span><span class="tick ${on ? 'on' : ''}">${on ? '✓' : '+'}</span></button></li>`; }).join('') +
        (rows.length ? '' : '<li class="empty">No teacher matches.</li>');
    };
    const drawRes = () => {
      const T = sel(), box = $('#mres');
      if (T.length < 2) { box.innerHTML = '<p class="hint-box">Choose at least two teachers to see when they are all free.</p>'; return; }
      const days = IDX.D.map((dd, d) => ({ d, dd, blocks: meetBlocks(d, T, M.k, M.part) }));
      const total = days.reduce((a, x) => a + x.blocks.length, 0);
      const ps = M.part === 'pm' ? IDX.lessons.filter(j => IDX.P[j].pm) : M.part === 'am' ? IDX.lessons.filter(j => !IDX.P[j].pm) : IDX.lessons;
      const head = `<div class="bestbox ${total ? 'good' : 'none'}"><b>${total ? `${total} time${total === 1 ? '' : 's'} found` : 'No common time found'}</b><span>${T.length} teachers · ${M.k} lesson${M.k > 1 ? 's' : ''} in a row${M.part === 'pm' ? ' · after lunch' : M.part === 'am' ? ' · before lunch' : ''}</span></div>`;
      const found = days.filter(x => x.blocks.length).map(x => `<div class="mday dc${x.d % 5}"><h4>${esc(x.dd.label)}</h4><div>${x.blocks.map(w => `<span class="slotchip"><b>${esc(IDX.P[w[0]].label)}${w.length > 1 ? '–' + esc(IDX.P[w[w.length - 1]].label) : ''}</b><small>${esc(timeRange(w[0], w[w.length - 1]))}</small></span>`).join('')}</div></div>`).join('');
      const grid = `<div class="gridwrap2 meetwk"><table class="atable mx"><thead><tr><th></th>${ps.map(j => `<th class="c">${esc(IDX.P[j].label)}<small>${esc(IDX.P[j].time)}</small></th>`).join('')}</tr></thead><tbody>
        ${IDX.D.map((dd, d) => `<tr class="dc${d % 5}"><th class="dh">${esc(dayShort(dd.label))}</th>${ps.map(j => { const busy = T.filter(t => cellAt(t, d, j) !== ''); const all = !busy.length;
          const what = t => { const c = cellAt(t, d, j); if (isOff(c)) return `<span class="mb"><i>${esc(String(t.code))}</i> ${c === 'NA' ? 'not available' : 'break'}</span>`;
            return `<span class="mb"><i>${esc(String(t.code))}</i> <b>${esc(classesText(c.c) || '')}</b> ${esc(c.s || '')}${c.g ? ' ' + esc(c.g) : ''}</span>`; };
          return `<td class="c ${all ? 'allfree' : busy.length === 1 ? 'one' : 'busy'}${busy.length === 1 ? ' bz' : ''}" data-mb="${d}|${j}">${all ? '✓' : `<b>${busy.length}</b><small>busy</small>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="muted small"><b class="okt">✓ green</b> = every chosen teacher is free · 1, 2, 3… = how many are busy · tap any box to see who, open their lesson, and find cover or a swap.</p>`;
      const noneMsg = total ? '' : '<p class="hint-box">Nobody can meet at one time with everyone free. Use the week below: green ✓ = all free, a number = how many are busy, and tap a box to see who.</p>';
      box.innerHTML = head + found + noneMsg + '<h3 class="sect">Week at a glance</h3>' + grid;
      $$('[data-mb]', box).forEach(td => td.addEventListener('click', () => { const [d, j] = td.dataset.mb.split('|').map(Number);
        const rows = T.map(t => { let js = j; const row = t.grid[d] || []; while (js > 0 && row[js] === '^') js--;
          const c = cellAt(t, d, js), L = cellLines('teachers', c);
          const st = `<span class="where ${L ? 'in' : isOff(c) ? 'x' : 'fr'}">${L ? `<b>${esc(L[0])}</b><small>${esc(L[1])}</small>` : isOff(c) ? offTxt(c) : 'Free'}</span>`;
          const av = `<span class="av av-teachers">${esc(String(t.code).slice(0, 4))}</span><span class="nm">${esc(teacherLabel(t))}</span>`;
          return L ? `<li><button class="row" data-cv="${esc(t.id)}|${d}|${js}">${av}${st}${icon('chev', 'chev')}</button></li>`
                   : `<li><div class="row nolink">${av}${st}</div></li>`; }).join('');
        openSheet(`<div class="grab"></div><h3>${esc(dayLabel(d))} · ${esc(pLabel(j))}</h3><ul class="list">${rows}</ul><p class="muted small">Tap a busy teacher to open their lesson: who can cover, or who they can swap with.</p><button class="btn ghost wide" data-act="closeSheet">Close</button>`); }));
    };
    const all = () => { drawChosen(); drawList(); drawRes(); };
    all();
    $('#mq').addEventListener('input', e => { M.q = e.target.value; drawList(); });
    $$('#mpart button').forEach(b => b.addEventListener('click', () => { M.part = b.dataset.part; $$('#mpart button').forEach(x => x.classList.toggle('on', x === b)); drawRes(); }));
    $$('#mk button').forEach(b => b.addEventListener('click', () => { M.k = +b.dataset.k; $$('#mk button').forEach(x => x.classList.toggle('on', x === b)); drawRes(); }));
    $('#mlist').addEventListener('click', e => { const b = e.target.closest('[data-mt]'); if (!b) return; const id = b.dataset.mt;
      M.ids = M.ids.includes(id) ? M.ids.filter(x => x !== id) : [...M.ids, id]; all(); });
    $('#mchosen').addEventListener('click', e => {
      const del = e.target.closest('[data-del]'), me = e.target.closest('[data-addme]'), clr = e.target.closest('[data-clear]');
      if (del) M.ids = M.ids.filter(x => x !== del.dataset.del);
      else if (me) { const m = meTeacher(); if (m && !M.ids.includes(m.id)) M.ids.push(m.id); }
      else if (clr) M.ids = [];
      else if (e.target.closest('[data-jump]')) { const r = $('#mres'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      else return; all(); });
  }

  // ------------------------------------------------------------------ SAVE as picture
  function wrapText(ctx, text, maxW) {
    // break at spaces; a word still too wide (e.g. T.FILM/F.ART/GEO) may also break after a "/"
    const toks = [];
    String(text).split(/\s+/).filter(Boolean).forEach(w => {
      if (ctx.measureText(w).width <= maxW || !w.includes('/')) { toks.push([w, ' ']); return; }
      const parts = w.match(/[^\/]*\/|[^\/]+$/g) || [w];   // split after each "/" (no look-behind: older iPhones can't read it)
      parts.forEach((x, i) => toks.push([x, i === 0 ? ' ' : '']));
    });
    const lines = []; let cur = '';
    for (const [w, glue] of toks) { const t = cur ? cur + glue + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  // ------------------------------------------------------------------ SAVE: picture (PNG) or PDF · coloured or black & white · fills an A4 page
  function openSaveSheet() {
    const fmt = store.get('saveFmt', 'image'), col = store.get('saveCol', 'colour');
    openSheet(`<div class="grab"></div><h3>Save this timetable</h3>
      <p class="muted small">${esc(saveName().base)}</p>
      <h4 class="svh">Save as</h4>
      <div class="seg wide-seg sv"><button class="${fmt === 'image' ? 'on' : ''}" data-savefmt="image">🖼 Picture (PNG)</button><button class="${fmt === 'pdf' ? 'on' : ''}" data-savefmt="pdf">📄 PDF</button><button class="${fmt === 'print' ? 'on' : ''}" data-savefmt="print">🖨 Print now</button></div>
      <h4 class="svh">Colour</h4>
      <div class="seg wide-seg sv"><button class="${col === 'colour' ? 'on' : ''}" data-savecol="colour">🎨 Coloured</button><button class="${col === 'bw' ? 'on' : ''}" data-savecol="bw">⚫ Black & white</button></div>
      <p class="muted small">A4 size, sharp HD quality, ready to print.</p>
      <button class="btn wide" data-act="doSave">${icon(fmt === 'print' ? 'print' : 'save')} ${fmt === 'print' ? 'Print' : 'Save'}</button>
      <button class="btn ghost wide" data-act="allSheet">${icon('print')} Print / save ALL timetables</button>
      <button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  // every saved file says what it is and WHEN it was saved, so nothing is overwritten and nothing needs renaming
  const stampNow = () => { const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`; };
  // the REAL name of what is saved: the teacher, class, lab or Master day (and the timetable, and when)
  function saveName(tgt = currentTarget(), stamp = true) {
    let base;
    if (tgt.master) base = `Master - ${dayLabel(tgt.d != null ? tgt.d : state.day)}${tgt.grade && tgt.grade !== 'all' ? ' - ' + gradeName(tgt.grade) : ''}`;
    else { const it = IDX.byId[tgt.id]; base = !it ? 'Timetable' : it.kind === 'teachers' ? `${it.code}. ${teacherLabel(it)}` : it.kind === 'rooms' ? it.name : it.name; }
    const ttn = state.data?.ttName || '';
    const clean = t => t.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
    const head = clean([base, ttn].filter(Boolean).join(' - ')).slice(0, 105).trim();
    return { base: stamp ? `${head} - ${stampNow()}` : head };
  }
  // PREPFIX logo for printed pages (loaded once)
  let LOGO = null;
  function loadLogo() {
    if (LOGO) return LOGO;
    LOGO = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '/brand/prepfix-logo.png'; });
    return LOGO;
  }
  const currentTarget = () => { const r = route(); return r.name === 'master' ? { master: true, d: state.day, grade: state.grade } : { id: r.id }; };
  // who/what the page is for, written big at the top — exactly as in the FET timetables
  function ownerLine(kind, item, d) {
    if (kind === 'master') return { tag: 'MASTER TIMETABLE', name: dayShort(dayLabel(d)) };
    if (kind === 'teachers') return { tag: 'TEACHER', name: `${item.code}${item.name ? '  ·  ' + nameNoCode(item) : ''}` };
    if (kind === 'classes') return { tag: 'CLASS', name: item.name };
    return { tag: 'LAB / FIELD', name: item.name };
  }
  // Printed pages: a teacher's lesson shows the class(es) big and the SUBJECT in its own white box, like the teacher
  // numbers on class timetables, so class and subject never share one text colour.
  function pageLines(kind, c, own) {
    const L = cellLines(kind, c, own);
    if (L && kind === 'classes' && (c.ccv || c.cnc)) return [L[0], L[1], c.ccv || 'NOT COVERED'];      // students: the name of the teacher who comes
    if (!L || kind !== 'teachers' || !c.c) return L;
    const o = oneDbl([L[0], c.r || '', [c.s || '', c.g || ''].filter(Boolean).join(' · ')]);
    return [o[0], o[1], o[2], [c.cov ? '' : L[2] || '', byLine(c)].filter(Boolean).join(' · ')];   // + COVER / COVERED BY … / NOT COVERED       // classes · room · subject (own box) · teachers (own box)
  }
  // shorten a heading to fit its column (… at the end), never past the border
  function fitText(ctx, t, maxW) { t = String(t || ''); if (ctx.measureText(t).width <= maxW) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'; }
  // the height of a lesson box's words: subject lines, then each white box (with its own room inside and a gap above)
  function cellBoxH(T, S, kind) {
    const box = (n, fs, lh) => n ? 5 * S + 8 * S + fs * 0.95 + (n - 1) * lh : 0;
    const fa = 15 * S * T.k;
    let h = T.a.length ? fa * 0.85 + (T.a.length - 1) * 18 * S * T.k + fa * 0.22 : 0;
    h += kind !== 'teachers' && T.b.length ? box(T.b.length, 12.5 * S * T.kb, 15 * S * T.kb) : T.b.length ? 2 * S + 12.5 * S * T.kb * 1.07 + (T.b.length - 1) * 15 * S * T.kb : 0;
    h += box(T.t.length, 12 * S * T.kt, 14 * S * T.kt) + box(T.u.length, 11.5 * S * T.ku, 13 * S * T.ku);
    return h;
  }
  // printed / saved pages follow the same rule as the screen: the longer list runs ACROSS. A timetable with many days
  // (dated sessions) or weeks and fewer sessions is drawn with the days/weeks across and the sessions down.
  function drawTimetablePage(bw, tgt = currentTarget(), logoImg = null, SCALE = 2.2, marks = false) {
    const it0 = tgt && !tgt.master && !tgt.free ? IDX.byId[tgt.id] : null;
    if (it0 && it0.kind === 'teachers') {                // printed/saved: the usual timetable + what cover/swap changes
      const pc = state.pageCov && state.pageCov.code === String(it0.code) ? state.pageCov.e : covEntries(it0.code);
      if (pc && pc.length) { const G = it0.grid; try { it0.grid = withCover(it0, pc).grid; return drawTimetablePage1(bw, tgt, logoImg, SCALE, marks); } finally { it0.grid = G; } }
    }
    return drawTimetablePage1(bw, tgt, logoImg, SCALE, marks);
  }
  function drawTimetablePage1(bw, tgt = currentTarget(), logoImg = null, SCALE = 2.2, marks = false) {
    if (tgt && !tgt.master && !tgt.free && IDX.byId[tgt.id] && daysAcross()) {
      const item = IDX.byId[tgt.id], P0 = IDX.P, D0 = IDX.D, G0 = item.grid, L0 = IDX.lessons;
      const g = G0 || [];
      const grid = P0.map((p, j) => D0.map((_, d) => { const row = g[d] || []; let k = j; while (k > 0 && row[k] === '^') k--;
        const c = row[k] === undefined ? '' : row[k]; return p.brk && c === '' ? 'X' : c; }));
      try {
        IDX.P = D0.map(dd => ({ label: dayShort(dd.label), time: '', brk: false, start: null, end: null, pm: false }));
        IDX.D = P0.map(p => ({ label: `${p.label}${p.time ? ' ' + p.time : ''}`, wd: -1 }));
        IDX.lessons = IDX.P.map((_, j) => j);
        item.grid = grid;
        return drawTimetablePage0(bw, tgt, logoImg, SCALE, marks);
      } finally { IDX.P = P0; IDX.D = D0; IDX.lessons = L0; item.grid = G0; }
    }
    return drawTimetablePage0(bw, tgt, logoImg, SCALE, marks);
  }
  const SEALBOX = 112;                                    // the box above the days: wide and high enough for a seal that is seen without zooming
  function drawTimetablePage0(bw, tgt = currentTarget(), logoImg = null, SCALE = 2.2, marks = false) {
    let title, rows, kind, own;
    if (tgt.master) {
      const d = tgt.d; kind = 'master'; title = `Master timetable — ${dayLabel(d)}`;
      rows = B.master.filter(m => !tgt.grade || tgt.grade === 'all' || gradeOf(m.name) === tgt.grade).map(m => ({ head: m.name, item: m, d }));
      own = ownerLine('master', null, d);
    } else {
      const item = IDX.byId[tgt.id]; kind = item.kind;
      title = kind === 'teachers' ? `${item.code}. ${teacherLabel(item)}` : item.name;
      rows = tgt.rows ? tgt.rows.map(x => ({ head: x.head, d: x.d, item: { ...item, grid: x.grid } })) : IDX.D.map((dd, d) => ({ head: dayShort(dd.label), item, d }));
      own = tgt.own || ownerLine(kind, item);
    }
    const P = IDX.P;
    const PW = 1600, PH = Math.round(1600 / Math.SQRT2);        // A4 landscape proportions
    const mctx = mkCv().getContext('2d');
    const nL = P.filter(p => !p.brk).length, nB = P.length - nL;
    // heading height: every time the school wrote (e.g. UPPER SENIOR and CAMBRIDGE) gets its own line
    const HH = Math.max(52, ...P.map(p => { const tw = ptw(p); if (!tw) return 52;
      return p.brk ? 8 + tw.reduce((h, x) => h + (x.w ? 11 : 0) + 39, 0) : 34 + tw.length * 27; }), kind === 'master' ? 92 : SEALBOX), HY = p => { const tw = ptw(p), h = !tw ? 52 : p.brk ? 8 + tw.reduce((a, x) => a + (x.w ? 11 : 0) + 39, 0) : 34 + tw.length * 27; return (HH - h) / 2; };
    // fit everything onto one page: shrink the drawing (f) only if the content is taller than the page
    let f = 1, lay;
    for (let it = 0; it < 8; it++) {
      const W = PW / f, H = PH / f, pad = 28, top = 156, foot = (B && B.origin && B.origin.text) ? 66 : 46, headW = SEALBOX, brkW = 40;
      const colW = (W - pad * 2 - headW - nB * brkW) / nL;
      const colWs = P.map(p => p.brk ? brkW : colW);
      let S = 1;                                       // text size multiplier: as big as still fits on the page
      const cellText = (row, j) => {
        let span = 1; while ((row.item.grid[row.d] || [])[j + span] === '^') span++;
        let cw = 0; for (let k = j; k < j + span; k++) cw += colWs[k];
        const c = cellAt(row.item, row.d, j), L = pageLines(kind, c, row.item.name);
        if (!L) return { cw, L, a: [], b: [], t: [], u: [], k: 1, kb: 1, kt: 1, ku: 1 };
        // the subject gets smaller in its own box until it fits (at most 3 lines, nothing past the border)
        let k = 1, a;
        for (; ; k *= 0.9) {
          mctx.font = `800 ${15 * S * k}px Poppins, Arial`; a = wrapText(mctx, L[0], cw - 14);
          if ((a.length <= 3 && a.every(x => mctx.measureText(x).width <= cw - 10)) || k < 0.5) break;
        }
        // (never cut: if it still needs more than 3 lines at the smallest size, every line is kept and the row grows)
        // many classes / many teachers: the text gets smaller (down to about half) so it stays within 2 and 3 lines instead of stretching the row
        let kb = 1, b = [], kt = 1, t = [];
        if (L[1]) for (; ; kb *= 0.92) { mctx.font = `600 ${12.5 * S * kb}px Poppins, Arial`; b = wrapText(mctx, L[1], kind !== 'teachers' ? cw - 8 - 18 * S : cw - 14); if (b.length <= 2 || kb < 0.5) break; }
        if (L[2]) for (; ; kt *= 0.92) { mctx.font = `700 ${12 * S * kt}px Poppins, Arial`; t = wrapText(mctx, L[2], cw - 8 - 18 * S); if (t.length <= 3 || kt < 0.5) break; }
        let ku = 1, u = [];                           // teachers of a teacher's lesson: their own box
        if (kind === 'teachers' && L[3]) for (; ; ku *= 0.92) { mctx.font = `700 ${11.5 * S * ku}px Poppins, Arial`; u = wrapText(mctx, L[3], cw - 8 - 18 * S); if (u.length <= 3 || ku < 0.5) break; }
        return { cw, L, a, b, t, u, k, kb, kt, ku };
      };
      const calcNeed = () => rows.map(row => { mctx.font = `800 ${16 * Math.min(S, 1.35)}px Poppins, Arial`;
        let h = Math.max(56, wrapText(mctx, row.head, headW - 10).length * 18 * Math.min(S, 1.35) + 16);   // the day / class name fits too
        for (let j = 0; j < P.length; j++) { if (P[j].brk || isCont(row.item, row.d, j)) continue;
        const t = cellText(row, j); h = Math.max(h, cellBoxH(t, S, kind) + 16); } return h; });
      const bodyAvail = H - top - HH - foot;
      let need, sum;
      for (const cand of [1.75, 1.6, 1.45, 1.32, 1.2, 1.1, 1]) { S = cand; need = calcNeed(); sum = need.reduce((a, b) => a + b, 0); if (sum <= bodyAvail * 1.001) break; }
      // only the master fills the A4 page; teachers', classes' and labs' timetables use 3/4 of it
      const capBody = kind === 'master' ? bodyAvail : Math.min(bodyAvail, H * 0.75 - top - HH, tgt.rows ? Math.max(sum, rows.length * 150) : 1e9);
      if (sum > capBody * 1.001 && f > 0.42) { f = Math.max(0.42, f * Math.sqrt(capBody / sum) * 0.98); continue; }
      const extra = Math.max(0, capBody - sum), RH = need.map(h => h + extra / rows.length);
      lay = { W, H, pad, top, foot, headW, brkW, colWs, cellText, RH, S }; break;
    }
    const { W, H, pad, top, foot, headW, colWs, cellText, RH, S } = lay;
    const Y = []; RH.reduce((acc, h, i) => { Y[i] = acc; return acc + h; }, 0);
    const bodyH = RH.reduce((a, b) => a + b, 0), y0 = top;
    if (VEC) SCALE = 1;
    const cv = mkCv(); cv.width = Math.round(PW * SCALE); cv.height = Math.round(PH * SCALE);
    const ctx = cv.getContext('2d'); ctx.scale(SCALE * f, SCALE * f); ctx.textBaseline = 'alphabetic';
    const INK = '#000000', NAVY = bw ? '#000000' : '#12284C', GOLD = bw ? '#000000' : '#C9A227';
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    // header: school + term on the left, PREPFIX logo top-right, then the owner in big letters
    const IL = instLines();
    const lh = 82, lw = logoImg ? lh * logoImg.width / logoImg.height : 0;
    if (logoImg) { ctx.save(); if (bw) ctx.filter = 'grayscale(1) contrast(1.15)'; ctx.drawImage(logoImg, W - pad - lw, 8, lw, lh); ctx.restore(); }
    const textW = W - pad * 2 - lw - 20;
    const sname = (state.data.school?.name || IL[0] || '').toUpperCase();          // the school's name, once
    const ttn = (state.data.ttName || '').toUpperCase();                           // the timetable's name
    const extraT = IL.slice(1).map(x => String(x).toUpperCase()).filter(x => x && x !== ttn && !sname.includes(x) && !(ttn && ttn.includes(x))).join(' ');
    ctx.fillStyle = NAVY; ctx.font = '800 34px Poppins, Arial';
    let sfs = 34; while (ctx.measureText(sname).width > textW && sfs > 18) { sfs -= 1; ctx.font = `800 ${sfs}px Poppins, Arial`; }
    ctx.fillText(sname, pad, 42);
    ctx.fillStyle = bw ? INK : '#1E7F5C';
    let tfs = 26; ctx.font = `800 ${tfs}px Poppins, Arial`;
    const line2 = ttn || extraT;
    while (ctx.measureText(line2).width > textW && tfs > 15) { tfs -= 1; ctx.font = `800 ${tfs}px Poppins, Arial`; }
    ctx.fillText(line2, pad, 78);
    if (false && ttn && extraT) { const ox = pad + ctx.measureText(ttn).width + 18; ctx.font = '700 16px Poppins, Arial'; ctx.fillStyle = bw ? INK : NAVY;
      if (ox + ctx.measureText(extraT).width < pad + textW) ctx.fillText('·  ' + extraT, ox, 78); }
    ctx.fillStyle = GOLD; ctx.fillRect(pad, 94, W - pad * 2, 4);
    ctx.fillStyle = bw ? '#000' : NAVY; ctx.fillRect(pad, 104, W - pad * 2, 42);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = '700 15px Poppins, Arial'; const tagW = ctx.measureText(own.tag + '   ').width;
    ctx.font = '800 26px Poppins, Arial'; const nmW = ctx.measureText(own.name).width;
    const sx = W / 2 - (tagW + nmW) / 2;
    ctx.textAlign = 'left'; ctx.font = '700 15px Poppins, Arial'; ctx.fillStyle = bw ? '#fff' : '#E8D48A'; ctx.fillText(own.tag, sx, 131);
    ctx.font = '800 26px Poppins, Arial'; ctx.fillStyle = '#fff'; ctx.fillText(own.name, sx + tagW, 134);
    // column headings
    const colX = []; let x = pad + headW;
    P.forEach((p, j) => {
      const w = colWs[j]; colX[j] = [x, w];
      ctx.fillStyle = bw ? '#fff' : (p.brk ? '#E4DCC2' : '#F3EEDF'); ctx.fillRect(x, y0, w, HH);
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(x, y0, w, HH);
      ctx.textAlign = 'center'; ctx.fillStyle = INK;
      const tw = ptw(p), y1 = y0 + HY(p);           // the words stay in the middle of the taller heading
      if (p.brk && tw) { let yy = y1 + 4;                 // each stream's break time, one under the other
        tw.forEach((x2, k) => { const t = String(x2.t).split('-');
          if (k) { ctx.strokeStyle = '#B9AE8C'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 4, yy + 1); ctx.lineTo(x + w - 4, yy + 1); ctx.stroke(); }
          if (x2.w) { let fs = 8; ctx.font = `700 ${fs}px Poppins, Arial`; while (fs > 5 && ctx.measureText(x2.w).width > w - 4) { fs -= 0.5; ctx.font = `700 ${fs}px Poppins, Arial`; }
            ctx.fillStyle = bw ? INK : '#7A5A00'; ctx.fillText(x2.w, x + w / 2, yy + 10, w - 3); yy += 11; }
          ctx.fillStyle = INK; ctx.font = '700 10.5px Poppins, Arial';
          ctx.fillText(t[0], x + w / 2, yy + 11, w - 3); ctx.fillText('–', x + w / 2, yy + 23); ctx.fillText(t[1] || '', x + w / 2, yy + 35, w - 3); yy += 39; }); }
      else if (p.brk) { const t = String(p.time || '').split('-'); ctx.font = '700 10.5px Poppins, Arial';
        if (t.length === 2) { ctx.fillText(t[0], x + w / 2, y1 + 15, w - 3); ctx.fillText('–', x + w / 2, y1 + 28); ctx.fillText(t[1], x + w / 2, y1 + 41, w - 3); } }
      else if (tw) { ctx.fillStyle = NAVY; ctx.font = '800 17px Poppins, Arial'; ctx.fillText(p.label, x + w / 2, y1 + 21, w - 6);
        tw.forEach((x2, k) => { const yy = y1 + 30 + k * 27;
          if (x2.w) { ctx.font = '700 9.5px Poppins, Arial'; ctx.fillStyle = bw ? INK : '#7A5A00'; ctx.fillText(x2.w, x + w / 2, yy + 9, w - 6); }
          ctx.fillStyle = INK; ctx.font = '700 13px Poppins, Arial'; ctx.fillText(x2.t, x + w / 2, yy + (x2.w ? 23 : 16), w - 6); }); }
      else { ctx.fillStyle = NAVY; ctx.font = '800 17px Poppins, Arial'; ctx.fillText(p.label, x + w / 2, y1 + 22, w - 6); ctx.fillStyle = INK; ctx.font = '700 13px Poppins, Arial'; ctx.fillText(p.time, x + w / 2, y1 + 42, w - 6); }
      ctx.textAlign = 'left'; x += w;
    });
    // corner box (above the days, left of the times): the school seal, solid
    ctx.fillStyle = '#ffffff'; ctx.fillRect(pad, y0, headW, HH); ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(pad, y0, headW, HH);
    drawSealBold(ctx, pad + headW / 2, y0 + HH / 2, Math.min(headW, HH) / 2 * 0.96, NAVY, GOLD, bw);
    // rows
    rows.forEach((row, ri) => {
      const y = y0 + HH + Y[ri], rowH = RH[ri];
      ctx.fillStyle = bw ? '#fff' : NAVY; ctx.fillRect(pad, y, headW, rowH); ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(pad, y, headW, rowH);
      const HK = Math.min(S, 1.35); ctx.fillStyle = bw ? INK : '#fff'; ctx.textAlign = 'center';
      let hfs = (kind === 'master' ? 24 : 30) * HK; ctx.font = `900 ${hfs}px Poppins, Arial`;               // bigger and bolder, but always inside the tile
      const hwords = String(row.head || '').split(/\s+/).filter(Boolean), hmax = Math.max(1, ...hwords.map(w => ctx.measureText(w).width));
      if (hmax > headW - 10) { hfs *= (headW - 10) / hmax; ctx.font = `900 ${hfs}px Poppins, Arial`; }
      let hl = wrapText(ctx, row.head, headW - 10); while (hfs > 9 && hl.length * hfs * 1.12 > rowH - 4) { hfs *= 0.95; ctx.font = `900 ${hfs}px Poppins, Arial`; hl = wrapText(ctx, row.head, headW - 10); }     // never taller than its row
      const hlh = Math.min(Math.max(18 * HK, hfs * 1.12), (rowH - 4) / hl.length);
      hl.forEach((ln, k) => ctx.fillText(ln, pad + headW / 2, y + rowH / 2 - (hl.length - 1) * hlh / 2 + k * hlh + hfs * 0.35, headW - 8));
      ctx.textAlign = 'left';
      for (let j = 0; j < P.length; j++) {
        const [cx, w] = colX[j];
        if (P[j].brk) {
          if (ri === 0) {
            const Hh = bodyH; ctx.fillStyle = bw ? '#fff' : '#E4DCC2'; ctx.fillRect(cx, y, w, Hh); ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(cx, y, w, Hh);
            const words = String(P[j].label || 'BREAK').toUpperCase().split(/\s+/).filter(Boolean);
            const units = words.reduce((t, wd) => t + wd.length, 0) + (words.length - 1) * 0.6;
            const lh = (Hh - 20) / units, fs = Math.max(9, Math.min(26, Math.floor(Math.min(lh * 0.86, w * 0.62))));
            let ty = y + 10 + lh / 2 + fs * 0.36; ctx.font = `800 ${fs}px Poppins, Arial`; ctx.fillStyle = bw ? INK : '#3A3218'; ctx.textAlign = 'center';
            words.forEach((wd, wi) => { [...wd].forEach(ch => { ctx.fillText(ch, cx + w / 2, ty); ty += lh; }); if (wi < words.length - 1) ty += lh * 0.6; });
            ctx.textAlign = 'left';
          }
          continue;
        }
        if (isCont(row.item, row.d, j)) continue;
        const c = cellAt(row.item, row.d, j), T = cellText(row, j), L = T.L, cw = T.cw;
        const fc = !bw && L ? (c.cov || c.ccv ? ['#FFD43B'] : c.cnc ? ['#FFB3AB'] : colourFor(kind, c, row.item.name)) : null;
        ctx.fillStyle = fc ? fc[0] : '#ffffff'; ctx.fillRect(cx, y, cw, rowH);
        ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(cx, y, cw, rowH);
        if (marks && L && c && typeof c === 'object' && c.cl != null && !c.bad) {   // preview only: a collision
          const col = CLC[c.cl % 8];
          ctx.save(); ctx.beginPath(); ctx.rect(cx, y, cw, rowH); ctx.clip();          // stripes in the subject's colour
          ctx.globalAlpha = 0.38; ctx.strokeStyle = col; ctx.lineWidth = 7;
          for (let k = -rowH; k < cw + rowH; k += 16) { ctx.beginPath(); ctx.moveTo(cx + k, y + rowH); ctx.lineTo(cx + k + rowH, y); ctx.stroke(); }
          ctx.restore();
          ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(cx + 9, y + 9, cw - 18, rowH - 18);
          ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.strokeRect(cx + 4, y + 4, cw - 8, rowH - 8); ctx.restore();
          if (rowH >= 84) {                                   // the label only where it cannot touch the lesson's words
          ctx.font = '900 15px Poppins, Arial'; const lab = '⚠ ' + (c.clk || 'COLLISION'), tw = Math.min(cw - 12, ctx.measureText(lab).width + 14);
          const lx = cx + (cw - tw) / 2;
          ctx.fillStyle = '#fff'; ctx.fillRect(lx - 2, y + 5, tw + 4, 26); ctx.fillStyle = col; ctx.fillRect(lx, y + 7, tw, 22);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(lab, lx + 7, y + 24, tw - 10);
          }
        }
        if (marks && L && c && typeof c === 'object' && (c.bad || c.mv)) {      // preview only: moved / breaks a rule
          ctx.save(); ctx.strokeStyle = '#D11F1F'; ctx.lineWidth = c.bad ? 5 : 3; if (!c.bad) ctx.setLineDash([9, 6]);
          ctx.strokeRect(cx + 3.5, y + 3.5, cw - 7, rowH - 7); ctx.restore();
          const tg = c.bad ? String(c.bad).split(' — ')[0].toUpperCase() : 'MOVED';     // the rule it still breaks
          ctx.font = '800 10px Poppins, Arial'; const tl = wrapText(ctx, tg, cw - 22).slice(0, 2);
          const tw = Math.min(cw - 10, Math.max(...tl.map(l => ctx.measureText(l).width)) + 10);
          ctx.fillStyle = '#D11F1F'; ctx.fillRect(cx + 5, y + 5, tw, tl.length * 12 + 4); ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
          tl.forEach((l, i) => ctx.fillText(l, cx + 10, y + 15 + i * 12, tw - 8));
        }
        if (L) {
          ctx.save(); ctx.beginPath(); ctx.rect(cx + 1, y + 1, cw - 2, rowH - 2); ctx.clip();     // nothing ever crosses the border
          const boxB = kind !== 'teachers' && T.b.length > 0;      // classes, teachers' codes: each in its own box
          const bH = cellBoxH(T, S, kind);
          let yTop = y + (rowH - bH) / 2, ty, boxEnd = null; ctx.textAlign = 'center';
          // every word has an outline in the opposite colour (white words: black edge; dark words: white edge), so it reads on any colour
          const ink = fc ? '#000000' : INK, edge = fc ? '#FFFFFF' : null;     // black words, thin white edge
          const word = (ln, x, yy, lw) => { if (edge) { ctx.save(); ctx.lineJoin = 'miter'; ctx.miterLimit = 2; ctx.lineWidth = lw; ctx.strokeStyle = edge; ctx.strokeText(ln, x, yy, cw - 8); ctx.restore(); } ctx.fillStyle = ink; ctx.fillText(ln, x, yy, cw - 8); };
          // a white box with room all round its words: the border never touches a letter or a number
          const pill = (lines, fs, lh, weight, col) => {
            ctx.font = `${weight} ${fs}px Poppins, Arial`;
            const padX = 9 * S, padY = 4 * S, w = Math.min(cw - 8, Math.max(...lines.map(l => ctx.measureText(l).width)) + 2 * padX);
            const top = yTop + 5 * S, h = 2 * padY + fs * 0.95 + (lines.length - 1) * lh, x0 = cx + (cw - w) / 2;
            ctx.fillStyle = '#ffffff'; ctx.strokeStyle = bw ? '#000' : '#0B3D91'; ctx.lineWidth = 1.2;
            ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, top, w, h, 7); else ctx.rect(x0, top, w, h); ctx.fill(); ctx.stroke();
            ctx.fillStyle = col; lines.forEach((ln, i) => ctx.fillText(ln, cx + cw / 2, top + padY + fs * 0.78 + i * lh, w - 2 * padX + 4));
            yTop = top + h; return yTop;
          };
          const fa = 15 * S * T.k;
          ctx.font = `800 ${fa}px Poppins, Arial`; ty = yTop + fa * 0.85; T.a.forEach(ln => { word(ln, cx + cw / 2, ty, 1.1 * S * T.k); ty += 18 * S * T.k; });
          yTop = ty - 18 * S * T.k + fa * 0.22;
          if (boxB) pill(T.b, 12.5 * S * T.kb, 15 * S * T.kb, 700, '#000');   // the classes in their own white box
          else if (T.b.length) { const fb = 12.5 * S * T.kb; ctx.font = `600 ${fb}px Poppins, Arial`; ty = yTop + 2 * S + fb * 0.85;
            T.b.forEach(ln => { word(ln, cx + cw / 2, ty, 0.9 * S * T.kb); ty += 15 * S * T.kb; }); yTop = ty - 15 * S * T.kb + fb * 0.22; }
          if (T.t.length) boxEnd = pill(T.t, 12 * S * T.kt, 14 * S * T.kt, 700, (bw || (kind !== 'teachers' && allThree(c))) ? '#000' : '#0B3D91');
          if (T.u.length) pill(T.u, 11.5 * S * T.ku, 13 * S * T.ku, 700, (bw || allThree(c)) ? '#000' : '#0B3D91');
          ctx.textAlign = 'left'; ctx.restore();
        }
      }
    });
    // teachers: the week's total lessons, bold, under the timetable on the right (a double counts as 2 lessons)
    let totH = 0, noteSide = null;                       // teachers: total + lessons on the left, the notes on the right
    if (kind === 'teachers' && !tgt.master) {
      let n = 0, one = 0, two = 0, more = 0;
      IDX.byId[tgt.id].grid.forEach(row => row.forEach((c, j) => { if (!isLesson(c)) return;
        let sp = 1; while (row[j + sp] === '^') sp++; n += sp; if (sp === 1) one++; else if (sp === 2) two++; else more++; }));
      const big = `TOTAL LESSONS: ${n}`, small = '';   // just the total: the list beside it shows how it is made up
      ctx.font = '800 24px Poppins, Arial'; const w1 = ctx.measureText(big).width;
      ctx.font = '700 13.5px Poppins, Arial'; const w2 = small ? ctx.measureText(small).width : 0;
      const tw = Math.max(w1, w2) + 32, th = small ? 62 : 42, tx = pad, ty = y0 + HH + bodyH + 10;
      ctx.fillStyle = bw ? '#ffffff' : NAVY; ctx.fillRect(tx, ty, tw, th);
      ctx.lineWidth = 2; ctx.strokeStyle = bw ? '#000' : GOLD; ctx.strokeRect(tx, ty, tw, th);
      ctx.textAlign = 'center'; ctx.fillStyle = bw ? '#000' : '#ffffff'; ctx.font = '800 24px Poppins, Arial'; ctx.fillText(big, tx + tw / 2, ty + 31);
      if (small) { ctx.font = '700 13.5px Poppins, Arial'; ctx.fillStyle = bw ? '#000' : '#E8D48A'; ctx.fillText(small, tx + tw / 2, ty + 52); }
      ctx.textAlign = 'left'; totH = th + 8;
      const hasNotes = notesFor(IDX.byId[tgt.id]).length > 0, fullW = W - pad * 2, leftW = hasNotes ? Math.round(fullW * 0.56) : fullW;
      if (hasNotes) noteSide = { x: pad + leftW + 24, w: fullW - leftW - 24, y: ty };
      // how the total is made up: each subject + class(es), numbered, in class order, beside the total box
      const grp = {};
      IDX.byId[tgt.id].grid.forEach(row => row.forEach((c, j) => { if (!isLesson(c)) return;
        let sp = 1; while (row[j + sp] === '^') sp++;
        const lab = [baseSubj(c.s) || 'Lesson', classesText(c.c)].filter(Boolean).join('  ');   // a subject and its doubles (TECH, TECHD) = one subject
        const g = grp[lab] || (grp[lab] = { lab, n: 0, dbl: 0, cl: String(c.c || '') }); g.n += sp; if (sp > 1) g.dbl++; }));
      // in the order of the classes: 10 / G10, 11 / G11, 12 / G12, then F3 / 3, F4 / 4 ... and a school of 1-9 simply 1, 2, 3 ... 9
      const clKey = nm => { const q = lvlParts(nm); const n = q ? +q.n : 9999; return [n >= 10 && n < 9999 ? 0 : 1, n, String(nm).trim().toUpperCase()]; };
      const grpKey = g => { const ks = String(g.cl).split(',').map(x => x.trim()).filter(Boolean).map(clKey).sort((a, b) => a[0] - b[0] || a[1] - b[1] || natural(a[2], b[2])); return ks[0] || [2, 9999, '']; };
      const items = Object.values(grp).sort((p, q) => { const a = grpKey(p), b = grpKey(q); return a[0] - b[0] || a[1] - b[1] || natural(a[2], b[2]) || p.lab.localeCompare(q.lab); });
      items.forEach((g, i) => { g.lab = `${i + 1}. ${g.lab}`; });
      if (items.length) {
        // a long subject (BST/CRE/AGRI/LIT/…) or many classes is split and carries on downwards: never one very wide line
        const fs = 15, lh = 21, gap = 7, sx = pad, availW = leftW, listTop = th + 14;
        const cols = items.length >= 3 && availW > 560 ? 2 : 1, colW = Math.min(availW / cols, 440);
        const blocks = items.map(g => {
          ctx.font = `800 ${fs}px Poppins, Arial`;
          const a = wrapText(ctx, g.lab, colW - 24), tail = `– ${g.n} lesson${g.n === 1 ? '' : 's'}`;
          const last = a[a.length - 1] || '', lw = ctx.measureText(last + ' ').width;
          ctx.font = `600 ${fs}px Poppins, Arial`;
          const own = lw + ctx.measureText(tail).width > colW - 24;      // the "– 9 lessons" goes under, not off the edge
          return { a, tail, own, h: (a.length + (own ? 1 : 0)) * lh + gap };
        });
        const total = blocks.reduce((t, b) => t + b.h, 0), perCol = Math.max(total / cols, Math.max(...blocks.map(b => b.h)));
        let col = 0, cy = 0, tallest = 0;
        const perColN = Math.ceil(blocks.length / cols);          // balanced by count, the first column the fuller one: 3 and 2, never 2 and 3
        blocks.forEach((b, bi) => {
          const wantCol = Math.min(cols - 1, Math.floor(bi / perColN)); if (wantCol !== col) { col = wantCol; cy = 0; }
          const x0 = sx + col * colW; let yy = ty + listTop + cy + fs;
          ctx.font = `800 ${fs}px Poppins, Arial`; ctx.fillStyle = bw ? '#000' : NAVY;
          b.a.forEach((ln, k) => { ctx.fillText(ln, x0, yy); if (k < b.a.length - 1) yy += lh; });
          let tx2 = x0 + ctx.measureText((b.a[b.a.length - 1] || '') + ' ').width;
          if (b.own) { yy += lh; tx2 = x0 + 14; }
          ctx.font = `600 ${fs}px Poppins, Arial`; ctx.fillStyle = bw ? '#000' : '#1E7F5C'; ctx.fillText(b.tail, tx2, yy);
          cy += b.h; tallest = Math.max(tallest, cy);
        });
        totH = Math.max(totH, listTop + tallest + 12);
      }
    }
    if (tgt.rows) {                                     // the students' cover page: what the colours mean
      const ky = y0 + HH + bodyH + 34, key = (x, col, t) => { if (!bw) { ctx.fillStyle = col; ctx.fillRect(x, ky - 17, 24, 22); ctx.lineWidth = 1.2; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(x, ky - 17, 24, 22); x += 34; }
        ctx.textAlign = 'left'; ctx.font = '700 18px Poppins, Arial'; ctx.fillStyle = INK; ctx.fillText(t, x, ky); return x + ctx.measureText(t).width + 40; };
      const kx = key(pad, '#FFD43B', 'COVER = another teacher takes this lesson'); if (tgt.nc) key(kx, '#FFB3AB', 'NOT COVERED = no teacher is free'); totH = 40; }
    // notes for this class / teacher, in the space under the timetable
    const fy = H - 46 + 8;
    const nItem = tgt.master ? null : IDX.byId[tgt.id], notes = notesFor(nItem);
    if (notes.length) {
      const nx = noteSide ? noteSide.x : pad, nw = noteSide ? noteSide.w : W - pad * 2, ny = noteSide ? noteSide.y : y0 + HH + bodyH + 14 + totH, nh = fy - (B && B.origin && B.origin.text ? 24 : 10) - ny;
      if (nh > 40) {
        let fs = 30, lines = [];
        const lay = () => { ctx.font = `800 ${fs}px Poppins, Arial`; lines = [];
          notes.forEach((n, i) => { String(n.text).toUpperCase().split(/\r?\n/).forEach(par => { lines.push(...(par.trim() ? wrapText(ctx, par, nw - 28) : [''])); }); if (i < notes.length - 1) lines.push(''); }); };
        const hdrH = () => Math.round(fs * 1.4) + 18;          // the NOTE: label is bigger than the note itself
        lay();
        while (lines.length * fs * 1.35 + hdrH() + 12 > nh && fs > 9) { fs -= 1; lay(); }
        const maxL = Math.max(1, Math.floor((nh - hdrH() - 12) / (fs * 1.35)));
        if (lines.length > maxL) { lines = lines.slice(0, maxL); lines[maxL - 1] += ' …'; }
        const boxH = Math.min(nh, lines.length * fs * 1.35 + hdrH() + 12);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(nx, ny, nw, boxH);
        ctx.lineWidth = 2; ctx.strokeStyle = bw ? '#000' : GOLD; ctx.strokeRect(nx, ny, nw, boxH);
        const lf = Math.round(fs * 1.4);
        ctx.textAlign = 'left'; ctx.font = `900 ${lf}px Poppins, Arial`;
        const tw = ctx.measureText('NOTE:').width;
        ctx.fillStyle = bw ? '#D0D0D0' : '#FFE14D'; ctx.fillRect(nx + 8, ny + 7, tw + 16, lf + 6);   // highlighted
        ctx.fillStyle = '#000'; ctx.fillText('NOTE:', nx + 16, ny + 7 + lf * 0.92);
        ctx.fillStyle = INK; ctx.font = `800 ${fs}px Poppins, Arial`;
        lines.forEach((ln, i) => ctx.fillText(ln, nx + 14, ny + hdrH() + (i + 1) * fs * 1.35 - fs * 0.3));
      }
    }
    // footer (always) — no diagonal watermark on saved or printed pages
    if (B && B.origin && B.origin.text) {
      ctx.textAlign = 'left'; ctx.font = 'italic 600 12px Poppins, Arial';
      ctx.fillStyle = bw ? '#000' : (B.origin.path === 'B' ? '#1E7F5C' : '#B5463A');
      let t = B.origin.text; while (ctx.measureText(t).width > W - pad * 2 && t.length > 20) t = t.slice(0, -2);
      ctx.fillText(t, pad, fy - 7);
    }
    ctx.fillStyle = bw ? '#000' : NAVY; ctx.fillRect(pad, fy, W - pad * 2, 30);
    ctx.fillStyle = '#fff'; ctx.font = '800 14px Poppins, Arial'; ctx.textAlign = 'center';
    ctx.fillText(BRAND_LINE, W / 2, fy + 20);
    ctx.textAlign = 'right'; ctx.font = '600 10.5px Poppins, Arial'; ctx.fillStyle = '#9AA8C2';
    ctx.fillText(`PREPFIX · ${new Date().toLocaleString('en-GB')}`, W - pad - 8, fy + 20); ctx.textAlign = 'left';
    { const gx = pad + headW, gy = y0 + HH, gw = W - pad - gx, gh = bodyH;      // centred on the grid, as big as it fits
      drawSeal(ctx, gx + gw / 2, gy + gh / 2, Math.min(gw, gh) / 2 * 0.94, bw ? '#000000' : '#12284C', bw ? 0.065 : 0.055); }
    return cv;
  }
  // ---- SHARP PDFs: the page is drawn as real letters and lines (not a photo), so it stays sharp at any zoom, can be searched, and is small.
  // PdfCtx answers the same drawing orders as a canvas and writes them down as PDF orders.
  let VEC = null;                                         // while a PDF page is drawn: { imgs, used }
  const mkCv = () => VEC ? new PdfCanvas() : document.createElement('canvas');
  const n2 = x => String(Math.round(x * 100) / 100);
  const colFix = {}; let colCtx = null;
  function pdfCol(c) {                                    // any colour the page uses -> "r g b" (0..1)
    if (colFix[c]) return colFix[c];
    if (!colCtx) colCtx = document.createElement('canvas').getContext('2d');
    colCtx.fillStyle = '#000'; colCtx.fillStyle = c; const h = String(colCtx.fillStyle);
    const v = h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : (h.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    return colFix[c] = v.map(x => String(Math.round(x / 255 * 1000) / 1000)).join(' ');
  }
  const FMAP = {};
  function pdfFont(k) { if (FMAP[k]) return FMAP[k]; const f = self.PDFFONT[k], m = new Map(); [...f.u].forEach((c, i) => m.set(c, [f.g[i], f.w[i]])); return FMAP[k] = m; }
  class PdfCanvas { constructor() { this.width = this.height = 0; this.c = null; } getContext() { return this.c || (this.c = new PdfCtx()); } }
  class PdfCtx {
    constructor() { this.o = []; this.p = []; this.st = []; this.dash = []; Object.assign(this, { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1, filter: 'none', lineJoin: 'miter', miterLimit: 10 }); }
    save() { const k = {}; for (const x of ['fillStyle', 'strokeStyle', 'lineWidth', 'font', 'textAlign', 'textBaseline', 'globalAlpha', 'filter', 'lineJoin', 'miterLimit', 'dash']) k[x] = this[x]; this.st.push(k); this.o.push('q'); }
    restore() { const k = this.st.pop(); if (k) { Object.assign(this, k); this.o.push('Q'); } }
    cm(a, b, c, d, e, f) { this.o.push([a, b, c, d, e, f].map(x => String(Math.round(x * 1e5) / 1e5)).join(' ') + ' cm'); }
    scale(x, y) { this.cm(x, 0, 0, y, 0, 0); }
    translate(x, y) { this.cm(1, 0, 0, 1, x, y); }
    rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.cm(c, s, -s, c, 0, 0); }
    setLineDash(d) { this.dash = d; }
    beginPath() { this.p = []; }
    moveTo(x, y) { this.p.push(`${n2(x)} ${n2(y)} m`); }
    lineTo(x, y) { this.p.push(`${n2(x)} ${n2(y)} ${this.p.length ? 'l' : 'm'}`); }
    curve(...a) { this.p.push(a.map(n2).join(' ') + ' c'); }
    rect(x, y, w, h) { this.p.push([x, y, w, h].map(n2).join(' ') + ' re'); }
    closePath() { this.p.push('h'); }
    arc(x, y, r) { const k = r * 0.5523; this.moveTo(x + r, y); this.curve(x + r, y + k, x + k, y + r, x, y + r); this.curve(x - k, y + r, x - r, y + k, x - r, y); this.curve(x - r, y - k, x - k, y - r, x, y - r); this.curve(x + k, y - r, x + r, y - k, x + r, y); this.p.push('h'); }   // full rings only
    roundRect(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); const k = r * 0.4477; this.moveTo(x + r, y); this.lineTo(x + w - r, y); this.curve(x + w - k, y, x + w, y + k, x + w, y + r); this.lineTo(x + w, y + h - r); this.curve(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h);
      this.lineTo(x + r, y + h); this.curve(x + k, y + h, x, y + h - k, x, y + h - r); this.lineTo(x, y + r); this.curve(x, y + k, x + k, y, x + r, y); this.p.push('h'); }
    al() { const a = Math.round(this.globalAlpha * 1000); if (a >= 1000) return ''; VEC.al.add(a); return `/A${a} gs `; }
    pen() { return `${pdfCol(this.strokeStyle)} RG ${n2(this.lineWidth)} w ${this.lineJoin === 'round' ? 1 : 0} j ${n2(this.miterLimit)} M ${this.dash.length ? `[${this.dash.join(' ')}] 0 d ` : ''}`; }
    paint(path, f, st) { const a = this.al(), end = a || (st && this.dash.length); this.o.push((end ? 'q ' : '') + a + (f ? pdfCol(this.fillStyle) + ' rg ' : '') + (st ? this.pen() : '') + path + (f ? ' f' : ' S') + (end ? ' Q' : '')); }
    fill() { this.paint(this.p.join(' '), 1, 0); }
    stroke() { this.paint(this.p.join(' '), 0, 1); }
    clip() { this.o.push(this.p.join(' ') + ' W n'); }
    fillRect(x, y, w, h) { this.paint([x, y, w, h].map(n2).join(' ') + ' re', 1, 0); }
    strokeRect(x, y, w, h) { this.paint([x, y, w, h].map(n2).join(' ') + ' re', 0, 1); }
    fk() { const m = /(italic\s+)?(\d{3})\s+([\d.]+)px/.exec(this.font) || [0, '', '600', '10']; return [m[1] ? 'i' : +m[2] >= 700 ? 'b' : 's', +m[3]]; }
    run(t) { const [k, z] = this.fk(), M = pdfFont(k); let w = 0, h = ''; for (const c of String(t).replace(/\s/g, ' ')) { const g = M.get(c); if (!g) throw new Error('letter'); w += g[1]; h += g[0].toString(16).padStart(4, '0'); } return { k, z, w: w * z / 1000, h }; }
    measureText(t) { return { width: this.run(t).w }; }
    text(t, x, y, max, st) {
      const R = this.run(t); if (!R.h) return; const c = max != null && R.w > max ? Math.max(0.05, max / R.w) : 1, w = R.w * c;
      const x0 = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x; VEC.used.add(R.k); const a = this.al();
      this.o.push((a ? 'q ' + a : '') + (st ? this.pen() + 'BT 1 Tr' : pdfCol(this.fillStyle) + ' rg BT 0 Tr') + ` /F${R.k} ${n2(R.z)} Tf ${Math.round(c * 1e4) / 1e4} 0 0 -1 ${n2(x0)} ${n2(y)} Tm <${R.h}> Tj ET` + (a ? ' Q' : ''));
    }
    fillText(t, x, y, max) { this.text(t, x, y, max, false); }
    strokeText(t, x, y, max) { this.text(t, x, y, max, true); }
    drawImage(im, x, y, w, h) { const g = this.filter !== 'none', k = g ? 'g' : 'c'; if (!VEC.imgs[k]) VEC.imgs[k] = { im, g }; this.o.push(`q ${n2(w)} 0 0 ${n2(-h)} ${n2(x)} ${n2(y + h)} cm /I${k} Do Q`); }
  }
  // draw = a function that draws ONE page; the answer = the page's PDF orders (null when a letter is not in our letters: then a picture is used)
  function vecPage(doc, draw) {
    VEC = doc;
    try { const cv = draw(), W = cv.width, H = cv.height; doc.pages.push({ w: W, h: H, ops: cv.getContext('2d').o.join('\n') }); return true; }
    catch (e) { if (e.message !== 'letter') console.warn(e); return false; } finally { VEC = null; }
  }
  const vecDoc = () => ({ pages: [], imgs: {}, used: new Set(), al: new Set() });
  async function vecReady() { try { await loadQR(); if (!self.PDFFONT) await new Promise((ok, no) => { const x = document.createElement('script'); x.src = '/qrcode.js?f=1'; x.onload = ok; x.onerror = no; document.head.appendChild(x); }); return !!self.PDFFONT; } catch { return false; } }
  async function vecPdf(doc, title) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0, next = 3;
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, head, data) => { offs[n] = len; add(`${n} 0 obj\n`); if (data) { add(`<< ${head} /Length ${data.length} >>\nstream\n`); add(data); add('\nendstream'); } else add(head); add('\nendobj\n'); };
    const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), str = t => '<FEFF' + [...String(t)].map(c => c.codePointAt(0) > 0xFFFF ? '' : c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>';
    add('%PDF-1.5\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const fonts = [], res = [];
    for (const k of doc.used) {
      const f = self.PDFFONT[k], n = next; next += 5; fonts.push(`/F${k} ${n} 0 R`);
      const by = f.g.map((g, i) => [g, f.w[i], f.u.charCodeAt(i)]).sort((a, b) => a[0] - b[0]), hx = x => x.toString(16).padStart(4, '0');
      obj(n, `<< /Type /Font /Subtype /Type0 /BaseFont /${f.n} /Encoding /Identity-H /DescendantFonts [${n + 1} 0 R] /ToUnicode ${n + 4} 0 R >>`);
      obj(n + 1, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${f.n} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${n + 2} 0 R /DW 600 /CIDToGIDMap /Identity /W [${by.map(x => `${x[0]} [${x[1]}]`).join(' ')}] >>`);
      obj(n + 2, `<< /Type /FontDescriptor /FontName /${f.n} /Flags 32 /FontBBox [${f.b.join(' ')}] /ItalicAngle ${k === 'i' ? -9 : 0} /Ascent 1050 /Descent -350 /CapHeight 700 /StemV 140 /FontFile2 ${n + 3} 0 R >>`);
      obj(n + 3, `/Filter /FlateDecode /Length1 ${f.l}`, b64(f.z));
      const cm = []; for (let i = 0; i < by.length; i += 100) { const c = by.slice(i, i + 100); cm.push(`${c.length} beginbfchar\n${c.map(x => `<${hx(x[0])}> <${hx(x[2])}>`).join('\n')}\nendbfchar`); }
      obj(n + 4, '/Filter /FlateDecode', await zip(enc.encode(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /P def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n${cm.join('\n')}\nendcmap end end`)));
    }
    for (const k in doc.imgs) {                           // the PREPFIX logo: once in the file, however many pages
      const { im, g } = doc.imgs[k], h = Math.min(360, im.height), c = document.createElement('canvas'); c.height = h; c.width = Math.round(h * im.width / im.height);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, h); if (g) x.filter = 'grayscale(1) contrast(1.15)'; x.drawImage(im, 0, 0, c.width, h);
      const n = next++; res.push(`/I${k} ${n} 0 R`); obj(n, `/Type /XObject /Subtype /Image /Width ${c.width} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, await canvasJpeg(c, 0.88));
    }
    const R = `<< /Font << ${fonts.join(' ')} >> /XObject << ${res.join(' ')} >> /ExtGState << ${[...doc.al].map(a => `/A${a} << /ca ${a / 1000} /CA ${a / 1000} >>`).join(' ')} >> >>`, RN = next++; obj(RN, R);
    const kids = [];
    for (const pg of doc.pages) {
      const n = next; next += 2; kids.push(`${n} 0 R`);
      const k = 841.89 / pg.w; obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 ${(pg.h * k).toFixed(2)}] /Resources ${RN} 0 R /Contents ${n + 1} 0 R >>`);
      obj(n + 1, '/Filter /FlateDecode', await zip(enc.encode(`${k.toFixed(6)} 0 0 ${(-k).toFixed(6)} 0 ${(pg.h * k).toFixed(2)} cm\n${pg.ops}`)));
    }
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`);
    const I = next++; obj(I, `<< /Title ${str(title)} /Author (DEVELOPED BY CYRUS IRERI) /Creator (PREPFIX Timetables) /Producer (PREPFIX) >>`);
    const xr = len; let x = `xref\n0 ${next}\n0000000000 65535 f \n`; for (let n = 1; n < next; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
    add(x + `trailer\n<< /Size ${next} /Root 1 0 R /Info ${I} 0 R >>\nstartxref\n${xr}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  // ---- SHARP SMALL PICTURES: a big page (about 400 dots an inch) kept with its 256 most used colours: as sharp as the full one, a third of the space
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  async function smallPng(cv) {
    if (typeof CompressionStream !== 'function') return new Promise(res => cv.toBlob(res, 'image/png'));
    const W = cv.width, H = cv.height, cx = cv.getContext('2d'), ST = 256, N = 1 << 18, cnt = new Uint32Array(N), sR = new Float64Array(N), sG = new Float64Array(N), sB = new Float64Array(N);
    const key = v => (v & 0xFC) << 10 | (v >> 8 & 0xFC) << 4 | (v >> 16 & 0xFC) >> 2;          // v = ABGR
    for (let y = 0; y < H; y += ST) { const d = new Uint32Array(cx.getImageData(0, y, W, Math.min(ST, H - y)).data.buffer); for (let i = 0; i < d.length; i += 3) { const v = d[i], k = key(v); cnt[k]++; sR[k] += v & 255; sG[k] += v >> 8 & 255; sB[k] += v >> 16 & 255; } await 0; }
    const L = []; for (let k = 0; k < N; k++) if (cnt[k]) L.push([cnt[k], Math.round(sR[k] / cnt[k]), Math.round(sG[k] / cnt[k]), Math.round(sB[k] / cnt[k])]);
    L.sort((a, b) => b[0] - a[0]); let pal = [];
    for (const far of [900, 500, 260, 120, 50, 16, 0]) { for (const c of L) { if (pal.length >= 256) break; if (pal.every(p => (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 + (p[3] - c[3]) ** 2 > (c[0] > W * H / 3 / 1500 ? Math.min(far, 5) : far))) pal.push(c); } if (pal.length >= 256) break; }
    const lut = new Int16Array(N).fill(-1), near = k => { const r = (k >> 12) * 4 + 2, g = (k >> 6 & 63) * 4 + 2, b = (k & 63) * 4 + 2, c = cnt[k] ? [sR[k] / cnt[k], sG[k] / cnt[k], sB[k] / cnt[k]] : [r, g, b]; let best = 0, bd = 1e9; for (let i = 0; i < pal.length; i++) { const p = pal[i], e = (p[1] - c[0]) ** 2 + (p[2] - c[1]) ** 2 + (p[3] - c[2]) ** 2; if (e < bd) { bd = e; best = i; } } return lut[k] = best; };
    const z = new CompressionStream('deflate'), wr = z.writable.getWriter(), got = new Response(z.readable).arrayBuffer();
    for (let y = 0; y < H; y += ST) { const h = Math.min(ST, H - y), d = new Uint32Array(cx.getImageData(0, y, W, h).data.buffer), o = new Uint8Array((W + 1) * h); let q = 0, i = 0, last = -1, li = 0; for (let a = 0; a < h; a++) { o[q++] = 0; for (let b = 0; b < W; b++) { const v = d[i++]; if (v !== last) { last = v; const k = key(v); li = lut[k]; if (li < 0) li = near(k); } o[q++] = li; } } await wr.write(o); }
    wr.close(); const data = new Uint8Array(await got), out = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];
    const chunk = (t, b) => { const u = new Uint8Array(b.length + 12), v = new DataView(u.buffer); v.setUint32(0, b.length); for (let i = 0; i < 4; i++) u[4 + i] = t.charCodeAt(i); u.set(b, 8); let c = 0xFFFFFFFF; for (let i = 4; i < b.length + 8; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); v.setUint32(b.length + 8, (c ^ 0xFFFFFFFF) >>> 0); out.push(u); };
    const ih = new Uint8Array(13), iv = new DataView(ih.buffer); iv.setUint32(0, W); iv.setUint32(4, H); ih[8] = 8; ih[9] = 3; chunk('IHDR', ih);
    const ph = new Uint8Array(9), pv = new DataView(ph.buffer), dpm = Math.round(W / 0.297); pv.setUint32(0, dpm); pv.setUint32(4, dpm); ph[8] = 1; chunk('pHYs', ph);      // prints at exactly A4
    chunk('PLTE', Uint8Array.from(pal.flatMap(p => [p[1], p[2], p[3]]))); chunk('IDAT', data); chunk('IEND', new Uint8Array(0));
    return new Blob(out, { type: 'image/png' });
  }
  // the biggest picture this phone can hold: 3 = 4800 dots across; an older or weaker phone gets the usual 2.2
  async function bigPicture(draw, scales = (navigator.deviceMemory && navigator.deviceMemory < 3) || typeof CompressionStream !== 'function' ? [2.2, 1.6] : [3, 2.2, 1.6]) {
    for (const sc of scales) { let cv = null; try { cv = draw(sc); const b = await smallPng(cv); if (b && b.size > 5000) return b; } catch (e) { console.warn(e); } finally { if (cv) cv.width = cv.height = 1; } }
    throw new Error('this phone is low on memory. Close other apps and try again');
  }
  // Minimal PDF writer: one A4 landscape page per picture
  function pdfFromPages(pages, titleText) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
    const pw = 841.89, ph = 595.28, N = pages.length;
    const pdfStr = t => '(' + String(t).replace(/[^\x20-\x7E]/g, '').replace(/([()\\])/g, '\\$1') + ')';
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add(`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${N} >>`));
    pages.forEach((pg, i) => {
      const P = 3 + i * 3, I = P + 1, C = P + 2;
      const sc = Math.min(pw / pg.w, ph / pg.h), iw = pg.w * sc, ih = pg.h * sc, ix = (pw - iw) / 2, iy = (ph - ih) / 2;
      const content = `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${ix.toFixed(2)} ${iy.toFixed(2)} cm /Im0 Do Q`;
      obj(P, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${I} 0 R >> >> /Contents ${C} 0 R >>`));
      obj(I, () => { add(`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`); add(pg.jpeg); add('\nendstream'); });
      obj(C, () => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    });
    const INFO = 3 + N * 3;
    obj(INFO, () => add(`<< /Title ${pdfStr(titleText)} /Author (DEVELOPED BY CYRUS IRERI) /Creator (PREPFIX Timetables) /Producer (PREPFIX) >>`));
    const xref = len, total = INFO + 1;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let n = 1; n < total; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
    add(x + `trailer\n<< /Size ${total} /Root 1 0 R /Info ${INFO} 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  const pdfFromJpeg = (jpeg, w, h, t) => pdfFromPages([{ jpeg, w, h }], t);
  async function canvasJpeg(cv, q = 0.92) { const b = await new Promise(res => cv.toBlob(res, 'image/jpeg', q)); return new Uint8Array(await b.arrayBuffer()); }
  async function deliverFile(blob, full, label) {
    const file = new File([blob], full, { type: blob.type }), pack = /zip/.test(blob.type), f = { name: full, mime: blob.type, data: await blob.arrayBuffer() }, kept = await keepFile(blob, full);
    if (pack && kept && (isIOS() || isAndroid())) { savedBar(f); return; }          // many files on a phone: opened here one by one (Save again puts the whole ZIP on the phone)
    if (isIOS() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: label }); if (!/pdf/.test(blob.type)) toast('Tap “Save Image” to put it in Photos', 4000); } catch { }
      savedBar(f); return;
    }
    dlLink(blob, full); savedBar(f);
  }
  function dlLink(blob, full) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = full; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  // ---- MY DOWNLOADS: every picture and PDF saved on this phone from this school's app, to find, open and send again.
  // Kept inside the app (IndexedDB). Past 80 MB the oldest copies are let go; their names stay in the list.
  const DLMAX = 80e6, dlDb = () => new Promise((ok, no) => { const q = indexedDB.open('prepfix-files', 1); q.onupgradeneeded = () => q.result.createObjectStore('f', { keyPath: 'id', autoIncrement: true }).createIndex('code', 'code'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  async function dlDo(mode, fn) { const db = await dlDb(); try { return await new Promise((ok, no) => { const t = db.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } }
  const dlAll = async () => ((await dlDo('readonly', o => o.index('code').getAll(CODE))) || []).sort((a, b) => b.at - a.at);
  async function keepFile(blob, name) {
    try {
      const data = await blob.arrayBuffer();              // (plain bytes: older iPhones lose stored files)
      await dlDo('readwrite', o => o.add({ code: CODE, name, mime: blob.type, size: blob.size, at: Date.now(), tt: (state.data && state.data.ttName) || '', data }));
      let sum = 0; for (const f of await dlAll()) { if (!f.data) continue; sum += f.size; if (sum > DLMAX && sum > f.size) { f.data = null; await dlDo('readwrite', o => o.put(f)); } }
      return true;
    } catch (e) { console.warn('downloads', e); return false; }
  }
  const dlKind = f => /^image/.test(f.mime) ? 'img' : /pdf/.test(f.mime) ? 'pdf' : 'zip', dlSize = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
  const dlTitle = f => f.name.replace(/\.[a-z]+$/i, '').replace(/ - \d{1,2} [A-Z][a-z]{2} \d{4} \d{2}\.\d{2}\.\d{2}/, '');
  const dlWhen = t => { const d = new Date(t), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((day(n) - day(d)) / 864e5), h = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `${k === 0 ? 'Today' : k === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${h}`; };
  let dlL = [], dlF = 'all', dlQ = '';
  async function openDownloads() {
    try { dlL = await dlAll(); } catch { return toast('This browser does not let the app keep a list. Look in your Downloads folder.', 4500); }
    dlF = 'all'; dlQ = ''; const sum = dlL.reduce((a, f) => a + (f.data ? f.size : 0), 0);
    openSheet(`<div class="grab"></div><h3>📥 My downloads</h3>
      <p class="muted small">${dlL.length ? `${dlL.length} file${dlL.length === 1 ? '' : 's'} · ${dlSize(sum)} in this app` : 'Nothing here yet. Open a timetable and press Save: every picture and PDF you save from now on is listed here.'}${dlL.length ? ' · Open works without any other app' : ''}</p>
      ${dlL.length ? `<div class="seg wide-seg sv dlseg">${[['all', 'All'], ['img', '🖼 Pictures'], ['pdf', '📄 PDFs']].map(([k, t]) => `<button class="${k === 'all' ? 'on' : ''}" data-act="dlF" data-k="${k}">${t}</button>`).join('')}</div>
      ${dlL.length > 5 ? '<input id="dlq" class="dlq" type="search" placeholder="Search a name" aria-label="Search your downloads">' : ''}<div id="dll"></div>
      <p class="muted small">${isIOS() ? 'Also where you saved them: <b>Photos</b> or the <b>Files</b> app.' : isAndroid() ? 'PDFs and pictures are also in your phone: <b>Files</b> app → <b>Downloads</b>.' : 'Also in your computer’s <b>Downloads</b> folder.'} Deleting here does not delete those.</p>
      <button class="btn ghost wide" data-act="dlClear">🗑 Clear this list</button>` : ''}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const q = $('#dlq'); if (q) q.addEventListener('input', () => { dlQ = q.value.trim().toLowerCase(); dlDraw(); });
    dlDraw();
  }
  function dlDraw() {
    const box = $('#dll'); if (!box) return;
    const L = dlL.filter(f => (dlF === 'all' || dlKind(f) === dlF) && (!dlQ || f.name.toLowerCase().includes(dlQ)));
    box.innerHTML = L.map(f => { const k = dlKind(f); return `<div class="dlr"><i class="dlk ${k}">${k === 'img' ? 'PIC' : k === 'pdf' ? 'PDF' : 'SET'}</i><div><b>${esc(dlTitle(f))}</b><small>${esc(dlWhen(f.at))} · ${dlSize(f.size)}</small>
      <div class="dlb">${f.data ? `<button class="btn small" data-act="dlOpen" data-id="${f.id}">Open</button>${navigator.canShare ? `<button class="btn small ghost" data-act="dlShare" data-id="${f.id}">Share</button>` : ''}${isIOS() ? '' : `<button class="btn small ghost" data-act="dlAgain" data-id="${f.id}">Save again</button>`}` : '<small>Old copy let go to save space. Look in your Downloads folder, or save it again.</small>'}<button class="btn small ghost" data-act="dlDel" data-id="${f.id}" aria-label="Delete ${esc(dlTitle(f))} from this list">🗑</button></div></div></div>`; }).join('') || '<p class="muted">Nothing found.</p>';
    $$('.dlseg button').forEach(b => b.classList.toggle('on', b.dataset.k === dlF));
  }
  async function dlAct(act, id) {
    const f = dlL.find(x => x.id === +id); if (!f) return; const blob = f.data && new Blob([f.data], { type: f.mime });
    if (act === 'dlDel') { await dlDo('readwrite', o => o.delete(f.id)); dlL = dlL.filter(x => x !== f); dlDraw(); return toast('Taken off this list', 1800); }
    if (!blob) return;
    if (act === 'dlAgain') { dlLink(blob, f.name); return toast('Saved again in Downloads ✓', 2500); }
    if (act === 'dlShare') { if (!await fileShare(f)) toast('Press Save again, then attach it from Downloads', 3500); return; }
    return fileOpen(f);
  }
  // ---- A SAVED PICTURE OR PDF ON THE WHOLE SCREEN, inside the app: no other app is needed. Two fingers, double tap or + and - to zoom.
  // pages: [{ w, h, paint(canvas, dots across) }]; every page is drawn only when it is near the screen, and sharper when zoomed.
  function pageView(pages, title, send) {
    const d = document.createElement('div'); d.className = 'picv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', title);
    d.innerHTML = `<header><b>${esc(title)}${pages.length > 1 ? '<small></small>' : ''}</b><button aria-label="Zoom out" data-z="-">−</button><button data-z="0">Fit</button><button aria-label="Zoom in" data-z="+">+</button>${send ? '<button data-z="s">Share</button>' : ''}<button aria-label="Close" data-z="x">✕</button></header><div class="picb"><div class="picp">${pages.map((_, i) => `<canvas role="img" aria-label="Page ${i + 1} of ${pages.length}" width="1" height="1"></canvas>`).join('')}</div></div>`;
    document.body.appendChild(d); const box = d.querySelector('.picb'), C = [...d.querySelectorAll('canvas')], cnt = d.querySelector('header small'); let z = 1, base = 0, tm = 0, gone = false, busy = false, again = false;
    const fit = () => { base = pages.length > 1 ? box.clientWidth : Math.min(box.clientWidth, box.clientHeight * pages[0].w / Math.max(1, pages[0].h)); };
    const draw = async () => {
      if (gone) return; if (busy) { again = true; return; } busy = true;
      try {
        const R = box.getBoundingClientRect(), far = z > 1.3 ? 0 : R.height, px = Math.round(Math.min(isIOS() ? 3600 : 4400, Math.max(900, base * z * Math.min(3, devicePixelRatio || 1)))); let best = 0, bd = 1e9;
        for (let i = 0; i < C.length && !gone; i++) {
          const r = C[i].getBoundingClientRect(), mid = Math.abs((r.top + r.bottom) / 2 - R.top - R.height * 0.25); if (mid < bd) { bd = mid; best = i; }
          if (r.bottom < R.top - far || r.top > R.bottom + far) { if (C[i].width > 1) { C[i].width = C[i].height = 1; C[i].px = 0; } continue; }      // far away: let go
          if (C[i].px && Math.abs(C[i].px - px) < px * 0.15) continue;
          try { await pages[i].paint(C[i], px); C[i].px = px; } catch (e) { console.warn('page', e); C[i].px = px; }
        }
        if (box.scrollTop + box.clientHeight > box.scrollHeight - 4) best = C.length - 1; if (cnt) cnt.textContent = `Page ${best + 1} of ${C.length}`;
      } finally { busy = false; if (again) { again = false; draw(); } }
    };
    const soon = () => { clearTimeout(tm); tm = setTimeout(draw, 120); };
    const size = () => C.forEach((c, i) => { c.style.width = base * z + 'px'; c.style.height = base * z * pages[i].h / pages[i].w + 'px'; });
    const set = (n, x = box.clientWidth / 2, y = box.clientHeight / 2) => { n = Math.max(1, Math.min(12, n)); const px = (box.scrollLeft + x) / z, py = (box.scrollTop + y) / z; z = n; size(); box.scrollLeft = px * z - x; box.scrollTop = py * z - y; soon(); };
    const rs = () => { fit(); set(z); }; fit(); size(); draw(); addEventListener('resize', rs); box.addEventListener('scroll', soon, { passive: true });
    try { history.pushState({ ...(history.state || {}), pv: 1 }, ''); } catch { }                    // the phone's Back button closes the page being read, nothing else
    const shut = back => { if (gone) return; gone = true; clearTimeout(tm); removeEventListener('resize', rs); document.removeEventListener('keydown', key, true); C.forEach(c => { c.width = c.height = 1; }); pages.forEach(p => p.end && p.end()); d.remove(); if (!back && history.state && history.state.pv) { state.pvPop = true; history.back(); } };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }; document.addEventListener('keydown', key, true); d.pfShut = shut;
    d.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; e.stopPropagation(); const k = b.dataset.z; if (k === 'x') shut(); else if (k === 's') send(); else set(k === '+' ? z * 1.6 : k === '-' ? z / 1.6 : 1); });
    box.addEventListener('dblclick', e => { const r = box.getBoundingClientRect(); set(z > 1.2 ? 1 : 3, e.clientX - r.left, e.clientY - r.top); });
    let d0 = 0, z0 = 1; const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    box.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = gap(e.touches); z0 = z; } }, { passive: true });
    box.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); const r = box.getBoundingClientRect(); set(z0 * gap(e.touches) / d0, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top); } }, { passive: false });
    box.addEventListener('touchend', () => { d0 = 0; }, { passive: true });
  }
  const loadImg = blob => new Promise((ok, no) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { im.pfu = u; ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('picture')); }; im.src = u; });
  async function picView(blob, title, send) {
    const im = await loadImg(blob);
    pageView([{ w: im.naturalWidth, h: im.naturalHeight, end: () => URL.revokeObjectURL(im.pfu), paint: (c, px) => { const w = Math.min(px, im.naturalWidth); c.width = w; c.height = Math.round(w * im.naturalHeight / im.naturalWidth); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); } }], title, send);
  }
  // the letters kept for PDFs have no "name" part, which browsers insist on: an empty one is added
  function fontNamed(f) {
    const v = new DataView(f.buffer, f.byteOffset, f.byteLength), n = v.getUint16(4), T = []; for (let i = 0; i < n; i++) { const p = 12 + i * 16; T.push({ t: String.fromCharCode(...f.subarray(p, p + 4)), c: v.getUint32(p + 4), d: f.subarray(v.getUint32(p + 8), v.getUint32(p + 8) + v.getUint32(p + 12)) }); }
    if (!T.some(x => x.t === 'name')) T.push({ t: 'name', c: 6, d: new Uint8Array([0, 0, 0, 0, 0, 6]) }); T.sort((a, b) => a.t < b.t ? -1 : 1);
    const N = T.length, e = Math.floor(Math.log2(N)); let at = 12 + N * 16; const o = new Uint8Array(at + T.reduce((s, x) => s + (x.d.length + 3 & ~3), 0)), w = new DataView(o.buffer); o.set(f.subarray(0, 4)); w.setUint16(4, N); w.setUint16(6, 16 << e); w.setUint16(8, e); w.setUint16(10, N * 16 - (16 << e));
    T.forEach((x, i) => { const p = 12 + i * 16; for (let k = 0; k < 4; k++) o[p + k] = x.t.charCodeAt(k); w.setUint32(p + 4, x.c); w.setUint32(p + 8, at); w.setUint32(p + 12, x.d.length); o.set(x.d, at); at += x.d.length + 3 & ~3; });
    return o.buffer;
  }
  // Reads the PDFs that PREPFIX itself makes (vecPdf and pdfFromPages above). Any other PDF: an error, and the phone's own reader is asked.
  async function pdfPages(data) {
    const u8 = new Uint8Array(data), T = new TextDecoder('latin1').decode(u8), bad = () => { throw new Error('pdf'); };
    const sx = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(T.slice(-60)); if (!sx || !/\/Creator \(PREPFIX Timetables\)/.test(T)) bad();
    const xh = /^xref\s+0 (\d+)\n/.exec(T.substr(+sx[1], 40)); if (!xh) bad();
    const off = [], x0 = +sx[1] + xh[0].length; for (let i = 0; i < +xh[1]; i++) off.push(+T.substr(x0 + i * 20, 10));
    const obj = n => { const s = off[n]; if (!s) bad(); const e = T.indexOf('endobj', s), k = T.indexOf('stream\n', s), h = T.slice(s, k > 0 && k < e ? k : e), L = /\/Length (\d+)/.exec(h); return { h, data: k > 0 && k < e && L ? u8.subarray(k + 7, k + 7 + +L[1]) : null }; };
    const pairs = (h, name) => { const m = new RegExp('/' + name + ' <<([^>]*)>>').exec(h), o = {}; if (m) for (const x of m[1].matchAll(/\/(\w+) (\d+) 0 R/g)) o[x[1]] = +x[2]; return o; };
    const kids = (/\/Kids \[([^\]]*)\]/.exec(obj(2).h) || bad())[1].match(/\d+(?= 0 R)/g) || bad(), GID = {}, IMG = {};
    if (/\/Type0/.test(T)) {                                 // the same letters the PDF was made with
      if (!await vecReady()) bad();
      for (const k in self.PDFFONT) { const f = self.PDFFONT[k], m = GID[k] = {}; [...f.u].forEach((c, i) => { m[f.g[i]] = c; });
        if (!self.PF_FACE) self.PF_FACE = {}; if (!self.PF_FACE[k]) { const z = Uint8Array.from(atob(f.z), c => c.charCodeAt(0)), F = new FontFace('PFpdf' + k, fontNamed(inflate(z))); await F.load(); document.fonts.add(F); self.PF_FACE[k] = F; } }
    }
    return kids.map(n => {
      const h = obj(+n).h, mb = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(h) || bad(), W = +mb[1], H = +mb[2], cn = +(/\/Contents (\d+)/.exec(h) || bad())[1], rr = /\/Resources (\d+) 0 R/.exec(h), rh = rr ? obj(+rr[1]).h : h, xo = pairs(rh.replace(/^.*?\/XObject/s, '/XObject'), 'XObject'), al = {};
      for (const m of rh.matchAll(/\/(A\d+) << \/ca ([\d.]+)/g)) al[m[1]] = +m[2];
      let ops = null;
      return { w: W, h: H, end: () => { ops = null; for (const k in IMG) { URL.revokeObjectURL(IMG[k].pfu); delete IMG[k]; } }, paint: async (cv, px) => {
        if (!ops) { const o = obj(cn), t = /FlateDecode/.test(o.h) ? await unzip(o.data) : new TextDecoder().decode(o.data); ops = [...t.matchAll(/<([0-9a-fA-F]*)>|\[([^\]]*)\]|\/(\w+)|([-+]?[\d.]+)|([A-Za-z]+\*?)/g)]; }
        for (const k in xo) if (!IMG[xo[k]]) IMG[xo[k]] = await loadImg(new Blob([obj(xo[k]).data], { type: 'image/jpeg' }));
        cv.width = px; cv.height = Math.round(px * H / W); const x = cv.getContext('2d'), s = px / W; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.setTransform(s, 0, 0, s * -1, 0, H * s); x.imageSmoothingQuality = 'high'; if ('fontKerning' in x) x.fontKerning = 'none';
        const J = ['miter', 'round', 'bevel'], col = a => `rgb(${a.map(v => Math.round(v * 255)).join(',')})`; let st = [], font = 's', fz = 10, tr = 0, tm = [1, 0, 0, 1, 0, 0], str = '', path = new Path2D(), nm = '', arr = [], clip = false; const SV = [];
        for (const m of ops) {
          if (m[1] !== undefined) { str = m[1]; continue; } if (m[2] !== undefined) { arr = m[2].trim() ? m[2].trim().split(/\s+/).map(Number) : []; continue; } if (m[3]) { nm = m[3]; continue; } if (m[4]) { st.push(+m[4]); continue; }
          const a = st; st = [];
          switch (m[5]) {
            case 'q': x.save(); SV.push([font, fz, tr]); break; case 'Q': x.restore(); [font, fz, tr] = SV.pop() || [font, fz, tr]; break;
            case 'cm': x.transform(...a); break; case 'gs': x.globalAlpha = al[nm] != null ? al[nm] : 1; break;
            case 'm': path.moveTo(a[0], a[1]); break; case 'l': path.lineTo(a[0], a[1]); break; case 'c': path.bezierCurveTo(...a); break; case 'h': path.closePath(); break; case 're': path.rect(...a); break;
            case 'W': clip = true; break; case 'n': if (clip) x.clip(path); clip = false; path = new Path2D(); break;
            case 'f': x.fill(path); path = new Path2D(); break; case 'S': x.stroke(path); path = new Path2D(); break;
            case 'rg': x.fillStyle = col(a); break; case 'RG': x.strokeStyle = col(a); break; case 'w': x.lineWidth = a[0]; break; case 'j': x.lineJoin = J[a[0]] || 'miter'; break; case 'M': x.miterLimit = a[0]; break; case 'd': x.setLineDash(arr); break;
            case 'Tf': font = nm.slice(1); fz = a[0]; break; case 'Tr': tr = a[0]; break; case 'Tm': tm = a; break;
            case 'Tj': { const g = GID[font] || {}, t = (str.match(/.{4}/g) || []).map(v => g[parseInt(v, 16)] || '').join(''); x.save(); x.transform(tm[0], tm[1], -tm[2], -tm[3], tm[4], tm[5]); x.font = `${fz}px PFpdf${font}`; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; if (tr === 1) x.strokeText(t, 0, 0); else x.fillText(t, 0, 0); x.restore(); break; }
            case 'Do': { const im = IMG[xo[nm]]; if (im) { x.save(); x.transform(1, 0, 0, -1, 0, 1); x.drawImage(im, 0, 0, 1, 1); x.restore(); } break; }
          }
        }
      } };
    });
  }
  // A ZIP made by this app (stored, not squeezed): its files
  function zipFiles(data) {
    const u = new Uint8Array(data), v = new DataView(u.buffer, u.byteOffset, u.byteLength), D = new TextDecoder(); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
    const out = []; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) { if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip'); const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true), name = D.decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (how || /\/$/.test(name)) continue; const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); out.push({ name, size, data: u.subarray(s, s + size), mime: /\.pdf$/i.test(name) ? 'application/pdf' : /\.png$/i.test(name) ? 'image/png' : /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'application/octet-stream' }); }
    return out;
  }
  let dlZ = null;
  function zipSheet(f) {
    let L; try { L = zipFiles(f.data); } catch { return false; } if (!L.length) return false; dlZ = { f, L, q: '' };
    openSheet(`<div class="grab"></div><h3>📁 ${esc(dlTitle(f))}</h3><p class="muted small">${plural(L.length, 'file')} inside. Tap one to open it here.</p>${L.length > 8 ? '<input id="dlzq" class="dlq" type="search" placeholder="Search a name" aria-label="Search these files">' : ''}<div id="dlz"></div>
      <button class="btn ghost wide" data-act="downloads">← My downloads</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const q = $('#dlzq'); if (q) q.addEventListener('input', () => { dlZ.q = q.value.trim().toLowerCase(); zipDraw(); }); zipDraw(); return true;
  }
  function zipDraw() {
    const box = $('#dlz'); if (!box || !dlZ) return; let last = null;
    box.innerHTML = dlZ.L.map((x, i) => { if (dlZ.q && !x.name.toLowerCase().includes(dlZ.q)) return ''; const c = x.name.split('/'), nm = c.pop().replace(/\.[a-z]+$/i, ''), g = c.join(' / '), hd = g && g !== last ? `<h4 class="svh">${esc(g)}</h4>` : ''; last = g; const pic = /^image/.test(x.mime);
      return `${hd}<div class="dlr zr"><button class="zo" data-act="dlzOpen" data-i="${i}"><i class="dlk ${pic ? 'img' : 'pdf'}">${pic ? 'PIC' : 'PDF'}</i><b>${esc(nm)}</b></button>${navigator.canShare ? `<button class="btn small ghost" data-act="dlzShare" data-i="${i}">Share</button>` : `<button class="btn small ghost" data-act="dlzSave" data-i="${i}">Save</button>`}</div>`; }).join('') || '<p class="muted">Nothing found.</p>';
  }
  async function zipAct(act, i) {
    const x = dlZ && dlZ.L[+i]; if (!x) return; const f = { name: x.name.split('/').pop(), mime: x.mime, data: x.data };
    if (act === 'dlzOpen') return fileOpen(f); if (act === 'dlzSave') { dlLink(new Blob([f.data], { type: f.mime }), f.name); return toast('Saved in Downloads ✓', 2500); }
    if (!await fileShare(f)) { dlLink(new Blob([f.data], { type: f.mime }), f.name); toast('Saved in Downloads: attach it from there', 3500); }
  }
  async function fileShare(f) { const file = new File([f.data], f.name, { type: f.mime }); if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: dlTitle(f) }); } catch { } return true; } return false; }
  // Open = here, inside the app, on every phone and computer
  async function fileOpen(f) {
    const blob = new Blob([f.data], { type: f.mime }), k = dlKind(f), send = navigator.canShare ? async () => { if (!await fileShare(f)) { dlLink(blob, f.name); toast('Saved in Downloads: attach it from there', 3500); } } : null;
    try {
      if (k === 'img') return await picView(blob, dlTitle(f), send);
      if (k === 'pdf') { const n = f.data.byteOffset != null ? f.data.slice().buffer : f.data; return pageView(await pdfPages(n), dlTitle(f), send); }
      if (zipSheet(f)) return;
    } catch (e) { console.warn('open', e); }
    if (k === 'pdf' && !isIOS() && !isAndroid()) { const u = URL.createObjectURL(blob); if (!window.open(u, '_blank')) dlLink(blob, f.name); setTimeout(() => URL.revokeObjectURL(u), 6e5); return; }
    if (!await fileShare(f)) { dlLink(blob, f.name); toast('Saved again: tap it in your notifications to open it', 4000); }          // not one of ours: the phone's own reader
  }
  // Just saved: open or send it at once, without looking for it
  let svT = 0, svF = null;
  function savedBar(f) {
    svF = f; let b = $('#savedbar'); if (!b) { b = document.createElement('div'); b.id = 'savedbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = `<b>✓ Saved<small>${esc(dlTitle(f))}</small></b><button class="btn small" data-act="svOpen">Open</button>${navigator.canShare ? '<button class="btn small ghost" data-act="svShare">Share</button>' : ''}<button class="x" data-act="svX" aria-label="Close">✕</button>`;
    clearTimeout(svT); svT = setTimeout(savedOff, 20000);
  }
  function savedOff() { clearTimeout(svT); const b = $('#savedbar'); if (b) b.remove(); }
  // Print straight away (opens the phone's / computer's print screen)
  function printPictures(urls, title) {
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(fr);
    const d = fr.contentDocument;
    d.open(); d.write(`<!doctype html><html><head><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0}img{display:block;width:100%;height:auto;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style></head><body>${urls.map(u => `<img src="${u}">`).join('')}</body></html>`); d.close();
    const imgs = [...d.images]; let left = imgs.length;
    const go = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch { } setTimeout(() => fr.remove(), 60000); };
    if (!left) return go();
    imgs.forEach(im => { if (im.complete) { if (--left === 0) go(); } else im.onload = im.onerror = () => { if (--left === 0) go(); }; });
  }
  // ---- ALL timetables at once: one PDF (or straight to the printer), coloured or black & white
  // FREE TEACHERS on A4: every lesson of every day (all the teachers free at it) and the free afternoons
  const hasPM = () => IDX.lessons.some(j => IDX.P[j].pm);
  function drawFreePage(bw, which, logoImg = null, SCALE = 1.6) {
    const W = 1600, H = Math.round(1600 / Math.SQRT2), pad = 28, top = 156, foot = 46;
    if (VEC) SCALE = 1;
    const cv = mkCv(); cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
    const ctx = cv.getContext('2d'); ctx.scale(SCALE, SCALE); ctx.textBaseline = 'alphabetic';
    const INK = '#000000', NAVY = bw ? '#000000' : '#12284C', GOLD = bw ? '#000000' : '#C9A227', GREEN = bw ? '#000' : '#1E7F5C';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const lh = 82, lw = logoImg ? lh * logoImg.width / logoImg.height : 0;
    if (logoImg) { ctx.save(); if (bw) ctx.filter = 'grayscale(1) contrast(1.15)'; ctx.drawImage(logoImg, W - pad - lw, 8, lw, lh); ctx.restore(); }
    const textW = W - pad * 2 - lw - 20, sname = (state.data.school?.name || '').toUpperCase(), ttn = (state.data.ttName || '').toUpperCase();
    let fs = 34; ctx.fillStyle = NAVY; ctx.font = `800 ${fs}px Poppins, Arial`;
    while (ctx.measureText(sname).width > textW && fs > 18) { fs--; ctx.font = `800 ${fs}px Poppins, Arial`; }
    ctx.fillText(sname, pad, 42);
    ctx.fillStyle = GREEN; ctx.font = '800 26px Poppins, Arial'; ctx.fillText(ttn, pad, 78);
    ctx.fillStyle = GOLD; ctx.fillRect(pad, 94, W - pad * 2, 4);
    const band = (tag, name) => {
      ctx.fillStyle = NAVY; ctx.fillRect(pad, 104, W - pad * 2, 42);
      ctx.font = '700 15px Poppins, Arial'; const tw = ctx.measureText(tag + '   ').width; ctx.font = '800 26px Poppins, Arial'; const nw = ctx.measureText(name).width;
      const sx = W / 2 - (tw + nw) / 2; ctx.textAlign = 'left';
      ctx.font = '700 15px Poppins, Arial'; ctx.fillStyle = bw ? '#fff' : '#E8D48A'; ctx.fillText(tag, sx, 131);
      ctx.font = '800 26px Poppins, Arial'; ctx.fillStyle = '#fff'; ctx.fillText(name, sx + tw, 134);
    };
    const nm = t => t.name ? String(t.name) : 'Tr ' + t.code;
    const box = (x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(x, y, w, h); };
    const bodyB = H - foot - 14;
    if (which === 'lessons') {
      band('FREE TEACHERS', 'AT EVERY LESSON · ' + IDX.D.map(d => dayShort(d.label)).filter((x, i, a) => i === 0 || i === a.length - 1).join(' TO '));
      const L = IDX.lessons, ND = IDX.D.length, headW = 84, hh = 52, colW = (W - pad * 2 - headW) / L.length, rowH = (bodyB - top - hh) / ND;
      const cells = IDX.D.map((_, d) => L.map(j => B.teachers.filter(t => isFree(t, d, j)).map(nm).sort(natural)));
      let f = 16;
      const fits = s => cells.every(row => row.every(names => { ctx.font = `600 ${s}px Poppins, Arial`;
        return wrapText(ctx, names.join(', '), colW - 12).length * s * 1.22 + 28 <= rowH; }));
      while (f > 7 && !fits(f)) f -= 0.5;
      L.forEach((j, k) => { const x = pad + headW + k * colW; box(x, top, colW, hh, bw ? '#fff' : '#F3EEDF'); ctx.textAlign = 'center';
        ctx.fillStyle = NAVY; ctx.font = '800 17px Poppins, Arial'; ctx.fillText(IDX.P[j].label, x + colW / 2, top + 22, colW - 6);
        ctx.fillStyle = INK; ctx.font = '700 13px Poppins, Arial'; ctx.fillText(IDX.P[j].time || '', x + colW / 2, top + 42, colW - 6); });
      IDX.D.forEach((dd, d) => {
        const y = top + hh + d * rowH;
        box(pad, y, headW, rowH, bw ? '#fff' : NAVY); ctx.textAlign = 'center'; ctx.fillStyle = bw ? INK : '#fff'; ctx.font = '800 17px Poppins, Arial';
        ctx.fillText(dayShort(dd.label), pad + headW / 2, y + rowH / 2 + 6, headW - 8);
        L.forEach((j, k) => {
          const x = pad + headW + k * colW, names = cells[d][k];
          box(x, y, colW, rowH, '#fff');
          ctx.textAlign = 'left'; ctx.fillStyle = names.length ? GREEN : '#B5463A'; ctx.font = '800 12.5px Poppins, Arial';
          ctx.fillText(names.length ? `${names.length} FREE` : 'NONE FREE', x + 6, y + 17, colW - 12);
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, colW, rowH); ctx.clip();          // never past the box
          ctx.fillStyle = INK; ctx.font = `600 ${f}px Poppins, Arial`;
          wrapText(ctx, names.join(', '), colW - 12).forEach((ln, i) => ctx.fillText(ln, x + 6, y + 26 + (i + 1) * f * 1.22 - f * 0.22, colW - 12));
          ctx.restore();
        });
      });
    } else {
      const pm = IDX.lessons.filter(j => IDX.P[j].pm);
      const t0 = String(IDX.P[pm[0]].time || '').split('-')[0], t1 = String(IDX.P[pm[pm.length - 1]].time || '').split('-').pop();
      band('FREE AFTERNOONS', `NO LESSON FROM ${IDX.P[pm[0]].label} TO ${IDX.P[pm[pm.length - 1]].label}${t0 && t1 ? ` (${t0}–${t1})` : ''}`);
      const ND = IDX.D.length, hh = 46, colW = (W - pad * 2) / ND, colH = bodyB - top - hh - 24;
      const lists = IDX.D.map((_, d) => B.teachers.filter(t => afternoonFree(t, d)).map(nm).sort(natural));
      let f = 20;
      const fits = s => lists.every(l => { ctx.font = `600 ${s}px Poppins, Arial`; return l.reduce((a, n) => a + wrapText(ctx, n, colW - 20).length, 0) * s * 1.3 <= colH - 10; });
      while (f > 7 && !fits(f)) f -= 0.5;
      IDX.D.forEach((dd, d) => {
        const x = pad + d * colW; box(x, top, colW, hh, bw ? '#fff' : NAVY);
        ctx.textAlign = 'center'; ctx.fillStyle = bw ? INK : '#fff'; ctx.font = '800 18px Poppins, Arial';
        ctx.fillText(`${dayShort(dd.label)} · ${lists[d].length} FREE`, x + colW / 2, top + 30, colW - 10);
        box(x, top + hh, colW, colH, '#fff');
        ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = `600 ${f}px Poppins, Arial`; let yy = top + hh + 6;
        if (!lists[d].length) { ctx.fillStyle = '#B5463A'; ctx.fillText('Nobody', x + 10, yy + f * 1.3); }
        lists[d].forEach(n => wrapText(ctx, n, colW - 20).forEach((ln, i) => { yy += f * 1.3; ctx.fillText((i ? '   ' : '• ') + ln, x + 10, yy - f * 0.25, colW - 20); }));
      });
      ctx.fillStyle = INK; ctx.font = 'italic 600 13px Poppins, Arial'; ctx.textAlign = 'left';
      ctx.fillText('A free afternoon = no class at all from after lunch to the end of the day.', pad, top + hh + colH + 18);
    }
    const fy = H - 46 + 8;
    ctx.fillStyle = NAVY; ctx.fillRect(pad, fy, W - pad * 2, 30);
    ctx.fillStyle = '#fff'; ctx.font = '800 14px Poppins, Arial'; ctx.textAlign = 'center';
    ctx.fillText(BRAND_LINE, W / 2, fy + 20);
    ctx.textAlign = 'right'; ctx.font = '600 10.5px Poppins, Arial'; ctx.fillStyle = '#9AA8C2';
    ctx.fillText(`PREPFIX · ${new Date().toLocaleString('en-GB')}`, W - pad - 8, fy + 20); ctx.textAlign = 'left';
    drawSeal(ctx, W / 2, (top + bodyB) / 2, (bodyB - top) / 2 * 0.94, bw ? '#000000' : '#12284C', bw ? 0.065 : 0.055);
    return cv;
  }
  function openAllSheet(only) {
    if (only) store.set('allSel', only);
    const sel = store.get('allSel', { teachers: true, classes: true, rooms: true, master: true }), col = store.get('saveCol', 'colour'), out = store.get('allOut', isIOS() || isAndroid() ? 'pdf' : 'files');
    const n = { teachers: B.teachers.length, classes: B.classes.length, rooms: (B.rooms || []).length, master: IDX.D.length, free: hasPM() ? 2 : 1 };
    const lab = { teachers: 'Teachers', classes: 'Classes', rooms: 'Labs & Fields', master: 'Master (one page per day)', free: hasPM() ? 'Free teachers: every lesson + free afternoons' : 'Free teachers at every lesson' };
    const total = Object.keys(n).reduce((a, k) => a + (sel[k] ? n[k] : 0), 0);
    openSheet(`<div class="grab"></div><h3>🖨 Print / save ALL timetables</h3>
      <p class="muted small">${esc(state.data?.school?.name || '')} · ${esc(state.data?.ttName || '')}</p>
      <h4 class="svh">Which timetables</h4>
      <div class="allpick">${Object.keys(n).filter(k => n[k]).map(k => `<button class="ap ${sel[k] ? 'on' : ''}" data-allsel="${k}"><i>${sel[k] ? '✓' : ''}</i><b>${lab[k]}</b><small>${n[k]} page${n[k] === 1 ? '' : 's'}</small></button>`).join('')}</div>
      <h4 class="svh">Colour</h4>
      <div class="seg wide-seg sv"><button class="${col === 'colour' ? 'on' : ''}" data-allcol="colour">🎨 Coloured</button><button class="${col === 'bw' ? 'on' : ''}" data-allcol="bw">⚫ Black & white</button></div>
      <h4 class="svh">Get them as</h4>
      <div class="seg wide-seg sv four"><button class="${out === 'files' ? 'on' : ''}" data-allout="files">📄 Separate PDFs</button><button class="${out === 'imgs' ? 'on' : ''}" data-allout="imgs">🖼 Separate pictures</button><button class="${out === 'pdf' ? 'on' : ''}" data-allout="pdf">📚 One PDF</button><button class="${out === 'print' ? 'on' : ''}" data-allout="print">🖨 Print now</button></div>
      <p class="muted small">${out === 'files' || out === 'imgs' ? `${total} separate ${out === 'imgs' ? 'pictures (PNG)' : 'PDF files'}, one per timetable, each named after its teacher, class or day (e.g. “07. MR. KAMAU J”, “4 B”, “01. Master - MON”), in folders (Teachers, Classes, Labs, Master). ${isIOS() || isAndroid() ? 'They open here in the app: Menu → My downloads.' : 'They come packed in one ZIP download, and also open here: Menu → My downloads.'}` : `${total} A4 pages, each with its name at the top, your school and the PREPFIX logo.`}</p>
      <button class="btn wide" data-act="doAll" ${total ? '' : 'disabled'}>${icon('print')} Make ${total} ${out === 'files' ? 'PDF file' : out === 'imgs' ? 'picture' : 'page'}${total === 1 ? '' : 's'}</button>
      <button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  async function makeAll() {
    if (document.getElementById('progbox')) return;
    try { await makeAll1(); } catch (err) { toast('Could not save: ' + err.message); } finally { progressEnd(); }
  }
  async function makeAll1() {
    const sel = store.get('allSel', { teachers: true, classes: true, rooms: true, master: true }), bw = store.get('saveCol', 'colour') === 'bw', out = store.get('allOut', isIOS() || isAndroid() ? 'pdf' : 'files');
    const T = [];
    if (sel.teachers) B.teachers.forEach(t => T.push({ id: t.id }));
    if (sel.classes) B.classes.forEach(c => T.push({ id: c.id }));
    if (sel.rooms) (B.rooms || []).forEach(r => T.push({ id: r.id }));
    if (sel.master) IDX.D.forEach((_, d) => T.push({ master: true, d, grade: 'all' }));
    if (sel.free) { T.push({ free: 'lessons' }); if (hasPM()) T.push({ free: 'pm' }); }
    if (!T.length) return;
    await progress(1, `Starting… 0 of ${T.length}`);
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { }
    const logo = await loadLogo(), pages = [], urls = [], one = vecDoc(); let sharp = (out === 'files' || out === 'pdf') && await vecReady();
    for (let i = 0; i < T.length; i++) {
        const draw = sc => T[i].free ? drawFreePage(bw, T[i].free, logo, sc) : drawTimetablePage(bw, T[i], logo, sc);
        if (sharp) { const doc = out === 'files' ? vecDoc() : one; if (vecPage(doc, () => draw(1))) { if (out === 'files') pages.push({ doc, t: T[i] }); await progress((i + 1) / T.length * 85, `Page ${i + 1} of ${T.length} ready`); continue; }
          if (out === 'pdf') { sharp = false; i = -1; pages.length = 0; continue; } }           // a letter we do not have: the whole file as pictures
        if (out === 'imgs') { pages.push({ png: new Uint8Array(await (await bigPicture(draw, [2.2, 1.6])).arrayBuffer()), t: T[i] }); await progress((i + 1) / T.length * 85, `Page ${i + 1} of ${T.length} ready`); continue; }
        const cv = draw(1.6);
        if (out === 'print') urls.push(URL.createObjectURL(await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.9))));
        else pages.push({ jpeg: await canvasJpeg(cv, 0.86), w: cv.width, h: cv.height, t: T[i] });
        cv.width = cv.height = 1;
        await progress((i + 1) / T.length * 85, `Page ${i + 1} of ${T.length} ready`);
    }
    await progress(88, 'Putting the file together…');
    const what = ['teachers', 'classes', 'rooms', 'master'].every(k => sel[k]) && !sel.free ? 'ALL TIMETABLES' : Object.keys(sel).filter(k => sel[k]).map(k => ({ teachers: 'TEACHERS', classes: 'CLASSES', rooms: 'LABS', master: 'MASTER', free: 'FREE TEACHERS' })[k]).join(' + ');
    const name = `${state.data?.school?.name || 'School'} - ${state.data?.ttName || ''} - ${what}${bw ? ' (B&W)' : ''} - ${stampNow()}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (out === 'print') { printPictures(urls, name); return; }
    if (out === 'files' || out === 'imgs') {                 // one PDF (or one picture) per timetable, in folders, in one ZIP
      const fix = x => String(x).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim().slice(0, 90);
      const used = new Set(), files = [];
      for (const pg of pages) {
        await progress(88 + files.length / pages.length * 10, `Packing file ${files.length + 1} of ${pages.length}…`);
        const t = pg.t, it = t.id ? IDX.byId[t.id] : null;
        let folder, nm;
        if (t.free) { folder = ''; nm = t.free === 'pm' ? 'Free afternoons' : 'Free teachers at every lesson'; }
        else if (t.master) { folder = 'Master'; nm = `${String(t.d + 1).padStart(2, '0')}. Master - ${dayLabel(t.d)}`; }
        else if (it.kind === 'teachers') { folder = 'Teachers'; const w = String(Math.max(...B.teachers.map(x => /^\d+$/.test(x.code) ? +x.code : 0))).length;
          nm = `${/^\d+$/.test(it.code) ? String(it.code).padStart(w, '0') : it.code}. ${teacherLabel(it)}`; }
        else if (it.kind === 'classes') { folder = 'Classes'; nm = it.name; }
        else { folder = 'Labs'; nm = it.name; }
        let f = (folder ? folder + '/' : '') + fix(nm + (bw ? ' (B&W)' : '')), k = 2;
        while (used.has(f.toLowerCase())) f = (folder ? folder + '/' : '') + fix(nm) + ' (' + (k++) + ')';
        used.add(f.toLowerCase());
        files.push(out === 'imgs' ? { name: f + '.png', data: pg.png } : { name: f + '.pdf', data: new Uint8Array(await (pg.doc ? await vecPdf(pg.doc, fix(nm)) : pdfFromPages([pg], fix(nm))).arrayBuffer()) });
      }
      const zname = name.replace(/ - ([^-]+)$/, (out === 'imgs' ? ' - pictures' : ' - PDFs') + ' - $1');
      await deliverFile(zipStore(files), zname + '.zip', zname);
      return;
    }
    deliverFile(sharp ? await vecPdf(one, name) : pdfFromPages(pages, name), name + '.pdf', name);
  }
  // the USUAL timetable page with the cover marks on it (one copy per teacher): the covering teacher's cover lessons
  // in gold, or — for the teacher who is away — "COVERED BY …" / "NOT COVERED" on each of their lessons
  // every teacher in the cover (those covering, then those away): their USUAL timetable page with the cover marks,
  // all in one PDF (or printed) - the same pages as any saved timetable
  async function cvSaveAll() {
    const P = state.cpLast && state.cpLast.P; if (!P) return;
    const CM = cpCoverMap(P), AW = cpAwayPages(P), byC = (a, b) => natural(IDX.byId[a].code, IDX.byId[b].code);
    const list = Object.keys(CM).sort(byC).map(id => [id, CM[id]]).concat(Object.keys(AW).sort(byC).map(id => [id, AW[id]]));
    if (!list.length) return;
    if (document.getElementById('progbox')) return;
    try {
    await progress(2, `Starting… 0 of ${list.length}`);
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { }
    const logo = await loadLogo(), fmt = store.get('saveFmt', 'image'), bw = store.get('saveCol', 'colour') === 'bw', pages = [], doc = vecDoc(); let sharp = fmt !== 'print' && await vecReady();
    if (sharp) for (const [id, e] of list) { state.pageCov = { code: String(IDX.byId[id].code), e }; try { if (!vecPage(doc, () => drawTimetablePage(bw, { id }, logo))) { sharp = false; break; } } finally { state.pageCov = null; }
      await progress(doc.pages.length / list.length * 90, `Page ${doc.pages.length} of ${list.length} ready`); }
    if (!sharp) for (const [id, e] of list) { const t = IDX.byId[id]; state.pageCov = { code: String(t.code), e };
      try { const cv = drawTimetablePage(bw, { id }, logo); pages.push(fmt === 'print' ? { url: cv.toDataURL('image/png') } : { jpeg: await canvasJpeg(cv), w: cv.width, h: cv.height }); } finally { state.pageCov = null; }
      await progress(pages.length / list.length * 90, `Page ${pages.length} of ${list.length} ready`); }
    await progress(95, 'Saving…');
    const name = `${state.data?.school?.name || 'School'} - Cover timetables ${cpRangeTxt()}${bw ? ' (B and W)' : ''} - ${stampNow()}`.replace(/[^A-Za-z0-9 ,.-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (fmt === 'print') { printPictures(pages.map(p => p.url), name); return; }
    deliverFile(sharp ? await vecPdf(doc, name) : pdfFromPages(pages, name), name + '.pdf', name);
    } catch (err) { toast('Could not save: ' + err.message); } finally { progressEnd(); }
  }
  // ---- STUDENTS: each class's timetable for the cover days only. A lesson of a teacher who is away shows the name of the teacher
  // who comes instead. From the plan on this phone, or from the official Cover list; a date in both ranges is shown once.
  function csItems(src) {
    const out = [];
    if (src === 'plan') { const P = state.cpLast && state.cpLast.P; if (P) { const m = cpAwayMap(P); Object.keys(m).forEach(id => m[id].forEach(e => out.push({ e, k: IDX.byId[id].code, f: cpFrom(), u: cpUntil() }))); } }
    else offHere().filter(x => x.kind === 'away').forEach(x => (x.e || []).forEach(e => { if (!e.sh) out.push({ e, k: x.k, f: x.f || isoDay(new Date()), u: x.u }); }));
    return out;
  }
  const csDate = iso => { const x = pIso(iso); return `${x.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getMonth()]}`; };
  function csBuild(src) {
    const today = isoDay(new Date()), by = {};            // class -> [{ d, date, list:[{ j, span, by, k }] }]
    csItems(src).forEach(({ e, k, f, u }) => {
      const t = IDX.tByCode[k]; if (!t || !IDX.D[e.d]) return; let p = e.j; while (p > 0 && (t.grid[e.d] || [])[p] === '^') p--;
      const c = (t.grid[e.d] || [])[p]; if (!isLesson(c)) return;
      let dates = cpDatesOf(e.d, f < today ? today : f, u); const dd = IDX.D[e.d];
      if (!dates.length) { if (dd.date || (dd.wd != null && dd.wd >= 0)) return; dates = ['']; }      // "DAY 1", "WEEK 1": no date
      tokS(c.c).forEach(nm => { const cl = B.classes.find(x => x.name === nm); if (!cl) return; const C = by[cl.id] || (by[cl.id] = {});
        dates.slice(0, 60).forEach(dt => { const R = C[dt + '|' + e.d] || (C[dt + '|' + e.d] = { d: e.d, date: dt, list: [] });
          if (!R.list.some(x => x.j === e.j && x.k === k)) R.list.push({ j: e.j, p, span: e.span || 1, by: e.by || '', k, s: c.s || '', r: c.r || '' }); }); });
    });
    return Object.keys(by).map(id => { const cl = IDX.byId[id], rows = [];
      Object.values(by[id]).sort((a, b) => a.date.localeCompare(b.date) || a.d - b.d).forEach(R => { R.list.sort((a, b) => a.j - b.j);
        const sig = R.d + JSON.stringify(R.list), same = rows.find(x => x.sig === sig); if (same) same.dates.push(R.date); else rows.push({ sig, d: R.d, dates: [R.date], list: R.list }); });      // the same cover on several weeks: one row, all its dates
      const dates = rows.flatMap(x => x.dates).filter(Boolean).sort(), all = rows.flatMap(x => x.list);
      return { cl, rows, nc: all.filter(x => !x.by).length, n: all.length, from: dates[0] || '', to: dates[dates.length - 1] || '' }; })
      .sort((a, b) => B.classes.indexOf(a.cl) - B.classes.indexOf(b.cl));
  }
  const csDates = (L, max = 4) => L.filter(Boolean).slice(0, max).map(csDate).join(', ') + (L.length > max ? ` … ${csDate(L[L.length - 1])}` : '');
  const csSpan = X => !X.from ? '' : X.from === X.to ? csDate(X.from) : `${csDate(X.from)} to ${csDate(X.to)}`;
  const csName = code => String(code).split(/\s*,\s*/).filter(Boolean).map(c => { const t = IDX.tByCode[c]; return t ? teacherLabel(t).toUpperCase() + (t.name ? ` (${c})` : '') : c; }).join(', ');
  function csGrid(cl, R) {                                // that day of the class, with the cover on it
    const g = cl.grid.map(x => (x || []).slice()), row = g[R.d] || (g[R.d] = []);
    R.list.forEach(x => {
      if (row[x.j] === '^') { let p = x.j; while (p > 0 && row[p] === '^') p--; if (isLesson(row[p])) { row[x.j] = { ...cl.grid[R.d][p] }; delete row[x.j].ccv; } }      // a double shared by two teachers: two boxes
      const c = row[x.j]; if (!isLesson(c)) return;
      const rest = tokS(c.t).filter(k => k !== String(x.k)).map(csName);      // (others who teach at the same time stay)
      row[x.j] = { ...c, ...(x.by ? { ccv: ['COVER: ' + csName(x.by), ...rest].join(', ') } : rest.length ? { ccv: rest.join(', ') } : { cnc: 1 }) };
    });
    return g;
  }
  const csTarget = X => ({ id: X.cl.id, nc: X.nc, own: { tag: 'CLASS', name: `${X.cl.name}  ·  COVER ${(D => D.length < 4 ? D.map(csDate).join(', ') : csSpan(X))([...new Set(X.rows.flatMap(R => R.dates).filter(Boolean))].sort()).toUpperCase()}`.replace(/\s+$/, '') },
    rows: X.rows.map(R => ({ d: R.d, head: `${dayShort(IDX.D[R.d].label)} ${csDates(R.dates, 3)}`.trim(), grid: csGrid(X.cl, R) })) });
  // only the lessons that change, every class on one list for the notice board
  function csListPages(L) {
    const rows = L.flatMap(X => X.rows.flatMap(R => R.list.map((x, i) => ({ cl: X.cl.name, first: i === 0, day: `${dayLabel(R.d)} ${csDates(R.dates, 3)}`.trim(), les: `${IDX.P[x.j].label}${x.span > 1 ? ' to ' + IDX.P[x.j + x.span - 1].label : ''}`, time: bTime(x.j, x.j + x.span - 1), s: x.s, r: x.r, by: x.by ? csName(x.by) : '', d: R.d }))));
    const N = 19, out = []; for (let i = 0; i < rows.length; i += N) out.push(rows.slice(i, i + N)); return out;
  }
  function drawCsList(bw, rows, pg, of, span, logoImg = null, SCALE = 1.6) {
    const W = 1600, H = Math.round(1600 / Math.SQRT2), pad = 28; if (VEC) SCALE = 1;
    const cv = mkCv(); cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE); const ctx = cv.getContext('2d'); ctx.scale(SCALE, SCALE); ctx.textBaseline = 'alphabetic';
    const INK = '#000000', NAVY = bw ? '#000000' : '#12284C', GOLD = bw ? '#000000' : '#C9A227'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const lh = 82, lw = logoImg ? lh * logoImg.width / logoImg.height : 0; if (logoImg) { ctx.save(); if (bw) ctx.filter = 'grayscale(1) contrast(1.15)'; ctx.drawImage(logoImg, W - pad - lw, 8, lw, lh); ctx.restore(); }
    const fit = (t, x, y, w, fs, wt, col) => { ctx.font = `${wt} ${fs}px Poppins, Arial`; while (fs > 9 && ctx.measureText(t).width > w) { fs -= 0.5; ctx.font = `${wt} ${fs}px Poppins, Arial`; } ctx.fillStyle = col; ctx.fillText(t, x, y); };
    ctx.textAlign = 'left'; const tw = W - pad * 2 - lw - 20; fit((state.data.school?.name || '').toUpperCase(), pad, 42, tw, 34, 800, NAVY); fit((state.data.ttName || '').toUpperCase(), pad, 78, tw, 26, 800, bw ? INK : '#1E7F5C');
    ctx.fillStyle = GOLD; ctx.fillRect(pad, 94, W - pad * 2, 4); ctx.fillStyle = NAVY; ctx.fillRect(pad, 104, W - pad * 2, 42);
    ctx.textAlign = 'center'; fit(`LESSONS WITH ANOTHER TEACHER${span ? '  ·  ' + span.toUpperCase() : ''}${of > 1 ? `  ·  PAGE ${pg} OF ${of}` : ''}`, W / 2, 134, W - pad * 2 - 30, 26, 800, '#fff');
    const cols = [['CLASS', 270], ['DAY', 330], ['LESSON', 120], ['TIME', 170], ['SUBJECT', 220], ['TEACHER WHO COMES', W - pad * 2 - 1110]], top = 156, rh = 42; let x = pad;
    ctx.textAlign = 'left'; cols.forEach(([t, w]) => { ctx.fillStyle = bw ? '#fff' : '#F3EEDF'; ctx.fillRect(x, top, w, rh); ctx.lineWidth = 1.6; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(x, top, w, rh); fit(t, x + 10, top + 28, w - 20, 17, 800, NAVY); x += w; });
    let shade = false, prev = ''; rows.forEach((q, i) => { const y = top + rh * (i + 1), key = q.cl; if (key !== prev) { shade = !shade; } const v = [q.cl, q.day, q.les, q.time, [q.s, q.r].filter(Boolean).join(' · '), q.by || 'NOT COVERED']; x = pad;
      cols.forEach(([, w], k) => { ctx.fillStyle = bw ? '#fff' : k === 5 ? (q.by ? '#FFE27A' : '#FFB3AB') : shade ? '#EEF3FB' : '#ffffff'; ctx.fillRect(x, y, w, rh); ctx.lineWidth = 1.2; ctx.strokeStyle = '#1B2333'; ctx.strokeRect(x, y, w, rh); fit(v[k], x + 10, y + 28, w - 20, 19, k === 0 || k === 5 ? 800 : 600, INK); x += w; }); prev = key; });
    const fy = H - 38; ctx.fillStyle = NAVY; ctx.fillRect(pad, fy, W - pad * 2, 30); ctx.textAlign = 'center'; fit(BRAND_LINE, W / 2, fy + 20, 900, 14, 800, '#fff');
    ctx.textAlign = 'right'; fit(`PREPFIX · ${new Date().toLocaleString('en-GB')}`, W - pad - 8, fy + 20, 300, 10.5, 600, '#9AA8C2'); ctx.textAlign = 'left';
    return cv;
  }
  function csSheet(src) {
    if (src) state.cs = { src, off: [] }; const S = state.cs, L = csBuild(S.src); if (!L.length) { closeSheet(); return toast('No class has a covered lesson from today on.', 3500); }
    const on = L.filter(x => !S.off.includes(x.cl.id)), kind = store.get('csKind', 'days'), out = store.get('csOut', 'pdf'), col = store.get('saveCol', 'colour'), pages = kind === 'list' ? csListPages(on).length : on.length;
    const seg = (n, cur, o) => `<div class="seg wide-seg sv">${o.map(([v, t]) => `<button class="${cur === v ? 'on' : ''}" data-csset="${n}|${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
    const y = $('.sheet') ? $('.sheet').scrollTop : 0;
    openSheet(`<div class="grab"></div><h3>🎓 Students' timetables for the cover days</h3>
      <p class="muted small">${S.src === 'plan' ? 'From your plan' : 'From the Cover list'}. The teacher who comes is shown by name. The normal timetables do not change.</p>
      <h4 class="svh">What to show</h4>${seg('csKind', kind, [['days', '📅 The whole cover days'], ['list', '📋 Only the covered lessons']])}
      <p class="muted small">${kind === 'list' ? 'One list for the notice board: class, day, time, subject and the teacher who comes.' : 'One page for each class: only the days with cover, every lesson of those days, the covered ones in gold.'}</p>
      <h4 class="svh">Which classes · ${on.length} of ${L.length}</h4>
      <div class="allpick">${L.map(x => { const o = !S.off.includes(x.cl.id); return `<button class="ap ${o ? 'on' : ''}" data-cscl="${esc(x.cl.id)}" aria-pressed="${o}"><i>${o ? '✓' : ''}</i><b>${esc(x.cl.name)}</b><small>${esc([...new Set(x.rows.map(R => dayShort(IDX.D[R.d].label)))].join(', '))} · ${plural(x.n, 'lesson')}${x.nc ? ` · ${x.nc} not covered` : ''}</small></button>`; }).join('')}</div>
      ${L.length > 2 ? `<button class="txt-btn" data-csset="all|${on.length === L.length ? 0 : 1}">${on.length === L.length ? 'Untick all' : 'Tick all'}</button>` : ''}
      <h4 class="svh">Colour</h4>${seg('saveCol', col, [['colour', '🎨 Coloured'], ['bw', '⚫ Black & white']])}
      <h4 class="svh">Get them as</h4>${seg('csOut', out, [['pdf', '📄 One PDF'], ['imgs', '🖼 Pictures'], ['print', '🖨 Print now']])}
      <button class="btn wide" data-act="csGo" ${on.length ? '' : 'disabled'}>${icon('print')} ${out === 'print' ? 'Print' : 'Save'} ${plural(pages, out === 'imgs' ? 'picture' : 'page')}</button>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    if (!src && $('.sheet')) $('.sheet').scrollTop = y;
  }
  async function csGo() {
    const S = state.cs; if (!S || document.getElementById('progbox')) return;
    const L = csBuild(S.src).filter(x => !S.off.includes(x.cl.id)), kind = store.get('csKind', 'days'), out = store.get('csOut', 'pdf'), bw = store.get('saveCol', 'colour') === 'bw'; if (!L.length) return;
    try {
      await progress(2, 'Starting…'); try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { }
      const logo = await loadLogo(), ds = L.flatMap(x => [x.from, x.to]).filter(Boolean).sort(), span = csSpan({ from: ds[0] || '', to: ds[ds.length - 1] || '' }), LP = kind === 'list' ? csListPages(L) : null;
      const J = LP ? LP.map((q, i) => ({ nm: `Covered lessons${LP.length > 1 ? ' ' + (i + 1) : ''}`, draw: sc => drawCsList(bw, q, i + 1, LP.length, span, logo, sc) })) : L.map(X => ({ nm: X.cl.name, draw: sc => drawTimetablePage(bw, csTarget(X), logo, sc) }));
      const fix = t => String(t).replace(/[^A-Za-z0-9 ,.()-]+/g, ' ').replace(/\s+/g, ' ').trim(), name = fix(`${state.data?.school?.name || 'School'} - Students ${kind === 'list' ? 'covered lessons' : 'cover timetables'}${L.length === 1 ? ' ' + L[0].cl.name : ''} ${span}${bw ? ' (B and W)' : ''} - ${stampNow()}`);
      const step = i => progress((i + 1) / J.length * 88, `Page ${i + 1} of ${J.length} ready`);
      if (out === 'print') { const U = []; for (let i = 0; i < J.length; i++) { const cv = J[i].draw(1.8); U.push(URL.createObjectURL(await new Promise(res => cv.toBlob(res, 'image/png')))); cv.width = cv.height = 1; await step(i); } printPictures(U, name); return; }
      if (out === 'imgs') { const F = []; for (let i = 0; i < J.length; i++) { F.push({ name: fix(J[i].nm) + '.png', b: await bigPicture(J[i].draw) }); await step(i); }
        if (F.length === 1) { await deliverFile(F[0].b, name + '.png', name); return; }
        const Z = []; for (const x of F) Z.push({ name: x.name, data: new Uint8Array(await x.b.arrayBuffer()) }); await deliverFile(zipStore(Z), name + '.zip', name); return; }
      const doc = vecDoc(); let sharp = await vecReady(); if (sharp) for (let i = 0; i < J.length; i++) { if (!vecPage(doc, () => J[i].draw(1))) { sharp = false; break; } await step(i); }
      const pages = []; if (!sharp) for (let i = 0; i < J.length; i++) { const cv = J[i].draw(1.8); pages.push({ jpeg: await canvasJpeg(cv, 0.9), w: cv.width, h: cv.height }); cv.width = cv.height = 1; await step(i); }
      await progress(95, 'Saving…'); await deliverFile(sharp ? await vecPdf(doc, name) : pdfFromPages(pages, name), name + '.pdf', name);
    } catch (err) { toast('Could not save: ' + err.message); } finally { progressEnd(); }
  }
  async function savePageWith(t, entries, tag) {
    state.pageCov = { code: String(t.code), e: entries, tag };
    try { await saveImage({ id: t.id }); } finally { state.pageCov = null; }
  }
  // ---- PROGRESS BOX: shows the moment saving starts, and moves at every step
  async function progress(pct, label) {
    let b = document.getElementById('progbox');
    if (!b) {
      b = document.createElement('div'); b.id = 'progbox'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(10,20,40,.6);display:flex;align-items:center;justify-content:center;padding:24px';
      b.innerHTML = '<div style="background:#fff;color:#12284C;border-radius:18px;padding:22px 20px;width:100%;max-width:320px;text-align:center"><b class="pl" style="display:block;font-size:16px"></b><div style="height:12px;background:#E3E7EF;border-radius:6px;overflow:hidden;margin:14px 0 8px"><i class="pf" style="display:block;height:100%;width:0;background:#1E7F5C;transition:width .2s"></i></div><b class="pp" style="font-size:22px"></b><small style="display:block;margin-top:4px">Please wait, do not close the app</small></div>';
      document.body.appendChild(b);
    }
    const n = Math.round(pct);
    b.querySelector('.pl').textContent = label; b.querySelector('.pf').style.width = n + '%'; b.querySelector('.pp').textContent = n + '%';
    await new Promise(r => setTimeout(r, 40));            // let the phone paint it before the heavy work
  }
  const progressEnd = () => { const b = document.getElementById('progbox'); if (b) b.remove(); };
  async function saveImage(tgt = currentTarget(), bwForce = null) {
    if (document.getElementById('progbox')) return;
    try { await saveImage1(tgt, bwForce); } finally { progressEnd(); }
  }
  async function saveImage1(tgt, bwForce) {
    const fmt = store.get('saveFmt', 'image'), bw = bwForce != null ? bwForce : store.get('saveCol', 'colour') === 'bw';
    const what = fmt === 'pdf' ? 'PDF' : fmt === 'print' ? 'print page' : 'picture';
    await progress(5, `Starting your ${what}…`);
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { }
    const logo = await loadLogo();
    await progress(25, 'Drawing the timetable…');
    const name0 = saveName(tgt).base;
    const name = name0 + (state.pageCov && state.pageCov.tag ? ' - ' + state.pageCov.tag : '') + (bw ? ' (B&W)' : ''), full = name + (fmt === 'pdf' ? '.pdf' : '.png');
    if (fmt === 'print') { const cv = drawTimetablePage(bw, tgt, logo); printPictures([cv.toDataURL('image/png')], name); return; }
    let blob = null;
    if (fmt === 'pdf') {
      const doc = vecDoc(); if (await vecReady() && vecPage(doc, () => drawTimetablePage(bw, tgt, logo))) { await progress(65, 'Making the PDF…'); blob = await vecPdf(doc, name); }
      else { const cv = drawTimetablePage(bw, tgt, logo); await progress(65, 'Making the PDF…'); blob = pdfFromJpeg(await canvasJpeg(cv, 0.93), cv.width, cv.height, name); }
    } else { await progress(45, 'Making the picture…'); blob = await bigPicture(sc => drawTimetablePage(bw, tgt, logo, sc)); }
    await progress(95, 'Saving…');
    progressEnd(); await deliverFile(blob, full, name);
  }

  // ------------------------------------------------------------------ sheets: menu, share, poster
  // REVIEWS: everyone reads the stars, the words, the SCHOOL and Cyrus's reply; the teacher is never named. They are kept by the
  // timetable service. Cyrus (owner mode) replies or deletes here. A phone remembers which reviews are its own (only here).
  const RVK = 'ireri:rv', rvMine = () => { try { return JSON.parse(localStorage.getItem(RVK) || '[]'); } catch { return []; } };
  const rvKeep = L => { try { localStorage.setItem(RVK, JSON.stringify(L.slice(-20))); } catch { } };
  async function reviewCall(body) { const r = await fetch(SERVICE, { method: 'POST', body: JSON.stringify({ action: 'ttReview', ...body }) }); return await r.json(); }
  const rvStars = n => `<span class="rvst" role="img" aria-label="${n} out of 5 stars">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
  async function reviewsSheet(quiet) {
    if (privRev()) return openSheet(`<div class="grab"></div><h3>⭐ Your review</h3>${privForm()}<button class="btn ghost wide" data-act="closeSheet">Close</button>`);      // demo and trial: only to Cyrus; the reviews of schools that pay are not shown
    const own = isOwner();
    if (!quiet) openSheet('<div class="grab"></div><h3>⭐ Reviews</h3><p class="muted">Loading…</p><button class="btn ghost wide" data-act="closeSheet">Close</button>');
    if (own) ownerAlerts().then(() => { const x = $('#ownAl'); if (x) x.innerHTML = ownAlHTML(); });
    let L = null, say = 'Could not load the reviews. Check the internet and try again.';
    try { const r = own ? await ownerCall({ op: 'reviews', mark: 1 }) : await reviewCall({ op: 'list' }); if (r.ok) L = r.reviews; }
    catch (e) { if (own && e.message === 'not ready') say = 'Open PREPFIX on your computer once, then turn owner mode on again here.'; }
    if (!$('.sheet-bg') || !/Reviews/.test(($('.sheet h3') || {}).textContent || '')) return;      // closed meanwhile
    if (!L) { openSheet(`<div class="grab"></div><h3>⭐ Reviews</h3><p>${esc(say)}</p><button class="btn wide" data-act="review">Try again</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`); return; }
    const mine = rvMine(); state.rvFresh = 0; state.rvReply = 0;
    rvKeep(mine.map(m => { const x = L.find(r => r.id === m.id); return x && x.reply ? { ...m, seen: x.reply } : m; }));
    const avg = L.length ? L.reduce((a, r) => a + r.stars, 0) / L.length : 0;
    const cards = L.map(r => { const m = mine.find(x => x.id === r.id); return `<article class="rvc${r.fresh ? ' new' : ''}">
      <header><b>${esc(r.school)}</b>${r.fresh ? '<i class="me-tag">New</i>' : m ? '<i class="me-tag">Yours</i>' : ''}</header>
      <p class="rvm">${rvStars(r.stars)} <small>${esc(niceDate(r.day))}</small></p>
      <p class="rvt">${esc(r.text)}</p>
      ${own ? `<textarea id="rvR${esc(r.id)}" rows="2" maxlength="600" aria-label="Your reply to ${esc(r.school)}" placeholder="Write your reply">${esc(r.reply)}</textarea>
        <div class="btnrow"><button class="btn small" data-act="reviewReply" data-id="${esc(r.id)}">${r.reply ? 'Change reply' : 'Send reply'}</button><button class="btn small ghost" data-act="reviewDel" data-id="${esc(r.id)}">Delete review</button></div>`
        : `${r.reply ? `<p class="rvr"><b>Cyrus Ireri replied</b> <small>${esc(niceDate(r.rday))}</small><br>${esc(r.reply)}</p>` : ''}${m ? `<button class="txt-btn" data-act="reviewUndo" data-id="${esc(r.id)}">Delete my review</button>` : ''}`}</article>`; }).join('');
    const gave = mine.find(m => m.s === CODE), here = gave && L.some(r => r.id === gave.id);
    const form = own || CFG.preview || DEMO ? '' : gave ? `<p class="hint-box">✓ You have given your review. Each teacher gives one.${here ? ' To change it, delete yours below and write it again.' : ''}</p>` : `<div class="rvform"><div class="rvpick" role="radiogroup" aria-label="Stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" aria-label="${n} star${n > 1 ? 's' : ''}" data-act="rvStar" data-n="${n}">☆</button>`).join('')}</div>
      <textarea id="rvText" rows="3" maxlength="600" aria-label="Your review" placeholder="What do you like? What should change?"></textarea>
      <p class="muted small">Your school's name is shown. Your own name and number are never shown or kept with it. Please do not name anyone. Each teacher gives one review.</p>
      <button class="btn wide" data-act="reviewSend">Post review</button></div>`;
    openSheet(`<div class="grab"></div><h3>⭐ Reviews</h3>${L.length ? `<p class="rvavg">${rvStars(Math.round(avg))} <b>${avg.toFixed(1)}</b> from ${L.length} review${L.length === 1 ? '' : 's'}</p>` : ''}
      ${own && !CFG.preview ? `<div id="ownAl">${ownAlHTML()}</div>` : ''}${form}${cards || `<p>${own ? 'No reviews yet. They will show here as soon as a teacher writes one.' : 'No reviews yet. Be the first.'}</p>`}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    if (route().name === 'home') renderBanners();
  }
  async function reviewSend(b) {
    const text = (($('#rvText') || {}).value || '').trim(), on = $$('.rvpick .on').length;
    if (!on) return toast('Tap the stars first', 2500);
    if (text.length < 3) { $('#rvText').focus(); return toast('Write a short comment first', 2500); }
    b.disabled = true; b.textContent = 'Sending…';
    let r = null, ph = ''; try { ph = localStorage.getItem(PH_KEY) || ''; } catch { }
    try { r = await reviewCall({ op: 'send', school: CODE, stars: on, text, ph, did: DID }); } catch { }
    if (r && r.ok) { rvKeep([...rvMine(), { id: r.id, tok: r.tok, s: CODE }]); toast('✓ Thank you. Your review is posted', 3000); return reviewsSheet(true); }
    if (r && r.error === 'one') { rvKeep([...rvMine(), { id: '-', s: CODE }]); toast(r.say, 4000); return reviewsSheet(true); }      // given on another phone of his
    b.disabled = false; b.textContent = 'Post review'; toast((r && r.say) || 'Not sent. Check the internet and try again', 4000);
  }
  async function reviewOwn(b, id, op) {
    const text = (($('#rvR' + id) || {}).value || '').trim(), was = b.textContent; b.disabled = true; b.textContent = 'Saving…';
    let r = null; try { r = op === 'undo' ? await reviewCall({ op, id, tok: (rvMine().find(x => x.id === id) || {}).tok, ph: (() => { try { return localStorage.getItem(PH_KEY) || ''; } catch { return ''; } })(), did: DID }) : await ownerCall({ op, id, text }); } catch { }
    if (r && r.ok) { if (op === 'undo') rvKeep(rvMine().filter(x => x.id !== id)); toast(op === 'reviewReply' ? (text ? '✓ Reply sent' : '✓ Reply removed') : '✓ Deleted', 2500);
      if (op === 'reviewReply') { b.disabled = false; b.textContent = text ? 'Change reply' : 'Send reply'; return; }      // other replies being typed stay
      if (op === 'undo') return reviewsSheet(true); const c = b.closest('.rvc'); if (c) c.remove(); return; }
    b.disabled = false; b.textContent = was; toast('Not saved. Check the internet', 3000);
  }
  // CYRUS'S OWN PHONE (owner mode): an alert for each new review, even when the app is closed. The channel's name is made from his
  // phone's pass, so nobody else can ask for these alerts. On by itself when this phone allows notifications.
  const OAL = 'ireri:ownal', oalGet = k => { try { return localStorage.getItem(OAL + k) || ''; } catch { return ''; } }, oalSet = (k, v) => { try { v ? localStorage.setItem(OAL + k, v) : localStorage.removeItem(OAL + k); } catch { } };
  const ownerAlerts = ask => { if (!ask && Date.now() - (state.ownAlAt || 0) < 6e4) return state.ownAlRun; state.ownAlAt = Date.now();
    return state.ownAlRun = Promise.race([ownerAlertsGo(ask), new Promise(r => setTimeout(() => r(state.ownAl === 'ok' ? 'ok' : state.ownAl = 'error'), ask ? 45e3 : 20e3))]); };
  async function ownerAlertsGo(ask) {
    if (!isOwner() || CFG.preview) return '';
    if (!ask && oalGet('off')) return state.ownAl = 'off';
    if (!pushPossible()) return state.ownAl = 'unsupported';
    if (isIOS() && !isStandalone()) return state.ownAl = 'ios-install';
    let perm = Notification.permission; if (ask && perm !== 'granted') try { perm = await Notification.requestPermission(); } catch { }
    if (perm !== 'granted') return state.ownAl = perm === 'denied' ? 'blocked' : 'ask';
    try {
      const o = await ownerBox(); if (!o || !o.op) return state.ownAl = 'ready';
      const id = 'owner-' + (await sha256hex('prepfix-ownerch|' + o.op)).slice(0, 24), reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      const sig = () => `${id}|${sub ? sub.endpoint.slice(-24) : '-'}|${new Date().toDateString()}`;
      if (!ask && sub && oalGet('sig') === sig()) return state.ownAl = 'ok';
      if (!sub) { const k = await (await fetch(PUSH + '/vapid')).json(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.key) }); }
      const c = await caches.open('prepfix-rem'); await c.put('/__reminders/' + id, new Response(JSON.stringify({ code: id, push: PUSH, url: location.origin + location.pathname, school: '', lessons: [], alarms: [], news: true }), { headers: { 'Content-Type': 'application/json' } }));
      const r = await fetch(PUSH + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), alarms: [], school: id, teacher: '', news: true }) });
      if (!r.ok) throw new Error('service');
      oalSet('off', ''); oalSet('id', id); oalSet('sig', sig()); return state.ownAl = 'ok';
    } catch { return state.ownAl = 'error'; }
  }
  async function ownerAlertsOff(keep) {
    const id = oalGet('id'); oalSet('sig', ''); oalSet('id', ''); if (keep) oalSet('off', '1'); state.ownAl = 'off'; state.ownAlRun = Promise.resolve('off'); if (!id) return;
    try { await (await caches.open('prepfix-rem')).delete('/__reminders/' + id);
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) await fetch(PUSH + '/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, school: id }) }); } catch { }
  }
  function ownAlHTML(st = state.ownAl) {
    if (st === 'ok') return '<p class="okline">🔔 This phone gets an alert for every new review.</p><button class="txt-btn" data-act="ownAlOff">Turn these alerts off</button>';
    const why = { blocked: 'Notifications are blocked on this phone. Allow them for PREPFIX (or Chrome) in the phone’s Settings, then tap again.', 'ios-install': PUSH_BAD['ios-install'] + '.', unsupported: PUSH_BAD.unsupported + '.',
      error: 'It did not work. Check the internet and tap again.', ready: 'Open PREPFIX on your computer once, then turn owner mode off and on again here.' }[st];
    return `${why ? `<p class="warnline">${esc(why)}</p>` : ''}${st === 'unsupported' ? '' : '<button class="btn small" data-act="ownAlOn">🔔 Alert me when a new review comes</button>'}`;
  }
  // quietly, on the home page: new reviews (Cyrus) or his reply to this phone's own review (a teacher)
  async function reviewWatch() {
    if (CFG.preview || !state.data || !navigator.onLine || document.hidden) return;
    const own = isOwner(), wait = rvMine(); if (!own && !wait.length) return;
    const k = 'ireri:rvchk', gap = own ? 5 * 6e4 : 6 * 36e5; try { if (Date.now() - (+localStorage.getItem(k) || 0) < gap && state.rvAsked) return; localStorage.setItem(k, Date.now()); } catch { }
    state.rvAsked = true;
    try { const r = own ? await ownerCall({ op: 'reviews' }) : await reviewCall({ op: 'list' }); if (!r.ok) return;
      state.rvFresh = own ? r.reviews.filter(x => x.fresh).length : 0;
      state.rvReply = own ? 0 : wait.filter(m => { const x = r.reviews.find(y => y.id === m.id); return x && x.reply && x.reply !== m.seen; }).length;
      if (route().name === 'home') renderBanners(); } catch { }
  }
  document.addEventListener('visibilitychange', () => setTimeout(reviewWatch, 1500));
  // CALENDAR: the teacher's own events, kept on this phone
  let calMonth = '', calDay = '';
  const calAll = () => (store.get('myEvents', []) || []).filter(x => x && x.d && x.t);
  const calMins = x => x.r == null ? 30 : x.r;
  const calBefore = x => { const r = calMins(x), p = [[Math.floor(r / 1440), 'day'], [Math.floor(r % 1440 / 60), 'hour'], [r % 60, 'minute']].filter(a => a[0]).map(([n, u]) => n + ' ' + u + (n > 1 ? 's' : '')); return p.length ? p.join(', ') + ' before' : 'at the time'; };
  // while the app is open: tell the teacher when a reminder is due (an event with no time counts as 8:00)
  async function calCheck() {
    const now = Date.now(), all = calAll(); let due = null;
    for (const x of all) {
      const start = new Date(x.d + 'T' + (x.h || '08:00')).getTime();
      if (!x.done && x.r != null && now >= start - calMins(x) * 60000 && now < start + 3600000) { due = x; break; }
    }
    const seen = document.visibilityState === 'visible', note = 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker && !CFG.preview;
    if (!due || (!seen && !note) || (!seen && remByService())) return;
    try { if (await (await caches.open('prepfix-rem-log')).match('/__ev/' + due.id)) { store.set('myEvents', calAll().map(x => x.id === due.id ? { ...x, done: true } : x)); return; } } catch { }      // it rang already while PREPFIX was closed
    if (calCheck.last === due.id) return; calCheck.last = due.id;
                   // (behind another app and not allowed to show alerts: it rings when PREPFIX is in front again)
    store.set('myEvents', calAll().map(x => x.id === due.id ? { ...x, done: true } : x));
    const when = niceDate(due.d) + (due.h ? ' · ' + due.h : '');
    try { if (vibOn()) navigator.vibrate && navigator.vibrate([400, 150, 400, 150, 800]); } catch { }
    if (note) navigator.serviceWorker.ready.then(reg => reg.showNotification('⏰ ' + due.t, { body: when, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', tag: 'event-' + due.id, requireInteraction: true, data: { url: location.href } })).catch(() => { });
    if (!seen) return;
    beep();
    const box = document.createElement('div'); box.className = 'alarm-bg evb';
    box.innerHTML = `<div class="alarm" role="alertdialog"><div class="abell">⏰</div><h3>From your calendar</h3><p class="alesson"><b>${esc(due.t)}</b></p><p class="awhen">${esc(when)}</p><button class="btn wide" type="button">OK</button></div>`;
    box.querySelector('button').addEventListener('click', () => box.remove()); document.body.appendChild(box);
  }
  setInterval(calCheck, 15000); setTimeout(calCheck, 5000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') calCheck(); });
  const calSorted = () => calAll().sort((a, b) => (a.d + a.h).localeCompare(b.d + b.h));
  const calRow = x => `<div style="border:2px solid #F5B83D;border-radius:12px;padding:10px;margin:8px 0;text-align:left"><b>${esc(x.t)}</b><br><small>${esc(niceDate(x.d))}${x.h ? ' · ' + esc(x.h) : ''}${x.r != null ? `<br>⏰ ${calBefore(x)}` : ''}</small>
    <div class="btnrow"><button class="btn small" data-act="calPhone" data-id="${x.id}">⏰ Remind me</button><button class="btn small ghost" data-act="calDel" data-id="${x.id}">Delete</button></div></div>`;
  // the month: dark card with a gold border; tap a day to add an event
  // Every month of the year is in sight: one tap opens it (a gold dot = it has events). Swipe left or right also works. Only the
  // calendar itself is drawn again, so the sheet does not jump.
  function calCard() {
    const [y, m] = calMonth.split('-').map(Number), all = calSorted(), today = isoDay(new Date()), ym = (a, b) => a + '-' + String(b).padStart(2, '0');
    const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
    const cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<b class="cald">${x}</b>`).join('') + '<span></span>'.repeat(blanks)
      + Array.from({ length: days }, (_, i) => { const d = isoDay(new Date(y, m - 1, i + 1)), has = all.some(x => x.d === d);
        return `<button class="calc${d === today ? ' now' : ''}${has ? ' has' : ''}${d >= today && lesDay(d).length ? ' les' : ''}" data-act="calPick" data-d="${d}" aria-label="${esc(niceDate(d))}${has ? ', has events' : ''}">${i + 1}</button>`; }).join('');
    const months = Array.from({ length: 12 }, (_, i) => { const k = ym(y, i + 1), nm = new Date(y, i, 1);
      return `<button class="calm${i + 1 === m ? ' on' : ''}${today.startsWith(k) ? ' now' : ''}" data-act="calTo" data-d="${k}" aria-pressed="${i + 1 === m}" aria-label="${esc(nm.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))}">${esc(nm.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3))}${all.some(x => x.d.startsWith(k)) ? '<i></i>' : ''}</button>`; }).join('');
    return `<div class="caly"><button data-act="calTo" data-d="${ym(y - 1, m)}" aria-label="${y - 1}">‹ ${y - 1}</button><b>${y}</b><button data-act="calTo" data-d="${ym(y + 1, m)}" aria-label="${y + 1}">${y + 1} ›</button></div>
      <div class="calms">${months}</div>
      <div class="calh"><b>${esc(new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))}</b>${today.startsWith(ym(y, m)) ? '' : `<button data-act="calTo" data-d="${today.slice(0, 7)}">Today</button>`}</div>
      <div class="calg">${cells}</div>`;
  }
  function calGo(k) { calMonth = calDay = k + '-01'; const c = $('#calBox'); if (c) c.innerHTML = calCard(); else calSheet(); }
  const calStep = n => { const [y, m] = calMonth.split('-').map(Number); calGo(isoDay(new Date(y, m - 1 + n, 1)).slice(0, 7)); };
  function calSheet() {
    if (!calMonth) calMonth = calDay = isoDay(new Date());      // (opened from Home's reminder: the calendar was never opened before)
    const today = isoDay(new Date()), next = calSorted().filter(x => x.d >= today).slice(0, 10);
    openSheet(`<div class="grab"></div><div class="calbox" id="calBox">${calCard()}</div>
      <p><small>Tap a day to see your lessons or add an event.${meTeacher() ? ' A green line = you have lessons.' : ''}</small></p>
      ${lesNext()}<div id="remSt">${remLine()}</div>
      <button class="btn ${lesOn() ? 'ghost ' : ''}wide" data-act="lesSheet">⏰ ${lesOn() ? (lesOn().phone ? (icsStale() ? '⚠ Lessons changed: update your phone’s calendar' : lesOn().phone.ok ? 'Lessons are in your phone’s calendar ✓' : 'Did the test ring? Tap to finish') : 'Move my reminder to my phone’s calendar') : 'Remind me of my lessons'}</button>
      <label style="display:block;text-align:left"><b>📝 Notepad</b> <small id="calNoteSaved">Saves as you type</small>
        <textarea id="calNote" rows="5" style="width:100%;font-size:16px;margin-top:4px;padding:10px;border:3px solid #F5B83D;border-radius:14px;background:#141414;color:#fff" placeholder="Note something here…">${esc(store.get('myNote', ''))}</textarea></label>
      ${next.length ? '<p><b>Coming up</b></p>' + next.map(calRow).join('') : ''}
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const note = $('#calNote'), box = $('#calBox'); let x0 = null, y0 = 0;
    if (note) note.oninput = () => { store.set('myNote', note.value); $('#calNoteSaved').textContent = '✓ Saved'; };
    box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(t.clientY - y0)) calStep(dx < 0 ? 1 : -1); }, { passive: true });
  }
  function calDaySheet() {
    const mine = calSorted().filter(x => x.d === calDay), box = 'width:100%;min-height:44px;font-size:16px;margin:4px 0';
    openSheet(`<div class="grab"></div><h3>📅 ${esc(niceDate(calDay))}</h3>
      ${lesBox(calDay, 'My lessons')}
      <input id="calTitle" maxlength="100" placeholder="Event, e.g. Parents meeting" style="${box}">
      <label style="display:block;text-align:left">Time (optional)<input id="calTime" type="time" style="${box}"></label>
      <button class="btn wide" data-act="calAdd">Save event</button>
      <p class="muted small">To be reminded, save it, then press <b>⏰ Remind me</b>: it goes to your phone’s calendar, which rings.</p>
      ${mine.length ? `<div id="remSt">${remLine()}</div>` : ''}${mine.map(calRow).join('')}
      <button class="btn ghost wide" data-act="calBack">‹ Back to calendar</button>`);
  }
  function calAdd() {
    const t = (($('#calTitle') || {}).value || '').trim(), h = ($('#calTime') || {}).value || '';
    if (!t) return toast('Type the event name first', 2500);
    store.set('myEvents', calAll().concat({ id: Math.random().toString(36).slice(2, 10), d: calDay, h, t })); toast('✓ Event saved', 2000); calDaySheet();
  }
  // a calendar file: the phone's own calendar opens it and can remind the teacher
  function calPhone(id) {
    const x = calAll().find(e => e.id === id); if (!x) return;
    const mins = calMins(x) - (x.h ? 0 : 480);   // no time: counted from 8:00 that day
    const day = x.d.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PREPFIX//Timetable//EN', 'BEGIN:VEVENT', 'UID:' + x.id + '@prepfix', 'DTSTAMP:' + stamp,
      x.h ? 'DTSTART:' + day + 'T' + x.h.replace(':', '') + '00' : 'DTSTART;VALUE=DATE:' + day, 'SUMMARY:' + x.t.replace(/([\\,;])/g, '\\$1'),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:' + (mins < 0 ? '' : '-') + 'PT' + Math.abs(mins) + 'M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    icsOpen(ics + '\r\n', 'Event.ics'); toast(isIOS() ? 'Tap Add to Calendar' : 'Open the file “Event” in your notifications and press Add', 5000);
  }
  // THE OFFICIAL COVER: cover is used only when the timetable office puts it on the Cover list with the password of its PREPFIX.
  // Then it is on the school's website (locked like the timetables) and every teacher's phone shows it. Planning in Get cover
  // needs no password, but changes nobody's timetable. (In PREPFIX's own preview, already behind that password, it is kept there.)
  const OFF_REV = 'covRev', offTeam = x => x.kind === 'swap' || (CFG.preview || DEMO) || x.pub;
  const rid = () => Math.random().toString(36).slice(2, 10);
  function offApply(list, rev) {                                   // the phone's copy = the official list; its own swaps stay
    const today = isoDay(new Date()), old = (store.get('covTT', []) || []).filter(Boolean);
    const next = old.filter(x => x.kind === 'swap').concat((list || []).filter(x => x && x.k != null && x.u >= today).map(x => ({ ...x, pub: 1, on: true })));
    store.set(OFF_REV, rev);
    if (JSON.stringify(next) === JSON.stringify(old)) return false;
    store.set('covTT', next); next.forEach(x => { if (x.pub && x.tt) store.set('covView:' + x.tt, true); });       // new official cover is shown at once
    return true;
  }
  async function offOpen(doc) {                                    // null = it cannot be opened with this phone's key
    if (!doc) return [];
    try { return doc.box ? (lockKey() ? (await openBox(lockKey(), doc.box)).list || [] : null) : Array.isArray(doc.list) ? doc.list : []; } catch { return null; }
  }
  let offAt = 0;
  async function offLoad(force) {
    if (CFG.preview || DEMO || !CODE || !state.data || !navigator.onLine || document.hidden || (!force && Date.now() - offAt < 60e3)) return;
    offAt = Date.now();
    try {
      const r = await fetch(`${BASE}cover.json?u=${Date.now()}`, { cache: 'no-store' }), have = +store.get(OFF_REV, 0) || 0;
      if (r.status === 404) { if (!have && offApply([], 0)) render(); return; }            // no cover was ever made official
      if (!r.ok) return;
      const doc = await r.json(); if (!(doc.rev > have) && (store.get('covTT', []) || []).every(x => !x || offTeam(x))) return;      // an older copy is never put back
      const L = doc.rev < have ? null : await offOpen(doc); if (!L) return;
      if (offApply(L, doc.rev) && !$('.sheet-bg') && /^#?(view|list|covtt|home|master|board|$)/.test(location.hash.replace('#', ''))) render();
    } catch { }
  }
  setTimeout(() => offLoad(true), 3000); setInterval(offLoad, 180000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) offLoad(); });
  // what a plan (or one lesson) adds, and the same lessons decided before it go away
  const offMeet = (a, b) => (a.f || '') <= b.u && a.u >= (b.f || ''), offFor = f => String(f || '').split(/\s*,\s*/).filter(Boolean);
  function offDrop(list, gone) {                                   // gone = away entries: those lessons and their cover leave the list
    return list.map(x => { const g = gone.filter(y => (!y.tt || !x.tt || y.tt === x.tt) && offMeet(x, y)); if (!g.length || x.kind === 'swap') return x;
      return { ...x, e: (x.e || []).filter(e => !g.some(y => (x.kind === 'away' ? String(x.k) === String(y.k) : offFor(e.f).includes(String(y.k))) && (y.e || []).some(z => z.d === e.d && z.j === e.j))) }; }).filter(x => (x.e || []).length);
  }
  const offMerge = add => list => offDrop(list, add.filter(x => x.kind === 'away')).concat(add);
  function offPlanAdd() {
    const P = state.cpLast && state.cpLast.P, add = []; if (!P) return add;
    [['away', cpAwayMap(P)], ['cover', cpCoverMap(P)]].forEach(([kind, m]) => Object.keys(m).forEach(id => { const t = IDX.byId[id];
      if (t && m[id].length) add.push({ id: rid(), kind, tt: state.data.tt, k: t.code, f: cpFrom(), u: cpUntil(), e: m[id] }); }));
    return add;
  }
  const offLines = add => add.filter(x => x.kind === 'cover').flatMap(x => (x.e || []).map(e => { const t = IDX.tByCode[x.k]; return `${dayShort(IDX.D[e.d].label)} ${cpWhen({ ...e, span: e.span || 1 })} · ${classesText(e.c) || ''} ${e.s} → ${t ? cpWhoName(t) : x.k}${e.f ? ` (for ${forTxt(e.f)})` : ''}`; }));
  // job: { title, what, btn, change: list => new list, add }
  function offSheet(job) {
    state.offJob = job; const own = isOwner();
    openSheet(`<div class="grab"></div><h3>${esc(job.title)}</h3><p class="hint-box">${job.what}</p>
      <label class="offpw">${own ? 'Your owner password' : 'PREPFIX password'}<input id="offPw" type="password" autocomplete="off" aria-describedby="offMsg"></label>
      <p class="muted small">${own ? 'Owner mode: your own password works for every school.' : 'The password that opens PREPFIX on the school\'s computer. Only the timetable office has it.'}</p>
      <p class="joinmsg" id="offMsg" role="alert"></p>
      <button class="btn wide" data-act="offGo">${esc(job.btn)}</button><button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  function offPlan() {
    const add = offPlanAdd(), n = offLines(add).length, no = add.filter(x => x.kind === 'away').reduce((a, x) => a + x.e.filter(e => e.nc).length, 0); if (!add.length) return toast('There is no cover to keep yet', 2500);
    if ((CFG.preview || DEMO)) { offApply(offMerge(add)((store.get('covTT', []) || []).filter(x => x && x.kind !== 'swap')), 0); store.set(covKey(), true); toast('📅 Cover kept', 3000); return go('covtt'); }
    offSheet({ title: 'Put this cover on the Cover list', btn: 'Make it official', add, change: offMerge(add),
      what: `<b>${plural(n, 'lesson')} covered</b>${no ? ` · <b>${no} not covered</b>` : ''} · ${esc(cpRangeTxt())}. Every teacher will see it in the app.` });
  }
  async function offGo(b) {
    const J = state.offJob, inp = $('#offPw'), msg = $('#offMsg'), pw = (inp || {}).value || ''; if (!J || offGo.busy) return;
    const bad = t => { if (msg) msg.textContent = t; b.disabled = false; b.textContent = J.btn; if (inp) { inp.select(); inp.focus(); } };
    if (!pw) return bad('Type the password first.');
    offGo.busy = true; b.disabled = true; b.textContent = 'Checking…'; msg.textContent = '';
    const call = async body => { const own = isOwner(); try { return own ? await ownerCall({ ...body, op: 'cover' + body.op, school: CODE }) : await postCover(body); } catch { return { error: 'net', say: 'It did not go through. Check the internet and try again.' }; } };
    try {
      if (isOwner() && !(await ownerPwOk(OWN(), pw))) return bad('That is not your owner password.');
      for (let go1 = 0; go1 < 3; go1++) {
        const a = await call({ op: 'ask' }); if (!a.ok) return bad(a.say || 'It could not be done just now. Try again in a minute.');
        const L = await offOpen(a.doc); if (!L && lockKey() && a.doc && a.doc.box) { /* made with an old key of the school: it starts again */ }
        const today = isoDay(new Date()), next = J.change((L || []).filter(x => x && x.u >= today));
        b.textContent = 'Saving…';
        const h = isOwner() ? '' : hexOf(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Uint8Array.from(a.salt.match(/../g), x => parseInt(x, 16)), iterations: 150000, hash: 'SHA-256' },
          await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']), 256)));
        const r = await call({ op: 'save', h, rev: a.rev, doc: lockKey() ? { box: await lockBox(lockKey(), { list: next }) } : { list: next } });
        if (r.error === 'rev') continue;                           // someone else changed the list at the same moment: again
        if (!r.ok) return bad(r.say || 'It could not be saved just now. Try again in a minute.');
        offApply(next, r.rev); store.set(covKey(), true); state.offJob = null;
        closeSheet(); if (route().name !== 'covtt') { go('covtt'); await new Promise(z => setTimeout(z, 350)); } else render();      // (the page changes first: it closes every sheet)
        if (!J.add) { return toast('✓ Removed for every teacher', 3500); }
        const txt = [`*COVER · ${(state.data.school || {}).name || ''}*`, J.add[0].u === J.add[0].f ? niceDate(J.add[0].u) : cpRangeTxt(J.add[0].f, J.add[0].u), '', ...offLines(J.add), '', 'It is in the timetable app: ' + location.origin + location.pathname].join('\n');
        openSheet(`<div class="grab"></div><h3>✓ The cover is official</h3><p class="hint-box">Every teacher sees it in the app, within a few minutes when online.</p>
          <a class="btn wide" href="https://wa.me/?text=${encodeURIComponent(txt)}">Tell the teachers (WhatsApp)</a><button class="btn ghost wide" data-act="closeSheet">See the cover list</button>`);
        return;
      }
      bad('Someone else is changing the cover now. Try again in a minute.');
    } finally { offGo.busy = false; }
  }
  async function postCover(body) { const r = await fetch(SERVICE, { method: 'POST', body: JSON.stringify({ action: 'ttCover', school: CODE, ...body }) }); return await r.json(); }
  function openSheet(html) {
    closeSheet(); { const pv = document.getElementById('pvclbox'); if (pv) pv.classList.remove('open'); }
    const d = document.createElement('div'); d.className = 'sheet-bg'; d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-act="closeSheet"]')) { const list = d.querySelector('.demotr'); closeSheet(); if (!list) tourShut(); } }); document.body.appendChild(d); pushGuard(); requestAnimationFrame(() => d.classList.add('show'));
    focusCode();                                          // at once, inside the tap: an iPhone opens its keyboard only then
    new MutationObserver(ms => { wrongCode(ms); focusCode(); }).observe(d, { childList: true, subtree: true });
  }
  let ownTaps = 0, ownLast = 0;
  function openOwnerSheet() {
    if (!OWN()) { toast('Owner access is not set up yet'); return; }
    if (isOwner()) { openSheet(`<div class="grab"></div><h3>Owner mode is ON</h3><p class="muted">The Schools page lets you open any school.</p><button class="btn wide" data-go="schools">Open schools</button><button class="btn ghost wide" data-act="ownerOff">Turn off</button><button class="btn ghost wide" data-act="closeSheet">Close</button>`); return; }
    openSheet(`<div class="grab"></div><h3>Owner access</h3><p class="muted">Type your private owner password.</p><input id="ownpw" type="password" autocomplete="off" style="width:100%;padding:12px;border:1.5px solid var(--line);border-radius:12px;font-size:16px;margin:6px 0 10px"><button class="btn wide" data-act="ownerGo">Unlock</button><button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  function closeSheet(keep) { if (!keep) state.reSheet = null; $$('.sheet-bg').forEach(n => n.remove()); }
  // the school's PREPFIX subscription: days left (from Cyrus Ireri's list of schools, remembered for offline)
  // DAYS LEFT of the school's subscription (or trial): a small daily reminder next to the ⋮ and on teachers' timetables
  function daysPill(extra = '') {
    const si = CFG.preview ? null : subInfo(); if (!si) return '';
    const t = onTrial(), n = si.left;
    const txt = n < 0 ? (t ? 'Trial ended' : 'Ended') : (t ? 'TRIAL · ' : '') + (n === 0 || (t && n === 1) ? 'last day' : `${n} days left`);
    const cls = n < 0 || n <= 7 ? 'bad' : n <= 30 || t ? 'warn' : 'ok';
    if (extra === 'dp-h') {                              // Home header: small two-line chip so the top bar keeps its old size
      const big = n < 0 ? 'END' : n === 0 || (t && n === 1) ? 'LAST' : String(n), small = n < 0 ? (t ? 'trial' : 'ended') : n === 0 || (t && n === 1) ? 'day' : (t ? 'trial days' : 'days left');
      return `<button type="button" class="dpill ${cls} dp-h" data-act="menu" aria-label="Subscription: ${esc(txt)}"><b>${esc(big)}</b><small>${esc(small)}</small></button>`;
    }
    return `<button type="button" class="dpill ${cls} ${extra}" data-act="menu" aria-label="Subscription: ${esc(txt)}">${t ? '🧪' : '📅'} ${esc(txt)}</button>`;
  }
  // ---- the school's round SEAL: a faint background on every timetable (screen, saved, printed - colour and B&W).
  // The school's name runs round the top, from "20 to" (8 o'clock) to "20 past" (4 o'clock); 4 stars below.
  const SEAL_A = 2 * Math.PI / 3;                       // 120°: the name goes from -120° to +120° (12 o'clock = 0)
  // ONLY on the seal: SCHOOL is written SCH., and a long name keeps the words nearest to SCHOOL, so the letters stay big enough to read.
  // ST. AUGUSTUS THE CHOSEN GAICHANJIRU BOYS SEN. SCHOOL -> GAICHANJIRU BOYS SEN. SCH.   (everywhere else the full name is shown)
  const SEAL_MAX = 30, SEAL_KIND = /^(BOYS|GIRLS|BOYS'|GIRLS'|BOY'S|GIRL'S|MIXED|DAY|BOARDING|AND|&|SEN\.?|SENIOR|SEC\.?|SECONDARY|HIGH|JUN\.?|JUNIOR|JSS|PRI\.?|PRIMARY|COMPREHENSIVE|COMP\.?|NATIONAL|COUNTY|SPECIAL|INTERNATIONAL|CENTRE|CENTER|ACADEMY|SCH\.)$/;
  function sealShort(full) {
    const nm = String(full || '').toUpperCase().replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, ' ').trim();
    let w = nm.replace(/ (SCHOOL|SCH)\b\.?(?= |$)/g, ' SCH.').split(' ').filter(Boolean); const len = () => w.join(' ').length;
    if (len() <= SEAL_MAX) return w.join(' ');
    const at = w.lastIndexOf('SCH.'); if (at > 0) w = w.slice(0, at + 1);                         // words after SCHOOL go first (a town, a box number)
    const AB = { SENIOR: 'SEN.', SEN: 'SEN.', SECONDARY: 'SEC.', SEC: 'SEC.', PRIMARY: 'PRI.', PRI: 'PRI.', JUNIOR: 'JUN.', JUN: 'JUN.', COMPREHENSIVE: 'COMP.', INTERNATIONAL: 'INT.' };
    let k = w.length; while (k > 0 && SEAL_KIND.test(w[k - 1].replace(/^(BOYS|GIRLS|MIXED|DAY)\.$/, '$1'))) k--;      // from here on: BOYS, SEN., SCH. …
    const kind = w.slice(k).map(x => AB[x.replace(/\.$/, '')] || x.replace(/^(BOYS|GIRLS|MIXED|DAY)\.$/, '$1')), own = [];
    w.slice(0, k).forEach(x => { const last = own[own.length - 1]; if (last && /^(ST\.?|SAINT|MT\.?|MOUNT|OUR|DR\.?|FR\.?|SR\.?)$/.test(last)) own[own.length - 1] += ' ' + x; else own.push(x); });      // ST. MARY'S stays together
    while (own.length > 1 && (own.join(' ') + ' ' + kind.join(' ')).length > SEAL_MAX) { own.shift(); while (own.length > 1 && /^(THE|OF|AND|&|-|FOR|DE|LA)$/.test(own[0])) own.shift(); }
    return [...own, ...kind].join(' ');
  }
  function sealName() { return sealShort(state.data?.school?.name || instLines()[0] || ''); }
  // the middle of the seal: © Cyrus Ireri (it took the place of the old diagonal mark)
  function sealSub() { return WATERMARK; }
  function sealFit(n, R, width) {                       // letter size so the name fills the arc without crowding
    const rt = R * 0.735, arc = 2 * SEAL_A * rt * 0.98;
    let fs = R * 0.165; const w = width(fs); if (w > arc * 0.88) fs *= arc * 0.88 / w;
    return { rt, arc, fs };
  }
  function drawSeal(ctx, cx, cy, R, col, alpha) {
    const name = sealName(); if (!name) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.fillStyle = col;
    const ring = (r, lw) => { ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); };
    ring(R, R * 0.022); ring(R * 0.93, R * 0.008); ring(R * 0.555, R * 0.008); ring(R * 0.51, R * 0.016);
    const font = fs => `800 ${fs}px Poppins, Arial`;
    const chars = [...name];
    const { rt, arc, fs } = sealFit(chars.length, R, f => { ctx.font = font(f); return ctx.measureText(name).width; });
    ctx.font = font(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const ws = chars.map(c => ctx.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0);
    const gap = chars.length > 1 ? (arc - tot) / (chars.length - 1) : 0;
    let pos = (2 * SEAL_A * rt - (tot + gap * (chars.length - 1))) / 2;
    chars.forEach((c, i) => {
      const a = -SEAL_A + (pos + ws[i] / 2) / rt; pos += ws[i] + gap;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.fillText(c, 0, -rt + fs * 0.36); ctx.restore();
    });
    const star = (a, r) => {                            // 4 stars in the gap at the bottom
      const x = cx + rt * Math.sin(a), y = cy - rt * Math.cos(a);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.42 : r, t = -Math.PI / 2 + k * Math.PI / 5;
        ctx.lineTo(x + rr * Math.cos(t), y + rr * Math.sin(t)); }
      ctx.closePath(); ctx.fill();
    };
    for (let k = 1; k <= 4; k++) star(SEAL_A + k * (2 * Math.PI - 2 * SEAL_A) / 5, R * 0.075);
    const sub = sealSub();                              // the middle: © Cyrus Ireri
    if (sub) {
      let f = R * 0.11; ctx.font = font(f); let L = wrapText(ctx, sub, R * 0.92);
      while ((L.length > 3 || L.some(x => ctx.measureText(x).width > R * 0.94)) && f > R * 0.05) { f *= 0.9; ctx.font = font(f); L = wrapText(ctx, sub, R * 0.92); }
      L = L.slice(0, 3); const lh = f * 1.15, y0 = cy - (L.length - 1) * lh / 2 + f * 0.35;
      L.forEach((ln, i) => ctx.fillText(ln, cx, y0 + i * lh));
    }
    ctx.restore();
  }
  // the seal above the days: a dark ring with the school's name in white, gold stars, © Cyrus Ireri in the middle
  function drawSealBold(ctx, cx, cy, R, col, gold, bw) {
    const name = sealName(); if (!name) return;
    const disc = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); };
    ctx.save(); disc(R, col); disc(R * 0.955, bw ? '#fff' : gold); disc(R * 0.92, col); disc(R * 0.56, bw ? '#fff' : gold); disc(R * 0.525, '#fff');
    const font = f => `900 ${f}px Poppins, Arial`, rt = R * 0.74, wOf = t => [...t].reduce((a, c) => a + ctx.measureText(c).width, 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
    const arcText = (t, fs, room, low) => {              // the words round the ring: over the top, or (low) along the bottom, both read the right way up
      ctx.font = font(fs); const cs = [...t], ws = cs.map(c => ctx.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0), gap = cs.length > 1 ? Math.min((room - tot) / (cs.length - 1), fs * 0.35) : 0, sg = low ? -1 : 1;
      let a0 = -(tot + gap * (cs.length - 1)) / 2 / rt;
      cs.forEach((c, i) => { const a = a0 + ws[i] / 2 / rt; a0 += (ws[i] + gap) / rt; ctx.save(); ctx.translate(cx, cy); ctx.rotate(sg * a); ctx.fillText(c, 0, low ? rt + fs * 0.36 : -rt + fs * 0.36); ctx.restore(); });
    };
    const arc = 2 * SEAL_A * rt * 1.04, sz = (t, room) => { ctx.font = font(R * 0.3); return R * 0.3 * Math.min(1, room * 0.94 / Math.max(1, wOf(t))); };
    const star = (a, r) => { const x = cx + rt * Math.sin(a), y = cy - rt * Math.cos(a); ctx.fillStyle = bw ? '#fff' : gold; ctx.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.42 : r, t = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(x + rr * Math.cos(t), y + rr * Math.sin(t)); } ctx.closePath(); ctx.fill(); };
    const one = sz(name, arc), wd = name.split(' ');
    if (one > R * 0.17 || wd.length < 2) { arcText(name, one, arc, false); for (const a of [Math.PI - 0.52, Math.PI, Math.PI + 0.52]) star(a, R * 0.13); }
    else {                                                // a long name uses the whole ring: half over the top, half along the bottom
      const h = 2 * 1.36 * rt; let best = null;
      for (let k = 1; k < wd.length; k++) { const a = wd.slice(0, k).join(' '), b = wd.slice(k).join(' '), f = Math.min(sz(a, h), sz(b, h)); if (!best || f > best.f) best = { a, b, f }; }
      arcText(best.a, best.f, h, false); arcText(best.b, best.f, h, true); star(Math.PI / 2, R * 0.08); star(-Math.PI / 2, R * 0.08);
    }
    const L = String(sealSub()).split(/\s+/); let f = R * 0.27; ctx.font = font(f); const mx = () => Math.max(...L.map(x => ctx.measureText(x).width));
    if (mx() > R * 0.88) { f *= R * 0.88 / mx(); ctx.font = font(f); }
    ctx.fillStyle = col; L.forEach((x, i) => ctx.fillText(x, cx, cy + (i - (L.length - 1) / 2) * f * 1.05 + f * 0.36)); ctx.restore();
  }
  function sealSvg(col) {                               // the same seal for the screen (a see-through background)
    const name = sealName(); if (!name) return '';
    const R = 100, cx = 102, cy = 102, mctx = document.createElement('canvas').getContext('2d');
    const { rt, fs } = sealFit(name.length, R, f => { mctx.font = `800 ${f}px Poppins, Arial`; return mctx.measureText(name).width; });
    const p = a => `${(cx + rt * Math.sin(a)).toFixed(2)} ${(cy - rt * Math.cos(a)).toFixed(2)}`;
    const ex = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let stars = '';
    for (let k = 1; k <= 4; k++) {
      const a = SEAL_A + k * (2 * Math.PI - 2 * SEAL_A) / 5, x = cx + rt * Math.sin(a), y = cy - rt * Math.cos(a), r = R * 0.075;
      stars += `<polygon points="${Array.from({ length: 10 }, (_, j) => { const rr = j % 2 ? r * 0.42 : r, t = -Math.PI / 2 + j * Math.PI / 5;
        return (x + rr * Math.cos(t)).toFixed(2) + ',' + (y + rr * Math.sin(t)).toFixed(2); }).join(' ')}"/>`;
    }
    const sub = sealSub();
    let mid = '';
    if (sub) {
      let f = R * 0.11; mctx.font = `800 ${f}px Poppins, Arial`; let L = wrapText(mctx, sub, R * 0.92);
      while ((L.length > 3 || L.some(x => mctx.measureText(x).width > R * 0.94)) && f > R * 0.05) { f *= 0.9; mctx.font = `800 ${f}px Poppins, Arial`; L = wrapText(mctx, sub, R * 0.92); }
      L = L.slice(0, 3); const lh = f * 1.15, y0 = cy - (L.length - 1) * lh / 2 + f * 0.35;
      mid = L.map((ln, i) => `<text x="${cx}" y="${(y0 + i * lh).toFixed(2)}" font-size="${f.toFixed(2)}" text-anchor="middle">${ex(ln)}</text>`).join('');
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 204 204"><g fill="${col}" stroke="${col}">` +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke-width="${R * 0.022}"/><circle cx="${cx}" cy="${cy}" r="${R * 0.93}" fill="none" stroke-width="${R * 0.008}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${R * 0.555}" fill="none" stroke-width="${R * 0.008}"/><circle cx="${cx}" cy="${cy}" r="${R * 0.51}" fill="none" stroke-width="${R * 0.016}"/>` +
      `<path id="sa" d="M ${p(-SEAL_A)} A ${rt} ${rt} 0 1 1 ${p(SEAL_A)}" fill="none" stroke="none"/></g>` +
      `<g fill="${col}" font-family="Poppins, Arial, sans-serif" font-weight="800">` +
      `<text font-size="${fs.toFixed(2)}" dy="${(fs * 0.36).toFixed(2)}"><textPath href="#sa" startOffset="50%" text-anchor="middle" textLength="${(2 * SEAL_A * rt * 0.98).toFixed(1)}" lengthAdjust="spacing">${ex(name)}</textPath></text>` +
      `${stars}${mid}</g></svg>`;
  }
  let sealKey = '';
  function sealStyle() {                                // the screen timetables (teachers, classes, master, labs)
    const name = sealName(), dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    const key = name + '|' + sealSub() + '|' + dark; if (key === sealKey) return; sealKey = key;
    let st = document.getElementById('sealst');
    if (!st) { st = document.createElement('style'); st.id = 'sealst'; (document.head || document.documentElement).appendChild(st); }
    const svg = sealSvg(dark ? '#ffffff' : '#12284C');
    // on the timetable grid itself: centred on it and as tall as it, very faint, never in the way of reading
    // every timetable on screen carries it: week grid, day view, my day, master day view
    const T = ['main.tt table.wk', 'main.tt ul.dayview', '.mdview table.wk', 'ul.dayview.myday'];
    st.textContent = svg ? `${T.join(',')}{position:relative}${T.map(x => x + '::after').join(',')}{content:"";position:absolute;left:0;top:0;` +
      `width:100%;height:100%;pointer-events:none;z-index:3;opacity:${dark ? .05 : .06};` +
      `background:url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}") center/contain no-repeat;` +
      `-webkit-print-color-adjust:exact;print-color-adjust:exact}` : '';
  }

  function trialMark(ctx, W, H) {                       // TRIAL copies: a large, see-through TRIAL across the page
    return;                                             // removed: no diagonal TRIAL / PREPFIX text on any page
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 7); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 150px Poppins, Arial'; ctx.fillStyle = 'rgba(200,30,30,.16)'; ctx.fillText('TRIAL', 0, -30);
    ctx.font = '800 30px Poppins, Arial'; ctx.fillStyle = 'rgba(200,30,30,.30)'; ctx.fillText('PREPFIX free trial · subscribe: Cyrus Ireri 0720872582', 0, 70);
    ctx.restore();
  }
  function onTrial() { if (CFG.preview) return false; try { return localStorage.getItem(`ireri:${CODE}:trial`) === '1'; } catch { return false; } }
  function trialRibbon() {
    document.body.classList.toggle('trialon', onTrial());
    let r = document.getElementById('trialrib');
    if (r) r.remove(); return;                          // no diagonal TRIAL ribbon (the TRIAL · n days left pill stays)
    if (!r) { r = document.createElement('div'); r.id = 'trialrib'; r.setAttribute('aria-hidden', 'true'); document.body.appendChild(r); }
    const si = subInfo(); r.textContent = `TRIAL${si && si.left > 0 ? ' · ' + (si.left === 1 ? 'last day' : si.left + ' days left') : ''}`;
  }
  function subInfo() {
    let u = ''; try { u = localStorage.getItem(`ireri:${CODE}:until`) || ''; } catch { }
    if (!u) return null;
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const left = Math.round((Date.parse(u + 'T00:00:00') - t.getTime()) / 864e5);
    const nice = new Date(u + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return { left: left >= 0 && onTrial() ? left + 1 : left, nice };   // a trial counts today too (14-day trial: 14 days left on day 1)
  }
  const mi = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const MI = { lock: mi('M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Z'),
    text: mi('M2 5h12v3H9.5v11h-3V8H2V5Zm11 5h9v3h-3v6h-3v-6h-3v-3Z'), star: mi('m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8L12 2Z') };
  // the menu keeps ONE line per subject; what belongs together opens from it
  const backBtn = '<button class="btn ghost wide" data-act="menu">‹ Menu</button>';
  function openAlerts() {
    const sw = (act, on, t, sub) => `<button type="button" class="remrow easysw ${on ? 'on' : ''}" data-act="${act}" role="switch" aria-checked="${on}"><span><b>${t}</b><small>${sub}</small></span><i class="sw"><em></em></i></button>`;
    openSheet(`<div class="grab"></div><h3>🔔 Alerts and reminders</h3>
      ${pushPossible() ? sw('newsToggle', newsReady(), 'New timetables', 'Tells you when the school publishes one') : ''}
      ${meTeacher() ? `<button class="mrow" data-act="lesSheet">${icon('clock')}<span>My lessons<small>${lesOn() && lesOn().phone ? (lesOn().phone.ok ? 'In your phone’s calendar ✓ Works with no internet' : 'Did the test ring? Tap to finish') : lesOn() ? 'Tap to move them to your phone’s calendar' : 'Add them to your phone’s calendar. Works with no internet'}</small></span></button>` : ''}
      ${pushBad() && newsReady() ? `<p class="warnline">⚠ ${esc(pushBad())}.</p>` : ''}
      ${pushPossible() ? '<button class="btn wide" data-act="alertTest">Test an alert with the phone locked</button>' : ''}
      ${backBtn}`);
  }
  function openSign() {
    openSheet(`<div class="grab"></div><h3>My sign-in</h3>
      <button class="mrow" data-act="newPin">${MI.lock}<span>Make a new PIN<small>Forgot it? The new one works on all your phones</small></span></button>
      <button class="mrow" data-act="mailOpen">${mi('M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 3.2V17h16V8.2l-8 5-8-5ZM5 7l7 4.4L19 7H5Z')}<span>My email<small>${state.mail ? esc(state.mail) : 'For a code if you forget your PIN on a new phone'}</small></span></button>
      <button class="mrow" data-act="signOut">${mi('M10 3h9a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-9v-3h8V6h-8V3Zm-1 5v3h6v2H9v3l-5-4 5-4Z')}<span>Sign out<small>This device only; your others stay signed in</small></span></button>
      ${backBtn}`);
  }
  // ---- HOW TO USE THE APP (⋮ on Home): every feature, in a few short steps. A new feature gets its line here too.
  // [icon, name, what it is, steps, where "Show me" goes: a page, or @ and a button's action]
  const GUIDE = () => { const me = meTeacher(), mine = me ? 'view/' + me.id : 'list/teachers/pick', cls = B && B.classes && B.classes[0] ? 'view/' + B.classes[0].id : 'list/classes'; return [
    ['Start here', [
      ['lock', 'Sign in', 'You sign in once. The app then stays open for you.', ['Type the phone number you gave the school.', 'Make your own PIN of 4 numbers and type it twice.', 'If it asks for a sign-in code, it is on the slip the school gave you.']],
      ['lock', 'Forgot your PIN, or a new phone', 'Your number works on as many phones and computers as you like.', ['New phone: type your number and the same PIN.', 'Forgot it: type your number and press <b>Forgot PIN?</b>. A code is sent to your email. Type it with a new PIN.', 'No email added? Your school’s timetabler removes your number and adds it again. Then sign in with a new PIN.', 'Add your email: ⋮ → <b>My sign-in</b> → <b>My email</b>.', 'Already signed in? ⋮ → <b>My sign-in</b> → <b>Make a new PIN</b>.']],
      ['install', 'Put the app on your phone', 'It opens like any other app, even without internet.', ['Press <b>⋮</b> on Home → <b>Get the app</b>.', 'Android: <b>Install</b>. iPhone, in Safari: Share → <b>Add to Home Screen</b>. Computer: the install icon in the address bar.', 'If you do not see <b>Get the app</b>, it is already installed.'], '@getapp'],
      ['star', 'Choose your name', 'Then Home greets you and shows your own lessons.', ['On Home tap <b>My timetable</b>.', 'Find your name and tap it, then tap the star ☆ if it is not gold.', 'If the school has several timetables, choose your name once in each. Your number may differ.'], 'list/teachers/pick'],
      ['home', 'Home', 'Everything starts here.', ['The top card shows the lesson going on now and your next one.', 'Tap a picture button to open it. <b>More tools</b> has the rest.', '<b>⋮</b> at the top has sharing, alerts, printing, settings and this guide.']],
      ['rail', 'Moving around', 'The bar at the bottom is on most pages.', ['<b>MENU</b> lists the pages. <b>HOME</b> takes you home.', '<b>PREVIOUS</b> and <b>NEXT</b> go to the teacher or class before or after.', 'Your phone\'s own Back button goes back one page.']],
      ['cal', 'More than one timetable', 'For example normal, remedial, Saturday or exams.', ['On Home tap <b>📅 Timetables · Change</b>.', 'Tap the one you want. It says <b>ON SCREEN</b>; new ones say <b>NEW</b>.']],
      ['refresh', 'Updates and no internet', 'You never need to update anything yourself.', ['New timetables and improvements come by themselves when there is internet.', 'With no internet, the timetables saved on your phone still open.', 'Reviews, speaking to Ask and official cover need internet.']],
    ]],
    ['See timetables', [
      ['star', 'My timetable', 'Your own lessons for the week.', ['Tap <b>My timetable</b> on Home.', 'Tap your name at the top to see only your day: the lesson now and what is still to come.', 'Your lessons are counted under the timetable.'], mine],
      ['teacher', 'Teachers', 'Any teacher\'s timetable.', ['Tap <b>Teachers</b> and type a name or number.', 'Tap the teacher.'], 'list/teachers'],
      ['classes', 'Classes', 'Any class\'s timetable.', ['Tap <b>Classes</b>, then the class.', 'The buttons on top show one level at a time.'], 'list/classes'],
      ['lab', 'Labs & Fields', 'Which class is using a lab, room or field.', ['Tap <b>Labs & Fields</b>, then the place.', 'It is empty if the school\'s timetable has no rooms.'], 'list/rooms'],
      ['grid', 'Whole school', 'All the classes on one page.', ['Tap <b>Whole school</b> and choose the day.', 'Choose one level, or <b>All</b>.'], 'master'],
      ['cal', 'Day or Week', 'One day in big letters, or the whole week together.', ['Press <b>Day</b> or <b>Week</b> above the timetable.', 'In Day, tap MON, TUE… to change the day. <b>CURRENT</b> marks the lesson going on now.'], mine],
      ['rotate', 'Bigger, turned, or black and white', 'Make a timetable easy to read.', ['<b>−</b> and <b>+</b>, or two fingers, make it smaller or bigger. <b>Fit</b> puts it back.', 'The turn button shows the whole week on the full screen.', 'The half-dark circle changes to black and white, and back.'], mine],
      ['pin', 'Tap a lesson', 'See more about it.', ['Tap any lesson in a timetable.', 'You see the teacher, who can cover it, and <b>⇄ Who can I swap with?</b>'], cls],
      ['chart', 'My Profile', 'Your subjects, classes and lessons a week.', ['Open a teacher\'s timetable and press <b>My Profile</b>.', '<b>Print</b> gives a copy on paper.'], me ? 'analysis/' + me.id : 'analysis'],
      ['tick', 'Tick a day as taught', 'Only for timetables made with dates, for example Saturday sessions.', ['Open the day and tick it as taught. The next day comes up.', 'Made a mistake? Press <b>Not yet taught</b>.']],
    ]],
    ['Find people and time', [
      ['free', 'Free teachers', 'Who has no lesson.', ['<b>Free at a lesson</b>: choose the day and the lesson.', '<b>Free afternoon</b>: who has no class after lunch.', 'The print button saves the full list.'], 'free'],
      ['pin', 'Find a teacher', 'Where a teacher is now.', ['Type the name and tap it.', '<b>Add another teacher</b> shows several together.', 'Choose another day or lesson below.'], 'where'],
      ['tv', 'Live board', 'What every class is doing now. Good for the staffroom screen.', ['Tap <b>Live board</b>. The pages turn by themselves.', 'The top row has every form, grade or year. Tap <b>G10</b> and all its classes open and stay.', 'Tap <b>All</b> to let the pages turn again. ⏱ changes how long each page stays.', 'The board keeps its own colours in Light, Dark and Black.', '<b>Full screen</b> fills the screen. <b>Find a teacher</b> shows who is in class.'], 'board'],
      ['classes', 'Meeting', 'A time when everybody is free.', ['Choose how many lessons long, and before or after lunch.', 'Tap the teachers who must come.', 'The times when all are free are listed below.'], 'meet'],
      ['chart', 'Staff workload', 'How many lessons each teacher and subject has.', ['Choose <b>Teachers</b>, <b>Subject analysis</b> or <b>Classes</b>.', 'Tap a subject to see who teaches it.', '<b>Print staff report</b> prints it. <b>CSV</b> opens in Excel.'], 'analysis'],
      ['search', 'Ask', 'Ask a question by voice or typing.', ['Tap the microphone and speak, or type and press <b>Ask</b>.', 'Example: “Where is Mr. Kamau now?” or “What is my next class?”'], '@askOpen'],
    ]],
    ['Cover and swap', [
      ['cover', 'Get cover for one lesson', 'Who can stand in for a teacher.', ['Tap <b>Get cover</b> → <b>By teacher</b> and choose the teacher who is away.', 'Choose the day and tap the lesson. The best teachers come first.', 'Tap a teacher to see both timetables before you agree.', '<b>By day & time</b> shows how many teachers are free at each lesson.', 'P.E. and Life Skills do not count: nobody is offered because of them.'], 'cover'],
      ['cover', 'Plan cover for absent teachers', 'One teacher or many, for a day or several weeks.', ['<b>Get cover</b> → <b>Absent teachers</b>.', 'Put the dates, then add the teachers who are away.', 'The app suggests one teacher for each lesson. You can print, copy or send it.', 'To make it official, the timetable office types the PREPFIX password.'], '@ctPlan'],
      ['cover', 'Cover list', 'The official cover. Every teacher sees it.', ['Tap <b>Cover list</b>: who is away, and who takes each lesson.', '<b>Timetable</b> opens a teacher\'s timetable; <b>Print / save</b> gives a copy.', '<b>Students\' timetables</b>: print or save each class for the cover days only, or one list of the covered lessons for the notice board.'], 'covtt'],
      ['cal', 'With cover or normal', 'Appears only when you have cover or a swap.', ['On Home choose <b>With cover</b> or <b>Normal timetable</b>.', 'After the last day of the cover it goes back to normal by itself.']],
      ['swap', 'Swap a lesson', 'Exchange a lesson with another teacher, with no clash.', ['Tap <b>Swap</b>, choose the teacher, the day and the lesson.', 'A number in a box is a teacher you can swap with. ✕ is not possible.', 'Tap the number to see how it will look, and send the request on WhatsApp.', 'Agreed? Press <b>Use this swap in My timetable</b>. Only your phone changes, not the school\'s timetable.'], 'swap'],
    ]],
    ['Calendar and alerts', [
      ['cal', 'Calendar', 'Your lessons and your own events.', ['Home → <b>More tools</b> → <b>Calendar</b>.', 'Tap a day, type the event and the time, and press <b>Save event</b>. It stays in PREPFIX, on this phone.', 'To be reminded, press <b>⏰ Remind me</b>: it goes to your phone’s calendar, which rings with no internet.'], '@calOpen'],
      ['cal', 'Notepad', 'A place for short notes.', ['Open <b>Calendar</b>. The notepad is at the bottom.', 'It saves as you type, on this phone only.'], '@calOpen'],
      ['clock', 'Lesson reminders', 'Your phone rings before each lesson, with no internet and the app closed.', ['⋮ → <b>Alerts and reminders</b> → <b>My lessons</b>.', 'Put the first and last day of lessons, and how many minutes before.', 'Google Calendar rings 30 minutes before until you change it, once: its <b>Settings</b> → <b>Events</b> → <b>10 minutes before</b>.', 'Press <b>Add my lessons to my phone’s calendar</b>, open the file and press <b>Add</b>.', 'Lock the phone: a test rings about 3 minutes later. Then tell the app: <b>Yes, it rang</b>.', 'If your timetable changes, the app tells you to add them again.'], '@lesSheet'],
      ['bell', 'New timetable alerts', 'Your phone tells you when the school sends a timetable, even when the app is closed.', ['⋮ → <b>Alerts and reminders</b> → switch on <b>New timetables</b> and press <b>Allow</b>.', 'Press <b>Test</b>, lock the phone and wait 1 to 2 minutes.', 'iPhone needs iOS 16.4 or newer, with the app on the Home Screen.'], '@alertSheet'],
    ]],
    ['Save, print and share', [
      ['save', 'Save or print one timetable', 'As a picture, a PDF or on paper.', ['Open the timetable and press the save button at the top.', 'Choose <b>Picture</b>, <b>PDF</b> or <b>Print now</b>, coloured or black and white.', 'Press <b>Save</b>.'], mine],
      ['print', 'View pages', 'See the pages exactly as they will print.', ['Home → <b>More tools</b> → <b>Print</b> → <b>View pages</b>.', 'Choose Teachers, Classes or Master. ☰ finds one page.', '<b>Save this page</b> keeps the one you see.'], 'pages/teachers'],
      ['print', 'Print or save all', 'Every timetable at one time.', ['⋮ → <b>Print or save all timetables</b>.', 'Tick what you want, then choose separate files, one PDF, or print.'], '@allSheet'],
      ['install', 'My downloads', 'Everything you saved, in one list.', ['⋮ → <b>My downloads</b>.', '<b>Open</b> shows a picture or PDF here in the app: no other app is needed.', 'Search, share, save again or delete.'], '@downloads'],
      ['share', 'Share with colleagues', 'Help another teacher get the app.', ['⋮ → <b>Share with colleagues</b>.', 'They scan the code, or you send the link on WhatsApp.', 'There is also a poster to print for the staffroom.', 'Only numbers the school has registered can sign in.'], '@share'],
    ]],
    ['Settings and help', [
      ['text', 'Bigger text and dark mode', 'Make the app easy on your eyes.', ['⋮ → <b>Bigger text and sound</b>.', 'Choose <b>Large</b> or <b>Strong contrast</b>.', 'Colours: <b>Light</b>, <b>Dark</b> (navy), <b>Black</b>, or the same as your phone.'], '@easy'],
      ['speak', 'Read aloud', 'The phone reads the words for you.', ['Press <b>READ</b> at the top of a page, then touch any words.', '<b>Get cover</b>: touch a lesson and hear who can cover it.', '<b>Swap</b>: touch a lesson and hear where it can go, and with whom.', '<b>Meeting</b>: touch the teachers and the length, and hear the times when all are free.', 'A small strip at the bottom shows the words being read. Touch it to <b>Show all</b>; 🔁 says it again, ✕ stops.', 'Press READ again to stop.', 'In this guide, READ takes you through every topic by voice.', 'For a <b>Natural voice</b> or another speed: ⋮ → <b>Bigger text and sound</b>.'], '@easy'],
      ['lock', 'Make a new PIN or sign out', 'Your sign-in.', ['⋮ → <b>My sign-in</b>.', 'Signing out is for this phone only.'], '@signSheet'],
      ['star', 'Reviews', 'Say what you like, or what should change.', ['Home → <b>More tools</b> → <b>Reviews</b>.', 'Choose the stars, write, and send. Your name is not shown, only the school\'s.', 'Each teacher gives one. Replies show under it.'], '@review'],
      ['star', 'Ultimate Timetabling Solution', 'About FET Timetable, which makes school timetables.', ['⋮ → <b>Ultimate Timetabling Solution</b>.', 'Tap a part to open it: <b>Features</b>, <b>Schools benefiting</b> or <b>Sample timetables</b>. Tap it again to fold it.'], 'fet'],
      ['wa', 'Contact and about', 'Talk to the maker of the app.', ['⋮ → <b>Contact and about</b>: WhatsApp, call or SMS.', 'For a wrong lesson, or a number that will not sign in, ask your school\'s timetabler.'], '@contact'],
      ['cal', 'Days left', 'How long the school\'s PREPFIX is paid for.', ['It shows at the top of ⋮. The school office renews it.']],
    ]],
  ]; };
  // CYRUS EDITS THE GUIDE (owner mode): only what he changed is kept, in the website's words file (gd0, gd1 …), and every school's app puts it
  // over the topics above. A topic is known by its first name here (gdId): rename a topic above only if his changes to it may go.
  const gdId = n => n.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24), gdPlain = x => x.replace(/<\/?b>/g, '*');
  const gdOnly = W => Object.fromEntries(Object.entries(W || {}).filter(([k]) => /^gd\d+$/.test(k)));
  function gdRead(W) {                                      // the file's text -> { topic: { g, name, what, steps, hide } }
    const M = {}; let x = null, t = ''; for (let i = 0; typeof (W || {})['gd' + i] === 'string'; i++) t += W['gd' + i] + '\n';
    t.split('\n').forEach(l => { const v = l.slice(2).trim(); if (l[0] === '@') { const a = l.slice(1).split(':'); x = M[a[0]] = { g: +a[1] || 0, hide: a[2] === 'h', name: '', what: '', steps: [] }; } else if (x && l[0] === 'n') x.name = v; else if (x && l[0] === 'w') x.what = v; else if (x && l[0] === 's' && v) x.steps.push(v); });
    return M;
  }
  function gdWrite(M) {
    const L = Object.entries(M).flatMap(([id, x]) => [`@${id}:${x.g}${x.hide ? ':h' : ''}`, 'n ' + x.name, 'w ' + x.what, ...x.steps.map(y => 's ' + y)]), P = ['']; L.forEach(l => { if (P[P.length - 1].length + l.length > 3800) P.push(''); P[P.length - 1] += (P[P.length - 1] ? '\n' : '') + l; });
    return P[0] ? Object.fromEntries(P.map((t, i) => ['gd' + i, t])) : {};
  }
  const gdLive = () => { try { return gdRead(JSON.parse(localStorage.getItem('pf:words') || '{}')); } catch { return {}; } };
  const gdDraft = () => { if (!isOwner()) return {}; try { return JSON.parse(localStorage.getItem('pf:gdraft') || '{}') || {}; } catch { return {}; } };      // not sent yet: { topic: its words, or null = the first words again }
  const gdPut = D => { try { Object.keys(D).length ? localStorage.setItem('pf:gdraft', JSON.stringify(D)) : localStorage.removeItem('pf:gdraft'); } catch { toast('This phone has no space to keep the change', 4000); } };
  const gdOver = (M, D) => { const O = { ...M }; Object.entries(D).forEach(([k, v]) => { if (v) O[k] = v; else delete O[k]; }); return O; };
  function gdTopics() {                                     // the groups as they show now
    const M = gdOver(gdLive(), gdDraft()), X = GUIDE().map(([t, L], g) => [t, L.map(([k, name, what, steps, to]) => { const id = gdId(name), m = M[id], first = { g, name, what, steps: steps.map(gdPlain), hide: false }; delete M[id]; return { ...first, ...(m || {}), g, id, k, to, first }; })]);
    Object.entries(M).forEach(([id, m]) => { if (id[0] === '+' && m.name) (X[m.g] || X[X.length - 1])[1].push({ ...m, id, k: 'star', to: '' }); });
    return X;
  }
  const gdFind = id => gdTopics().flatMap(x => x[1]).find(x => x.id === id);
  function gdSet(id, rec) {                                 // one change, kept on this phone until it is sent
    const D = gdDraft(), live = gdLive()[id], same = (a, b) => a && b && ['name', 'what', 'hide'].every(k => (a[k] || '') === (b[k] || '')) && a.steps.join('\n') === b.steps.join('\n');
    const f = (gdFind(id) || {}).first; if (rec && f && same(rec, f)) rec = null;
    if (rec ? same(rec, live) : !live) delete D[id]; else D[id] = rec && { g: rec.g, name: rec.name, what: rec.what, steps: rec.steps, hide: !!rec.hide };
    gdPut(D); render();
  }
  function gdEditSheet(id, g) {
    const x = id ? gdFind(id) : { g: +g, name: '', what: '', steps: [] }; if (!x) return;
    openSheet(`<div class="grab"></div><h3>✏ ${id ? 'Edit this topic' : 'Add a topic'}</h3>
      <label class="owl"><span>Name</span><textarea class="ota" id="gdN" rows="1" maxlength="80">${esc(x.name)}</textarea></label>
      <label class="owl"><span>What it is (one short line)</span><textarea class="ota" id="gdW" rows="2" maxlength="200">${esc(x.what)}</textarea></label>
      <label class="owl"><span>Steps (one per line)</span><textarea class="ota" id="gdS" rows="${Math.max(5, Math.min(12, x.steps.reduce((a, y) => a + Math.ceil(y.length / 36), 1)))}">${esc(x.steps.join('\n'))}</textarea></label>
      <p class="muted small">A word between *stars* is bold.</p>
      <button class="btn wide" data-act="gdKeep" data-id="${esc(id || '')}" data-g="${x.g}">Keep this change</button>
      ${!id ? '' : x.first ? `<button class="btn ghost wide" data-act="gdFirst" data-id="${esc(id)}">↩ Put back the first words</button>` : `<button class="btn ghost wide" data-act="gdFirst" data-id="${esc(id)}">🗑 Delete this topic</button>`}
      <button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  function gdKeep(id, g) {
    const c = x => x.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim(), name = c($('#gdN').value), what = c($('#gdW').value), steps = $('#gdS').value.split('\n').map(c).filter(Boolean);
    if (!name || !steps.length) return toast(name ? 'Write at least one step' : 'Write the name first', 3000);
    const old = id && gdFind(id); id = id || '+' + Math.random().toString(36).slice(2, 9); (state.gdOpen = state.gdOpen || {})['g' + id] = true;
    closeSheet(); gdSet(id, { g: +g, name, what, steps, hide: !!(old && old.hide) }); toast('✓ Kept on this phone. Press Send to all apps when you finish.', 3500);
  }
  function gdSendSheet() {
    const D = gdDraft(), n = Object.keys(D).length; if (!n) return toast('There is no change to send', 2500);
    const nm = id => D[id] ? D[id].name + (D[id].hide ? ' (hidden)' : '') : ((gdFind(id) || {}).name || gdLive()[id]?.name || 'A topic') + (id[0] === '+' ? ' (deleted)' : ' (first words again)');
    openSheet(`<div class="grab"></div><h3>Send to all apps</h3><p class="hint-box"><b>${n} change${n === 1 ? '' : 's'}</b>: ${Object.keys(D).map(id => esc(nm(id))).join(' · ')}</p>
      <p class="muted small">Every teacher in every school sees the new words after a few minutes, when their phone has internet.</p>${PWF}
      <button class="btn wide" data-act="gdSend">Send to all apps</button><button class="btn ghost wide" data-act="closeSheet">Cancel</button>`);
  }
  async function gdSend(b) {
    if (!(await ownerPwCheck())) return; const t = b.textContent, D = gdDraft(); b.disabled = true; b.textContent = 'Sending…';
    const r = await wordsSave(all => { const rest = Object.fromEntries(Object.entries(all).filter(([k]) => !/^gd\d+$/.test(k))), G = gdWrite(gdOver(gdRead(all), D)); if (Object.keys(G).length > 16) throw new Error('long'); return { ...rest, ...G }; });
    if (!r || !r.ok) { toast('Not sent: ' + wordsWhy(r) + '. Your changes are still here.', 5500); b.disabled = false; b.textContent = t; return; }
    gdPut({}); state.gdEdit = false; closeSheet(); render(); toast('✓ Sent. All apps show it in a few minutes.', 5000);
  }
  async function gdFresh() {                                // the newest words, quietly; kept on the phone for when there is no internet
    if (!navigator.onLine || CFG.preview) return; const was = localStorage.getItem('pf:words') || '{}'; await siteWords(4500);
    if ((localStorage.getItem('pf:words') || '{}') !== was && route().name === 'guide' && !GP && !$('.sheet-bg') && document.activeElement !== $('#gdq')) { const y = scrollY; render(); scrollTo(0, y); }
  }
  function renderGuide() {
    const X = gdTopics(), own = isOwner(), ed = own && state.gdEdit, nD = own ? Object.keys(gdDraft()).length : 0, OPEN = state.gdOpen = state.gdOpen || {}, ic = k => k === 'lock' ? MI.lock : k === 'text' || k === 'speak' ? MI.text : k === 'cal' ? icon('clock') : k === 'tick' ? icon('star') : k === 'rail' ? icon('grid') : k === 'refresh' ? icon('rotate') : icon(k);
    const able = t => t === '@getapp' ? !isStandalone() : t === '@signSheet' ? !!lockKey() && !CFG.preview : t === '@lesSheet' ? !!meTeacher() : t === '@toneSheet' ? remOn() : true;      // "Show me" only where there is something to show
    app.innerHTML = `${topBar('How to use the app', 'Every feature, in short steps')}<main class="page guide">
      ${own ? `<div class="hint-box gdown">${nD ? `<b>${nD} change${nD === 1 ? '' : 's'} not sent yet.</b> Only this phone shows ${nD === 1 ? 'it' : 'them'}.` : ed ? 'Open a topic and press <b>Edit</b>.' : 'Only you see this box.'}<div class="btnrow">${nD ? '<button class="btn small" data-act="gdSendSheet">Send to all apps</button>' : ''}<button class="btn small ghost" data-act="gdEdit">${ed ? '✓ Finish editing' : '✏ Edit the guide'}</button>${nD ? '<button class="btn small ghost" data-act="gdUndo">Undo all</button>' : ''}</div></div>` : ''}
      <div id="gphead"></div>
      <div class="searchbox">${icon('search')}<input id="gdq" type="search" autocomplete="off" placeholder="What do you want to do?" aria-label="Search the guide" value="${esc(state.query.guide || '')}"></div>
      <p class="muted small" id="gdn">Tap a line to open it. <b>Show me</b> takes you there; Back brings you here again.</p>
      ${X.map(([t, L], g) => `<section class="gds"><h3 class="sect">${esc(t)}${ed || !('speechSynthesis' in window) ? '' : `<button class="gpsec" data-act="gpPart" data-g="${g}" aria-label="Listen to ${esc(t)}">▶ Listen</button>`}</h3>${L.filter(x => ed || !x.hide).map(x => { const id = 'g' + x.id, to = x.to; return `<details class="gd${x.hide ? ' hid' : ''}" data-gd="${esc(id)}"${OPEN[id] ? ' open' : ''}><summary><span class="gdi">${ic(x.k)}</span><span class="nm"><b>${esc(x.name)}${x.hide ? ' (hidden)' : ''}</b><small>${esc(x.what)}</small></span><i class="gdc" aria-hidden="true"></i></summary>
        <ol>${x.steps.map(y => `<li>${wBold(y)}</li>`).join('')}</ol>${ed ? `<div class="btnrow gded"><button class="btn small" data-act="gdOne" data-id="${esc(x.id)}">✏ Edit</button><button class="btn small ghost" data-act="gdHide" data-id="${esc(x.id)}">${x.hide ? 'Show it to teachers' : 'Hide from teachers'}</button></div>` : `<div class="btnrow gded">${'speechSynthesis' in window ? `<button class="btn small ghost" data-act="gpOne" data-id="${esc(x.id)}">🔊 Read this</button>` : ''}${to && able(to) ? `<button class="btn small" ${to[0] === '@' ? `data-act="${to.slice(1)}"` : `data-go="${esc(to)}"`}>Show me ›</button>` : ''}</div>`}</details>`; }).join('')}${ed ? `<button class="btn ghost wide" data-act="gdAdd" data-g="${g}">＋ Add a topic here</button>` : ''}</section>`).join('')}
      <p class="hint-box" id="gdno" hidden>Nothing found. Try one word, for example <b>print</b>, <b>PIN</b> or <b>free</b>.</p>
      <footer class="foot">${esc(BRAND_LINE)}</footer></main>`;
    const q = $('#gdq'), find = () => { const w = (state.query.guide = q.value).trim().toLowerCase().split(/\s+/).filter(Boolean); let any = false;
      $$('.gds').forEach(sec => { let on = false; sec.querySelectorAll('.gd').forEach(d => { const hit = w.every(x => d.textContent.toLowerCase().includes(x)); d.hidden = !hit; on = on || hit; }); sec.hidden = !on; any = any || on; }); $('#gdno').hidden = any; };
    q.addEventListener('input', find); if (q.value) find();
    $$('.gd').forEach(d => d.addEventListener('toggle', () => { OPEN[d.dataset.gd] = d.open; }));
    if (GP) gpStop(); gpHead();
    if (!state.gdAt || Date.now() - state.gdAt > 60000) { state.gdAt = Date.now(); gdFresh(); }
  }
  // ---- LISTEN TO THE GUIDE (READ on the guide page): a voice walks the teacher through it. The topic opens by itself, the line being read lights up,
  // and a small player pauses, goes back or on, and changes the speed. It remembers where the teacher stopped. The words come from the guide itself, so what Cyrus edits is read too.
  let GP = null;                                            // { q: topics, i: topic, b: line, on, one, tok }
  const GP_PART = ['Let us start with the basics.', 'Now, seeing the timetables.', 'This part saves you time: finding people, and free time.', 'When a colleague is away: cover, and swapping lessons.', 'Never miss a lesson: the calendar and alerts.', 'Keep it and share it: saving, printing and sharing.', 'Almost done! Settings and help.'];
  const GP_SPEED = [['Slow', 0.8], ['Normal', 0.95], ['Fast', 1.15]];
  const gpEl = x => document.querySelector(`.gd[data-gd="${CSS.escape('g' + x.id)}"]`);
  const gpWords = t => { t = t.replace(/⋮\s*→/g, 'tap the three dots, then').replace(/\p{Extended_Pictographic}/gu, '').replace(/ON SCREEN/g, 'on screen').replace(/^\s*Home\s*→/, 'From Home, open').replace(/⋮/g, 'the three dots').replace(/\s*→\s*/g, ', then ').replace(/☰/g, 'The list button').replace(/⏱/g, 'The clock').replace(/✕/g, 'A cross').replace(/☆/g, '')
    .replace(/\*?−\*? and \*?\+\*?/g, 'Minus and plus').replace(/&/g, ' and ').replace(/…/g, ' and so on').replace(/[*“”]/g, '').trim().replace(/([?.!]) tap /g, '$1 Tap ');
    if (/^(?!From|Tap|Press|Choose|Open|Find|Type|Put|Tick)[A-Z][^,.:?]*, then /.test(t)) t = 'Go to ' + t; return t && t[0].toUpperCase() + t.slice(1); };
  function gpBits(x, first) {                               // one topic as short lines to say, each with the part of the page to light up
    const act = /^(Tap|Press|Open|Choose|Type|Put|Find|Tick|Agreed)\b/, n = x.steps.filter(y => act.test(y.replace(/^\*/, ''))).length; let k = 0;
    const L = []; if (first && GP_PART[x.g]) L.push({ t: GP_PART[x.g], li: -2, hi: 1 });
    L.push({ t: `${['', '', 'Now, ', ''][x.n % 4]}${gpWords(x.name)}. ${gpWords(x.what)}`, li: -1, hi: 1 });
    x.steps.forEach((y, i) => { let t = gpWords(y); if (/^(From Home|Go to)/.test(t)) k = Math.max(k, 1); if (n > 1 && act.test(t) && !/^Agreed/.test(t)) { t = ['First, ', 'Then, ', 'Next, ', 'After that, '][Math.min(k, 3)] + t[0].toLowerCase() + t.slice(1); k++; } L.push({ t, li: i }); });
    return L;
  }
  const gpList = () => gdTopics().flatMap((x, g) => x[1].filter(y => !y.hide).map(y => ({ ...y, g }))).filter(x => { const d = gpEl(x); return d && !d.hidden; }).map((x, n) => ({ ...x, n }));
  const gpMins = L => Math.max(1, Math.round(L.reduce((a, x) => a + (x.name + ' ' + x.what + ' ' + x.steps.join(' ')).split(/\s+/).length + 4 * x.steps.length, 0) / 150));
  function gpStart(id, one, part) {
    if (!('speechSynthesis' in window)) return toast('This phone has no reading voice.', 3500);
    const q = gpList(); if (!q.length) return; const at = Math.max(0, q.findIndex(x => part != null ? x.g === +part : x.id === id)), fresh = !one && part == null && at === 0;
    gpHush(); GP = { q: one ? [q[at]] : q, i: one ? 0 : at, b: 0, on: true, one: !!one, tok: 0 };
    if (!one) state.gdOpen = {}; gpBar(); syncTap(); gpLock();
    const me = meTeacher(), h = new Date().getHours();
    if (fresh) gpSay({ t: `Good ${h < 12 ? 'morning' : h < 16 ? 'afternoon' : 'evening'}${me ? ', ' + teacherLabel(me).replace(/\.$/, '') : ''}. Welcome to PREPFIX. Sit back, and let me show you around. Tap any topic to jump to it.`, hi: 1 }, () => gpGo()); else gpGo();
  }
  function gpGo() {                                         // say the line we are at, then the one after it
    const P = GP; if (!P) return; const x = P.q[P.i]; if (!x) return gpEnd();
    const L = gpBits(x, !P.one && (!P.i || P.q[P.i - 1].g !== x.g)), y = L[P.b]; if (!y) { P.i++; P.b = 0; return gpGo(); }
    gpShow(x, y); gpBar(); if (!P.one) { try { localStorage.setItem('ireri:gpAt', x.id); } catch { } }
    if (P.on) gpSay(y, () => { P.b++; gpGo(); });
  }
  function gpShow(x, y) {
    $$('.gpon').forEach(d => d.classList.remove('gpon')); $$('.gpli').forEach(d => d.classList.remove('gpli')); const d = gpEl(x); if (!d) return;
    const now = !d.open; if (!GP.one) $$('.gd[open]').forEach(o => { if (o !== d) o.open = false; }); d.open = true; d.classList.add('gpon');
    const li = y.li >= 0 ? d.querySelectorAll('ol li')[y.li] : d.querySelector('summary'); if (li) li.classList.add('gpli');
    if (now || y.li < 0 || li && (li.getBoundingClientRect().bottom > innerHeight - 190 || li.getBoundingClientRect().top < 90)) scrollTo({ top: Math.max(0, scrollY + (y.li > 1 ? li : d).getBoundingClientRect().top - 96), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function gpHush() { if (GP) GP.tok++; clearInterval(gpHush.t); clearTimeout(gpHush.w); sayStop(); }
  function gpSay(y, next) {
    const P = GP, tok = ++P.tok, t = spoken(y.t); clearInterval(gpHush.t); clearTimeout(gpHush.w); let began = 0, done = false; const t0 = Date.now();
    const go = () => { if (done || GP !== P || P.tok !== tok) return; done = true; clearInterval(gpHush.t); gpHush.w = setTimeout(() => { if (GP === P && P.tok === tok && P.on) next(); }, y.hi ? 420 : 300); };      // a short breath between lines
    const no = () => { if (GP !== P || P.tok !== tok) return; gpStop(); toast('The reading voice did not start. Raise the volume, or choose another voice in ⋮ → Bigger text and sound.', 5500); };
    const sp = GP_SPEED[+A11Y.get('gpSpeed', '1')] || GP_SPEED[1];
    if (natOn() && !y.loc) { const here = () => GP === P && P.tok === tok;
      (async () => { let k = 0; const L = sayBits(t); try { for (; k < L.length; k++) { const q = natGet(L[k]); if (L[k + 1]) natGet(L[k + 1]).catch(() => { }); const b = await natWait(q, 5000); if (!here()) return; await natPlay(b, sp[1] / 0.95); if (!here()) return; } go(); }
        catch (e) { if (!here()) return; NAT.bad = Date.now() + (e.hard ? 6e5 : 3e4); gpSay({ ...y, t: L.slice(k).join(' '), loc: 1 }, next); } })(); return; }
    const u = sayVoice(new SpeechSynthesisUtterance(t));
    u.rate = sp[1] * (y.hi ? 0.97 : 1.02); u.pitch = y.hi ? 1.12 : 1; u.onstart = () => { began = Date.now(); }; u.onend = go; u.onerror = e => { if (!/interrupted|canceled/.test(e.error)) no(); };
    P.u = u; try { const w = speechSynthesis.speaking || speechSynthesis.pending; if (w) { speechSynthesis.cancel(); setTimeout(() => { if (GP === P && P.tok === tok) speechSynthesis.speak(u); }, 90); } else speechSynthesis.speak(u); } catch { return no(); }
    gpHush.t = setInterval(() => {                          // some phones never say that a line has ended, or fall asleep in the middle of one
      if (GP !== P || P.tok !== tok) return; const talking = speechSynthesis.speaking || speechSynthesis.pending, late = Date.now() - t0;
      if (began && !talking && Date.now() - began > 900) go(); else if (!began && late > 6000) { if (talking && late < 12000) return; no(); } else if (late > 9000 + t.length * 150) go();
    }, 500);
  }
  function gpPause() { if (!GP) return; GP.on = !GP.on; if (GP.on) { gpLock(); gpGo(); } else gpHush(); gpBar(); }
  function gpJump(n) { if (!GP) return; if (GP.one) { const id = GP.q[0].id, q = gpList(); GP.q = q; GP.one = false; GP.i = Math.max(0, q.findIndex(x => x.id === id)); }       // from one topic into the whole guide
    gpHush(); GP.i = n === -1 && GP.b > 1 ? GP.i : Math.max(0, GP.i + n); GP.b = 0; if (GP.i >= GP.q.length) return gpEnd(); GP.on = true; gpGo(); }
  function gpStop() { if (!GP) return; gpHush(); GP = null; const b = $('#gplay'); if (b) b.remove(); document.body.classList.remove('gping'); $$('.gpon').forEach(d => d.classList.remove('gpon')); $$('.gpli').forEach(d => d.classList.remove('gpli')); syncTap(); gpLock(true); gpHead(); }
  function gpEnd() {
    if (GP.one) return gpStop(); try { localStorage.removeItem('ireri:gpAt'); } catch { }
    GP.over = true; gpBar(); gpSay({ t: 'And that is the whole app! Well done. You can come back to any topic, any time.', hi: 1 }, () => gpStop());
  }
  let gpWake = null; async function gpLock(off) { try { if (off) { if (gpWake) await gpWake.release(); gpWake = null; } else if (!gpWake && navigator.wakeLock) { gpWake = await navigator.wakeLock.request('screen'); gpWake.addEventListener('release', () => { gpWake = null; }); if (!GP) gpLock(true); } } catch { } }
  function gpBar() {
    let b = $('#gplay'); const x = GP.q[GP.i], S = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    if (!b) { b = document.createElement('div'); b.id = 'gplay'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Reading the guide'); document.body.appendChild(b); document.body.classList.add('gping'); }
    const bb = $('#brandbar'); b.style.bottom = (bb ? Math.max(0, innerHeight - bb.getBoundingClientRect().top) : 0) + 8 + 'px'; b.classList.toggle('still', !GP.on);
    b.innerHTML = `<i class="gpp"><em style="width:${Math.round((GP.over ? 1 : (GP.i + GP.b / 5) / GP.q.length) * 100)}%"></em></i><div class="gpt"><span class="gpw" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>${esc(GP.over ? 'Well done!' : x.name)}</b><small>${GP.one ? 'This topic' : `${Math.min(GP.i + 1, GP.q.length)} of ${GP.q.length}`}</small><button data-act="gpStop" aria-label="Stop reading">${S('M18.300 5.710 12 12l6.300 6.290-1.410 1.420L10.590 13.410 4.300 19.710 2.880 18.290 9.170 12 2.880 5.710 4.300 4.290l6.290 6.300 6.300-6.300z')}</button></div>
      <div class="gpb"><button data-act="gpPrev" aria-label="Topic before">${S('M7 6h2v12H7zm3.500 6 8.500 6V6z')}</button><button class="gpm" data-act="gpPause" aria-label="${GP.on ? 'Pause' : 'Go on'}">${S(GP.on ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M8 5v14l11-7z')}<span>${GP.on ? 'Pause' : 'Go on'}</span></button><button data-act="gpNext" aria-label="Next topic">${S('M5 6v12l8.500-6zm10 0h2v12h-2z')}</button><button class="gps" data-act="gpSpeed" aria-label="Speed of the voice">${(GP_SPEED[+A11Y.get('gpSpeed', '1')] || GP_SPEED[1])[0]}</button></div>`;
  }
  function gpHead() {                                       // the Listen box at the top of the guide
    const h = $('#gphead'); if (!h) return; if (!('speechSynthesis' in window) || state.gdEdit && isOwner()) { h.innerHTML = ''; return; }
    const L = gpList(), at = A11Y.get('gpAt', ''), x = L.find((y, i) => i && y.id === at); if (!L.length) { h.innerHTML = ''; return; }
    h.innerHTML = `<button class="gplisten" data-act="gpPlay" data-id="${x ? esc(x.id) : ''}"><span class="gpw" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span><b>${x ? 'Go on listening' : 'Listen to the guide'}</b><small>${x ? 'From: ' + esc(x.name) : `I read, you watch · about ${gpMins(L)} minutes in all`}</small></span></button>${x ? '<button class="btn small ghost" data-act="gpPlay" data-id="">Start again from the beginning</button>' : ''}`;
  }
  document.addEventListener('click', e => {                 // tapping a topic: jumps there while the guide is being read, or reads it when Tap to read is on
    const d = e.target.closest('.guide .gd summary'); if (!d || state.gdEdit || !(GP && !GP.one || ttsOn() || GP)) return; const box = d.parentNode, id = box.dataset.gd.slice(1);
    e.preventDefault(); if (box.open && !(GP && GP.q[GP.i] && GP.q[GP.i].id !== id)) { box.open = false; if (GP) gpStop(); else sayStop(); return; }
    tick(); if (GP && !GP.one) { const n = GP.q.findIndex(x => x.id === id); if (n >= 0) { gpJumpTo(n); return; } } gpStart(id, true); }, true);
  function gpJumpTo(n) { gpHush(); GP.i = n; GP.b = 0; GP.on = true; gpGo(); }
  addEventListener('hashchange', () => { if (GP && route().name !== 'guide') gpStop(); });
  document.addEventListener('visibilitychange', () => { if (GP && GP.on && document.visibilityState === 'hidden') gpPause(); });
  function openMenu() {
    const si = CFG.preview ? null : subInfo();
    openSheet(`<div class="grab"></div>
      ${si ? `<div class="subrow ${si.left < 0 ? 'bad' : si.left <= 30 || onTrial() ? 'warn' : ''}"><b>${onTrial() ? '🧪 Free TRIAL · ' : ''}${si.left < 0 ? (onTrial() ? 'trial ended' : 'Subscription ended') : si.left === 0 ? (onTrial() ? 'last day' : 'Subscription ends today') : `${si.left} day${si.left === 1 ? '' : 's'} left`}</b><small>${esc(state.data?.school?.name || 'This school')} · PREPFIX paid until ${esc(si.nice)}</small></div>` : ''}
      <button class="mrow" data-go="guide">${mi('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15.8h-2.2v-2.2H13v2.2Zm1.9-7.4-.9.9c-.7.7-1 1.3-1 2.5h-2.2v-.5c0-1.100.4-2.100 1.100-2.800l1.200-1.200c.4-.4.6-.9.6-1.400a1.900 1.900 0 0 0-3.800 0H7.700a4.100 4.100 0 1 1 8.200 0c0 .9-.4 1.700-1 2.500Z')}<span>How to use the app<small>Every feature explained in short steps</small></span></button>
      <button class="mrow" data-act="share">${icon('share')}<span>Share with colleagues<small>QR code, WhatsApp or copy link</small></span></button>
      ${!isStandalone() ? `<button class="mrow" data-act="getapp">${icon('install')}<span>Get the app<small>Android · iPhone · Computer</small></span></button>` : ''}
      ${pushPossible() || meTeacher() ? `<button class="mrow" data-act="alertSheet">${icon('bell')}<span>Alerts and reminders<small>${[pushPossible() ? 'New timetables ' + (newsReady() ? 'ON' : 'OFF') : '', meTeacher() ? 'My lessons ' + (lesOn() ? 'reminder ON' : 'reminder OFF') : ''].filter(Boolean).join(' · ')}</small></span></button>` : ''}
      <button class="mrow" data-act="allSheet">${icon('print')}<span>Print or save all timetables<small>PDF or printer · colour or black &amp; white</small></span></button>
      <button class="mrow" data-act="downloads">${icon('install')}<span>My downloads<small>The pictures and PDFs you saved: open or send again</small></span></button>
      <button class="mrow" data-act="easy">${MI.text}<span>Bigger text and sound<small>Text size · dark mode · read aloud</small></span></button>
      ${lockKey() && !CFG.preview ? `<button class="mrow" data-act="signSheet">${MI.lock}<span>My sign-in<small>New PIN · my email · sign out</small></span></button>` : ''}
      <button class="mrow" data-go="fet">${MI.star}<span>Ultimate Timetabling Solution<small>FET Timetable: what it does, schools using it, sample timetables</small></span></button>
      <button class="mrow" data-act="contact">${icon('wa')}<span>Contact and about<small>Cyrus Ireri · ${esc(LOCKED_CONTACT)}</small></span></button>
      ${isOwner() ? `<button class="mrow" data-go="schools">${icon('grid')}<span>Owner mode: my schools<small>Open and manage every school</small></span></button><button class="txt-btn center" data-act="ownerOff">Turn off owner mode</button>` : ''}
      <p class="muted small center-t" data-act="verTap" style="padding:6px 0 2px">Version V1 · build ${esc(CFG.build || '-')}</p>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function loadQR() { if (self.qrcode) return Promise.resolve(); return new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/qrcode.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  async function qrSvg(text) { try { await loadQR(); const qr = self.qrcode(0, 'M'); qr.addData(text); qr.make(); return qr.createSvgTag(6, 24); /* a full 4-module white border: every phone camera finds it */ } catch { return ''; } }
  async function openShare() {
    if (!knownSchools().length) await Promise.race([fetchSchools().catch(() => 0), new Promise(r => setTimeout(r, 2500))]);   // (two schools of one name: the full code)
    const link = linkFor(), name = state.data?.school?.name || 'our school'; try { shareAddress(); } catch { }
    const msg = DEMO ? `*See the PREPFIX timetable app*\nOpen a demo school on your phone. Nothing to register, nothing to pay.\n${link}\n\nFor your school: call or WhatsApp ${LOCKED_CONTACT}` : `*${name}* timetables\n${link}\n\nOpen it on your phone. It updates by itself.\nPREPFIX Timetable Toolkit`;
    openSheet(`<div class="grab"></div><h3>Share with colleagues</h3><div class="qr" id="qrBox"><span class="muted">Loading QR code…</span></div>
      <p class="linktext"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></p>
      <div class="sharebtns"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp</a>
      <button class="btn ghost" data-act="copy">Copy link</button>${navigator.share ? '<button class="btn ghost" data-act="nativeShare">More…</button>' : ''}</div>
      <a class="txt-btn center" href="${esc(location.pathname)}?poster=1" target="_blank" rel="noopener">${icon('print')} Printable poster for the staffroom</a>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
    const svg = await qrSvg(link); const box = $('#qrBox'); if (box) box.innerHTML = svg || '<span class="muted">QR code could not be drawn.</span>';
  }
  // Contact Cyrus Ireri: WhatsApp chat, call or SMS
  const INTL = '254' + LOCKED_CONTACT.replace(/^0/, '');
  function openContact() {
    const school = state.data?.school?.name || '';
    const msg = `Hello Cyrus, I am a teacher${school ? ' at ' + school : ''}. I am using the timetable app and `;
    openSheet(`<div class="grab"></div><h3>Contact Cyrus Ireri</h3><p class="muted center-t">${esc(LOCKED_BRAND)} ${esc(LOCKED_CONTACT)}</p>
      <div class="contact-opts">
        <a class="copt cwa" href="https://wa.me/${INTL}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${icon('wa')}<span><b>Chat on WhatsApp</b><small>Opens WhatsApp with a message ready</small></span></a>
        <a class="copt ccall" href="tel:+${INTL}"><svg class="ic" viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z"/></svg><span><b>Call</b><small>${esc(LOCKED_CONTACT)}</small></span></a>
        <a class="copt csms" href="sms:+${INTL}"><svg class="ic" viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2Zm3 6v2h2v-2H7Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Z"/></svg><span><b>Send SMS</b><small>Text message</small></span></a>
      </div>
      <button class="btn ghost wide" data-act="about">About this app</button>
      ${backBtn}`);
  }
  // Get the app: teachers choose their device
  function openGetApp(focus) {
    const me = focus || platformName();
    const inst = state.installEvt ? `<button class="btn wide" data-act="install">${icon('install')} Install now</button>` : '';
    const card = (key, title, sub, steps) => `<details class="gcard ${key}"${key === me ? ' open' : ''}><summary><span class="gicon gi-${key}"></span><span><b>${title}</b><small>${sub}</small></span>${key === me ? '<i class="me-tag">This device</i>' : ''}</summary>
      <ol class="steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol>${key === me ? inst : ''}</details>`;
    openSheet(`<div class="grab"></div><h3>Get the app</h3><p class="muted center-t">Free · the same timetables on every device · updates itself · works offline</p>
      ${card('android', 'Android phone or tablet', 'Chrome', ['Open this page in <b>Chrome</b>.', 'Tap <b>Install</b> (or menu <b>⋮</b> → <b>Install app</b> / <b>Add to Home screen</b>).', 'The app appears on your home screen and in your apps list.'])}
      ${card('ios', 'iPhone or iPad', 'Safari', ['Open this page in <b>Safari</b>.', 'Tap <b>Share ⬆</b> at the bottom of the screen.', 'Choose <b>Add to Home Screen</b>, then <b>Add</b>.'])}
      ${card('desktop', 'Computer (Windows, Mac, Linux)', 'Chrome or Microsoft Edge', ['Open this page in <b>Chrome</b> or <b>Edge</b>.', 'Click the <b>Install</b> icon at the right end of the address bar (or menu → <b>Install Timetables</b>).', 'It opens in its own window and gets a desktop / Start-menu icon.'])}
      <p class="muted center-t small">Share the link or QR code (menu → Share) so colleagues can get it too.</p>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  function openAbout() {
    openSheet(`<div class="grab"></div><img class="about-logo" src="/brand/prepfix-logo-600.png" alt="PREPFIX Timetable Toolkit — Prepare. Perfect. Present."><h3>PREPFIX Timetable Toolkit</h3><p>${esc(state.data?.school?.name || '')} timetables. This app shows the latest version published by the school and updates itself when you open it, and keeps a copy for offline use.</p>
      <p class="muted">${esc(state.data?.school?.institution || '')}<br>${esc(LOCKED_BRAND)}<br>${esc(LOCKED_CONTACT)}<br>Version V1 · build ${esc(CFG.build || '-')}</p>
      <button class="btn ghost wide" data-act="closeSheet">Close</button>`);
  }
  async function renderPoster() {
    const link = linkFor(), name = state.data?.school?.name || '';
    document.body.classList.add('poster-mode');
    app.innerHTML = `<div class="poster"><img class="plogo" src="/brand/prepfix-logo-600.png" alt="PREPFIX Timetable Toolkit — Prepare. Perfect. Present."><div class="ptop"><div class="logo big"></div><div><h1>${esc(name || 'School')} Timetables</h1><p>On your phone · Always up to date · Works offline</p></div></div>
      <div class="pmain"><div class="pqr" id="pqr"></div><ol>
        <li><b>Scan</b> this QR code with your phone camera.</li>
        <li><b>Sign in</b> with the phone number the school registered and make your own 4-number PIN. The first time, type the <b>sign-in code on your slip</b>.</li>
        <li><b>Install the app</b> — it is offered straight after signing in (Android: <b>Install</b> · iPhone: Share ⬆ → <b>Add to Home Screen</b> · computer: <b>Install</b> in the address bar).</li>
        <li>Tap <b>Teachers</b>, open your name and tap the <b>☆</b> next to the days. <b>My timetable</b> then appears on Home.</li></ol></div>
      <p class="plink">${esc(link)}</p><p class="pfoot">${esc(BRAND_LINE)}</p>
      <button class="btn noprint" id="pprint">Print poster</button></div>`;
    $('#pprint').addEventListener('click', () => window.print());
    $('#pqr').innerHTML = await qrSvg(link);
  }

  // ------------------------------------------------------------------ events
  // Swipe order follows the menu: Teachers -> Classes -> Master -> Labs & Fields. At the end of one section the next swipe
  // goes on to the first of the next section (and back again the other way).
  function sectionKinds() { return ['teachers', 'classes', 'master', 'rooms'].filter(k => (B[k] || []).length); }
  function stepSection(kind, dir) {
    const secs = sectionKinds(), k = secs.indexOf(kind), n = secs[k + dir];
    if (k < 0 || !n) { toast(dir > 0 ? 'This is the last one' : 'This is the first one', 1400); return; }
    toast(n === 'master' ? 'Master timetable' : (KIND[n]?.title || n), 1400);
    if (n === 'master') { location.replace('#master'); return; }
    const list = B[n]; location.replace('#view/' + encodeURIComponent((dir > 0 ? list[0] : list[list.length - 1]).id));
  }
  function stepItem(dir) {
    const r = route();
    if (r.name === 'master') { stepSection('master', dir); return; }
    if (r.name !== 'view') return;
    const item = IDX.byId[r.id], sib = siblings(item), i = sib.findIndex(x => x.id === item.id) + dir;
    if (sib[i]) location.replace('#view/' + encodeURIComponent(sib[i].id)); else stepSection(item.kind, dir);
  }
  // A part opened again from Home (or the side menu) starts NEUTRAL: today, now, nothing searched or picked from last time.
  // (Back still returns to exactly where you were - e.g. from a teacher's timetable back to Find cover.)
  function freshStart() {
    Object.assign(state, { swWho: null, whereWho: null, whereSet: [], wherePick: false, swPick: false, swSlot: null, swday: null, slot: null, day: null, grade: 'all', query: {}, coverTeacher: null, coverSlot: null, coverPick: false, coverTime: null,
      cday: null, pmday: null, vday: null, vfocus: null, swap: null, swapSel: null, reSheet: null, myDay: false,
      meet: { ids: [], q: '', k: 1, part: 'all' }, an: { tab: 'teachers', sort: 'name', subj: 'all', q: '', sm: 'form', sub: 'all', gr: 'all' } });
    store.set('freeTab', 'now'); store.set('coverMode', 'teacher');
    // nothing from last time either: who was away, the swap looked at, the last teacher/class/room opened
    Object.assign(state, { cpPick: {}, cpLast: null, cpSheetSet: null, cvTab: null, fetOpen: null, bdPage: 0, bdStay: null, mdFocus: null, focusKey: null, wherePick: false });
    state.showDone = false;
    ['cpAbs', 'cpDays', 'cpFrom', 'cpUntil', 'swLast', 'last:teachers', 'last:classes', 'last:rooms', 'last:master'].forEach(k => store.del(k));
  }
  freshStart();                     // the app opened again: it starts clean (the timetable on the screen and settings stay)
  document.addEventListener('pointerdown', e => { const b = e.target.closest('.vnv.star.pulse'); if (b) { b.classList.remove('pulse'); store.set('starTouched', 1); } }, true);
  document.addEventListener('click', async e => {
    const tl = e.target.closest('.tile[data-tile]'); if (tl) store.set('lastTile', tl.dataset.tile);
    if (tl || e.target.closest('#rail .ri[data-go]')) freshStart();   // opened from Home or the menu: start clean, not where it was left
    const g = e.target.closest('[data-go]'); if (g) { closeSheet(true); closeRail(); if (g.dataset.go === location.hash.slice(1)) { state.reSheet = null; return; }
      if (g.dataset.vfocus) { const [fd, fj] = g.dataset.vfocus.split('|').map(Number); state.vfocus = { d: fd, j: fj }; } else state.vfocus = null;
      if (g.dataset.pickme) { setMe(g.dataset.pickme); state.myDay = true; }
      go(g.dataset.go); return; }
    const ttb = e.target.closest('[data-tt]'); if (ttb) { switchTT(ttb.dataset.tt); return; }
    const pgs = e.target.closest('[data-pgsave]'); if (pgs && state.pgT) { const x = state.pgT[+pgs.dataset.pgsave]; if (x) saveImage(x.t, state.pgBW); return; }
    const swb = e.target.closest('[data-swap]'); if (swb) { const [id, d, j] = swb.dataset.swap.split('|'); openSwapSheet(id, +d, +j); return; }
    const swc = e.target.closest('[data-swapcell]'); if (swc) { const [i, p] = swc.dataset.swapcell.split('|'); swapDetail(+i, +p); return; }
    const swbk = e.target.closest('[data-swback]'); if (swbk) { const S = state.swap; if (S) { state.swapSel = null; openSwapSheet(S.id, S.d, S.j); } else closeSheet(); return; }
    const shs = e.target.closest('[data-swshare]'); if (shs) { const [i, p] = shs.dataset.swshare.split('|'); shareSwap(+i, +p); return; }
    const pj = e.target.closest('[data-pgjump]'); if (pj) { const m = document.querySelector('.pages.h'), pk = document.getElementById('pgpick'); const far = pk && !pk.hidden; if (pk) pk.hidden = true; if (m) m.scrollTo({ left: +pj.dataset.pgjump * m.clientWidth, behavior: far ? 'auto' : 'smooth' }); return; }
    const slc = e.target.closest('[data-slcopy]'); if (slc) { const u = slc.dataset.slcopy; let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch { }
      if (!ok) { const ta = document.createElement('textarea'); ta.value = u; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch { } ta.remove(); }
      toast(ok ? 'Link copied' : u, ok ? 2000 : 6000); return; }
    const sls = e.target.closest('[data-slshare]'); if (sls) { const u = sls.dataset.slshare, nm = sls.dataset.slname || 'our school';
      const text = `${nm} timetables on your phone. Open this link, sign in with your phone number, and keep it:`;
      try { if (navigator.share) { await navigator.share({ title: nm, text, url: u }); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
      location.href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + u); return; }
    const wdb = e.target.closest('[data-wdel]'); if (wdb) { e.stopPropagation(); state.whereSet = (state.whereSet || []).filter(x => x !== wdb.dataset.wdel); render(); return; }
    const cvh = e.target.closest('[data-covtog],[data-covdel],[data-cvhome],[data-covall],[data-covopen],[data-mytt],[data-swkeep],[data-mydel],[data-assign]');
    if (cvh) { e.stopPropagation(); const q = cvh.dataset;
      if (q.covtog) { let on = false; covSet(x => x.id === q.covtog, x => { x.on = x.on === false; on = x.on; }); toast(on ? '✓ In use — shown in the timetable' : 'Not in use — the normal timetable', 2200); }
      else if (q.covdel) { covSet(x => x.id === q.covdel, x => { x.drop = 1; }); toast('Removed — the normal timetable stays'); }
      else if (q.covall) { const [code, v] = q.covall.split('|'); covSet(x => String(x.k) === code && covHere(x), x => { x.on = v === '1'; }); toast(v === '1' ? '✓ Cover / swap in use' : 'Back to the normal timetable', 2200); }
      else if (q.covopen) { const x = covAll().find(y => y.id === q.covopen); if (!x) return;
        if (x.tt && state.data.tt !== x.tt && !(await peekTT(x.tt))) return;
        const t = IDX.tByCode[x.k]; if (t) go('view/' + t.id); else toast('That teacher is not in this timetable'); return; }
      else if (q.mytt) { closeSheet(); if (!(await peekTT(q.mytt))) return;
        const code = meCode(), t = code != null ? IDX.tByCode[code] : null;
        if (t) go('view/' + t.id); else { toast(mySuggest().length ? 'Tap “this is me” at the top - or find your name and tap ☆' : `Find your name in ${state.data.ttName || 'this timetable'} and tap ☆`, 4500); go('list/teachers'); } return; }
      else if (q.swkeep) { swapKeep(q.swkeep); return; }
      else if (q.assign) { const [code, half] = q.assign.split('|'); assignCover(code, half); return; }
      else if (q.mydel) { store.del('me:' + q.mydel); store.del('men:' + q.mydel); toast('Removed'); }
      else { const t = IDX.byId[q.cvhome]; if (covAll().some(x => String(x.k) === String(t.code) && x.kind === 'cover' && covHere(x))) { covSet(x => String(x.k) === String(t.code) && x.kind === 'cover' && covHere(x), x => { x.drop = 1; }); toast('Removed'); } else { offPlan(); return; } }
      render(); return; }
    const cpx = e.target.closest('[data-cpday],[data-cpedit],[data-cpwd],[data-cples],[data-cpwj],[data-cptt]');
    if (cpx) { const q = cpx.dataset;
      if (q.cpday != null) { const ds = cpDaysG(), d = +q.cpday, n = ds.includes(d) ? ds.filter(x => x !== d) : ds.concat(d); store.set('cpDays', n.length ? n : ds); state.cpPick = {}; render(); return; }
      if (q.cptt) { cvSheet(q.cptt); return; }
      if (q.cpedit) { cpWhenSheet(q.cpedit); return; }
      const [id, v] = (q.cpwd || q.cples || q.cpwj).split('|'), A = cpAbsGet(), a = A.find(x => x.id === id); if (!a) return;
      if (q.cpwd != null) { const ds = cpTeachDays(a), d = +v, n = ds.includes(d) ? ds.filter(x => x !== d) : ds.concat(d); if (n.length) a.days = n.sort((x, y) => x - y); }
      else if (q.cples != null) a.les = v === 'pick' ? (Array.isArray(a.les) ? a.les : []) : v;
      else { const js = Array.isArray(a.les) ? a.les : [], j = +v; a.les = js.includes(j) ? js.filter(x => x !== j) : js.concat(j).sort((x, y) => x - y); }
      cpAbsSet(A); cpWhenSheet(id); return; }
    const cpb = e.target.closest('[data-cppick],[data-cpdel]');
    if (cpb) { if (cpb.dataset.cpdel) { cpAbsSet(cpAbsGet().filter(x => x.id !== cpb.dataset.cpdel)); }
      else { const [jid, tid] = cpb.dataset.cppick.split('|'); state.cpPick = state.cpPick || {}; if (state.cpPick[jid] === tid) delete state.cpPick[jid]; else state.cpPick[jid] = tid; }
      render(); return; }
    const mvb = e.target.closest('[data-mview]'); if (mvb) { store.set('mView', mvb.dataset.mview); state.mdFocus = null; render(); return; }
    const bdl = e.target.closest('[data-bdlv]'); if (bdl) { const k = bdl.dataset.bdlv; state.bdTurn = Date.now(); if (!k) state.bdStay = null; else if (state.bdStay === k) state.bdPage = (state.bdPage || 0) + 1; else { state.bdStay = k; state.bdPage = -1; } render(); return; }
    const css = e.target.closest('[data-csset],[data-cscl]'); if (css && state.cs) { const S = state.cs;
      if (css.dataset.cscl) S.off = S.off.includes(css.dataset.cscl) ? S.off.filter(x => x !== css.dataset.cscl) : [...S.off, css.dataset.cscl];
      else { const [k, v] = css.dataset.csset.split('|'); if (k === 'all') S.off = +v ? [] : csBuild(S.src).map(x => x.cl.id); else store.set(k, v); }
      csSheet(); return; }
    const cvt = e.target.closest('[data-cvtab]'); if (cvt) { const t = cvt.dataset.cvtab, box = cvt.closest('.sheet-bg, main') || document; state.cvTab = t;
      box.querySelectorAll('[data-cvtab]').forEach(x => x.classList.toggle('on', x.dataset.cvtab === t)); box.querySelectorAll('[data-cvpane]').forEach(x => { x.hidden = x.dataset.cvpane !== t; }); return; }
    const cv = e.target.closest('[data-cv]'); if (cv) { const [id, d, j] = cv.dataset.cv.split('|'); openCoverSheet(id, +d, +j); return; }
    const b = e.target.closest('[data-act],[data-layout],[data-day],[data-sday],[data-slot],[data-grade],[data-freetab],[data-pmday],[data-coverslot],[data-swslot],[data-swwho],[data-wwho],[data-covert],[data-covermode],[data-covercell],[data-savefmt],[data-savecol],[data-allsel],[data-allcol],[data-allout]');
    if (!b) return;
    const ds = b.dataset;
    if (ds.layout) { state.layout = ds.layout; render(); return; }
    if (ds.day != null) { const rn = route().name; if (rn === 'view') { state.vday = +ds.day; render(); } else if (rn === 'cover') { state.cday = +ds.day; state.coverSlot = null; render(); } else if (rn === 'swap') { state.swday = +ds.day; state.swSlot = null; render(); } else { state.day = +ds.day; render(); } return; }
    if (ds.sday != null) { state.slot = { ...(state.slot || defaultSlot()), d: +ds.sday }; render(); return; }
    if (ds.slot != null) { state.slot = { ...(state.slot || defaultSlot()), j: +ds.slot }; render(); return; }
    if (ds.grade != null && route().name === 'master') { state.grade = ds.grade; render(); return; }
    if (ds.freetab) { store.set('freeTab', ds.freetab); render(); return; }
    if (ds.pmday != null) { state.pmday = +ds.pmday; render(); return; }
    if (ds.coverslot != null) { state.coverSlot = +ds.coverslot; render(); return; }
    if (ds.swslot != null) { state.swSlot = +ds.swslot; render(); setTimeout(() => { const g = $('.swpage .cvinfo'); if (g) g.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); return; }
    if (ds.wwho) { const a = state.whereSet || []; if (!a.includes(ds.wwho)) a.push(ds.wwho); state.whereSet = a; state.wherePick = false; state.query.where = ''; render(); window.scrollTo(0, 0); return; }
    if (ds.swwho) { state.swWho = ds.swwho; state.swPick = false; state.swSlot = null; render(); return; }
    if (ds.allsel) { const s2 = store.get('allSel', { teachers: true, classes: true, rooms: true, master: true }); s2[ds.allsel] = !s2[ds.allsel]; store.set('allSel', s2); openAllSheet(); return; }
    if (ds.allcol) { store.set('saveCol', ds.allcol); openAllSheet(); return; }
    if (ds.allout) { store.set('allOut', ds.allout); openAllSheet(); return; }
    if (ds.savefmt) { store.set('saveFmt', ds.savefmt); openSaveSheet(); return; }
    if (ds.savecol) { store.set('saveCol', ds.savecol); openSaveSheet(); return; }
    if (ds.covermode) { store.set('coverMode', ds.covermode); render(); return; }
    if (ds.covercell) { const [cd, cj] = ds.covercell.split('|'); state.cday = +cd; state.coverTime = +cj; render(); return; }
    if (ds.covert) { state.coverTeacher = ds.covert; state.coverPick = false; state.coverSlot = null; render(); return; }
    switch (ds.act) {
      case 'back': closeSheet(); if (depthNow() > 0) history.back(); else goHome(); break;
      case 'home': goHome(); break;
      case 'rail': toggleRail(); break;
      case 'rotate': toggleRotate(); break;
      case 'bdFind': boardFind(); break;
      case 'cpAdd': cpAddSheet(); break;
      case 'cpDone': { if (state.cpSheetSet) { const old = cpAbsGet(); cpAbsSet([...state.cpSheetSet].map(id => old.find(a => a.id === id) || { id, days: null, les: 'all' })); } closeSheet(); render(); break; }
      case 'cpWhenDone': { const A = cpAbsGet(); A.forEach(a => { if (Array.isArray(a.les) && !a.les.length) a.les = 'all'; }); cpAbsSet(A); closeSheet(); render(); break; }
      case 'cvSend': { const t = IDX.byId[ds.tid], e2 = cpCoverMap(state.cpLast.P)[ds.tid] || []; location.href = 'https://wa.me/?text=' + encodeURIComponent(cvMsg(t, e2, cpUntil())); break; }
      case 'cvKeep': case 'cvMine': case 'cvAwayKeep': offPlan(); break;
      case 'cvAway': cvAwaySheet(ds.tid); break;

      case 'cvAwaySend': { const P = state.cpLast && state.cpLast.P, t = IDX.byId[ds.tid], e = P ? cpAwayMap(P)[ds.tid] || [] : [];
        if (t && e.length) location.href = 'https://wa.me/?text=' + encodeURIComponent(cvAwayMsg(t, e)); break; }
      case 'cvPrintOne': { closeSheet(); const P = state.cpLast && state.cpLast.P, t = IDX.byId[ds.tid]; if (P && t) savePageWith(t, cpCoverMap(P)[ds.tid] || [], 'with cover'); break; }
      case 'cvAwayPrint': { closeSheet(); const P = state.cpLast && state.cpLast.P, t = IDX.byId[ds.tid]; if (P && t) savePageWith(t, cpAwayPages(P)[ds.tid] || [], 'covered by'); break; }
      case 'cvSaveAll': cvSaveAll(); break;
      case 'csPlan': csSheet('plan'); break;
      case 'csOff': csSheet('off'); break;
      case 'csGo': csGo(); break;
      case 'ofPrint': { const t = IDX.byId[ds.tid]; if (t) savePageWith(t, offHere().filter(x => String(x.k) === String(t.code)).flatMap(x => x.e || []), 'with cover'); break; }
      case 'ofDel': offRemove(ds.k); break;
      case 'ctPlan': store.set('coverMode', 'plan'); go('cover'); break;
      case 'cvPrintAll': { const CM = cpCoverMap(state.cpLast.P); cvPrint(Object.keys(CM).sort((a, b) => natural(IDX.byId[a].code, IDX.byId[b].code))); break; }
      case 'peekBack': peekEnd(true); break;
      case 'cpPrint': cpPrint(); break;
      case 'cpCopy': { const t = cpText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copied. Paste it in WhatsApp.'), () => { openSheet(`<div class="grab"></div><h3>Copy this</h3><textarea class="cptext" readonly>${esc(t)}</textarea><button class="btn ghost wide" data-act="closeSheet">Close</button>`); }); break; }
      case 'cpSubj': { const A = cpAbsGet(), a = A.find(x => x.id === ds.id); if (a) { const on = Array.isArray(a.subj) ? a.subj : []; a.subj = on.includes(ds.s) ? on.filter(x => x !== ds.s) : on.concat(ds.s); cpAbsSet(A); render(); } break; }
      case 'offGo': offGo(b); break;
      case 'cpReset': state.cpPick = {}; render(); break;
      case 'bdHiOff': state.bdHi = null; state.bdTurn = Date.now(); render(); break;
      case 'bdSecs': { const opts = [5, 10, 15, 20, 30, 60], cur0 = store.get('bdSecs', 10); store.set('bdSecs', opts[(opts.indexOf(cur0) + 1) % opts.length]); state.bdTurn = Date.now(); render(); toast(`Each page stays ${store.get('bdSecs', 10)} seconds`); break; }
      case 'boardFull': try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { toast('Full screen is not available here'); } setTimeout(render, 300); break;
      case 'csv': downloadCsv(); break;
      case 'csv2': downloadSessionsCsv(); break;
      case 'print': window.print(); break;
      case 'printReport': printStaffReport(); break;
      case 'prev': stepItem(-1); break;
      case 'next': stepItem(1); break;
      case 'save': openSaveSheet(); break;
      case 'newsToggle': { if (DEMO) { toast('In a real school, the phone tells the teacher when a new timetable is published. The demo sends no alerts.', 6000); break; } const sh = b.closest('.sheet'); if (sh) { const on = b.classList.toggle('on'); b.setAttribute('aria-checked', on); } await newsToggle(); if (sh && $('.sheet [data-act="newsToggle"]')) openAlerts(); break; }
      case 'newsLater': store.set('ttNewsLater', Date.now()); renderBanners(); break;
      case 'bwView': { const v = !bwOn(); store.set('bwView', v); document.documentElement.classList.toggle('bwv', v); toast(v ? 'Black & white on this screen (tap Colour to go back)' : 'Colour again', 1800); render(); break; }
      case 'downloads': closeRail(); openDownloads(); break;
      case 'dlF': dlF = b.dataset.k; dlDraw(); break;
      case 'dlzOpen': case 'dlzShare': case 'dlzSave': await zipAct(ds.act, ds.i); break;
      case 'svOpen': { const f = svF; savedOff(); if (f) await fileOpen(f); break; }
      case 'svShare': if (svF && !await fileShare(svF)) toast('It is in your Downloads: attach it from there', 3500); break;
      case 'svX': savedOff(); break;
      case 'dlOpen': case 'dlShare': case 'dlAgain': case 'dlDel': dlAct(ds.act, ds.id); break;
      case 'dlClear': if (confirm('Clear the whole list? The files in your phone’s Downloads or Photos stay.')) { for (const f of dlL) await dlDo('readwrite', o => o.delete(f.id)); openDownloads(); } break;
      case 'allSheet': closeRail(); openAllSheet(); break;
      case 'printSheet': closeRail(); openSheet(`<div class="grab"></div><h3>Print</h3>
        <button class="mrow" data-go="pages/teachers">${icon('print')}<span>View pages<small>A4 pages exactly as they print</small></span></button>
        <button class="mrow" data-act="allSheet">${icon('print')}<span>Print or save all<small>Colour or black &amp; white</small></span></button>
        <button class="btn ghost wide" data-act="closeSheet">Close</button>`); break;
      case 'freePrint': openAllSheet({ free: true }); break;
      case 'pgbw': store.set('pgBW', !store.get('pgBW', false)); render(); break;
      case 'pgpick': pgPick(); break;
      case 'pgfull': pgFull(); break;
      case 'pgprev': pageStep(-1); break;
      case 'pgnext': pageStep(1); break;
      case 'pvhome': goHome(); break;
      case 'pvback': if (depthNow() > 0) history.back(); else goHome(); break;
      case 'doAll': closeSheet(); makeAll().catch(err => toast('Could not make the pages: ' + err.message)); break;
      case 'doSave': closeSheet(); saveImage().catch(err => toast('Could not save: ' + err.message)); break;
      case 'me': {
        store.set('starTouched', 1);
        const item = IDX.byId[route().id];
        if (String(meCode()) === String(item.code)) { setMe(null); toast('No longer My timetable'); }
        else { setMe(item.code); toast(`★ Saved as My timetable in ${state.data.ttName || 'this timetable'}`, 3000); }
        render(); break;
      }
      case 'pickMe': closeRail(); go('list/teachers/pick'); break;
      case 'myDay': { const it = IDX.byId[route().id]; if (it) openMyDay(it); break; }
      case 'showDone': state.showDone = !state.showDone; render(); break;
      case 'cvKeepAll': offPlan(); break;
      case 'covUse': store.set(covKey(), true); toast('📅 With cover', 1800); render(); break;
      case 'covNormal': store.set(covKey(), false); toast('Normal timetable', 1800); render(); break;
      case 'covClear': if (confirm('Remove your swap from this phone? The normal timetable stays.')) { covSet(x => covHere(x) && x.kind === 'swap', x => { x.drop = 1; }); toast('Swap removed', 2000); render(); } break;
      case 'oManage': if (await oReady()) oManageSheet(ds.code); break;
      case 'oDel': oDelSheet(ds.code); break;
      case 'oPcPw': oPcPwSheet(); break;
      case 'oPcGo': oPcGo(); break;
      case 'oReset': oResetSheet(ds.code); break;
      case 'oResetGo': oResetGo(b); break;
      case 'oDelGo': oDelGo(b); break;
      case 'oRegister': oRegisterSheet(); break;
      case 'oDoReg': oDoReg(b); break;
      case 'oDone': oDoneSheet(ds.code); break;
      case 'oPeople': oPeopleSheet(ds.code); break;
      case 'oPeopleGo': oPeopleGo(b); break;
      case 'oCopy': oCopySheet(ds.code); break;
      case 'oCopyGo': oCopyGo(b); break;
      case 'oZipSave': { const l = document.createElement('a'); l.href = URL.createObjectURL(state.oZip); l.download = state.oZip.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 60000); toast('Saved in Downloads — now tap 2. Open WhatsApp', 4500); break; }
      case 'oLinkCopy': navigator.clipboard.writeText(ds.link).then(() => toast('Link copied')).catch(() => toast(ds.link, 6000)); break;
      case 'oFet': oFetSheet(); break;
      case 'oRefresh': state.oTried = false; state.oHfresh = false; state.oBox = null; render(); break;
      case 'oDo': oDo(b); break;
      case 'oFinAll': oFinishAll(true); break;
      case 'cpOpenAll': case 'cpCloseAll': { const on = ds.act === 'cpOpenAll'; state.cpOpen = {}; if (on) document.querySelectorAll('details[data-cpk]').forEach(el => { state.cpOpen[el.dataset.cpk] = 1; });
        document.querySelectorAll('details[data-cpk]').forEach(el => { el.open = on; }); break; }
      case 'markDone': { const d = state.vday; markDone(d, true);
        const nx = IDX.D.map((_, i) => i).find(i => i > d && !dayDone(i)); const nx2 = nx != null ? nx : IDX.D.map((_, i) => i).find(i => !dayDone(i));
        toast(`✓ ${dayShort(IDX.D[d].label)} ticked as taught — it steps aside`, 2600); if (nx2 != null) state.vday = nx2; render(); break; }
      case 'undoDone': markDone(state.vday, false); toast('Shown again', 1800); render(); break;
      case 'noop': break;
      case 'coverWho': state.coverPick = true; state.coverSlot = null; render(); break;
      case 'wAll': state.whereSet = []; state.wherePick = false; state.query.where = ''; render(); break;
      case 'wAdd': state.wherePick = true; state.query.where = ''; render(); window.scrollTo(0, 0); break;
      case 'wBack': state.wherePick = false; render(); break;
      case 'swWho': state.swPick = true; state.swSlot = null; render(); break;
      case 'seen': { const m = seenMap(); (state.tts && state.tts.length ? state.tts : [{ id: state.data.tt, version: state.data.version }]).forEach(t => { m[t.id] = t.version; }); store.set('seenTT', m); render(); break; }
      case 'hideInstall': store.set('hideInstallTip', true); renderBanners(); break;
      case 'install':
        closeSheet();
        if (state.installEvt) { state.installEvt.prompt(); const r = await state.installEvt.userChoice.catch(() => null); state.installEvt = null; if (r?.outcome === 'accepted') toast('Installed ✓'); renderBanners(); }
        else if (isIOS()) openSheet(`<div class="grab"></div><h3>Add to Home Screen</h3><ol class="steps"><li>Tap <b>Share ⬆</b> at the bottom of Safari.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol><button class="btn wide" data-act="closeSheet">OK</button>`);
        break;
      case 'menu': openMenu(); break;
      case 'alertSheet': openAlerts(); break;
      case 'alertTest': if (DEMO) toast('Alerts are not sent in the demo.', 3500); else alertTest(b); break;
      case 'signSheet': openSign(); break;
      case 'toneSheet': openToneSheet(); break;
      case 'remCal': case 'lesSheet': lesSheet(); break;

      case 'lesPhone': lesPhone(); break;
      case 'icsOk': { const a = lesAll(), c = a[state.data.tt]; if (c && c.phone) { c.phone.ok = 1; store.set('calLesT', a); } closeSheet(); render(); toast('✓ Your phone will ring before every lesson, even with no internet', 4000); break; }
      case 'icsAgain': if (state.icsNow) icsOpen(state.icsNow, 'My lessons.ics'); break;
      case 'lesOff': lesOff(); break;
      case 'remAllow': await remChanged(true); break;
      case 'bdEx': BD_EX = !BD_EX; state.bdHi = null; render(); break;
      case 'lesFor': b.disabled = true; await lesFor(ds.id); break;
      case 'refresh': closeSheet(); await checkUpdates(); break;
      case 'testNew': testNewSheet(); break;
      case 'testLook': await testLook(); break;
      case 'testAgain': await testAgain(); break;
      case 'testUpdate': await testUpdate(); break;
      case 'testSheet': testSheet(); break;
      case 'testTick': testTick(+ds.i); break;
      case 'testBack': await testBack(); break;
      case 'appUpdate': if (state.appWaits) location.reload(); else await applyAppUpdate(); break;
      case 'share': openShare(); break;
      case 'copy': try { await navigator.clipboard.writeText(linkFor()); toast('Link copied'); } catch { toast(linkFor(), 6000); } break;
      case 'nativeShare': try { await navigator.share({ title: `${(state.data && state.data.school && state.data.school.name) || 'School'} timetables`, url: linkFor() }); } catch { } break;
      case 'about': openAbout(); break;
      case 'signOut': openSignOut(); break;
      case 'admCode': showCode(); break;
      case 'gdEdit': state.gdEdit = !state.gdEdit; render(); break;
      case 'gdOne': gdEditSheet(ds.id); break;
      case 'gdAdd': gdEditSheet('', ds.g); break;
      case 'gdKeep': gdKeep(ds.id, ds.g); break;
      case 'gdHide': { const x = gdFind(ds.id); if (x) gdSet(x.id, { ...x, hide: !x.hide }); break; }
      case 'gdFirst': closeSheet(); gdSet(ds.id, null); break;
      case 'gdUndo': if (confirm('Undo every change not sent yet?')) { gdPut({}); render(); } break;
      case 'gdSendSheet': gdSendSheet(); break;
      case 'gdSend': gdSend(b); break;
      case 'owEdit': owEdit(); break; case 'owSee': owSee(); break; case 'owSave': owSave(b); break;
      case 'owFirst': if (confirm('Put back the first words everywhere on the website? Your own words there are removed.')) owSave(b, true); break;
      case 'codeCopy': copyCode(); break;
      case 'signOutGo': await signOutGo(); break;
      case 'newPin': openNewPin(); break;
      case 'newPinGo': await newPinGo(); break;
      case 'nrSend': nrSend(); break;
      case 'nrRetry': state.notReg = ''; state.joinMsg = ''; renderJoin(); break;
      case 'contact': openContact(); break;
      case 'theme': { const t = THEMES[(THEMES.indexOf(getTheme()) + 1) % 4]; try { localStorage.setItem('ireri:theme', t); } catch { } applyTheme(); openMenu(); toast((onBoard() ? 'The live board keeps its own colours. Other pages: ' : '') + ({ auto: 'Appearance: Auto', light: 'Light mode', dark: 'Dark mode', black: 'Black mode' })[t]); break; }
      case 'easy': closeRail(); openEasy(); break;
      case 'review': reviewsSheet(); break;
      case 'rvPriv': privSend(); break;
      case 'mailOpen': mailOpen(); break;
      case 'mailNew': mailSheet(false); break;
      case 'mailDel': mailDel(b); break;
      case 'mailLater': closeSheet(); mailDone(); break;
      case 'rvStar': $$('.rvpick button').forEach(x => { const y = +x.dataset.n <= +ds.n; x.classList.toggle('on', y); x.textContent = y ? '★' : '☆'; x.setAttribute('aria-checked', x.dataset.n === ds.n); }); break;
      case 'reviewSend': reviewSend(b); break;
      case 'ownAlOn': b.disabled = true; b.textContent = 'Getting ready…'; ownerAlerts(true).then(() => { const x = $('#ownAl'); if (x) x.innerHTML = ownAlHTML(); }); break;
      case 'ownAlOff': b.disabled = true; ownerAlertsOff(true).then(() => { const x = $('#ownAl'); if (x) x.innerHTML = ownAlHTML(); }); break;
      case 'reviewReply': reviewOwn(b, ds.id, 'reviewReply'); break;
      case 'reviewDel': case 'reviewUndo': if (ds.sure) reviewOwn(b, ds.id, ds.act === 'reviewUndo' ? 'undo' : 'reviewDel'); else { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; } break;
      case 'calOpen': calMonth = calDay = isoDay(new Date()); calSheet(); break;
      case 'calPick': calDay = ds.d; calDaySheet(); break;
      case 'calBack': calSheet(); break;
      case 'calTo': calGo(ds.d); break;
      case 'calAdd': calAdd(); break;
      case 'calDel': if (ds.sure) { store.set('myEvents', calAll().filter(x => x.id !== ds.id)); remChanged(); calDaySheet(); } else { b.dataset.sure = '1'; b.textContent = 'Tap again'; } break;
      case 'calPhone': calPhone(ds.id); break;
      case 'askOpen': closeRail(); openAsk(); break;
      case 'tapRead': if (route().name === 'guide' && !$('.sheet-bg') && !state.gdEdit && !(ttsOn() && !GP)) { if (GP) gpStop(); else gpStart(A11Y.get('gpAt', '')); } else toggleTap(); break;
      case 'gpPlay': gpStart(ds.id); break;
      case 'gpPart': gpStart('', false, ds.g); break;
      case 'gpOne': gpStart(ds.id, true); break;
      case 'gpPause': gpPause(); break;
      case 'gpPrev': gpJump(-1); break;
      case 'gpNext': gpJump(1); break;
      case 'gpStop': gpStop(); break;
      case 'gpSpeed': A11Y.set('gpSpeed', String((+A11Y.get('gpSpeed', '1') + 1) % 3)); if (GP && GP.on) { gpHush(); GP.over ? gpStop() : gpGo(); } if (GP) gpBar(); break;
      case 'getapp': openGetApp(); break;
      case 'demoTour': demoTour(); break;
      case 'tourGo': tourGo(+(e.target.closest('[data-i]') || {dataset: {}}).dataset.i); break;
      case 'tourNext': tourNext(); break;
      case 'tourEnd': tourAt = -1; tourBar(); closeSheet(); if (route().name === 'home') render(); break;
      case 'zoomIn': setZoom(zmGet(zKind()) * 1.25); break;
      case 'zoomOut': setZoom(zmGet(zKind()) / 1.25); break;
      case 'zoomFit': setZoom(1); { const w = $('#gridwrap'); if (w) { w.scrollLeft = 0; w.scrollTop = 0; } } break;
      case 'verTap': { const now = Date.now(); ownTaps = (now - ownLast < 1500) ? ownTaps + 1 : 1; ownLast = now; if (ownTaps >= 5) { ownTaps = 0; openOwnerSheet(); } break; }
      case 'ownerGo': { const o = OWN(), pw = ($('#ownpw') || {}).value || ''; if (!o) { toast('Owner access is not set up yet'); break; }
        if (await ownerPwOk(o, pw)) { try { localStorage.setItem('ireri:owner', o.hash); if (o.ks) localStorage.setItem('ireri:okey', btoa(String.fromCharCode(...await pbkdf2(pw, o.ks, o.it || 310000, 32)))); } catch { }
          closeSheet(); toast(o.ks ? 'Owner mode ON · every school opens without signing in' : 'Owner mode ON');
          if (state.error === 'join' || !state.data) { state.error = null; state.joinMsg = ''; await sync('owner'); render(); } else { go('schools'); render(); } }
        else { toast('Wrong password'); putCursor($('#ownpw'), true); } break; }
      case 'ownerOff': ownerAlertsOff(); try { localStorage.removeItem('ireri:owner'); localStorage.removeItem('ireri:okey'); localStorage.removeItem('ireri:olist'); state.oCounts = state.oHealth = null; state.oHfresh = false; Object.keys(localStorage).filter(x => /^ireri:.+:ownk$/.test(x)).forEach(x => { localStorage.removeItem(x); localStorage.removeItem(x.replace(/:ownk$/, ':lk')); }); } catch { } closeSheet(); toast('Owner mode off'); render(); break;
      case 'retry': state.error = null; renderEmpty(); sync('manual'); break;
    }
  });

  // swipe left/right = next / previous teacher, class, master or lab/field - Day view, Week view, Master and Rotate full screen.
  // In Week view a swipe that starts on a table that is wider than the screen just slides the table, as before.
  let tx = 0, ty = 0, tt = 0, tScroll = false, pinchFlag = false, pz = null;
  document.addEventListener('touchstart', e => {
    if (e.touches.length > 1) pinchFlag = true; else pinchFlag = false;
    const zt = e.target.closest && e.target.closest('#gridwrap, .dayview');
    if (e.touches.length === 2 && zt && ['view', 'master'].includes(route().name)) pz = { d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1, z: zmGet(zKind()), v: null, raf: 0 };
    const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now();
    const gw = e.target.closest && e.target.closest('#gridwrap, .gridwrap');
    tScroll = !!(gw && gw.scrollWidth > gw.clientWidth + 2);
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!pz || e.touches.length !== 2) return; e.preventDefault();
    pz.v = pz.z * (Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) / pz.d);
    if (!pz.raf) pz.raf = requestAnimationFrame(() => { if (pz) { pz.raf = 0; setZoom(pz.v, true); } });
  }, { passive: false });
  document.addEventListener('touchend', e => {
    if (pz && e.touches.length < 2) { if (pz.v != null) setZoom(pz.v); pz = null; }
    if (pinchFlag) { if (e.touches.length === 0) pinchFlag = false; return; }
    const rn = route().name;
    if (!state.data || (rn !== 'view' && rn !== 'master') || e.target.closest('.daytabs, .chips, .sheet, .rail')) return;
    const lay = rn === 'master' ? 'week' : effectiveLayout();
    if (lay !== 'day' && !(lay === 'week' && !tScroll)) return;
    const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
    void dx; void dy;                                 // swiping sideways no longer changes the timetable (use the arrows)
  }, { passive: true });

  const SCROLL_AT = {};                          // where each page was scrolled to: Back comes back to the same place
  addEventListener('scroll', () => { SCROLL_AT[location.hash] = window.scrollY; }, { passive: true });
  state.curHash = location.hash;
  addEventListener('popstate', () => {
    if (state.pvPop) { state.pvPop = false; return; }
    { const v = $$('.picv').pop(); if (v && v.pfShut) { v.pfShut(true); return; } }          // a page being read is closed first
    if (!state.homing) {                                // the PHONE's Back button
      const open = $('.sheet-bg') || document.body.classList.contains('rail-open');
      if (location.hash === state.curHash) {            // same page: it was a pop-up's step
        if (open) { const list = $('.demotr'); closeSheet(); closeRail(); if (!list) tourShut(); } else history.back();   // nothing open: go back one page, like the app's Back
      }
      return;
    }
    state.homing = false;
    setTimeout(() => { if (location.hash) { history.replaceState({ d: 0 }, '', location.pathname + location.search); state.curHash = ''; state.lastDepth = 0; render(); window.scrollTo(0, 0); } }, 0);
  });
  addEventListener('hashchange', () => {
    const r = route(); state.curHash = location.hash; closeSheet(true);
    if (pushing) { pushing = false; history.replaceState({ d: (state.lastDepth || 0) + 1 }, ''); }
    else if (replacing) { replacing = false; history.replaceState({ d: Math.max(1, depthNow() || state.lastDepth || 1) }, ''); }
    else if (!history.state) history.replaceState({ d: r.name === 'home' ? 0 : (state.lastDepth || 0) }, '');
    state.lastDepth = depthNow(); state.navDepth = state.lastDepth;
    state.focusKey = null;
    closeRail();
    if (r.name !== 'cover') state.coverPick = false;
    if (state.data) render();
    { const rs = state.reSheet; if (rs) { if (r.name === 'home') state.reSheet = null; else if (location.hash === rs.hash) { state.reSheet = null; setTimeout(() => { if (rs.k === 'swap') openSwapSheet(rs.id, rs.d, rs.j); else openCoverSheet(rs.id, rs.d, rs.j); }, 60); } } }
    const y = SCROLL_AT[location.hash] || 0; window.scrollTo(0, y); if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  });
  const mq = matchMedia('(orientation: landscape)');
  const onRotate = () => { if (state.data && ['view', 'master'].includes(route().name)) setTimeout(() => { applyForce(); fitGrid(); }, 200); };
  if (mq.addEventListener) mq.addEventListener('change', onRotate); else if (mq.addListener) mq.addListener(onRotate);
  let _gridW = 0;
  const refitOnResize = delay => {
    if (!state.data || !(route().name === 'master' || (route().name === 'view' && effectiveLayout() === 'week'))) return;
    const w = Math.round(innerWidth), wrap = $('#gridwrap'), free = wrap && wrap.classList.contains('scroll2');
    if (free && _gridW && Math.abs(w - _gridW) < 3) return;      // only the address bar showed/hid while sliding: leave the table alone
    _gridW = w; setTimeout(fitGrid, delay);
  };
  if (window.visualViewport) visualViewport.addEventListener('resize', () => refitOnResize(80));
  addEventListener('resize', () => { applyForce(); document.body.classList.toggle('desk', isDesk()); if (state.data) document.body.classList.toggle('fillv', fillOn() && gridRoute()); if (state.data) document.body.classList.toggle('frame', !fillOn() && gridRoute()); refitOnResize(60); });
  // FIT: a time, a name or a number must NEVER cross its box. Anything too wide for its own cell shrinks (a little at a time,
  // down to 6px) until it fits; it grows back when the screen gets wider. Runs after every screen change, resize and font load.
  const FIT_SEL = '.tm, small.twl i, .bt em, .dayview li .pt em, .dayview li .pt b';
  function fitText() {
    try {
      const els = [...document.querySelectorAll(FIT_SEL)];
      els.forEach(e => e.style.removeProperty('font-size'));
      els.forEach(e => {
        const c = e.closest('th,td,.pt'); if (!c) return;
        const cs = getComputedStyle(c), avail = c.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
        if (avail <= 4) return;
        let fs = parseFloat(getComputedStyle(e).fontSize) || 12, n = 0;
        while (e.scrollWidth > avail + 1 && fs > 6 && n++ < 60) { fs -= 0.5; e.style.setProperty('font-size', fs + 'px', 'important'); }
      });
    } catch (e) { }
  }
  let _fitT = 0;
  const fitSoon = () => { clearTimeout(_fitT); _fitT = setTimeout(fitText, 40); };
  try { new MutationObserver(fitSoon).observe(app, { childList: true, subtree: true, characterData: true }); } catch (e) { }
  addEventListener('resize', fitSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
  addEventListener('hashchange', () => { if (state.full && !['view', 'master'].includes(route().name)) releaseRotate(); });
  addEventListener('online', () => { state.online = true; sync('online'); setTimeout(() => autoCheckApp(true), 3000); });   // internet back: updates at once
  addEventListener('offline', () => { state.online = false; renderStatus(); });
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { hiddenAt = Date.now(); return; }
    // back in the app after 10 minutes or more away: start again on the Home dashboard
    if (hiddenAt && Date.now() - hiddenAt >= 10 * 60000 && route().name !== 'home' && !$('.alarm-bg')) {
      closeSheet(); closeRail(); try { history.replaceState({ d: 0 }, '', location.pathname + location.search); } catch { } state.lastDepth = 0; render(); window.scrollTo(0, 0);
    }
    hiddenAt = 0;
    if (Date.now() - state.lastSync > 15000) sync('visible');      // come back to the app: looks at once
    if (state.data && route().name === 'home') render();
  });
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine && state.data) stillMine(); }, 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.data) stillMine(5e3); });
  addEventListener('focus', () => { if (state.data) stillMine(5e3); });
  setTimeout(() => { if (state.data) gdFresh().catch(() => { }); }, 9000);      // the guide's newest words, once each time the app opens
  setInterval(() => { if (document.visibilityState === 'visible' && state.data && route().name === 'home') { const c = $('.now-card'); if (c) c.outerHTML = nowCard(); } }, 60000);
  setInterval(checkReminders, 15000);
  setInterval(() => {
    if (document.visibilityState !== 'visible' || !state.data || route().name !== 'board' || $('.sheet-bg')) return;
    const now = Date.now(), many = (state.bdPages || 1) > 1, secs = store.get('bdSecs', 10) * 1000;
    if (many && now - (state.bdTurn || 0) >= secs) { state.bdPage = (state.bdPage || 0) + 1; state.bdTurn = now; render(); return; }
    if (now - (state.bdShown || 0) >= 20000) render();
  }, 1000);
  let BD_RS = 0; addEventListener('resize', () => { clearTimeout(BD_RS); BD_RS = setTimeout(() => { if (state.data && route().name === 'board') render(); }, 250); });
  addEventListener('hashchange', () => { if (route().name !== 'board') { BD_EX = false; boardAwake(false); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.data && route().name === 'board') boardAwake(true); });
  // a new timetable shows by itself: re-check every 5 minutes while the app is open, and at once when an alert arrives
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - (state.lastSync || 0) > 1.9 * 60000) sync('auto'); }, 30000);      // open app: a new timetable within 2 minutes
  try { navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'newtt' && navigator.onLine) sync('push'); if (e.data && e.data.type === 'reviews') reviewsSheet(); if (e.data && e.data.type === 'testnew') testCheck(); }); } catch { }
  if (openReviews) { let n = 0; const t = setInterval(() => { if (state.data || ++n > 40) { clearInterval(t); setTimeout(() => reviewsSheet(), 600); } }, 500); }      // a review alert was tapped
  try { if (sessionStorage.getItem('prepfix:updated')) { sessionStorage.removeItem('prepfix:updated'); /* updated quietly in the background: nothing to show */ } } catch { }
  if (!CFG.preview) {
    setTimeout(() => autoCheckApp(true), 1500);                                    // every time the app opens
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoCheckApp(); });
    if (testSch || testHost) setInterval(() => { if (document.visibilityState === 'visible' && !state.appWaits) testCheck(); }, 30000);      // TEST SCHOOL hears of it soon
    setInterval(() => { if (document.visibilityState === 'visible') autoCheckApp(); }, 10 * 60000);   // left open all day: still updates
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkReminders(); });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installEvt = e; if (state.data && route().name === 'home') renderBanners(); if (document.getElementById('instStep') && !document.querySelector('#instStep .instbig')) openInstallStep(); });
  addEventListener('appinstalled', () => { state.installEvt = null; toast('Installed ✓'); if (CODE) seenPing(true); });
  if ('serviceWorker' in navigator && !CFG.preview) {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(err => console.warn('SW', err));
  }
  // ------------------------------------------------------------------ PREVIEW on the PREPFIX computer (nothing published yet)
  if (CFG.preview) {
    document.documentElement.classList.add('is-preview');
    const strip = document.createElement('div');
    strip.id = 'pvstrip';
    if (CFG.desktop) document.documentElement.classList.add('is-desktop');
    if (CFG.pubLabel) strip.classList.add('pub');
    strip.innerHTML = `${CFG.desktop && !CFG.pubLabel ? '<b>PREPFIX TIMETABLE TOOLKIT</b><span>Desktop · on this computer</span>' : CFG.pubLabel ? `<b>${esc(CFG.pubHead || 'PUBLISHED')}</b><span>${esc(CFG.pubLabel)}</span>` : '<b>PREVIEW</b><span>Not published yet</span>'}
      <button type="button" class="pvnav" data-act="pvback">← Back</button><button type="button" class="pvnav" data-act="pvhome">⌂ Home</button>
      <a href="#pages/teachers" class="pvpg">📄 As printed</a>
      <button type="button" id="pvfs"></button><button type="button" id="pvclose">✕ Close preview</button>`;
    document.body.prepend(strip);
    const pvh = () => document.documentElement.style.setProperty('--pvh', getComputedStyle(strip).position === 'fixed' ? '0px' : strip.offsetHeight + 'px');
    pvh(); addEventListener('resize', pvh); try { new ResizeObserver(pvh).observe(strip); } catch { }
    const fsOn = () => !!document.fullscreenElement || (innerHeight >= screen.height - 2 && innerWidth >= screen.width - 2);
    const label = () => { const b = document.getElementById('pvfs'); if (b) b.textContent = fsOn() ? '⤡ Exit full screen' : '⛶ Full screen'; };
    // Full screen on/off without the F11 key: PREPFIX (on this computer) presses it for the window, or the browser's own full screen is used
    document.getElementById('pvfs').addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else {
          const r = await fetch('/__prepfix/fullscreen', { method: 'POST', cache: 'no-store' }).then(x => x.json()).catch(() => ({}));
          if (!r.ok) { if (fsOn()) toast('Press F11 to leave full screen', 3000); else await document.documentElement.requestFullscreen(); }
        }
      } catch { toast('Use ✕ Close preview to close this window', 3000); }
      setTimeout(label, 500);
    });
    document.getElementById('pvclose').addEventListener('click', async () => {
      const r = await fetch('/__prepfix/close', { method: 'POST', cache: 'no-store' }).then(x => x.json()).catch(() => ({}));
      if (!r.ok) { try { window.close(); } catch { } setTimeout(() => toast('Close this window with the ✕ at its top right (or Alt + F4)', 4000), 300); }
    });
    addEventListener('resize', label); document.addEventListener('fullscreenchange', label); label();
    document.addEventListener('keydown', e => {          // ← → : the next / previous page or timetable
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      if (route().name === 'pages') { e.preventDefault(); pageStep(dir); }
      else if (['view', 'master'].includes(route().name)) { e.preventDefault(); stepItem(dir); }
    });
  }

  // ------------------------------------------------------------------ start
  (async () => {
    try { state.tts = JSON.parse(localStorage.getItem(`ireri:${CODE}:tts`) || '[]'); } catch { state.tts = []; }
    let susp = null; try { susp = localStorage.getItem(SUSP_KEY); } catch { }
    if (susp) { state.error = 'locked'; state.lockMsg = susp === '1' ? '' : susp; }
    const cached = susp ? null : await loadCached();
    if (cached && cached.bundle && cached.bundle.format === 2) setData(cached);
    if (state.data || POSTER || susp) render();
    await sync('start');
    if (POSTER) renderPoster();
  })();
  self.PF_OPEN = true;                                    // (the TEST files watch for this: see test/config.js)
  self.__ireri = { state, sync, render, nowSlot: () => nowSlot() };
})();
