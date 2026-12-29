// Built beside index.html. Each release keeps its own complete, self-contained page.
const version='ee0d6fdc219eab1c7113'
const root=self.registration.scope
const prefix='lax-pax:'+new URL(root).pathname+':'
const cacheName=prefix+version
const entry=new URL('index.html',root).href

let downloading
function download(response){
  downloading??=storeRelease(response).finally(()=>{downloading=null})
  return downloading
}
async function storeRelease(response){
  response??=await fetch(entry+'?build='+version,{cache:'no-store'})
  if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))throw Error('Missing game')
  // Read only the header and trailer as text. The browser can spool the
  // decoded bundle to disk without holding another full string in JS.
  const body=await response.blob()
  const header=await body.slice(0,512).text()
  const tail=await body.slice(-128).text()
  if(body.size!==11971860||!header.includes('<meta name="lax-release" content="'+version+'">')||!tail.trimEnd().endsWith('</html>'))throw Error('Incomplete or mismatched release')
  const headers=new Headers(response.headers)
  headers.delete('content-encoding')
  headers.delete('content-length')
  const cache=await caches.open(cacheName)
  await cache.put(root,new Response(body,{headers}))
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
    const saved=await caches.match(root,{cacheName}).catch(()=>null)
    if(saved)return saved
    try{
      const response=await fetch(request)
      if(!response.ok)throw Error('Game unavailable')
      // When a phone evicts the offline copy, repair it with this navigation
      // instead of downloading the entire narrated game a second time.
      if(!downloading)event.waitUntil(download(response.clone()).catch(()=>{}))
      return response
    }catch{
      return new Response('<meta name="viewport" content="width=device-width,initial-scale=1"><title>Lax Pax</title><body style="background:#fff8eb;color:#174d75;font:18px/1.5 system-ui;padding:8vw"><h1>Lax Pax</h1><p>Your offline copy is missing. Reconnect and try again. Keep site data so your browser can reopen any saved progress.</p><button style="font:inherit;padding:12px 24px" onclick="location.reload()">Try again</button><script>addEventListener("online",()=>setTimeout(()=>location.reload(),2000),{once:true})</script>',{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})
    }
  })())
})
self.addEventListener('message',event=>{
  if(event.data!=='offline-status'||!event.ports[0])return
  event.waitUntil((async()=>{
    try{
      const cache=await caches.open(cacheName)
      if(!(await cache.keys(root)).length)await download()
      event.ports[0].postMessage(version)
    }catch{event.ports[0].postMessage(null)}
  })())
})
