// Lets the game start without a network, and be installed as an app. The network always comes
// first, so nobody plays an old version by accident; the copy kept here is one whole build,
// never a mixture of two.
const NAME = 'celestial-';
const text = async (path) => (await fetch(path, { cache: 'no-store' })).text();
async function keep() {
  const info = await text('./build-info.json'),
    names = (await caches.keys()).filter((name) => name.startsWith(NAME));
  for (const name of names) {
    const kept = await (await caches.open(name)).match('./build-info.json');
    if (kept && (await kept.text()) === info) return;
  }
  const fresh = NAME + Date.now(),
    cache = await caches.open(fresh);
  try {
    // While a release spreads, some servers still answer with the old files: check each one.
    const store = async ([path, { sha256 }]) => {
      const reply = await fetch(path, { cache: 'no-cache' }),
        digest = await crypto.subtle.digest('SHA-256', await reply.clone().arrayBuffer()),
        hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      if (!reply.ok || hash !== sha256) throw new Error(`${path} does not match this build`);
      if (path === 'index.html') await cache.put('./', reply.clone());
      await cache.put(path, reply);
    };
    const assets = Object.entries(JSON.parse(info).assets).filter(([path]) => path[0] !== '.');
    for (let i = 0; i < assets.length; i += 8) await Promise.all(assets.slice(i, i + 8).map(store));
    // Written last: a copy without it is unfinished.
    await cache.put('./build-info.json', new Response(info));
  } catch (error) {
    await caches.delete(fresh);
    throw error;
  }
  await Promise.all(names.map((name) => caches.delete(name)));
}
async function kept(request) {
  const path = request.mode === 'navigate' ? './' : request;
  return (await caches.match(path, { ignoreSearch: true })) || Response.error();
}
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(keep());
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
// The page asks once it is running, when the network is quiet again.
self.addEventListener('message', (event) => {
  if (event.data === 'keep') event.waitUntil(keep().catch(() => {}));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(request).catch(() => kept(request)));
});
