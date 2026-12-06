// Operational data is always fetched online and never stored in the service worker cache.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Van Manager · Offline</title><body style="font:18px system-ui;padding:40px;background:#102b30;color:white"><h1>You’re offline</h1><p>Connect to the internet to check availability and record van usage.</p><button onclick="location.reload()">Try again</button>',{headers:{'Content-Type':'text/html'}})));});
