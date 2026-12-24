// Built beside index.html. Each release keeps its own complete, self-contained page.
const version='5986c0fb92ac394fdd40'
const root=self.registration.scope
const prefix='lax-pax:'+new URL(root).pathname+':'
const cacheName=prefix+version
const entry=new URL('index.html',root).href

async function download(){
  const response=await fetch(entry+'?build='+version,{cache:'no-store'})
  if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))throw Error('Missing game')
  const body=await response.clone().text()
  if(!body.includes('<meta name="lax-release" content="'+version+'">')||!body.trimEnd().endsWith('</html>'))throw Error('Incomplete or mismatched release')
  const cache=await caches.open(cacheName)
  await cache.put(root,response)
}
self.addEventListener('install',event=>{
  event.waitUntil(download().then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    await self.clients.claim()
    for(const name of await caches.keys()){
      if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
    }
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||request.mode!=='navigate')return
  const url=new URL(request.url)
  url.search=''
  url.hash=''
  if(url.href!==root&&url.href!==entry)return
  event.respondWith((async()=>{
    const saved=await caches.match(root,{cacheName})
    return saved||fetch(request)
  })())
})
self.addEventListener('message',event=>{
  if(event.data!=='offline-status'||!event.ports[0])return
  event.waitUntil((async()=>{
    try{
      if(!await caches.match(root,{cacheName}))await download()
      event.ports[0].postMessage(version)
    }catch{event.ports[0].postMessage(null)}
  })())
})
