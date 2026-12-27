// Precache only the versioned app shell and maps. Weather and location queries stay out of CacheStorage.
import { readdirSync, writeFileSync } from 'node:fs'
const files = [
  '/',
  '/manifest.webmanifest',
  '/manifest-en.webmanifest',
  '/mark.svg',
  '/sky.webp',
  '/icon-192.png',
  '/icon-512.png',
]
for (const folder of ['maps', 'assets'])
  for (const name of readdirSync('dist/' + folder)) files.push('/' + folder + '/' + name)
writeFileSync(
  'dist/sw.js',
  `
const cacheName='orbit-weather-${Date.now()}'
const files=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const old=(await caches.keys()).filter(n=>n.startsWith('orbit-weather-')&&n!==cacheName)
  await Promise.all(old.map(n=>caches.delete(n)))
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==self.location.origin||!files.includes(url.pathname))return
  e.respondWith(caches.open(cacheName).then(async c=>(await c.match(url.pathname))||fetch(e.request)))
})
`,
)
