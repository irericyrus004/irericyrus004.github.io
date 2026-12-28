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
const isRv = n => /^owner-/.test(n.school || '');
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const plans = await reminderPlans(), plan = plans.find(p => p.push) || plans[0] || null;
    try { const c = await caches.open('prepfix-rem-log'); await c.put('/__lastpush', new Response(JSON.stringify({ at: Date.now() }))); } catch (e) { }
    // 1. A LESSON that is about to start is shown AT ONCE, from the phone's own copy: no internet is needed for it
    const now = new Date(), wd = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), due = [];
    for (const p of plans) for (const x of (p.lessons || [])) if (x.wd === wd && x.start - m >= 0 && x.start - m <= 17) due.push({ L: x, p });
    due.sort((a, b) => a.L.start - b.L.start);
    const many = plans.filter(p => (p.lessons || []).length).length > 1;
    for (const { L, p } of due.filter(d => d.L.start === due[0].L.start)) {
      const mins = L.start - m;
      await self.registration.showNotification(mins < 1 ? `⏰ Lesson now — ${L.label}` : `⏰ Lesson in ${mins} minute${mins === 1 ? '' : 's'} — ${L.label} at ${fmtMin(L.start)}`, {
        body: [L.title, L.body, many && p.school ? p.school : ''].filter(Boolean).join(' · '), ...NICON,
        tag: `lesson-${L.wd}-${L.start}`, renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800], data: { url: p.url || '/' } });
    }
    // 2. then a NEW TIMETABLE or a TEST, if the service has one for this phone
    const notes = await askNotes(plan).catch(() => []), fresh = notes.filter(n => n.kind !== 'test' && !isRv(n)), revs = notes.filter(isRv);
    if (notes.some(n => n.kind === 'test')) await self.registration.showNotification('✓ PREPFIX alerts work on this phone', { body: `This test arrived at ${fmtMin(m)}. New timetable alerts come the same way.`, ...NICON,
      tag: 'prepfix-test', renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800], data: { url: (plan && plan.url) || '/' } });
    // 3. Cyrus's own phone (owner mode): a teacher has written a review
    if (revs.length) { const po = plans.find(p => p.code === revs[0].school) || plan || {};
      await self.registration.showNotification(revs.length === 1 ? '⭐ New review' : `⭐ ${revs.length} new reviews`, { body: revs.map(n => n.title).join('\n') + '\nTap to read and reply.', ...NICON,
        tag: 'review', renotify: true, vibrate: [200, 100, 200], data: { url: po.url || '/', reviews: true } }); }
    if (fresh.length) {
      const names = [...new Set(fresh.map(n => n.title).filter(Boolean))], p2 = plans.find(p => fresh.some(n => n.school && n.school === p.code)) || plan || {};
      await self.registration.showNotification(`🆕 New timetable published${p2.school ? ' · ' + p2.school : ''}`, { body: `${names.join(', ') || 'A new timetable'} is ready. Tap to open it and add your lessons for reminders.`, ...NICON,
        tag: 'newtt', renotify: true, vibrate: [200, 100, 200], data: { url: p2.url || '/' } });
      try { (await clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage({ type: 'newtt' })); } catch (e) { }   // an open app updates at once
    }
    if (!due.length && !notes.length) await self.registration.showNotification('⏰ Your next lesson starts soon', { body: 'Open PREPFIX Timetables to see it.', ...NICON,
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
      for (const p of plans) if (Array.isArray(p.alarms)) await fetch(p.push + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), alarms: p.alarms, school: p.code, teacher: p.who || '', news: p.news !== false }) }).catch(() => { });
    } catch (e) { }
  })());
});
