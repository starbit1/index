import {getAddress,hexlify,toUtf8Bytes} from 'ethers'
const el=id=>document.getElementById(id),val=id=>el(id).value.trim(),app=window.starbit
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money=['XCD','JMD','BBD','TTD','BSD','GYD','DOP','HTG','USD'],countries=['Grenada','Antigua and Barbuda','Bahamas','Barbados','Dominica','Dominican Republic','Guyana','Haiti','Jamaica','Saint Kitts and Nevis','Saint Lucia','Saint Vincent and the Grenadines','Trinidad and Tobago','Other Caribbean']
const opts=xs=>xs.map(x=>'<option>'+esc(x)+'</option>').join('')
let me,screen='Listings',partner='',identity='',items=[],msgs=[],generation=0
const say=s=>{el('notice').textContent=s}
function on(id,fn){el(id).onclick=async e=>{const b=e.currentTarget;b.disabled=true;say('');try{await fn()}catch(e){say(e.message);el('notice').scrollIntoView({block:'center'})}finally{b.disabled=false}}}
async function call(...a){const g=generation,r=await app.community(...a);if(g!==generation)throw Error('Account changed.');return r}
async function load(force=false){
 if(!force&&identity===app.id&&el('body').children.length)return
 el('reportDialog').close();generation++;screen=location.hash==='#profile'?'My profile':'Listings';identity=app.id;me=null;items=[];msgs=[];partner='';say('')
 if(!app.member){
 el('body').innerHTML='<section class=half><h2>Member access</h2><p>Use your verified Google account or passkey for listings, private conversations and a unique username. Local wallet profiles cannot publish.</p><button id=enter>Sign in</button></section>'
 on('enter',()=>{if(app.id)throw Error('Sign out of the local wallet profile first.');app.login()});return
 }
 el('body').textContent='Loading your profile…'
 try{
 me=await call('me')
 if(!me.handle){
 el('body').innerHTML='<section class=half><h2>Choose your STARBIT username</h2><p>Members will see this permanent handle on listings and messages. Use 3–20 lowercase letters, numbers or underscores, starting with a letter.</p><input id=handle aria-label="Username" maxlength=20 placeholder="islandtrader"><button id=claim>Claim username</button></section>'
 on('claim',async()=>{me=await call('claim',{handle:val('handle').toLowerCase()});show('Listings')});return
 }
 show(screen)
 }catch(e){if(identity===app.id&&app.member){say(e.message);el('body').innerHTML='<button id=retry>Retry</button>';on('retry',()=>load(true))}}
}
function show(s){
 screen=s;say('')
 el('body').innerHTML='<div class="row"><b id=who>@'+esc(me.handle)+'</b><div class=tabs>'+['Listings','Inbox','Safety','My profile'].map((t,i)=>'<button class="'+(s===t?'active':'')+'" id="t'+i+'">'+t+'</button>').join('')+'</div></div><div id=content></div>'
 ;['Listings','Inbox','Safety','My profile'].forEach((t,i)=>on('t'+i,()=>show(t)))
 if(s==='Listings')board();else if(s==='Inbox')inbox();else if(s==='Safety')safety().catch(e=>{if(screen==='Safety'){el('content')?.replaceChildren();say(e.message)}});else settings()
}
function board(){
 el('content').innerHTML=`<div class=grid><section><div class=row><h2>USDC offers</h2><button id=reload class=plain>Refresh</button></div><p>Compare the advertiser’s prices. Listings expire in 24 hours.</p><div class=tools><select id=side aria-label="Offer type">${opts(['All sides','Buy','Sell','Mine'])}</select><select id=currency aria-label="Quote currency">${opts(['All currencies',...money])}</select><select id=country aria-label="Region">${opts(['All regions',...countries])}</select></div><label>Sort within each currency<select id=sortBy><option>Newest</option><option>Lowest price</option><option>Highest price</option></select></label><p id=count></p><div id=ads>Loading…</div></section>
 <section><h2>Post a listing</h2><p>Up to five active offers per member.</p><label>I want to<select id=direction>${opts(['Buy','Sell'])}</select></label><label>USDC quantity<input id=amount inputmode=decimal placeholder="100"></label><label>Price per USDC<input id=price inputmode=decimal placeholder="2.70"></label><label>Currency<select id=fiat>${opts(money)}</select></label><label>Region<select id=region>${opts(countries)}</select></label><button id=publish class=wide>Publish to members</button></section></div>`
 for(const k of ['side','currency','country','sortBy'])el(k).onchange=filter
 async function refresh(){items=(await call('list')).items;filter()}
 on('reload',refresh)
 on('publish',async()=>{await call('publish',{side:val('direction'),amount:val('amount'),price:val('price'),currency:val('fiat'),country:val('region')});show('Listings')})
 refresh().catch(e=>say(e.message))
}
function filter(){
 if(!el('ads'))return
 const rows=items.filter(x=>(val('side')==='All sides'||val('side')===x.side||val('side')==='Mine'&&x.mine)&&(val('currency')==='All currencies'||val('currency')===x.currency)&&(val('country')==='All regions'||val('country')===x.country)&&Date.now()<x.expires)
 const direction=el('sortBy').selectedIndex
 rows.sort((a,b)=>direction?a.currency.localeCompare(b.currency)||(direction===1?1:-1)*(Number(a.price)-Number(b.price)):b.expires-a.expires)
 el('count').textContent=rows.length+' active '+(rows.length===1?'listing':'listings')
 el('ads').innerHTML=rows.map((x,i)=>`<div class="item row"><div><b>@${esc(x.name)} · ${esc(x.country)}</b><strong>${esc(x.side)} ${esc(x.amount)} USDC</strong>${esc(x.price)} ${esc(x.currency)} per USDC<small>Full amount · ${(Number(x.amount)*Number(x.price)).toFixed(2)} ${esc(x.currency)}</small><small> · Expires ${new Date(x.expires).toLocaleString()}</small></div><div class=actions>${x.mine?'':'<button class=plain id="report'+i+'">Report</button>'}<button id="ad${i}">${x.mine?'Close':'Message'}</button></div></div>`).join('')||'<p>No matching offers yet. Try another region or post your own.</p>'
 rows.forEach((x,i)=>{if(!x.mine)on('report'+i,()=>report(x.name,{listing:x.id}))})
 rows.forEach((x,i)=>on('ad'+i,async()=>{if(!x.mine){partner=x.name;show('Inbox')}else if(confirm('Close this listing?')){await call('close',{id:x.id});show('Listings')}}))
}
function inbox(){
 el('content').innerHTML='<div class=grid><section><div class=row><h2 id=title>Conversations</h2><button class=plain id=reload>Refresh</button></div><p>Members in this conversation can read these messages. Messages are not end-to-end encrypted. Never share financial or identity information here.</p><button class=plain id=block>Block member</button><div id=thread></div><div id=compose><textarea aria-label="Message" id=msg maxlength=500 placeholder="Write a message"></textarea><button id=send>Send message</button></div></section><section><h3>Recent contacts</h3><div id=contacts></div></section></div>'
 on('block',async()=>{const h=partner;if(h&&confirm('Block @'+h+'? You will no longer see each other’s messages or listings.')){await call('block',{handle:h});partner='';msgs=[];show('Safety')}})
 on('send',async()=>{await call('send',{handle:partner,text:val('msg')});if(el('msg'))el('msg').value='';await sync()})
 on('reload',sync);draw();sync().catch(e=>say(e.message))
}
async function sync(){msgs=(await call('inbox')).items;if(el('thread'))draw()}
function draw(){
 el('block').hidden=el('compose').hidden=!partner
 el('title').textContent=partner?'@'+partner:'Conversations'
 const peers=[...new Set(msgs.map(x=>x.from===me.handle?x.to:x.from).reverse())]
 el('contacts').innerHTML=peers.map((p,i)=>'<button class="plain wide" id="peer'+i+'">@'+esc(p)+'</button>').join('')||'Open a listing to start a conversation.'
 peers.forEach((p,i)=>on('peer'+i,()=>{partner=p;draw()}))
 const box=el('thread'),old=box.scrollHeight-box.scrollTop-box.clientHeight
 box.innerHTML=msgs.filter(x=>x.from===partner||x.to===partner).map(m=>'<div class="bubble '+(m.from===me.handle?'mine':'')+'">'+esc(m.text)+'<small>'+new Date(m.time).toLocaleString()+'</small></div>').join('')
 const visible=msgs.filter(x=>x.from===partner||x.to===partner)
 Array.from(box.children).forEach((div,i)=>{
 const msg=visible[i]
 if(msg.from===partner&&msg.id){const b=document.createElement('button');b.className='plain';b.textContent='Report message';b.onclick=()=>report(msg.from,{message:msg.id});div.append(b)}
 })
 if(old<50)box.scrollTop=box.scrollHeight
}
function settings(){
 el('content').innerHTML='<section class=half><h2>Receiving address</h2><p>Link a wallet by signing a five-minute challenge. Verified members can look up this public Base address with your username. Linking does not give STARBIT access to funds.</p><div class=pairing>'+esc(me.address||'No wallet linked')+'</div><button id=link>Link Base wallet</button>'+(me.address?' <button id=unlink class=plain>Unlink</button>':'')+'<p><a href="live.html">Open wallet and saved recipients ↗</a></p></section>'
 if(me.address)on('unlink',async()=>{me=await call('unlink');settings()})
 on('link',async()=>{
 const w=window.ethereum;if(!w)throw Error('Open in a wallet browser.')
 const address=getAddress((await w.request({method:'eth_requestAccounts'}))[0])
 if(await w.request({method:'eth_chainId'})!=='0x2105')throw Error('Select Base in your wallet.')
 const {message}=await call('challenge',{address,origin:location.origin})
 if(!message.startsWith(location.host+' wants you to sign in with your Ethereum account:\n'+address+'\n\nLink your public Base receiving address to STARBIT @'+me.handle+'.'))throw Error('Unexpected challenge.')
 const signature=await w.request({method:'personal_sign',params:[hexlify(toUtf8Bytes(message)),address]})
 me=await call('link',{signature});settings()
 })
}
window.addEventListener('starbit-user',()=>load());load()
setInterval(()=>{if(!document.hidden&&app.member&&el('thread'))sync().catch(e=>say(e.message))},15000)

function report(handle,source){
 const dlg=el('reportDialog'),g=generation
 el('reported').textContent='Report @'+handle
 el('caseReason').selectedIndex=0;el('reportError').textContent=''
 el('submitCase').onclick=async()=>{
   if(g!==generation)return dlg.close()
   const button=el('submitCase');button.disabled=true
   try{
     const result=await call('report',{handle,...source,reason:val('caseReason')})
     dlg.close();show('Safety');say('Report received · '+result.id)
   }catch(e){el('reportError').textContent=e.message}
   finally{button.disabled=false}
 }
 dlg.showModal()
}
el('cancelCase').onclick=()=>el('reportDialog').close()
async function safety(){
 const container=el('content')
 container.textContent='Checking account status…'
 const data=await call('safety')
 if(container!==el('content'))return
 container.innerHTML=`<div class=grid><div><section><h2>Verification</h2>
 <div class="item row">Email <b>Verified</b></div>
 <div class="item row">Identity <b>${data.verified?'Verified':'Unverified'}</b></div>
 <div class="item row">Merchant <b>${data.merchant?'Approved':'Unverified'}</b></div>
 <p>Identity checks are unavailable. Never upload an ID to chat. A linked wallet only proves control of an address.</p>
 ${data.merchant?'':data.requested?'<p>Merchant interest recorded. This is not an approval.</p>':'<button id=interest>Register merchant interest</button><p>Saves your username only. No documents or fees.</p>'}</section>
 <section><h2>Blocked members</h2>${data.blocked.map((h,i)=>'<div class="row item">@'+esc(h)+'<button class=plain id="allow'+i+'">Unblock</button></div>').join('')||'<p>No blocked members.</p>'}</section></div>
 <div><section><h2>My reports & disputes</h2><p>Report a listing or received message to save it for review. Cases cannot freeze funds or reverse payments.</p>
 ${data.cases.map(c=>'<article class=item><b>'+esc(c.status)+' · @'+esc(c.against)+'</b><p>'+esc(c.reason)+' · '+new Date(c.time).toLocaleDateString()+'</p><small>'+esc(c.id)+'</small></article>').join('')||'<p>No cases filed.</p>'}</section>
 <section><h2>Escrow practice</h2><p>Simulation only. No deposits, payments or real escrow. Leaving this page clears your practice session.</p><div id=practice aria-live=polite></div></section></div></div>`
 if(el('interest'))on('interest',async()=>{await call('merchantInterest');await safety()})
 data.blocked.forEach((h,i)=>on('allow'+i,async()=>{await call('unblock',{handle:h});await safety()}))
 practice('Start')
}
function practice(stage){
 const [copy,choices]={
   Start:['Practice selling 10 demo USDC.',[['Simulate hold','Held']]],
   Held:['10 demo USDC held. Wait for the buyer to mark payment sent.',[['Buyer marks paid','Check'],['Cancel','Returned']]],
   Check:['Check your own bank activity. A screenshot alone cannot confirm payment.',[['Payment confirmed in bank','Released'],['Payment missing','Disputed']]],
   Disputed:['Practice dispute opened. Funds remain on hold during review.',[['Review confirms no payment','Returned'],['Review confirms payment','Released']]],
   Returned:['10 demo USDC returned to seller.',[['Restart practice','Start']]],
   Released:['10 demo USDC released to buyer.',[['Restart practice','Start']]]
 }[stage]
 const box=el('practice')
 box.textContent=copy
 choices.forEach(([label,next])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>practice(next);box.append(b)})
}
