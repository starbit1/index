(()=>{
 const read=(k,f)=>{try{return localStorage.getItem('sb.'+k)||f}catch{return f}}
 const write=(k,v)=>{try{localStorage.setItem('sb.'+k,v)}catch{}}
 const palette=['Light','Dark','AMOLED'],root=document.documentElement
 const theme=read('theme','Light')
 root.dataset.theme=palette.includes(theme)?theme:'Light'
 const paths={
 Home:'M3 10l9-7 9 7v10h-6v-6H9v6H3Z',Markets:'M4 19V9m5 10V4m6 15v-7m5 7V7',Charts:'M3 4v16h18M6 14l5-6 4 4 6-8',Trade:'M3 7h17l-4-4M21 17H4l4 4',P2P:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2a7 5 0 0 1 14 0v2m0-17a4 4 0 0 1 0 7m3 4q3 1 3 6',Wallet:'M20 7H5a2 2 0 0 1 0-4h12v4M3 5v14q0 2 2 2h15V7m0 5h-6v4h6',More:'M3 6h18M3 12h18M3 18h18',Activity:'M2 12h5l3-8 4 16 3-8h5',Pay:'M3 4h18v16H3zm0 5h18M7 15h4',Settings:'M4 7h8m5 0h3M4 17h3m5 0h8M12 5h5v4h-5zm-5 10h5v4H7Z',Alerts:'M5 11a7 7 0 0 1 14 0v3l2 3H3l2-3zm5 10h4',Demo:'M3 5h18v14H3zM8 12h8',Admin:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6zM8 12l3 3 5-6'}
 const glyph=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name]||paths.Home)+'"/></svg>'
 const links=[['Lite','./#lite'],['Pro','./#pro'],['Business','business.html']]
 let promptInstall
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e})
 const context=()=>window.starbit?.id||'guest'
 const alerts=()=>{try{return JSON.parse(read('alerts.'+context(),'[]')).filter(x=>typeof x==='string').slice(0,30)}catch{return []}}
 window.sb={glyph,read,write,notify(msg){
   write('alerts.'+context(),JSON.stringify([msg,...alerts()].slice(0,30)))
   document.getElementById('bell')?.classList.add('unread')
   if(read('notify')==='yes'&&window.Notification?.permission==='granted'&&navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>r.showNotification('STARBIT',{body:msg,icon:'Icon.svg'})).catch(()=>{})
 }}
 function mount(){
  const head=document.querySelector('header'),dashboard=!!head?.querySelector('.head')
  if(!head)return
  const box=document.createElement('div')
  box.id='utilities'
  box.innerHTML='<div class="modes">'+links.map(([l,h])=>'<a href="'+h+'">'+l+'</a>').join('')+'</div><button id=bell aria-label="Notifications">'+glyph('Alerts')+'</button><button id=preferences aria-label="Appearance and app settings">'+glyph('Settings')+'</button>'
  head.querySelector('#identity').before(box)
  const highlight=()=>{
    const mode=location.pathname.endsWith('business.html')?2:location.hash==='#pro'?1:0
    box.querySelectorAll('a').forEach((a,i)=>a.classList.toggle('current',mode===i))
  }
  highlight();window.addEventListener('hashchange',highlight);window.addEventListener('starbit-mode',highlight);if(dashboard)box.querySelector('a').onclick=e=>{e.preventDefault();go(0)}
  const dlg=document.createElement('dialog')
  dlg.id='preferencesDialog';document.body.append(dlg)
  function open(title){
    dlg.innerHTML='<div class="row"><h2>'+title+'</h2><button aria-label="Close" class="dismiss">×</button></div>'
    dlg.querySelector('button').onclick=()=>dlg.close()
    if(!dlg.open)dlg.showModal()
  }
  document.getElementById('bell').onclick=e=>{
   e.currentTarget.classList.remove('unread');open('Notifications')
   const messages=alerts()
   for(const m of messages.length?messages:['No alerts yet. Set a price trigger in Pro.']){
    const p=document.createElement('p');p.textContent=m;dlg.append(p)
   }
   if(messages.length){const b=document.createElement('button');b.textContent='Clear notifications';b.onclick=()=>{write('alerts.'+context(),'[]');dlg.close()};dlg.append(b)}
  }
  window.addEventListener('starbit-user',()=>{dlg.close();document.getElementById('bell').classList.remove('unread')})
  document.getElementById('preferences').onclick=()=>{
   open('App settings')
   dlg.insertAdjacentHTML('beforeend','<h3>Appearance</h3><div id=themes>'+palette.map(t=>'<button aria-pressed="'+(root.dataset.theme===t)+'">'+t+'</button>').join('')+'</div><h3>Price notifications</h3><p>Triggers run while the dashboard is visible. Device notifications can appear on your lock screen.</p><button id=notifyPref></button><h3>Install on your phone</h3><p id=installHelp>In Chrome, open ⋮ and choose Add to Home screen. On iOS, use Share → Add to Home Screen.</p><button id=installNow>Install STARBIT</button><p><a href="business.html">STARBIT Pay</a> · <a href="admin.html">Admin access</a></p>')
   dlg.querySelectorAll('#themes button').forEach(b=>b.onclick=()=>{
     root.dataset.theme=b.textContent;write('theme',b.textContent)
     dlg.querySelectorAll('#themes button').forEach(t=>t.setAttribute('aria-pressed',t===b))
   })
   const n=dlg.querySelector('#notifyPref')
   const active=()=>read('notify')==='yes'&&window.Notification?.permission==='granted'
   function label(){n.textContent=active()?'Disable device notifications':'Enable device notifications'}
   label()
   n.onclick=async()=>{
    if(active()){write('notify','no');label();return}
    try{
     if(!navigator.serviceWorker||!window.Notification||await Notification.requestPermission()!=='granted')throw Error()
     write('notify','yes');label();window.sb.notify('Device alerts enabled')
    }catch{n.textContent='Unavailable · check browser permissions'}
   }
   const install=dlg.querySelector('#installNow');install.hidden=!promptInstall
   install.onclick=async()=>{await promptInstall.prompt();promptInstall=null;install.hidden=true}
  }
  if(dashboard){
   const help=document.createElement('button')
   help.id='guide';help.setAttribute('aria-label','Open Nova guide')
   help.innerHTML='<img src="Icon.svg" width="26" alt=""> Nova'
   help.onclick=()=>{
    open('Nova · Quick guide')
    dlg.insertAdjacentHTML('beforeend','<p>Choose a topic for a short walkthrough.</p><details><summary>How do I send to a username?</summary><p>Open Live wallet in a Base wallet browser. Connect, select Send and look up the recipient’s STARBIT ID. Confirm the full address with them before signing.</p><a href="live.html">Live wallet →</a></details><details><summary>How do I request USDC?</summary><p>Claim a username, link your Base wallet under My profile, then create an invoice from Business. Only acknowledge a payment after you verify it independently.</p><a href="business.html">Create a request →</a></details><details><summary>Which funds are real?</summary><p>Lite and Pro trades use demo balances. Your wallet signs real Base transactions. Never give a recovery phrase to another person or a website.</p></details><details><summary>How do I change the layout?</summary><p>Choose Customize above your dashboard to move or hide a widget. Use More to change navigation, or the three dots beside the balance actions to choose shortcuts.</p></details>')
   }
   document.body.append(help)
  }
  if(navigator.serviceWorker&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
 }
 document.addEventListener('DOMContentLoaded',mount)
})()
