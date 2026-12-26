import QR from 'qrcode'
const app=window.starbit,admin=location.pathname.endsWith('admin.html')
const el=id=>document.getElementById(id),root=el('office'),status=el('status')
const safe=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const day=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
let generation=0,identity=null,tab=0,records=[]
function event(b,fn){
 b.addEventListener('click',async()=>{
  const g=generation
  b.disabled=true;status.textContent=''
  try{await fn()}catch(e){if(g===generation){status.textContent=e.message;status.scrollIntoView({block:'center'})}}finally{b.disabled=false}
 })
}
const on=(id,fn)=>event(el(id),fn)
async function api(action,params){
 const g=generation,result=await app.community(action,params)
 if(g!==generation)throw Error('Account changed.')
 return result
}
const stats=rows=>'<div class="kpis">'+rows.map(([name,value])=>'<section><small>'+safe(name)+'</small><strong>'+safe(value)+'</strong></section>').join('')+'</div>'
const empty=msg=>'<p class="empty">'+msg+'</p>'
function guest(){
 root.innerHTML='<section class="gateway"><img src="Icon.svg" width="58" alt=""><h2>'+(admin?'Restricted access':'Invoices and receipts')+'</h2><p>'+(admin?'Sign in with an authorized administrator account and your authenticator. Set up two-step verification in Profile → Security &amp; devices.':'Sign in to issue a USDC invoice, request payment from a STARBIT ID or open an invoice. Live checkout is paused. Review and share requests without moving funds here.')+'</p><button id="enter">Sign in</button></section>'
 on('enter',()=>{if(app.id)throw Error('Sign out of the local wallet profile first.');app.login()})
}
async function load(force=false){
 if(!force&&identity===app.id)return
 identity=app.id;const g=++generation;records=[];tab=0;status.textContent=''
 if(!app.member)return guest()
 root.innerHTML=empty('Loading workspace…')
 try{
  if(admin)return consoleView(await api('admin'))
  const me=await api('me')
  if(!me.handle){root.innerHTML='<section class=gateway><h2>Set up your STARBIT ID</h2><p>Claim a username in the marketplace and return here to use STARBIT Pay.</p><a href="members.html">Claim username →</a></section>';return}
  const bill=location.hash.match(/^#bill=([0-9a-f]{32})$/)
  if(bill)return details(await api('bill',{id:bill[1]}))
  records=(await api('bills')).items
  business(me)
 }catch(e){if(g!==generation)return;root.innerHTML='<section class=gateway><h2>'+(admin?'Admin access unavailable':'Unable to open workspace')+'</h2><p>'+safe(e.message)+'</p><button id=retry>Retry</button> <a href="./">Dashboard</a></section>';on('retry',()=>load(true))}
}
function business(me){
 const sent=records.filter(x=>x.mine),received=records.filter(x=>!x.mine)
 const total=status=>sent.filter(b=>b.status===status).reduce((s,b)=>s+Number(b.amount),0).toLocaleString('en-US',{maximumFractionDigits:6})
 root.innerHTML=stats([['Open · USDC',total('Open')],['Acknowledged · USDC',total('Acknowledged')],['Requests received',received.length]])+`
 <div class="grid"><section><div class="row"><h2>Payment requests</h2><button class=plain id=refresh>Refresh</button></div>
 <p>Latest 100 requests · Receipts reflect the issuer’s acknowledgement.</p>
 <div class=segments><button id=out>Issued</button><button id=in>Received</button></div><div id=ledger></div></section>
 <section><h2>New invoice</h2><p>Native USDC · Base · Expires after 7 days</p>
 ${me.address?`<p class="recipient">@${safe(me.handle)} · ${safe(me.address)}</p><label>Amount in USDC<input id=amount inputmode=decimal placeholder="0.00"></label><label>Description<input id=memo maxlength=64 placeholder="Island tour"></label>
 <label>Request from STARBIT ID (optional)<input id=person maxlength=21 placeholder="@username"></label>
 <small>Leave blank to share with any signed-in member who has the link. Keep private information off invoices.</small><button class=full id=issue>Create payment link</button>`:'<p>Sign a wallet challenge in My profile to set your receiving address.</p><a href="members.html#profile">Link Base wallet →</a>'}</section></div>`
 const reports=document.createElement('section')
 reports.className='metrics2'
 reports.innerHTML='<div class=row><h2>Invoice report</h2><button class=plain id=reportExport>Export CSV</button></div><p>Issued requests · Latest 100 records · USDC</p><div class=statLines>'+['Open','Acknowledged','Void','Expired'].map(k=>'<div><b>'+k+'</b><span>'+sent.filter(b=>b.status===k).length+' invoices</span><strong>'+total(k)+'</strong></div>').join('')+'</div><small>Acknowledgements are recorded by the issuer. They do not verify settlement.</small>'
 root.append(reports)
 on('reportExport',()=>{
  const csv=['Date,Status,Amount USDC',...sent.map(b=>[new Date(b.time).toISOString(),['Open','Acknowledged','Void','Expired'].includes(b.status)?b.status:'Other',Number(b.amount)].join(','))].join('\n')
  const a=document.createElement('a');a.download='STARBIT-invoices.csv';a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 })
 function ledger(incoming){
   el('out').classList.toggle('active',!incoming);el('in').classList.toggle('active',incoming)
   const list=incoming?received:sent
   el('ledger').innerHTML=list.map(b=>`<a class="record" href="#bill=${b.id}"><span>${safe(b.description)}<small>${day(b.time)} · ${incoming?'@'+safe(b.name):b.recipient==='-'?'Share link':'@'+safe(b.recipient)}</small></span><span>${safe(b.amount)} USDC<small>${safe(b.status)} ↗</small></span></a>`).join('')||empty(incoming?'No incoming requests.':'Create your first invoice to see it here.')
 }
 on('out',()=>ledger(false));on('in',()=>ledger(true));ledger(location.hash==='#received')
 on('refresh',()=>load(true))
 if(me.address)on('issue',async()=>{
  const description=el('memo').value.trim(),amount=el('amount').value.trim(),recipient=el('person').value.trim().replace(/^@/,'').toLowerCase()
  if(!description||!amount)throw Error('Enter an amount and description.')
  const b=await api('issue',{description,amount,recipient});location.hash='bill='+b.id
 })
}
async function details(b){
 const url=new URL('business.html#bill='+b.id,location.href).href
 const acknowledged=b.status==='Acknowledged'
 root.innerHTML=`<section class=sheet><a href="business.html">← Business</a><h2>${acknowledged?'Receipt':'Payment request'}</h2>
 <small>${b.id} · ${day(b.time)}</small><h1>${safe(b.amount)} USDC</h1><b>${safe(b.description)}</b>
 <p>From @${safe(b.name)} · ${b.recipient==='-'?'Share link':'For @'+safe(b.recipient)}</p><p class=recipient>Base · ${safe(b.address)}</p>
 <strong>${safe(b.status)}</strong> · ${b.closed?day(b.closed):'Expires '+day(b.expires)}
 <p>${acknowledged?'The issuer acknowledged payment. This receipt is not independent blockchain confirmation.':'This is a record only. STARBIT checkout is paused. Do not send funds.'}</p>
 <div class=noPrint>${b.status==='Open'?(b.mine?'<button id=paid>Acknowledge payment</button> <button id=void class=plain>Void invoice</button>':'<b>Live checkout unavailable</b>'):''}</div>
 <canvas id=qr></canvas><small>Scan to open this record in STARBIT Pay.</small><div class=noPrint><button id=share>Copy link</button> <button id=print class=plain>Print / Save PDF</button></div></section>`
 on('share',async()=>{await navigator.clipboard.writeText(url);status.textContent='Link copied.'})
 on('print',()=>window.print())
 if(el('paid'))for(const [id,state] of [['paid','Acknowledged'],['void','Void']])on(id,async()=>{
  if(!confirm(id==='paid'?'Have you independently verified the funds in your wallet? This creates a permanent issuer receipt.':'Void this request permanently? This cannot reverse any on-chain transfers.'))return
  await api('finishBill',{id:b.id,status:state});await load(true)
 })
 await QR.toCanvas(el('qr'),url,{width:210,margin:4})
}
function consoleView(data){
 const {people,cases,offers,interest,restricted,events}=data
 root.innerHTML=stats([['Recent members',people.length],['Open cases',cases.filter(r=>['Received','In review'].includes(r.status)).length],['Active listings',offers.length]])+`
 <section><div class=row><h2>Moderation</h2><button class=plain id=reload>Refresh</button></div>
 <p><strong>Risk alerts · ${events.filter(e=>e.operation==='Risk alert').length}</strong> in the latest audit records. Review flagged accounts in the audit log. A warning alone does not establish fraud.</p><p>Latest 100 records in each category. Restrictions prevent new listings, messages and invoices. They do not freeze assets.</p>
 <div class=pref2><button id=pending class=plain>Active cases</button><button id=risks class=plain>Risk alerts</button><button id=restrictedOnly class=plain>Restricted members</button></div><div class=segments id=tools></div><label>Filter records<input id=search type=search placeholder="Username or reference"></label><div id=queue></div></section>`
 const tabs=['Cases','Members','Listings','Merchant interest','Audit log']
 const rows=[cases,people,offers,interest,events]
 const details=[
  c=>['@'+c.subject+' · '+c.reason,c.status+' · '+c.id+' · '+day(c.time),c.id,['Received','In review'].includes(c.status)?[...(c.status==='Received'?['In review']:[]),'Resolved','Dismissed']:[]],
  m=>['@'+m.handle,(m.linked?'Linked wallet':'No wallet')+' · '+day(m.created),m.handle,[restricted.includes(m.handle)?'Restore':'Restrict']],
  a=>['@'+a.name+' · '+a.side+' '+a.amount+' USDC',a.country+' · '+a.price+' '+a.currency,a.id,['Remove listing']],
  h=>['@'+h,'Interest only · No identity approval','',[]],
  e=>[e.operation+' · '+e.target,e.result+' · '+e.actor+' · '+day(e.time),'',[]]
 ]
 let scope=''
 function focusQueue(i,mode){
  tab=i;scope=mode;el('search').value=''
  Array.from(el('tools').children).forEach((b,k)=>b.classList.toggle('active',i===k))
  for(const id of ['pending','risks','restrictedOnly'])el(id).setAttribute('aria-pressed',String(mode===id))
  draw()
 }
 on('pending',()=>focusQueue(0,'pending'));on('risks',()=>focusQueue(4,'risks'));on('restrictedOnly',()=>focusQueue(1,'restrictedOnly'))
 function draw(){
  el('queue').replaceChildren()
  const q=el('search').value.toLowerCase()
  for(const item of rows[tab]){
   if(scope==='pending'&&!['Received','In review'].includes(item.status)||scope==='risks'&&item.operation!=='Risk alert'||scope==='restrictedOnly'&&!restricted.includes(item.handle))continue
   const [title,body,target,ops]=details[tab](item)
   if(!(title+' '+body).toLowerCase().includes(q))continue
   const row=document.createElement('div');row.className='record'
   row.innerHTML='<span>'+safe(title)+'<small>'+safe(body)+'</small></span>'
   const actions=document.createElement('div')
   if(tab===0){
    const b=document.createElement('button');b.textContent='View evidence';b.className='plain'
    event(b,async()=>{
      const info=await api('caseEvidence',{target})
      const detail=document.createElement('p')
      const o=info.offer
      detail.textContent=o?'Reported offer · '+o.side+' '+o.amount+' USDC · '+o.price+' '+o.currency+' · '+o.country:'Reported message · '+info.message
      b.replaceWith(detail)
    });actions.append(b)
   }
   for(const operation of ops){
    const btn=document.createElement('button');btn.textContent=operation;btn.className='plain'
    event(btn,async()=>{
     if(!confirm(operation+' · '+title+'? This action is logged.'))return
     await api('moderate',{operation,target});consoleView(await api('admin'))
    });actions.append(btn)
   }
   row.append(actions);el('queue').append(row)
  }
  if(!el('queue').children.length)el('queue').innerHTML=empty('No matching records.')
 }
 el('tools').innerHTML=tabs.map((t,i)=>'<button class="'+(tab===i?'active':'')+'">'+t+'</button>').join('')
 Array.from(el('tools').children).forEach((b,i)=>b.addEventListener('click',()=>{tab=i;consoleView(data)}))
 el('search').addEventListener('input',draw);draw();on('reload',()=>load(true))
}
window.addEventListener('hashchange',()=>load(true));window.addEventListener('starbit-user',()=>load());load()
