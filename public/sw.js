// Cache only a language preference. Club records always require a live connection.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{if(event.data?.type==='language'&&['pt-PT','en'].includes(event.data.language))event.waitUntil(caches.open('van-preferences').then(cache=>cache.put('/__language',new Response(event.data.language))));});
self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(async()=>{
 const preference=await caches.match('/__language'),english=preference&&(await preference.text())==='en';
 return new Response(`<!doctype html><html lang="${english?'en':'pt-PT'}"><meta name="viewport" content="width=device-width"><title>${english?'Offline · Club Van':'Sem ligação · Carrinha Aboua'}</title><body style="font:18px system-ui;padding:40px;background:#262626;color:white"><h1>${english?'You’re offline':'Estás sem ligação'}</h1><p>${english?'Connect to the internet to check availability and record van usage.':'Liga-te à internet para consultar a disponibilidade e registar a utilização da carrinha.'}</p><button style="font:inherit;background:#c60028;color:white;border:0;border-radius:8px;padding:12px 20px" onclick="location.reload()">${english?'Try again':'Tentar novamente'}</button></body></html>`,{headers:{'Content-Type':'text/html;charset=utf-8'}});
}));});
