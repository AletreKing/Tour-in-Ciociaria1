/* Service worker minimo di Ciociaria da scoprire: serve perché il telefono installi il gioco come app.
   Non mette niente in cache (così si vede sempre l'ultima versione); senza rete mostra un avviso. */
self.addEventListener('install',function(e){self.skipWaiting();});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(e){
  if(e.request.mode!=='navigate')return;
  e.respondWith(fetch(e.request).catch(function(){
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ciociaria da scoprire</title>'+
      '<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#7b1e3a;color:#fff;text-align:center;padding:24px">'+
      '<div><h1 style="margin:0 0 8px">Ciociaria da scoprire</h1><p>Per giocare serve la connessione a internet.<br>Riprova appena sei online.</p></div>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
  }));
});
