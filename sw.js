const CACHE_NAME = 'mbridge-v1';
const ASSETS = [
  '/',
  '/login.html',
  '/teacher.html',
  '/surveillant.html',
  'https://cdn.tailwindcss.com',
  // Add other local assets here
];

// Install: Save assets to local phone storage
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
});

// Fetch: Try network, if fails, use Cache
self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-attendance') {
    event.waitUntil(sendReportsToServer());
  }
});

async function sendReportsToServer() {
  const reports = await getAllFromIndexedDB('outbox');
  for (const report of reports) {
      await fetch('/api/teacher/attendance', {
          method: 'POST',
          body: JSON.stringify(report)
      });
      // Delete from local after success
      await deleteFromIndexedDB('outbox', report.id);
  }
}