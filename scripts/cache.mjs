import fs from 'node:fs'
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter((f) => fs.statSync('dist/' + f).isFile() && f !== 'sw.js')
  .map((f) => './' + f.replaceAll('\\', '/'))
fs.writeFileSync(
  'dist/sw.js',
  `const name="studio-${Date.now()}",files=${JSON.stringify(['./', ...files])}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)))
self.onmessage=e=>{if(e.data==='activate')self.skipWaiting()}
self.onactivate=e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('studio-')&&k!==name)await caches.delete(k);await clients.claim()})())
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(name).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))}`,
)
