const $=s=>document.querySelector(s), modal=$('dialog'), pages=['Overview','Markets','Trade','Wallet','Activity','Charts'],fx={XCD:2.7,JMD:157,TTD:6.8,BBD:2,BSD:1,GYD:209,DOP:60,HTG:131,USD:1}
const coins=[
['BTC','Bitcoin',92460,3.82,'#f79d19','₿'],
['ETH','Ethereum',3314.2,2.16,'#637fea','♦'],
['USDT','Tether',1,.01,'#1dae91','₮'],
['SOL','Solana',144.51,-1.73,'#251e3d','≋'],
['XRP','XRP',2.18,5.48,'#364456','✕'],
['USDC','USD Coin',1,-.02,'#2877cf','$']]
const initial=()=>({fx:'XCD',qty:[.026,.39,725,2.8,0,0],history:[],stars:[0,1]})
let state=initial(),page=0,tab=0,hide=false
let demoKey='starbit1'
function restoreDemo(){
 state=initial()
 try{
 const d=JSON.parse(localStorage.getItem(demoKey))
 if(!d||!Object.hasOwn(fx,d.fx)||!Array.isArray(d.qty)||d.qty.length!==6||!d.qty.every(n=>Number.isFinite(n)&&n>=0)||!Array.isArray(d.stars)||!d.stars.every(i=>Number.isInteger(i)&&i>=0&&i<6)||!Array.isArray(d.history))return
 d.history=d.history.filter(h=>h&&[h.title,h.amount,h.time].every(val=>typeof val==='string'&&!/[<>]/.test(val)))
 d.rules=Array.isArray(d.rules)?d.rules.filter(r=>r&&strategies.includes(r.kind)&&Number.isInteger(r.i)&&r.i>=0&&r.i<6&&Number.isFinite(r.price)&&r.price>0&&Number.isFinite(r.size)&&r.size>=0):[]
 state=d
 }catch{}
}
restoreDemo()
window.addEventListener('starbit-user',e=>{
 const key=e.detail?'starbit1.'+e.detail:'starbit1'
 if(demoKey===key)return
 document.getElementById("priceToast")?.remove();modal.close();demoKey=key;restoreDemo();draw()
})
function save(){try{localStorage.setItem(demoKey,JSON.stringify(state))}catch{}}
const num=(n,d=2)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}),money=n=>'$'+num(n*fx[state.fx]),qty=n=>Number(n.toFixed(8)).toString(),val=i=>coins[i][2]*state.qty[i],total=()=>coins.reduce((a,c,i)=>a+val(i),0),safe=n=>hide?'••••':money(n)
const paths={Trade:'M3 7h17l-5-5M21 17H4l5 5',Send:'M5 19 19 5M5 5h14v14',Receive:'M19 5 5 19M19 19H5V5',eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',arrow:'M3 12h18m-6-6 6 6-6 6'}
const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const actions=()=>'<div class=actions>'+['Trade','Send','Receive'].map((k,i)=>`<button onclick="openOrder(${i})">${icon(k)}${k}</button>`).join('')+'</div>'
function hero(){
const sum=total(),prior=coins.reduce((s,c,i)=>s+val(i)/(1+c[3]/100),0),delta=sum-prior
return `<div class=hero><div class=label>Total balance <button aria-label="Toggle balance" onclick="hide=!hide;draw()">${icon('eye')}</button></div><div class=balance>${safe(sum)} <small>${state.fx}</small></div><div class=gain>${hide?'••••':prior?(delta>=0?'↗ +':'↘ −')+money(Math.abs(delta))+' ('+num(delta/prior*100)+'%)':'$0.00'} <span>24h change</span>${feeds.some(f=>f.status!=="Live")?"<small style='display:block;font-size:12px'>Includes demo or delayed prices</small>":""}</div>${actions()}</div>`}
const asset=i=>`<span class=asset><span class=coin style="background:${coins[i][4]}">${coins[i][5]}</span><span><b>${coins[i][0]}</b><small>${coins[i][1]}</small></span></span>`
function markets(){
let ids=coins.map((_,i)=>i)
if(tab==1)ids.sort((a,b)=>coins[b][3]-coins[a][3])
if(tab==2)ids=state.stars
return `<section><div class=row><h2>Markets</h2>${page?state.fx:`<button class=link onclick="go(1)">View all ${icon('arrow')}</button>`}</div>${statusLine()}<div class=tabs>${['Popular','Top movers','Watchlist'].map((t,i)=>`<button class="${i==tab?'on':''}" onclick="tab=${i};draw()">${t}</button>`).join('')}</div><button class="link viewlink" onclick="go(5)">Chart View ${icon("arrow")}</button><div class="market titles"><span>Asset</span><span>Price</span><span>24h %</span><span>Chart</span><span>Action</span></div>${ids.slice(0,page?6:5).map(i=>{let c=coins[i];return `<div class=market><button onclick="assetDetail(${i})">${asset(i)}</button><b>${chartPrice(c[2])}${feeds[i].status==="Live"?"":"<small>"+(feeds[i].rows.length?"Delayed":"Demo")+"</small>"}</b><button onclick="assetDetail(${i})" class="${c[3]>0?'pos':'neg'}">${c[3]>0?'+':''}${num(c[3])}%</button>${chart(i)}<button class=trade onclick="openOrder(0,${i})">Trade</button></div>`}).join('')||'<p>Select an asset under Popular to add it to your watchlist.</p>'}</section>`}
function wallet(){
let ids=coins.map((_,i)=>i).filter(i=>val(i)>0).sort((a,b)=>val(b)-val(a)),p=0
return `<section><div class=row><h2>My assets</h2>${page===3?'':`<button class=link onclick="go(3)">Wallet ${icon('arrow')}</button>`}</div><div class=donut style="background:conic-gradient(${ids.map(i=>{let a=p;p+=val(i)/total()*100;return coins[i][4]+' '+a+'% '+Math.max(a,p-.55)+'%, white 0 '+p+'%'}).join(',')||'#eee,#eee'})"><div class=hole><b>${ids.length}</b><span class=muted>Assets</span></div></div>${ids.map(i=>`<button class=holding onclick="assetDetail(${i})"><span><i class=dot style="background:${coins[i][4]}"></i><b>${coins[i][0]}</b></span><span class=muted>${num(val(i)/total()*100,1)}%</span><b>${safe(val(i))}</b></button>`).join('')}</section>`}
function historyList(){return '<section><h2>Transaction history</h2>'+(state.history.map(h=>`<div class="entry row"><span><b>${h.title}</b><small>${h.time} · Demo</small></span><span class=right>${hide?'••••':h.amount}</span></div>`).join('')||'<p>No activity yet. Try a demo trade or receive a test payment.</p>')+'</section>'}
function go(i){if(i==2)return openOrder(0);page=i;tab=0;draw();switchStream();scrollTo(0,0)}
function draw(){
$('nav').innerHTML=pages.map((t,i)=>`<button class="${page==i?'on':''}" onclick="go(${i})">${t}</button>`).join('')+'<button onclick="location.href=&quot;members.html&quot;">P2P</button>'
$('#currency').innerHTML=Object.keys(fx).map(c=>`<option ${c===state.fx?'selected':''}>${c}</option>`).join('')
if(page===5)return renderView()
$('main').innerHTML=`<div class=row><h1>${pages[page]}</h1><button class=demo onclick="profile()">Demo mode</button></div>${page==0||page==3?hero():'<br>'}`+(page==4?historyList():`<div class=grid>${page==3?historyList():markets()}${wallet()}</div>`)+'<footer>STARBIT demo · Simulated funds and local rates · Use Live wallet for Base transactions</footer>'}
function show(title,html){modal.oninput=null;modal.innerHTML=`<div class=row><h2>${title}</h2><button aria-label="Close" style="font-size:24px" onclick="modal.close()">×</button></div>`+html;if(!modal.open)modal.showModal()}
function profile(){show('Demo mode','<p>Explore STARBIT with simulated balances. All activity stays in this browser. Charts use Kraken USD data. Local conversions are estimates. Offline assets use labelled demo or delayed prices. This demo is separate from the Base live wallet.</p><button class=cta onclick="resetDemo()">Reset demo account</button>')}
function resetDemo(){show('Clear local history?','This restores the original demo balances and watchlist.<button class=cta onclick="state=initial();save();modal.close();go(0)">Confirm reset</button>')}

if(location.hash==="#charts")go(5);else draw()
function openOrder(mode,i=mode?2:0,sell=false){
const c=coins[i],trade=mode===0,receive=mode===2,j=i===2?5:2,from=trade&&!sell?j:i,to=trade&&!sell?i:j,unit=coins[from][0],id='STARBIT:DEMO:KB473:'+c[0],verb=trade?sell?'Sell':'Buy':receive?'Receive':'Send'
show(['Trade','Send','Receive'][mode]+' · Demo',`
${trade?`<div class=tabs><button class="${sell?'':'on'}" onclick="openOrder(0,${i})">Buy</button><button class="${sell?'on':''}" onclick="openOrder(0,${i},true)">Sell</button></div>`:''}
<label>Asset<select id=coin class=field>${coins.map((a,k)=>`<option value="${k}" ${k==i?'selected':''}>${a[1]} (${a[0]})</option>`).join('')}</select></label>
${mode==1?'<label>Demo recipient<input id=dest placeholder="@islandfriend" maxlength=21 autocomplete=off></label>':''}
${receive?`<img class=qr alt="Demo ID QR" src="${c[0]}.svg"><div class=row><b>${id}</b><button class=link id=copy>Copy</button></div><small>Test ID only. Never send real funds here.</small><br>`:''}
<div class=row><label for=amount>${trade&&!sell?'Spend':'Amount'} (${unit})</label>${receive?'':'<button id=max class=link>Max · '+qty(state.qty[from])+'</button>'}</div>
<input id=amount inputmode=decimal placeholder="0.00" maxlength=25><div id=quote></div><button id=review class=cta disabled>Review ${receive?'test payment':trade?'trade':'transfer'}</button>`)
$('#coin').onchange=e=>openOrder(mode,+e.target.value,sell)
if(receive)$('#copy').onclick=async e=>{try{await navigator.clipboard.writeText(id);e.target.textContent='Copied'}catch{e.target.outerHTML='<input readonly value="'+id+'" onclick="this.select()">' }}
else $('#max').onclick=()=>{$('#amount').value=state.qty[from].toFixed(8);update()}
function update(){
let raw=$('#amount').value,n=Number(raw),dest=$('#dest')?.value.trim(),out=Math.floor(n*coins[from][2]/coins[to][2]*1e8)/1e8
let err=!/^(?:\d+|\d*\.\d{1,8})$/.test(raw)||!(n>0)||n>1e6?'Enter a positive amount up to 1,000,000 with up to 8 decimal places.':!receive&&n>state.qty[from]?'Insufficient demo balance.':mode==1&&!/^@[a-z0-9_]{3,20}$/i.test(dest)?'Use @ followed by 3–20 letters, digits or underscores.':trade&&out<=0?'Increase the amount to receive at least 0.00000001.':''
let desc=qty(n)+' '+unit+(trade?' → '+qty(out)+' '+coins[to][0]:receive?' to your wallet':' to '+dest),summary=desc+'<br>'+money(n*coins[from][2])+' '+state.fx+' · No demo fee'
$('#quote').innerHTML=err?(raw?err:''):summary
$('#review').disabled=!!err
$('#review').onclick=()=>{
if(err)return
show('Review demo '+(trade?'trade':'payment'),'<p>'+summary+'</p><button class=cta id=confirm>Confirm demo '+verb.toLowerCase()+'</button><p><button id=back class=link>Back</button></p>')
$('#back').onclick=()=>{openOrder(mode,i,sell);$('#amount').value=raw;if(dest)$('#dest').value=dest;$('#amount').dispatchEvent(new Event('input'))}
$('#confirm').onclick=()=>{
state.qty[from]=+((state.qty[from]+(receive?n:-n)).toFixed(8))
if(trade)state.qty[to]=+(state.qty[to]+out).toFixed(8)
state.history.unshift({title:verb+' '+c[0],amount:desc,time:new Date().toLocaleString()})
save();draw();show('Demo complete','<p>'+desc+'</p><button class=cta onclick="modal.close();go(4)">View activity</button>')
}}
}
modal.oninput=update
}
