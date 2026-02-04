const CACHE_NAME = 'accounting-app-v3-enhanced';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './icons/icon.png',
  './js/jspdf.umd.min.js',
  './js/jspdf.plugin.autotable.min.js',
  './js/chart.min.js'
];

// Install event - cache all assets
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching all assets');
      return cache.addAll(ASSETS);
    }).then(() => {
      console.log('[Service Worker] Installation complete');
      return self.skipWaiting();
    })
  );
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME)
           .map((key) => {
             console.log('[Service Worker] Deleting old cache:', key);
             return caches.delete(key);
           })
      );
    }).then(() => {
      console.log('[Service Worker] Activation complete');
      return self.clients.claim();
    })
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Skip data: URLs (for PDF downloads)
  if (url.protocol === 'data:') {
    return;
  }
  
  // Skip chrome-extension: URLs
  if (url.protocol === 'chrome-extension:') {
    return;
  }
  
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) {
        console.log('[Service Worker] Serving from cache:', event.request.url);
        return response;
      }
      
      console.log('[Service Worker] Fetching from network:', event.request.url);
      return fetch(event.request).then((fetchResponse) => {
        // Don't cache if not a valid response
        if (!fetchResponse || fetchResponse.status !== 200 || fetchResponse.type !== 'basic') {
          return fetchResponse;
        }
        
        // Clone the response
        const responseToCache = fetchResponse.clone();
        
        caches.open(CACHE_NAME).then((cache) => {
          if (event.request.url.startsWith('http')) {
            console.log('[Service Worker] Caching new resource:', event.request.url);
            cache.put(event.request, responseToCache);
          }
        });
        
        return fetchResponse;
      });
    }).catch((error) => {
      console.error('[Service Worker] Fetch failed:', error);
      // If both cache and network fail, and it's a navigation request
      if (event.request.mode === 'navigate') {
        return caches.match('./index.html');
      }
      throw error;
    })
  );
});

// Message event - for manual cache updates
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log('[Service Worker] Received SKIP_WAITING message');
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    console.log('[Service Worker] Clearing cache...');
    event.waitUntil(
      caches.keys().then((keys) => {
        return Promise.all(keys.map((key) => caches.delete(key)));
      }).then(() => {
        console.log('[Service Worker] Cache cleared');
        return self.clients.claim();
      })
    );
  }
});

console.log('[Service Worker] Script loaded');
