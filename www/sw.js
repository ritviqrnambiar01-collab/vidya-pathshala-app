
const CACHE = 'vidya-pathshala-v3-kannada';

const ASSETS = [
    './',
    './index.html',
    './app.js',
    './study_data.json',
    './formulas.json',
    './textbooks.json',
    './quiz_class10.json',
    './quiz_samples.json',
    './kannada_pack.json',
    './manifest.json',
    './icon.svg'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE).then(cache => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys
                    .filter(key => key !== CACHE)
                    .map(key => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request).then(cached => {
            if (cached) return cached;

            return fetch(event.request).then(response => {
                if (response.ok) {
                    const copy = response.clone();

                    caches.open(CACHE).then(cache =>
                        cache.put(event.request, copy)
                    );
                }

                return response;
            }).catch(() => caches.match('./index.html'));
        })
    );
});
