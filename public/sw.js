const CACHE='quill-shell-v1';
const SHELL=['/','/privacy.html','/manifest.json','/quill.svg','/quill-192.png','/quill-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('quill-shell-')&&key!==CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  const url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')) return;
  if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/privacy.html')){
    event.respondWith(fetch(req).catch(async()=>await caches.match(url.pathname) || Response.error()));
  }else if(SHELL.includes(url.pathname)){
    event.respondWith(caches.match(url.pathname).then(cached=>cached||fetch(req)));
  }
});
