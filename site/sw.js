const C='ea-planner-01d81a5c';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.webmanifest','icon-192.png','icon-512.png','hijri.txt'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ea-planner-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;e.respondWith(fetch(e.request).catch(()=>caches.open(C).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true}))))});
self.addEventListener('push',e=>e.waitUntil((async()=>{let d={};try{d=await(await(await caches.open('nada-rem')).match('./__rem')).json()}catch{}
const m=Math.floor(Date.now()/60000),L=(d.L||[]).filter(x=>x.at<=m+1&&x.at>m-15);try{await(await caches.open('nada-got')).put('./__got',new Response(''+Date.now()))}catch{}const o={vibrate:[200,100,200],icon:'icon-192.png',badge:'icon-192.png',lang:'ar',dir:d.dir||'rtl'};
if(!L.length)return self.registration.showNotification(d.ti||'ندى تذكّرك',{...o,body:d.g||'نشوف مهام اليوم؟',tag:'nada'});
const seen=await self.registration.getNotifications();await Promise.all(L.filter(x=>!seen.some(y=>y.tag==x.t)).map(x=>self.registration.showNotification(d.ti,{...o,body:x.t,tag:x.t})))})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(l=>l[0]?l[0].focus():clients.openWindow('./')))});
