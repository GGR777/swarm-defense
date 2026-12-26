'use strict'
// 仅缓存本游戏已访问的入口，版本参数不同的链接独立加载。
const scope=new URL(self.registration.scope)
const storage='swarm-start-'+scope.pathname
function isEntry(href){
 const u=new URL(href)
 return u.origin===scope.origin&&(u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html')&&
   (!u.search||/^\?v=[a-z0-9_-]{1,48}$/i.test(u.search))
}
async function save(key,response){
 if(!response.ok||response.redirected||!/^text\/html/i.test(response.headers.get('Content-Type')||''))return
 const cache=await caches.open(storage)
 await cache.put(key,response)
 const keys=await cache.keys()
 for(const old of keys.slice(0,-3))await cache.delete(old)
}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('message',e=>{
 if(e.data!=='remember'||!e.source||!isEntry(e.source.url))return
 const key=e.source.url
 e.waitUntil(fetch(key,{cache:'force-cache',priority:'low'}).then(r=>save(key,r)).catch(()=>{}))
})
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||r.mode!=='navigate'||!isEntry(r.url))return
 const stored=caches.open(storage).then(c=>c.match(r.url)).catch(()=>null)
 const fresh=fetch(r)
 e.waitUntil(fresh.then(response=>save(r.url,response.clone())).catch(()=>{}))
 e.respondWith(stored.then(old=>{
  if(!old)return fresh
  if(r.cache==='reload')return Promise.race([fresh.then(res=>res.ok?res:old).catch(()=>old),new Promise(done=>setTimeout(()=>done(old),450))])
  return old
 }))
})
