const feeds=Array.from({length:6},()=>({rows:[],status:'Connecting'}))
let hours=24,candles=true,loading=false
const clock=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
function parseBars(data,prev,now){
 if(data.error?.length)throw Error('Market error')
 const rows=Object.values(data.result).find(Array.isArray)
 if(!rows?.length)throw Error('Empty')
 let map=new Map(prev.map(r=>[r[0],r]))
 for(const row of rows){
 const a=row.slice(0,5).map(Number)
 if(a.length!==5||!a.every(v=>Number.isFinite(v)&&v>0)||a[2]<Math.max(a[1],a[4])||a[3]>Math.min(a[1],a[4]))throw Error('Invalid')
 map.set(a[0],a)
 }
 const out=[...map.values()].sort((a,b)=>a[0]-b[0]).slice(-720)
 let age=now/1000-out.at(-1)[0]
 if(age>390||age< -60||out.length<577||out.slice(-577).some((r,j,a)=>j&&r[0]-a[j-1][0]!==300))throw Error('Delayed')
 return out
}
async function refresh(only){
 if(loading||document.hidden)return
 loading=true
 await Promise.all(feeds.map(async(f,i)=>{
 if(only!==undefined&&only!==i)return
 const started=Date.now(),c=coins[i]
 try{
 const last=f.time && Date.now()-f.time<86400000?f.rows.at(-1)?.[0]:null
 const pair=(i?c[0]:'XBT')+'USD'
 const response=await fetch('https://api.kraken.com/0/public/OHLC?pair='+pair+'&interval=5'+(last?'&since='+(last-300):''),{signal:AbortSignal.timeout(10000),cache:'no-store'})
 if(!response.ok)throw Error('Feed unavailable')
 const data=await response.json(),now=Date.now()
 if(f.tick>=started)return
 const bars=parseBars(data,f.rows,now)
 f.rows=bars;f.status='Live';f.time=now
 c[2]=bars.at(-1)[4];c[3]=(c[2]/bars.at(-289)[4]-1)*100
 }catch{if(f.tick>=started)return;f.status=f.rows.length?'Delayed':'Offline'}
 }))
 loading=false;repaint()
}
function repaint(){
 if(page===5)return updateView()
 if(page!==4)draw()
 const panel=$('dialog[open] #plot')
 if(panel)plot(+panel.dataset.index)
}
function statusLine(){
 const count=feeds.filter(f=>f.status==='Live').length
 return '<div class="feed '+(count===6?'good':'')+'"><span>● Kraken USD · '+(count===6?'Live':count?count+'/6 live':feeds[0].status==='Connecting'?'Connecting':'Feed unavailable')+'</span><button onclick="refresh()" aria-label="Refresh prices">↻ 30s</button></div>'
}
function chart(i){
 const f=feeds[i]
 if(!f.rows.length)return '<span class=sub>—</span>'
 const v=f.rows.slice(-289).map(r=>r[4]),lo=Math.min(...v),span=Math.max(...v)-lo
 const pts=v.map((p,j)=> (j/2.88).toFixed(2)+','+(span?31-28*(p-lo)/span:17).toFixed(2)).join(' ')
 return `<button class=spark aria-label="Open ${coins[i][0]} chart" onclick="assetDetail(${i})"><svg width="100%" viewBox="0 0 100 34"><polyline points="${pts}" fill="none" stroke="${coins[i][3]>=0?'#009b86':'#df5363'}" stroke-width="1.5"/></svg></button>`
}
function chartPrice(p){return '$'+num(p*fx[state.fx],p<5?5:2)}
function plot(i){
 const box=$('#plot'),f=feeds[i]
 box.dataset.index=i
 if(!f.rows.length){box.innerHTML='<p>Kraken · '+(f.status==='Connecting'?'Loading chart…':'Chart unavailable. Retrying automatically.')+'</p><button class=link onclick="refresh()">Refresh</button>';return}
 const focused=document.activeElement?.id==="graph"
 const data=f.rows.slice(-hours*12),step=candles?hours===48?12:hours===24?6:1:1,series=[]
 for(let k=0;k<data.length;k+=step){
 const g=data.slice(k,k+step)
 series.push([g[0],g[0][1],Math.max(...g.map(a=>a[2])),Math.min(...g.map(a=>a[3])),g.at(-1)[4]])
 }
 const hi=Math.max(...data.map(a=>a[2])),lo=Math.min(...data.map(a=>a[3])),span=hi-lo
 const x=j=>10+480*(j+.5)/series.length,y=v=>span?188-174*(v-lo)/span:100
 const change=(data.at(-1)[4]/data[0][1]-1)*100
 const color=change>=0?'#008775':'#d74a61'
 const date=t=>new Date(t*1000).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const line=series.map((a,j)=>x(j)+','+y(a[4])).join(' ')
 const bars=series.map(([,o,h,l,c],j)=>{const col=c>=o?'#009b86':'#df5363',w=300/series.length;return `<path stroke="${col}" d="M${x(j)} ${y(h)}V${y(l)}"/><rect fill="${col}" x="${x(j)-w/2}" y="${y(Math.max(o,c))}" width="${w}" height="${Math.max(1,Math.abs(y(c)-y(o)))}"/>`}).join('')
 box.innerHTML=`<div class=feed><b class="${f.status==='Live'?'pos':'neg'}">${streaming(i)?'● Streaming':f.status==='Live'?'● 5s updates':f.status} · Kraken</b><span>Updated ${clock(f.time)}</span></div>
 <div class=row><h2>${chartPrice(data.at(-1)[4])} ${state.fx}</h2><b style="color:${color}">${change>0?'+':''}${num(change)}%</b></div>
 <div class=tabs>${[1,6,24,48].map(t=>`<button class="${hours===t?'on':''}" onclick="hours=${t};plot(${i})">${t}H</button>`).join('')}<button style="margin-left:auto" onclick="candles=!candles;plot(${i})">${candles?'Line':'Candles'}</button></div>
 <div class=axis><span>Low ${chartPrice(lo)}</span><span>High ${chartPrice(hi)}</span></div>
 <svg id=graph viewBox="0 0 500 200" width="100%" tabindex="0" aria-label="Price chart. Use left and right arrows to inspect prices.">
 <defs><linearGradient id=fill x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
 <path d="M0 14H500M0 58H500M0 101H500M0 145H500M0 188H500" stroke="#e8eeed" stroke-dasharray="4 4"/>
 ${candles?bars:`<polygon points="${x(0)},198 ${line} ${x(series.length-1)},198" fill="url(#fill)"/><polyline points="${line}" stroke="${color}" fill="none" stroke-width="2.4" stroke-linejoin="round"/>`}
 <path id=cursor stroke="#526769" stroke-dasharray="3 3"/></svg>
 <div class=axis><span>${date(data[0][0])}</span><span>${date(f.time/1000)}</span></div><div id=readout></div>
 <small>${step*5} min intervals · ${state.fx==='USD'?'USD market':'Estimated '+state.fx+' conversion'} · ${streaming(i)?'Updates on trades':'Checks every 5s'}</small>`
 let j=series.length-1
 function inspect(n){
 j=Math.max(0,Math.min(series.length-1,n))
 const [a,o,h,l,c]=series[j]
 $('#cursor').setAttribute('d','M'+x(j)+' 0V198')
 $('#readout').textContent=date(a[0])+' · '+(candles?'O '+chartPrice(o)+'  H '+chartPrice(h)+'  L '+chartPrice(l)+'  C ':'Close ')+chartPrice(c)
 }
 const svg=$('#graph')
 if(focused)svg.focus({preventScroll:true})
 svg.onpointermove=svg.onpointerdown=e=>{const r=svg.getBoundingClientRect();inspect(Math.floor(((e.clientX-r.left)/r.width*500-10)/480*series.length))}
 svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspect(j+(e.key==='ArrowRight'?1:-1))}}
 svg.onpointerleave=()=>{delete box.dataset.hover;inspect(series.length-1)}
 const prior=svg.onpointermove
 svg.onpointermove=svg.onpointerdown=e=>{prior(e);box.dataset.hover=j}
 inspect(box.dataset.hover===undefined?j:+box.dataset.hover)
}
window.addEventListener('load',()=>{refresh();setInterval(refresh,30000)})
document.addEventListener('visibilitychange',()=>{if(!document.hidden){for(const f of feeds)if(f.time&&Date.now()-f.time>45000)f.status='Delayed';repaint();refresh()}})
