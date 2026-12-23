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
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return clients.openWindow ? clients.openWindow(url) : null;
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
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const plans = await reminderPlans(), plan = plans.find(p => p.push) || plans[0] || null;
    // a NEW TIMETABLE alert? (the service keeps a short note for this phone; no note = a lesson reminder)
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (plan && plan.push && sub) {
        const r = await fetch(plan.push + '/what', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) });
        const j = await r.json(), notes = (j && j.notes) || [];
        if (notes.length) {
          const names = [...new Set(notes.map(n => n.title).filter(Boolean))];
          const p2 = plans.find(p => notes.some(n => n.school && n.school === p.code)) || plan;
          await self.registration.showNotification(`🆕 New timetable published${p2.school ? ' · ' + p2.school : ''}`, {
            body: `${names.join(', ') || 'A new timetable'} is ready. Tap to open it.`, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
            tag: 'newtt', renotify: true, vibrate: [200, 100, 200], data: { url: p2.url || '/' } });
          try { (await clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage({ type: 'newtt' })); } catch (e) { }   // an open app updates at once
          return;
        }
      }
    } catch (e) { }
    const now = new Date(), wd = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
    const fmt = mm => { const h = Math.floor(mm / 60); return `${h > 12 ? h - 12 : h}:${String(mm % 60).padStart(2, '0')}`; };
    const due = [];
    for (const p of plans) for (const x of (p.lessons || [])) if (x.wd === wd && x.start - m >= 1 && x.start - m <= 17) due.push({ L: x, p });
    due.sort((a, b) => a.L.start - b.L.start);
    if (!due.length) {
      await self.registration.showNotification('⏰ Your next lesson starts soon', { body: 'Open PREPFIX Timetables to see it.', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
        tag: 'lesson-next', renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800], data: { url: (plan && plan.url) || '/' } });
      return;
    }
    const first = due[0].L.start, many = plans.filter(p => (p.lessons || []).length).length > 1;
    for (const { L, p } of due.filter(d => d.L.start === first)) {
      const mins = L.start - m;
      await self.registration.showNotification(`⏰ Lesson in ${mins} minute${mins === 1 ? '' : 's'} — ${L.label} at ${fmt(L.start)}`, {
        body: [L.title, L.body, many && p.school ? p.school : ''].filter(Boolean).join(' · '), icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
        tag: `lesson-${p.code || ''}-${L.wd}-${L.start}`, renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 800], data: { url: p.url || '/' } });
    }
  })());
});
