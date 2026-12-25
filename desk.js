let advanced=false,depthTimer,priceTimer,updateTime=0
function desk(){
 return `<section class="desk"><div class="row"><h2>Chart tools</h2><button class=link data-sb="advanced">${advanced?'STARBIT chart':'TradingView ↗'}</button></div>
 <div id=technical></div><div id=widget></div>
 <div class=orders><div><h3>Price alerts & paper orders</h3><p>USD triggers use Kraken while STARBIT is open and visible. Simulated orders use your demo USDC balance at $1. Funds are checked at execution.</p>
 <label>Action<select id=strategy class=field data-field="strategy"><option>Alert above</option><option>Alert below</option>${selected===5?'':'<option>Limit buy</option><option>Limit sell</option><option>Stop loss</option>'}</select></label>
 <label>Trigger price · USD<input id=trigger type=number min=0 step=any placeholder="0.00"></label>
 <label id=sizeLabel hidden>Quantity · ${coins[selected][0]}<input id=size type=number min=0 step=any></label><button class=cta data-sb="rule">Save trigger</button><p id=ruleNotice role=status></p><div id=rules></div></div>
 <div><h3>Kraken order book</h3><p id=depthTime>Loading market depth…</p><div id=depth></div></div></div></section>`
}
function mountDesk(){
 clearInterval(depthTimer)
 if(!$('#depth'))return
 if(advanced)widget()
 drawRules();indicators();book();depthTimer=setInterval(book,15000)
}
function toggleAdvanced(){advanced=!advanced;renderView();(advanced?$('#widget'):$('#plot'))?.scrollIntoView({block:'center'})}
function widget(){
 const sym='KRAKEN:'+coins[selected][0]+'USD',link='https://www.tradingview.com/chart/?symbol='+encodeURIComponent(sym)
 const frame=document.createElement('iframe')
 frame.title='TradingView '+sym;frame.referrerPolicy='no-referrer'
 frame.src='https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=en#'+encodeURIComponent(JSON.stringify({autosize:true,width:'100%',height:'100%',symbol:sym,interval:'15',timezone:'America/Grenada',theme:document.documentElement.dataset.theme==='Light'?'light':'dark',style:'1',allow_symbol_change:false,hide_side_toolbar:false,studies:['STD;RSI'],support_host:'https://www.tradingview.com',utm_source:location.hostname,utm_medium:'widget_new',utm_campaign:'advanced-chart'}))
 $('#widget').innerHTML='<p>TradingView · USD · <a target="_blank" rel="noopener" href="'+link+'">Open full chart ↗</a></p>'
 $('#widget').append(frame)
}
function indicators(){
 if(!$('#technical'))return
 const vals=feeds[selected].rows.map(a=>a[4]);if(vals.length<30)return
 const average=vals.slice(-20).reduce((t,n)=>t+n,0)/20
 let gain=0,loss=0
 for(let i=1;i<vals.length;i++){
 const delta=vals[i]-vals[i-1]
 gain=gain*(i>14?13/14:1)+Math.max(delta,0)/14
 loss=loss*(i>14?13/14:1)+Math.max(-delta,0)/14
 }
 const rsi=gain+loss?100*gain/(gain+loss):50
 const ema=period=>vals.slice(1).reduce((m,v)=>m+(v-m)*2/(period+1),vals[0])
 const macd=ema(12)-ema(26)
 $('#technical').textContent='5 min · SMA 20  '+chartPrice(average)+' '+state.fx+'   /   RSI 14  '+num(rsi)+'   /   EMA 12 '+chartPrice(ema(12))+'   /   MACD '+num(macd*fx[state.fx],4)+'   /   '+(feeds[selected].status==='Live'?'Kraken':'Delayed')
}
async function book(){
 if(page!==5||!$('#depth')){clearInterval(depthTimer);return}
 if(document.hidden)return
 const i=selected,box=$('#depth')
 try{
 const pair=(i?coins[i][0]:'XBT')+'USD'
 const r=await fetch('https://api.kraken.com/0/public/Depth?pair='+pair+'&count=10',{cache:'no-store',signal:AbortSignal.timeout(9500)})
 const {bids,asks}=Object.values((await r.json()).result)[0]
 if(!bids.length||!asks.length)throw Error()
 const d=coins[i][2]<5?5:2
 const render=(list,side)=>{
 let volume=0
 const total=list.reduce((s,x)=>s+Number(x[1]),0)
 return list.slice(0,7).map(([p,n])=>{
 volume+=Number(n)
 return `<div class="level ${side}" data-width="${100*volume/total}"><b>${num(+p,d)}</b><span>${num(+n,4)}</span></div>`
 }).join('')
 }
 if(!box.isConnected)return
 box.innerHTML='<div class="row muted">Price · USD <span>Size · '+coins[i][0]+'</span></div>'+render(asks,'ask')+'<p>Spread $'+num(asks[0][0]-bids[0][0],d)+'</p>'+render(bids,'bid')
 box.querySelectorAll('[data-width]').forEach(b=>b.style.setProperty('--width',Math.max(0,Math.min(100,+b.dataset.width))+'%'))
 $('#depthTime').textContent='Asks and bids · '+clock(Date.now())+' · 15s refresh'
 }catch{if(box.isConnected){box.textContent='';$('#depthTime').textContent='Depth unavailable. Retrying automatically.'}}
}
const strategies=['Alert above','Alert below','Limit buy','Limit sell','Stop loss']
function syncStrategy(){$('#sizeLabel').hidden=$('#strategy').selectedIndex<2}
function rules(){return state.rules??=[]}
function drawRules(){
 const box=$('#rules');if(!box)return
 box.replaceChildren()
 rules().forEach((r,k)=>{
 const item=document.createElement('div'),cancel=document.createElement('button')
 item.className='row itemRule';item.textContent=coins[r.i][0]+' · '+r.kind+' $'+r.price+(r.size?' × '+r.size:'')
 cancel.className='link';cancel.textContent='Cancel';cancel.onclick=()=>{rules().splice(k,1);save();drawRules()}
 item.append(cancel);box.append(item)
 })
}
function placeRule(){
 const i=selected,price=Number($('#trigger').value),kind=$('#strategy').value,size=$('#sizeLabel').hidden?0:Number($('#size').value)
 const help=$('#ruleNotice')
 if(!Number.isFinite(price)||price<=0||price>1e10||(!$('#sizeLabel').hidden&&(!Number.isFinite(size)||size<1e-8||size>1e6||Number(size.toFixed(8))!==size||price*size<.01))){help.textContent='Enter positive values, up to 8 quantity decimals and at least $0.01 per order.';return}
 if(!fresh(i)){help.textContent='Wait for fresh prices.';return}
 if(rules().length>=30){help.textContent='Cancel a trigger first.';return}
 const above=kind==='Alert above'||kind==='Limit sell'
 if(above?price<=coins[i][2]:price>=coins[i][2]){help.textContent='Choose a price '+(above?'above':'below')+' the current USD price of '+coins[i][2]+'.';return}
 rules().push({kind,i,price,size,above});save();drawRules();help.textContent='Saved for this browser. See Activity for results.'
}
function fresh(i){return feeds[i].status==='Live'&&Date.now()-feeds[i].time<45000}
function evaluateRules(){
 if(document.hidden||modal.open||!rules().length)return
 const reports=[]
 state.rules=rules().filter(r=>{
 const {i,size,kind,price,above}=r,p=coins[i][2]
 if(!fresh(i)||(above?p<price:p>price))return true
 let title=kind+' · '+coins[i][0]
 if(size){
 const buy=kind==='Limit buy',cost=Number((size*p).toFixed(8))
 if(cost<=0||(buy?state.qty[5]<cost:state.qty[i]<size))title+=' · Not filled'
 else{
 state.qty[5]=Number((state.qty[5]+(buy?-cost:cost)).toFixed(8))
 state.qty[i]=Number((state.qty[i]+(buy?size:-size)).toFixed(8));title+=' · Demo filled'
 }
 }
 const amount=(size?size+' at ':'')+'$'+p+' USD'
 state.history.unshift({title,amount,time:new Date().toLocaleString()});reports.push(title+' '+amount);return false
 })
 if(!reports.length)return
 globalThis.sb?.notify(reports.join(' · '))
 save();drawRules()
 let toast=document.getElementById('priceToast')
 if(!toast){toast=document.createElement('button');toast.id='priceToast';toast.onclick=()=>{toast.remove();go(4)};document.body.append(toast)}
 toast.textContent=reports.join(' • ')+' · View activity'
 clearTimeout(priceTimer);priceTimer=setTimeout(()=>toast.remove(),18000)
 if(page!==5)draw()
}
setInterval(evaluateRules,1000)
