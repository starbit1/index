(()=>{
 const el=id=>document.getElementById(id)
 const tools=document.createElement('dialog')
 tools.id='library2';tools.setAttribute('aria-label','Help and education');document.body.append(tools)
 const lessons='<details open><summary>What is a wallet?</summary><p>A wallet controls keys used to sign transactions. Watch-only addresses show public balances. Practice balances exist only in this browser and cannot be withdrawn.</p></details><details><summary>Transfers, fees and networks</summary><p>Base and Optimism are different networks. Always match the asset and network at both ends. Network fees vary, and rollups can include additional costs. STARBIT practice transfers have no fee or real recipient.</p></details><details><summary>Prices and currency</summary><p>Markets show Kraken quotes when available. Sample and delayed prices are labelled. Regional conversions use fixed estimates and are not bank rates. In Pro, limit and stop triggers run only with this dashboard open and visible.</p></details><details><summary>Payments and remittances</summary><p>Local bank deposits, cash withdrawals and international remittances are unavailable. Never transfer money in response to a listing, QR or a promise to unlock funds.</p></details>'
 function help(k){
  tools.innerHTML='<div class=row><h2>'+(k==='learn'?'Learning centre':'Help & safety')+'</h2><button class=dismiss aria-label="Close">×</button></div>'+(k==='learn'?lessons:'<p>Keep recovery words and codes private. STARBIT support will never ask for them.</p><p>Use Report beside a listing or message to open a case. If a payment appears stuck, check the original transaction on its network before trying again.</p><a href="mailto:information.starbit@gmail.com">Contact STARBIT support</a>')+'<p><button class=plain id=nextHelp></button></p>'
  tools.querySelector('button').onclick=()=>tools.close()
  el('nextHelp').textContent=k==='learn'?'Help & safety':'Learning centre'
  el('nextHelp').onclick=()=>help(k==='learn'?'help':'learn')
  if(!tools.open)tools.showModal()
 }
 document.addEventListener('click',e=>{const k=e.target.closest('[data-extra]')?.dataset.extra;if(k)help(k)})
 const path=location.pathname
 if(!document.body.classList.contains('home')&&!path.endsWith('admin.html')){
  const nav=document.createElement('nav');nav.className='dock2';nav.setAttribute('aria-label','Main navigation')
  nav.innerHTML=['Home','Markets','Trade','P2P','Wallet'].map((l,i)=>{
   const url=['./#lite','./#markets','./#trade','members.html','wallet.html'][i]
   return '<a href="'+url+'" '+(path.endsWith(url)?'aria-current="page"':'')+'>'+sb.glyph(l)+l+'</a>'
  }).join('')
  document.body.append(nav)
 }
 const bind=()=>{
 const guide=el('guide')
 if(!guide)return
 guide.hidden=sb.read('nova.hidden','0')==='1'
 guide.title='Ask Nova · Drag to move'
 function place(x,y){
  const l=Math.max(8,Math.min(innerWidth-guide.offsetWidth-8,x))
  const t=Math.max(8,Math.min(innerHeight-guide.offsetHeight-(innerWidth<=980?83:10),y))
  Object.assign(guide.style,{left:l+'px',top:t+'px',bottom:'auto',right:'auto'})
 }
 function restore(){try{const p=JSON.parse(sb.read('nova.position','null'));if(p&&p.every(Number.isFinite))place(...p)}catch{}}
 restore();window.addEventListener('resize',restore)
 let drag,moved=false
 guide.onpointerdown=e=>{
  const {left,top}=guide.getBoundingClientRect()
  drag={x:e.clientX,y:e.clientY,left,top};moved=false;guide.setPointerCapture(e.pointerId)
 }
 guide.onpointermove=e=>{
  if(!drag)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)>6)moved=true
  if(moved)place(drag.left+dx,drag.top+dy)
 }
 guide.onlostpointercapture=()=>{if(drag&&moved)sb.write('nova.position',JSON.stringify([guide.offsetLeft,guide.offsetTop]));drag=null}
 guide.addEventListener('click',e=>{if(moved&&e.detail){e.stopImmediatePropagation();moved=false}},true)
 }
 window.addEventListener('DOMContentLoaded',bind)
 window.addEventListener('sb-settings',()=>{
  const guide=el('guide')
  el('simplePrefs').innerHTML='<div class=pref2><button class=plain data-extra="learn">Learn</button><button class=plain data-extra="help">Support</button>'+(guide?'<button class=plain id=toggleNova></button><button class=plain id=resetNova>Reset position</button>':'')+'</div>'
  if(!guide)return
  const label=()=>el('toggleNova').textContent=guide.hidden?'Show Nova':'Hide Nova'
  el('toggleNova').onclick=()=>{guide.hidden=!guide.hidden;sb.write('nova.hidden',guide.hidden?'1':'0');label()}
  el('resetNova').onclick=()=>{sb.write('nova.position','null');guide.removeAttribute('style')}
  label()
 })
 const account=el('accountDialog')
 if(account)new MutationObserver(()=>{
  if(!account.querySelector('.bannerProfile')||el('accountExtras'))return
  const row=document.createElement('div');row.className='pref2';row.id='accountExtras'
  row.innerHTML='<button class=plain id=fromProfile>Settings</button><button class=plain data-extra="help">Support</button><a href="./#activity">Activity</a>'
  account.append(row);el('fromProfile').onclick=()=>{account.close();el('preferences').click()}
 }).observe(account,{childList:true})
})()
