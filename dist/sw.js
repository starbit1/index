// No offline storage of sessions, payment requests, prices or balances.
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(clients.openWindow(new URL('./#pro',self.registration.scope).href))
})
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.mode!=='navigate'||u.origin!==self.location.origin||u.pathname.endsWith('auth.html'))return
 e.respondWith(fetch(e.request).catch(()=>new Response('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>STARBIT offline</title><body style="font:18px system-ui;background:#053737;color:white;margin:12%"><h1>STARBIT</h1><p>You’re offline. Reconnect and check your wallet history before retrying a payment.</p><a style="color:#50f5cf" href="./">Retry</a>',{headers:{'Content-Type':'text/html;charset=utf-8'},status:503})))
})
