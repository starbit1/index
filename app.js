const $=s=>document.querySelector(s), modal=$('dialog'), pages=['Overview','Markets','Trade','Wallet','Activity','Charts'],fx={XCD:2.7,JMD:157,TTD:6.8,BBD:2,BSD:1,GYD:209,DOP:60,HTG:131,USD:1}
const coins=[
['BTC','Bitcoin',92460,3.82,'#f79d19','₿'],
['ETH','Ethereum',3314.2,2.16,'#637fea','♦'],
['USDT','Tether',1,.01,'#1dae91','₮'],
['SOL','Solana',144.51,-1.73,'#251e3d','≋'],
['XRP','XRP',2.18,5.48,'#364456','✕'],
['USDC','USD Coin',1,-.02,'#2877cf','$']]
const initial=()=>({fx:'XCD',qty:[.026,.39,725,2.8,0,0],history:[],stars:[0,1]})
let state=initial(),page=0,tab=0,hide=sb.read('private','no')==='yes'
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
const actions=()=>studio.actions()
function hero(){
const sum=total(),prior=coins.reduce((s,c,i)=>s+val(i)/(1+c[3]/100),0),delta=sum-prior
return `<div class=hero><div class=label>Portfolio balance <button aria-label="Toggle balance" data-sb="hide">${icon('eye')}</button></div><div class=balance>${safe(sum)} <small>${state.fx}</small></div><div class=gain>${hide?'••••':prior?(delta>=0?'↗ +':'↘ −')+money(Math.abs(delta))+' ('+num(delta/prior*100)+'%)':'$0.00'} <span>24h change</span>${feeds.some(f=>f.status!=="Live")?"<small class=delayed>Includes demo or delayed prices</small>":""}</div>${actions()}</div>`}
const asset=i=>`<span class=asset><span class=coin data-color="${i}">${coins[i][5]}</span><span><b>${coins[i][0]}</b><small>${coins[i][1]}</small></span></span>`
function markets(){
let ids=coins.map((_,i)=>i)
if(tab==1)ids.sort((a,b)=>coins[b][3]-coins[a][3])
if(tab==2)ids=state.stars
return `<section><div class=row><h2>Markets</h2>${page?state.fx:`<button class=link data-sb="go-1">View all ${icon('arrow')}</button>`}</div>${statusLine()}<div class=tabs>${['Popular','Top movers','Watchlist'].map((t,i)=>`<button class="${i==tab?'on':''}" data-sb="tab-${i}">${t}</button>`).join('')}</div><button class="link viewlink" data-sb="go-5">Chart View ${icon("arrow")}</button><div class="market titles"><span>Asset</span><span>Price</span><span>24h %</span><span>Chart</span><span>Action</span></div>${ids.slice(0,page?6:5).map(i=>{let c=coins[i];return `<div class=market><button data-sb="asset-${i}">${asset(i)}</button><b>${chartPrice(c[2])}${feeds[i].status==="Live"?"":"<small>"+(feeds[i].rows.length?"Delayed":"Demo")+"</small>"}</b><button data-sb="asset-${i}" class="${c[3]>0?'pos':'neg'}">${c[3]>0?'+':''}${num(c[3])}%</button>${chart(i)}<button class=trade data-sb="buy-${i}">Trade</button></div>`}).join('')||'<p>Select an asset under Popular to add it to your watchlist.</p>'}</section>`}
function wallet(){
let ids=coins.map((_,i)=>i).filter(i=>val(i)>0).sort((a,b)=>val(b)-val(a)),p=0
return `<section><div class=row><h2>My assets</h2>${page===3?'':`<button class=link data-sb="go-3">Demo wallet ${icon('arrow')}</button>`}</div><div class=donut><div class=hole><b>${ids.length}</b><span class=muted>Assets</span></div></div>${ids.map(i=>`<button class=holding data-sb="asset-${i}"><span><i class=dot data-color="${i}"></i><b>${coins[i][0]}</b></span><span class=muted>${num(val(i)/total()*100,1)}%</span><b>${safe(val(i))}</b></button>`).join('')}</section>`}
function historyList(){return '<section><h2>Transaction history</h2>'+(state.history.map(h=>`<div class="entry row"><span><b>${h.title}</b><small>${h.time} · Demo</small></span><span class=right>${hide?'••••':h.amount}</span></div>`).join('')||'<p>No activity yet. Try a demo trade or receive a test payment.</p>')+'</section>'}
function chartReset(){if(page!==5)clearInterval(depthTimer)}
function go(i){if(i==2)return exchange.trade();page=i;chartReset();
 history.replaceState(null,'',['#lite','#markets','#trade','#portfolio','#activity','#pro'][i]);window.dispatchEvent(new Event('starbit-mode'));tab=0;draw();switchStream();scrollTo(0,0)}
function draw(){
 const focused=document.activeElement
 const key=focused?.dataset.sb
 try{paintDashboard()}finally{paintAllocation()}
 if(key&&!focused.isConnected&&/^[a-z0-9-]+$/.test(key))document.querySelector('[data-sb="'+key+'"]')?.focus({preventScroll:true})
}
function paintDashboard(){
starMenu.render()
$('#currency').innerHTML=Object.keys(fx).map(c=>`<option ${c===state.fx?'selected':''}>${c}</option>`).join('')
if(page===5)return renderView()
if(page===0)return exchange.home()
$('main').innerHTML=`<div class=row><h1>${pages[page]}</h1><button class=demo data-sb="profile">Demo mode</button></div>${page==3?exchange.hero():'<br>'}`+(page==4?historyList():`<div class=grid>${page==3?historyList():markets()}${wallet()}</div>`)+'<footer>STARBIT demo · Simulated funds and local rates · Real-money services paused</footer>'}
function show(title,html){modal.oninput=null;modal.innerHTML=`<div class=row><h2>${title}</h2><button aria-label="Close" class=dismiss data-sb="close">×</button></div>`+html;if(!modal.open)modal.showModal()}
function profile(){show('Demo mode','<p>Explore STARBIT with simulated balances. Practice activity stays in this browser. Charts use Kraken USD data. Local conversions are estimates. Offline assets use labelled demo or delayed prices. Your watch-only balances are separate.</p><button class=cta data-sb="reset">Reset demo account</button>')}
function resetDemo(){show('Clear local history?','This restores the original demo balances and watchlist.<button class=cta data-sb="clear">Confirm reset</button>')}

function route(){
 const key=location.hash.slice(1)
 const target=['lite','markets','trade','portfolio','activity','pro'].indexOf(key)
 if(key==='charts'||target===5)return go(5)
 if(['send','receive','convert','trade'].includes(key)){go(0);return key==='trade'?exchange.trade():exchange.flow(key)}
 go(Math.max(0,target))
}
window.addEventListener('hashchange',route)
function openOrder(mode,i=mode?2:0,sell=false){exchange.flow(mode===1?'send':mode===2?'receive':sell?'sell':'buy',i)}
route()
window.novaSnapshot=()=>({hidden:hide,selected,markets:coins.map(([symbol,name,price,change],i)=>({
 symbol,name,price,change,qty:hide?null:state.qty[i],fresh:fresh(i)&&feeds[i].time<=Date.now(),
 closes:feeds[i].rows.slice(-289).map(r=>r[4]),hour:feeds[i].rows.at(-13)?.[4]
}))})
