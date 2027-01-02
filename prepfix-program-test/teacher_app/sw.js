/* PREPFIX service worker: keeps the app working offline.
   The app files a phone is running change only when the app itself has downloaded the newer ones in full
   (it checks by itself when opened). Keep the SHELL name below unchanged, so a new sw.js never swaps the app files by itself. */
const SHELL = 'ireri-shell-v45';
const SHELL_FILES = ['/app.css', '/app.js', '/config.js', '/qrcode.js',
  '/icons/icon-192.png', '/icons/icon-512.png', '/brand/prepfix-logo-600.png', '/brand/prepfix-mark.png', '/brand/timetable-toolkit-badge.png'];
const APP_FILE = /\/(app\.js|app\.css|qrcode\.js|config\.js)$/;

self.addEventListener('install', event => {
  // no skipWaiting: a new service worker waits quietly; and it only saves files the phone does not have yet
  event.waitUntil(
    caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(u =>
      c.match(u).then(hit => hit ? null : c.add(new Request(u, { cache: 'reload' })).catch(() => null)))))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('ireri-shell-') && k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The app asks for the new service worker only when the teacher taps Update
self.addEventListener('message', event => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });

// Shown only if the phone has no saved copy at all: it tries again by itself as soon as there is internet
function offlinePage() {
  return new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>PREPFIX Timetables</title>
<body style="margin:0;font-family:system-ui,sans-serif;background:#12284C;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center">
<div style="padding:24px"><img src="/brand/timetable-toolkit-badge.png" width="96" height="96" alt="" style="border-radius:50%" onerror="this.remove()">
<h2 style="margin:16px 0 8px">No internet just now</h2><p style="opacity:.85;margin:0 0 18px">PREPFIX will open as soon as the phone is back online.</p>
<button onclick="location.reload()" style="font:700 16px system-ui;padding:12px 22px;border-radius:12px;border:0;background:#E3B23C;color:#12284C">Try again</button></div>
<script>addEventListener('online',()=>location.reload());setInterval(()=>{if(navigator.onLine)location.reload()},15000)</script></body>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Timetable data is always fetched live; the app keeps its own saved copy for offline use.
  if (url.origin === location.origin && /\/(meta|data|schools)\.json$/.test(url.pathname)) return;
  // Update checks always go to the website, never to the saved copy
  if (url.origin === location.origin && (url.searchParams.has('v') || url.searchParams.has('u') || /\/(config\.js|shell\.json)$/.test(url.pathname) && req.cache === 'no-store')) return;

  // Pages: network first (so updates show), fall back to the saved page when offline.
  if (req.mode === 'navigate' && url.origin === location.origin) {
    event.respondWith(
      Promise.race([fetch(req), timeout(5000)])
        .then(res => {
          if (res && res.ok) { const a = res.clone(), b = res.clone(); caches.open(SHELL).then(c => { c.put('/__page', a); c.put(url.pathname, b); }).catch(() => {}); }
          return res;
        })
        // offline: the saved page for this school (never the browser's "site can't be reached" page)
        .catch(() => caches.match(url.pathname, { ignoreSearch: true }).then(r => r || caches.match('/__page')).then(r => r || offlinePage()))
    );
    return;
  }

  // PREPFIX app files: always the saved copy (changed only when the teacher taps Update); fetched once if missing.
  if (url.origin === location.origin && APP_FILE.test(url.pathname)) {
    event.respondWith(
      caches.match(url.pathname).then(hit => hit || fetch(new Request(req, { cache: 'reload' })).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(url.pathname, copy)).catch(() => {}); }
        return res;
      }))
    );
    return;
  }

  // Icons, logos and fonts: saved copy first, refreshed in the background.
  const cacheable = url.origin === location.origin ||
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!cacheable) return;
  event.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(req, copy)).catch(() => {}); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

// Lesson reminder: tapping the notification opens the app
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/', rv = !!(event.notification.data && event.notification.data.reviews);
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { if (rv) c.postMessage({ type: 'reviews' }); return c.focus(); } }
    return clients.openWindow ? clients.openWindow(url + (rv ? '#reviews' : '')) : null;
  }));
});

// Lesson reminder pushed by the PREPFIX reminder service: the phone works out which lesson it is.
// Each school opened on this phone keeps its own lesson list (/__reminders/<code>), so one push covers them all.
async function reminderPlans() {
  const out = [];
  try {
    const c = await caches.open('prepfix-rem'), seen = new Set();
    for (const req of await c.keys()) {
      const r = await c.match(req); if (!r) continue;
      try { const p = await r.json(); const key = (p && p.code) || req.url; if (p && !seen.has(key)) { seen.add(key); out.push(p); } } catch (e) { }
    }
  } catch (e) { }
  return out;
}
const NICON = { icon: '/icons/icon-192.png', badge: '/icons/badge-96.png' };
const fmtMin = mm => { const h = Math.floor(mm / 60); return `${h > 12 ? h - 12 : h}:${String(mm % 60).padStart(2, '0')}`; };
// what the service has for this phone (a new timetable, a test). It also tells the service that the alert arrived. Never waits long.
async function askNotes(plan) {
  const sub = plan && plan.push ? await self.registration.pushManager.getSubscription() : null; if (!sub) return [];
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  try { const r = await fetch(plan.push + '/what', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }), signal: stop.signal }); return ((await r.json()) || {}).notes || []; }
  catch (e) { return []; } finally { clearTimeout(t); }
}
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// tells the service again which minutes this phone must be woken at (only what is still ahead)
async function subAgain(p, sub) {
  if (!sub) return; const now = Date.now(), day = isoOf(new Date()), tz = new Date().getTimezoneOffset(), wm = t => { const d = new Date(t); return d.getUTCDay() * 1440 + d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const les = (p.lessons || []).filter(x => (!x.end || x.end >= day) && (x.from || '') <= day).map(x => (((x.wd * 1440 + x.start - (x.min || 10) + tz) % 10080) + 10080) % 10080), dates = (p.dates || []).filter(x => x.at > now + 6e4).map(x => x.at);
  const alarms = [...new Set((p.lessons ? les : p.alarms || []).concat(p.dated ? [] : dates.filter(t => t < now + 6 * 864e5).map(wm)))];
  await fetch(p.push + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), alarms, dates, school: p.code, teacher: p.who || '', news: p.news !== false }) });
}
const isRv = n => /^owner-/.test(n.school || '');
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const plans = await reminderPlans(), plan = plans.find(p => p.push) || plans[0] || null;
    try { const c = await caches.open('prepfix-rem-log'); await c.put('/__lastpush', new Response(JSON.stringify({ at: Date.now() }))); } catch (e) { }
    // 1. A LESSON OR AN EVENT whose reminder is due is shown AT ONCE, from the phone's own copy: no more internet is needed for it
    const now = new Date(), t0 = now.getTime(), wd = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), day = isoOf(now), due = []; let over = false;
    for (const p of plans) for (const x of (p.lessons || [])) { const min = x.min || p.min || 10, off = Math.abs(m - (x.start - min));
      if (x.wd !== wd || x.start < m || m < x.start - min - 5 || off > 13) continue; if ((x.from || '') > day) continue; if (x.end && x.end < day) { over = true; continue; } due.push({ L: x, p, off }); }
    due.sort((a, b) => a.off - b.off); const evs = [];
    for (const p of plans) for (const x of (p.dates || [])) if (t0 >= x.at - 4.5 * 6e4 && t0 <= x.at + 13 * 6e4) evs.push({ x, p });
    let open = false; try { open = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).some(c => c.visibilityState === 'visible'); } catch (e) { }      // PREPFIX is on the screen: it rings itself, so this one stays silent
    const ring = open ? { silent: true } : { renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800] };
    const many = plans.filter(p => (p.lessons || []).length).length > 1, lesson = (L, p, start, tag) => { const mins = Math.max(0, start - m);
      return self.registration.showNotification(mins < 1 ? `⏰ Lesson now — ${L.label}` : `⏰ Lesson in ${mins} minute${mins === 1 ? '' : 's'} — ${L.label} at ${fmtMin(start)}`, {
        body: [L.title, L.body, many && p.school ? p.school : ''].filter(Boolean).join(' · '), ...NICON, tag, ...ring, data: { url: p.url || '/' } }); };
    for (const { L, p } of due.filter(d => d.L.start === due[0].L.start)) await lesson(L, p, L.start, `lesson-${L.wd}-${L.start}`);
    for (const { x, p } of evs) {
      if (x.kind === 'les') { if (!due.some(d => d.L.start === x.start)) await lesson(x, p, x.start, `lesson-${wd}-${x.start}`); continue; }
      try { const c = await caches.open('prepfix-rem-log'); if (await c.match('/__ev/' + x.id)) { if (evs.length + due.length > 1) continue; } if (!open) await c.put('/__ev/' + x.id, new Response('1')); } catch (e) { }
      await self.registration.showNotification('⏰ ' + x.title, { body: x.body, ...NICON, tag: 'event-' + x.id, ...ring, data: { url: p.url || '/' } });
    }
    // 2. then a NEW TIMETABLE or a TEST, if the service has one for this phone
    const notes = await askNotes(plan).catch(() => []), isTU = n => /^TEST UPDATE/.test(n.title || ''), tups = notes.filter(isTU), fresh = notes.filter(n => n.kind !== 'test' && !isRv(n) && !isTU(n)), revs = notes.filter(isRv);
    if (notes.some(n => n.kind === 'test')) await self.registration.showNotification('✓ PREPFIX alerts work on this phone', { body: `This test arrived at ${fmtMin(m)}. Lesson, event and new timetable alerts come the same way.`, ...NICON,
      tag: 'prepfix-test', renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800], data: { url: (plan && plan.url) || '/' } });
    // TEST SCHOOL only: there is an update to test
    if (tups.length) { const pt = plans.find(p => p.code === tups[0].school) || plan || {};
      await self.registration.showNotification('🧪 New update to test', { body: `${tups[tups.length - 1].title.replace(/^TEST UPDATE: ?/, '')}\nTap to open TEST SCHOOL and update.`, ...NICON, tag: 'testupdate', renotify: true, vibrate: [200, 100, 200], data: { url: pt.url || '/' } });
      try { (await clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage({ type: 'testnew' })); } catch (e) { } }
    // 3. Cyrus's own phone (owner mode): a teacher has written a review
    if (revs.length) { const po = plans.find(p => p.code === revs[0].school) || plan || {}, vis = revs.every(n => /^Someone/.test(n.title || ''));      // (someone opened the demo or a trial: seen in My schools)
      await self.registration.showNotification(vis ? '👋 New visitor' : revs.length === 1 ? '⭐ New review' : `⭐ ${revs.length} new reviews`, { body: revs.map(n => n.title).join('\n') + (vis ? '. See My schools.' : '\nTap to read and reply.'), ...NICON,
        tag: 'review', renotify: true, vibrate: [200, 100, 200], data: { url: po.url || '/', reviews: !vis } }); }
    if (fresh.length) {
      const names = [...new Set(fresh.map(n => n.title).filter(Boolean))], p2 = plans.find(p => fresh.some(n => n.school && n.school === p.code)) || plan || {};
      await self.registration.showNotification(`🆕 New timetable published${p2.school ? ' · ' + p2.school : ''}`, { body: `${names.join(', ') || 'A new timetable'} is ready. Tap to open it and add your lessons for reminders.`, ...NICON,
        tag: 'newtt', renotify: true, vibrate: [200, 100, 200], data: { url: p2.url || '/' } });
      try { (await clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage({ type: 'newtt' })); } catch (e) { }   // an open app updates at once
    }
    // times that are over (an event that has rung, the end of term) are taken away from the service by the phone itself
    if (evs.length || (!due.length && !notes.length)) for (const p of plans) if (p.push && ((p.lessons || []).length || (p.dates || []).length)) await subAgain(p, await self.registration.pushManager.getSubscription()).catch(() => { });
    if (!due.length && !evs.length && !notes.length) await self.registration.showNotification(over ? '📅 Your lesson reminders have ended' : '⏰ PREPFIX reminder', { body: over ? 'The last day of term has passed. Open PREPFIX to add your lessons for the new term.' : 'Open PREPFIX to see your timetable and calendar.', ...NICON,
      tag: 'lesson-next', renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800], data: { url: (plan && plan.url) || '/' } });
  })());
});
// The phone's push address was changed by the phone itself: register the new one at once, without waiting for the app to be opened
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil((async () => {
    const plans = (await reminderPlans()).filter(p => p.push); if (!plans.length) return;
    try {
      let sub = event.newSubscription || await self.registration.pushManager.getSubscription();
      if (!sub) { const k = (await (await fetch(plans[0].push + '/vapid')).json()).key, s = (k + '='.repeat((4 - k.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
        sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(s), c => c.charCodeAt(0)) }); }
      for (const p of plans) if (Array.isArray(p.alarms)) await subAgain(p, sub).catch(() => { });
    } catch (e) { }
  })());
});
