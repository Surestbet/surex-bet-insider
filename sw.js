const CACHE='surex-bet-insider-v182';
const CORE=['./','./index.html','./manifest.webmanifest','./assets/surex-app-icon.svg','./assets/surex-notification-badge.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;if(e.request.mode==='navigate'||u.pathname.endsWith('/index.html')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(c=>c||caches.match('./index.html'))));return}e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(cache=>cache.put(e.request,copy))}return r}))) });
self.addEventListener('push',event=>{
 let data={title:'SUREX BET INSIDER',body:'A new update is available.',url:'./'};
 try{if(event.data)data={...data,...event.data.json()}}catch(_){try{data.body=event.data.text()}catch(__){}}
 event.waitUntil(self.registration.showNotification(data.title||'SUREX BET INSIDER',{
  body:data.body||'A new update is available.',
  icon:'./assets/surex-app-icon.svg',
  badge:'./assets/surex-notification-badge.svg',
  data:{url:data.url||'./'},
  tag:data.tag||'surex-bet-insider-update',
  renotify:true
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||'./',self.location.origin).href;
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  for(const client of list){if(new URL(client.url).origin===self.location.origin){client.navigate(target);return client.focus()}}
  return clients.openWindow(target);
 }));
});
