// Don't Eat Me! service worker: opens instantly from the phone's cache, updates in the background.
const V='dem-v12',SHELL=['./','manifest.json','icon-192.png','icon-512.png','lib/three.min.js','lib/fonts.css','lib/baloo-2-latin.woff2','lib/baloo-bhaijaan-2-arabic.woff2','lib/baloo-bhaijaan-2-latin.woff2','lib/cairo-arabic.woff2','lib/cairo-latin.woff2','lib/nunito-latin.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
function save(r,res){if(res&&(res.ok||res.type==='opaque')){const c=res.clone();caches.open(V).then(ch=>ch.put(r,c));}return res;}
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.pathname.startsWith('/api/')||u.pathname.startsWith('/pad')||u.pathname.startsWith('/home'))return;
  const cdn=/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(u.host);
  if(u.origin!==location.origin&&!cdn)return;
  if(cdn){ // libraries and fonts never change: cache first
    e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>save(r,res))));return;
  }
  // game files: answer from cache right away, fetch the new version in the background for next time
  const page=r.mode==='navigate';
  e.respondWith(caches.match(page?'./':r).then(m=>{
    const net=fetch(r,{cache:'no-cache'}).then(res=>{
      // a new version of the game arrived: tell the page so it can refresh
      if(page&&m&&res.ok&&res.headers.get('etag')&&res.headers.get('etag')!==m.headers.get('etag'))self.clients.matchAll().then(cs=>cs.forEach(c=>c.postMessage({type:'dem-update'})));
      return save(page?new Request('./'):r,res);
    }).catch(()=>m);
    if(m){e.waitUntil(net);return m;}
    return net.then(x=>x||caches.match('./'));
  }));
});
