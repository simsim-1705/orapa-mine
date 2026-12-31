// Service worker : le jeu s'ouvre même sans réseau, et prend toujours la version la plus récente quand le réseau est là.
const CACHE = 'orapamine-shell-1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('orapamine-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;   // le script PeerJS (autre domaine) passe directement
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
// Notification reçue du serveur d'envoi, application ouverte ou fermée (aucun coup ni code ne transite).
self.addEventListener('push', e => {
  // Invitation d'un contact : la phrase est composée par le serveur d'envoi ; le toucher ouvre le menu.
  const invite = e.data ? e.data.text() : '';
  if (/ vous a écrit\.$/.test(invite)) {
    e.waitUntil(self.registration.showNotification('Orapa Mine', { body: invite, icon: 'icons/icon-192.png', tag: 'message' }));
    return;
  }
  if (/ vous propose /.test(invite)) {
    e.waitUntil(self.registration.showNotification('Nos jeux', { body: invite, icon: 'icons/icon-192.png', tag: 'invitation', data: { url: '/' } }));
    return;
  }
  // Seul le rappel quotidien porte un texte (chiffré pour ce téléphone) ; un coup de partie arrive vide.
  const txt = e.data ? e.data.text() : '';
  e.waitUntil(self.registration.showNotification('Orapa Mine', { body: txt || 'Du nouveau dans votre partie : à vous.', icon: 'icons/icon-192.png', tag: txt ? 'orapamine-daily' : 'orapamine-turn', renotify: true }));
});
// Un toucher sur la notification de tour ramène au jeu.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.notification.data && e.notification.data.url) { e.waitUntil(self.clients.openWindow(e.notification.data.url)); return; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  }));
});
