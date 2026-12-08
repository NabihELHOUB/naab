// Garde l'appli elle-même sur le téléphone (elle s'ouvre même sans réseau), sans jamais effacer le cache des photos.
// 2.7 : copie locale d'abord (ouverture instantanée), mise à jour en arrière-plan. Une nouvelle publication change V :
// le nouveau service worker s'installe, prend la main, et l'appli se recharge d'elle-même (app.js, « controllerchange »).
const V = 'naab-20261208175707';
const GARDER = new Set([V, 'naab-photos-v1']);
const FICHIERS = ['./', 'index.html', 'styles.css', 'app.js', 'demo.js', 'manifest.webmanifest', 'img/perso-buste.jpg', 'img/perso-detoure.png', 'img/avatar.jpg', 'img/icone-180.png', 'img/icone-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => !GARDER.has(x)).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\.(mp4|webm|mov)$/i.test(u.pathname)) return; // vidéos : Safari demande des morceaux (Range), laisser le navigateur faire
  const reseau = fetch(e.request.url, { cache: 'no-store' }).then(r => {
    if (r && r.ok) { const c = r.clone(); return caches.open(V).then(x => x.put(e.request, c)).then(() => r, () => r); }
    return r;
  });
  e.waitUntil(reseau.then(() => { }, () => { }));
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(copie => copie
    || reseau.catch(() => e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
