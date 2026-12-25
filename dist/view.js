let selected=0,socket=null,beat=0,retry=0,delay=1000,paint=0
function assetDetail(i){
 selected=i
 go(5)
}
function renderView(){
 const c=coins[selected],fav=state.stars.includes(selected)
 $('main').innerHTML=studio.head('Trading desk','pro')+'<div class=row id=pairBar><div class=asset>'+asset(selected)+'<button class=star aria-label="Toggle watchlist" aria-pressed="'+fav+'" data-sb="star">'+(fav?'★':'☆')+'</button></div><select class=currency aria-label="Chart market" data-field="market">'+coins.map(([ticker],i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+ticker+'/USD</option>').join('')+'</select><button class=proTrade data-sb="order">Trade '+c[0]+'</button></div><div class="widgetGrid chartgrid"></div><footer>Kraken USD markets · Local conversions are estimates · Simulated trades and balances</footer>'
 studio.organize('pro',[
 '<section><div class=row><h2>Chart View</h2><small>'+c[0]+' / USD</small></div><div id=plot></div></section>',
 '<section><div class=row><h2>Markets</h2><small>24h · '+state.fx+'</small></div><div id=pairs></div><div class="row balanceRow"><b>Demo balance</b><b>'+(hide?'••••':qty(state.qty[selected]))+' '+c[0]+'</b></div></section>',
 desk()])
 updateView();mountDesk()
}
function toggleStar(){
 state.stars=state.stars.includes(selected)?state.stars.filter(x=>x!==selected):state.stars.concat(selected)
 save();renderView()
}
function updateView(){
 if(page!==5)return
 if($('#pairs'))
 $('#pairs').innerHTML=coins.map((c,i)=>`<button class="pair ${i===selected?'chosen':''}" data-sb="asset-${i}"><span class=asset><span class=coin data-color="${i}">${c[5]}</span>${c[0]}</span><span>${feeds[i].rows.length?chartPrice(c[2]):'—'}<small class="${c[3]>=0?'pos':'neg'}">${feeds[i].status==='Live'?(c[3]>0?'+':'')+num(c[3])+'%':feeds[i].status}</small></span></button>`).join('')
 if($('#plot'))plot(selected);indicators()
}
function streaming(i){return socket?.readyState===1&&socket.active===i&&Date.now()-beat<12000&&feeds[i].status==='Live'}
function stopStream(){
 clearTimeout(retry)
 const old=socket;socket=null
 if(old)old.close()
}
function connect(){
 if(document.hidden||page!==5||socket)return
 const i=selected,symbol=coins[i][0]+'/USD'
 let ws
 try{ws=new WebSocket('wss://ws.kraken.com/v2')}catch{return}
 socket=ws;beat=Date.now()
 ws.onopen=()=>{if(socket===ws)ws.send(JSON.stringify({method:'subscribe',params:{channel:'ohlc',symbol:[symbol],interval:5,snapshot:true}}))}
 ws.onmessage=e=>{
 if(socket!==ws||page!==5||selected!==i)return
 beat=Date.now()
 let msg
 try{msg=JSON.parse(e.data)}catch{return}
 if(msg.success===false){ws.close();return}
 if(msg.channel!=='ohlc'||!Array.isArray(msg.data))return
 const f=feeds[i]
 if(!f.rows.length)return
 const a=msg.data.filter(d=>d.symbol===symbol&&d.interval===5).at(-1)
 if(!a)return
 const row=[Date.parse(a.interval_begin)/1000,a.open,a.high,a.low,a.close]
 if(!row.every(v=>Number.isFinite(v)&&v>0)||row[2]<Math.max(row[1],row[4])||row[3]>Math.min(row[1],row[4]))return
 const diff=row[0]-f.rows.at(-1)[0]
 if((diff!==0&&diff!==300)||Math.abs(Date.now()/1000-row[0])>390)return
 if(diff===0)f.rows.pop()
 f.rows.push(row);if(f.rows.length>720)f.rows.shift()
 ws.active=i;delay=1000;f.tick=f.time=beat;f.status='Live'
 coins[i][2]=row[4];coins[i][3]=(row[4]/f.rows.at(-289)[4]-1)*100
 if(!paint)paint=setTimeout(()=>{paint=0;updateView()},180)
 }
 ws.onclose=()=>{
 if(socket!==ws)return
 socket=null;updateView();retry=setTimeout(connect,delay);delay=Math.min(delay*2,30000)
 }
}
function switchStream(){
 stopStream();delay=1000
 if(page===5){connect();if(feeds[selected].rows.length)refresh(selected)}
}
setInterval(()=>{
 if(page!==5||document.hidden)return
 if(socket&&Date.now()-beat>12000)socket.close()
 if(!streaming(selected))refresh(selected)
},5000)
document.addEventListener('visibilitychange',()=>document.hidden?stopStream():connect())
