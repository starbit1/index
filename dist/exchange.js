const exchange=(()=>{
 const labels=['Trade','Send','Receive','Charts','Activity','Buy','Sell','Convert']
 const glyphs=['Trade','Send','Receive','Charts','Activity','Buy','Sell','Trade']
 const text=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 let chartOpen=false
 function hero(){
  paths.Buy='M4 12h16M12 4v16';paths.Sell='M4 12h16'
  const sum=total(),prior=coins.reduce((s,c,i)=>s+val(i)/(1+c[3]/100),0),pct=prior?(sum/prior-1)*100:0
  const ids=coins.map((_,i)=>i).filter(i=>state.qty[i]>0)
  const live=ids.length&&ids.every(i=>feeds[i].status==='Live')
  const second=state.fx==='USD'?'XCD':'USD'
  return '<div class="hero bay"><div class=label>Practice balance <button aria-label="Toggle balance" data-sb="hide">'+icon('eye')+'</button></div><div class=balance>'+safe(sum)+' <small>'+state.fx+'</small></div><div class=secondary>'+(hide?'••••':'≈ '+num(sum*fx[second])+' '+second+'　'+(pct>=0?'+':'')+num(pct)+'% · 24h')+'</div><small>'+(live?'Kraken prices':'Includes sample or delayed prices')+' · Estimated FX</small><div class=launches>'+studio.find('quick').map(i=>'<button data-run="'+i+'">'+(paths[glyphs[i]]?icon(glyphs[i]):sb.glyph(glyphs[i]))+labels[i]+'</button>').join('')+'</div></div><div class="row underbay"><button class=link data-trend aria-expanded="'+chartOpen+'">'+sb.glyph('Charts')+(chartOpen?'Hide':'Show')+' portfolio trend</button><button class=link data-sb="edit-quick">Edit actions</button></div>'+(chartOpen?trend(ids):'')
 }
 function trend(ids){
  if(hide)return '<section>Reveal balances to view the trend.</section>'
  if(!ids.length||ids.some(i=>feeds[i].rows.length<289))return '<section>Waiting for 24 hours of price data for all holdings. <button class=link data-sb="refresh">Retry</button></section>'
  const samples=ids.map(i=>new Map(feeds[i].rows.map(a=>[a[0],a[4]*state.qty[i]])))
  const times=[...samples[0].keys()].filter(t=>samples.every(m=>m.has(t))).slice(-289)
  if(times.length<289)return '<section>Waiting for matching price intervals.</section>'
  const data=times.map(t=>samples.reduce((s,m)=>s+m.get(t),0)),lo=Math.min(...data),hi=Math.max(...data)
  return '<section class=plot2><h2>Current holdings over 24 hours</h2><p>Estimated value at past prices, excluding changes to quantities. '+(ids.some(i=>feeds[i].status!=='Live')?'Delayed prices.':'')+'</p><svg role="img" aria-label="Portfolio trend" viewBox="0 0 864 122"><polyline fill="none" stroke="currentColor" stroke-width="3" points="'+data.map((v,i)=>i*3+','+(117-(v-lo)*110/(hi-lo||1)).toFixed(1)).join(' ')+'"/></svg><div class=row>Low '+money(lo)+'<span>High '+money(hi)+' '+state.fx+'</span></div></section>'
 }
 function home(){
  const who=$('#identity .idtext b')?.textContent.trim().split(/\s+/)[0]
  const recent='<section class=recent><div class=row><h2>Recent activity</h2><button class=link data-sb="go-4">View all →</button></div>'+(state.history.slice(0,4).map(h=>'<div class="entry row"><span>'+text(h.title)+'<small>'+text(h.time)+'</small></span><b>'+(hide?'••••':text(h.amount))+'</b></div>').join('')||'<p>Practice trades and transfers will appear here.</p><button class=link data-run="0">Try a demo trade →</button>')+'</section>'
  const top='<section class=watch2><div class=row><h2>Watchlist</h2><button class=link data-sb="go-1">Markets →</button></div>'+statusLine()+(state.stars.map(i=>'<button class=quote2 data-sb="asset-'+i+'">'+asset(i)+'<b>'+chartPrice(coins[i][2])+'<small>'+(feeds[i].status==='Live'?state.fx:feeds[i].rows.length?'Delayed':'Sample')+'</small></b><strong class="'+(coins[i][3]>=0?'pos':'neg')+'">'+(coins[i][3]>=0?'+':'')+num(coins[i][3])+'%</strong></button>').join('')||'<p>Open a market and select the star to follow it.</p>')+'</section>'
  $('main').innerHTML=studio.head(who?'Welcome, '+text(who):'Your overview','lite')+hero()+'<div class="widgetGrid liteGrid"></div><footer>Your Money. Your Islands. Your Future. · Practice mode · v2.0.0</footer>'
  studio.organize('lite',[top,wallet(),recent])
 }
 function trade(){flow('buy',selected)}
 function contacts(){try{return JSON.parse(sb.read('demoContacts.'+demoKey,'[]')).filter(x=>/^@[a-z0-9_]{3,20}$/i.test(x)).slice(0,12)}catch{return []}}
 function flow(type,i=type==='send'||type==='receive'?2:0){
  const send=type==='send',receive=type==='receive',trade=!send&&!receive,buy=type==='buy',convert=type==='convert'
  const from=buy?(i===2?5:2):i,unit=coins[from][0],token=coins[i][0]
  const opts=coins.map(([s,n],j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+n+' · '+s+'</option>').join('')
  const name=type[0].toUpperCase()+type.slice(1),id='STARBIT:DEMO:KB473:'+token
  show((trade?'Trade':name)+' · Practice',(trade?'<div class=tabs>'+['Buy','Sell','Convert'].map(t=>'<button class="'+(name===t?'on':'')+'" data-flow="'+t.toLowerCase()+'">'+t+'</button>').join('')+'</div>':'')+
  '<p>Simulated funds only. No real payment is made.</p><label>'+(convert?'From':'Asset')+'<select class=field id=coin>'+opts+'</select></label>'+
  (convert?'<label>To<select class=field id=outCoin>'+coins.map(([s,n],j)=>i===j?'':'<option value="'+j+'">'+n+' · '+s+'</option>').join('')+'</select></label>':'')+
  (send?'<label>Practice recipient<input list=recentIDs id=dest placeholder="@islandfriend" maxlength=84 autocomplete=off></label><datalist id=recentIDs>'+contacts().map(s=>'<option value="'+s+'">').join('')+'</datalist><label class=scan2>Scan a STARBIT demo QR<input type=file accept="image/*" id=scanDemo></label><div role=status id=scanStatus></div>':'')+
  (receive?'<img class=qr src="'+token+'.svg" alt="Demo QR code"><button class=link id=copy>'+id+' · Copy</button>':'')+
  '<div class=row><label for=amount>'+(buy?'Spend':'Amount')+'</label><select id=denom aria-label="Amount currency" class=currency>'+[...new Set([unit,state.fx,'XCD','USD'])].map(v=>'<option>'+v+'</option>').join('')+'</select></div><input id=amount type=text maxlength=25 inputmode=decimal placeholder="0.00">'+(receive?'':'<button class=link id=max>Max · '+(hide?'Hidden':qty(state.qty[from])+' '+unit)+'</button>')+'<div role=status id=quote></div><button class=cta id=review disabled>Review '+(trade?'trade':'payment')+'</button>')
  modal.querySelectorAll('[data-flow]').forEach(b=>b.onclick=()=>flow(b.dataset.flow,i))
  $('#coin').onchange=e=>flow(type,+e.target.value)
  if(receive)$('#copy').onclick=async e=>{try{await navigator.clipboard.writeText(id);e.target.textContent='Copied'}catch{e.target.textContent=id}}
  if(send)$('#scanDemo').onchange=async e=>{
   const box=$('#scanStatus')
   try{
    const file=e.target.files[0];if(!file||file.size>5000000)throw Error()
    const read=await import('./scan.js')
    const v=await read.scan(file)
    if(!box.isConnected)return
    if(v!==id)throw Error()
    $('#dest').value=v;box.textContent='Demo ID matched.';update()
   }catch{box.textContent='Use a matching demo QR under 5 MB or type a demo handle.'}
  }
  if(!receive)$('#max').onclick=()=>{$('#denom').value=unit;$('#amount').value=state.qty[from].toFixed(8);update()}
  function update(){
   const raw=$('#amount').value.trim(),denom=$('#denom').value,to=convert?+$('#outCoin').value:buy?i:i===2?5:2
   const n=denom===unit?+raw:Math.floor(+raw/fx[denom]/coins[from][2]*1e8)/1e8
   const dest=$('#dest')?.value.trim()||'',handle=/^@[a-z0-9_]{3,20}$/i.test(dest)
   const out=Math.floor(n*coins[from][2]/coins[to][2]*1e8)/1e8
   let err=!/^(?:\d+|\d*\.\d{1,8})$/.test(raw)||!(n>0&&n<=1e6)?'Enter a positive amount up to 1 million units.':!receive&&n>state.qty[from]?'Insufficient practice balance.':send&&!handle&&dest!==id?'Enter a demo @handle or a matching demo QR.':trade&&out<=0?'Increase the amount.':''
   const desc=qty(n)+' '+unit+(trade?' → '+qty(out)+' '+coins[to][0]:receive?' to practice wallet':' to '+dest)
   const summary=text(desc)+'<br>≈ '+money(n*coins[from][2])+' '+state.fx+' · Estimated<br>STARBIT demo network · Fee $0.00<br>'+(send?'Practice recipients are unverified. No delivery.':trade?'Simulated quote · Includes sample or market prices.':'No blockchain deposit.')
   $('#quote').innerHTML=err?(raw?err:''):summary
   $('#review').disabled=!!err
   $('#review').onclick=()=>{
    if(err)return
    const owner=demoKey
    show('Review practice '+name.toLowerCase(),'<p>'+summary+'</p><button class=cta id=confirm>Confirm demo '+name.toLowerCase()+'</button><button class=link id=back>Edit details</button>')
    $('#back').onclick=()=>{flow(type,i);$('#amount').value=raw;$('#denom').value=denom;if(send)$('#dest').value=dest;if(convert)$('#outCoin').value=to;$('#amount').dispatchEvent(new Event('input'))}
    $('#confirm').onclick=()=>{
     if(owner!==demoKey||!modal.open||(!receive&&n>state.qty[from]))return modal.close()
     state.qty[from]=+(state.qty[from]+(receive?n:-n)).toFixed(8)
     if(trade)state.qty[to]=+(state.qty[to]+out).toFixed(8)
     if(send&&handle)sb.write('demoContacts.'+demoKey,JSON.stringify([...new Set([dest,...contacts()])].slice(0,12)))
     state.history.unshift({title:name+' '+token,amount:desc,time:new Date().toLocaleString()})
     save();draw();show('Practice complete','<p>'+text(desc)+'</p><button class=cta data-sb="history">View activity</button>')
    }
   }
  }
  modal.oninput=update
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-run]')
  if(b){const i=+b.dataset.run;if(i===3||i===4)go(i===3?5:4);else if(i===0)trade();else flow(labels[i].toLowerCase())}
  if(e.target.closest('[data-trend]')){chartOpen=!chartOpen;draw();$('[data-trend]')?.focus({preventScroll:true})}
 })
 return {home,hero,trade,flow}
})()
