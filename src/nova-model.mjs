// Local nearest-neighbour classifier. Fit inverse document weights once per page.
const examples={
 portfolio:['portfolio breakdown','how are my holdings doing','show my balance','am I diversified','allocation exposure concentration','wallet changes','biggest position','what do I own'],
 market:['market snapshot','how is the price moving','what changed today','why is it up or down','chart performance','compare markets','top movers','trend over the last hour'],
 scam:['scam check','fraud warning','is this message safe','is this legit','check a suspicious offer','phishing'],
 indicator:['what is RSI','SMA moving average','EMA MACD indicators','how to read candles'],
 send:['how to send money','pay a username','transfer crypto','send to an address'],
 receive:['request USDC','receive a payment','create an invoice','get paid'],
 demo:['which funds are real','demo trading','real money','simulated orders'],
 layout:['change layout','customize menu','hide widgets','reorder shortcuts']
}
const words=s=>new Set(s.toLowerCase().match(/[a-z0-9]+/g)?.filter(w=>!('how what the is are an or a am to my do i this it of in on me'.split(' ').includes(w)))||[])
const docs=Object.entries(examples).flatMap(([k,set])=>set.map(s=>[k,words(s)]))
const weight=new Map()
for(const [,d] of docs)for(const w of d)weight.set(w,(weight.get(w)||0)+1)
for(const [w,n] of weight)weight.set(w,Math.log(1+docs.length/n)**2)
const norm=d=>Math.sqrt([...d].reduce((sum,w)=>sum+(weight.get(w)||0),0))
function intent(s){
 const q=words(s)
 let best=.32,key=''
 for(const [k,d] of docs){
  const score=[...d].reduce((n,w)=>n+(q.has(w)?weight.get(w):0),0)/(norm(q)*norm(d))
  if(score>best){best=score;key=k}
 }
 return key
}
const flags=[
 [/seed phrase|recovery (words|phrase)|private key|secret phrase|one.time (code|password)|\botp\b/,'Requests for secrets can give someone account access.'],
 [/guarantee|risk.free|double (your|the)|\d+\s*%\s*(daily|per day|weekly)|sure profit/,'Promises of guaranteed profits are a warning sign.'],
 [/unlock|release fee|advance fee|pay.{0,32}(withdraw|tax|fee|release)|activation fee/,'An upfront payment to access funds can be an advance-fee scam.'],
 [/urgent|act now|immediately|within \d+ minutes|last chance/,'Time pressure discourages independent checks.'],
 [/telegram|whatsapp|off.platform|remote access|screen share|support agent/,'Unsolicited support or pressure to move off platform can indicate impersonation.']
]
const tips={
 scam:'Describe a message without names, links or secrets. I can flag common tactics, but cannot verify a sender or certify an offer.',
 indicator:'Each 5-minute candle shows open, high, low and close. SMA averages closes. EMA gives recent prices more weight. MACD here compares the 12 and 26 EMAs. RSI compares gains with losses. None predicts the next move.',
 send:'Choose Send on Home. Use a demo handle or demo QR, enter an amount and review the network and fee. Real transfers are paused.',
 receive:'Choose Receive on Home for a practice QR. Merchants can prepare USDC invoices. Live settlement is paused.',
 layout:'Choose Customize above the dashboard to move or hide widgets. More changes navigation. Choose Edit actions below your balance to change shortcuts.',
 demo:'Lite and Pro trades use simulated holdings. Watch-only tracks public balances. Real-money services are paused.'
}
const pct=n=>(n>0?'+':'')+n.toFixed(2)+'%'
export function answer(input,c,last){
 const q=input.trim().toLowerCase().normalize('NFKC').replace(/\s+/g,' ')
 const risks=flags.filter(([pattern])=>pattern.test(q)).map(([,t])=>t)
 if(risks.length)return {risk:true,text:risks.join(' ')+' Stop and verify through an independently opened official channel. Do not sign, pay or share codes.'}
 if(/\b(buy|sell|invest|predict|recommend|should i trade)\b/.test(q))return {text:'I can explain observed prices and exposure. I cannot recommend trades, predict returns or place orders.'}
 if(/\b(fees?|costs?|gas)\b/.test(q))return {text:'Practice transactions have no fee. On-chain fees depend on network demand and can include rollup charges. Real transfers are paused.'}
 if(/\b(send|transfer)\b/.test(q))return {text:tips.send,link:'send'}
 const m=c.markets||[]
 const matches=m.filter(x=>[x.symbol,x.name].some(t=>new RegExp('\\b'+t.toLowerCase()+'\\b').test(q)))
 if(/\b(volatility|range|drawdown|swing|stress test)\b/.test(q)){
  const x=matches[0]||m[last??c.selected??0]
  if(!x?.fresh||x.closes?.length!==289)return {text:'I need 24 hours of fresh five-minute prices from the trading desk.'}
  let peak=0,loss=0
  for(const close of x.closes){peak=Math.max(peak,close);loss=Math.min(loss,close/peak-1)}
  return {index:m.indexOf(x),text:x.symbol+' · Kraken USD · 24h closing range\n$'+Math.min(...x.closes).toFixed(4)+' – $'+peak.toFixed(4)+'\nLargest decline from an earlier peak: '+pct(loss*100)+'. This measures five-minute samples, including the latest quote. Intraday extremes may be larger.'}
 }
 const move=q.match(/(?:falls?|drops?|rises?|gains?|down|up)\s+(?:by )?(\d{1,2}(?:\.\d+)?|100)%/)
 if(move&&matches.length===1){
  const x=matches[0],held=m.filter(v=>v.qty>0)
  if(c.hidden||!held.length||held.some(v=>!v.fresh))return {text:'Show your demo balances and wait for fresh quotes to model a change.'}
  const total=held.reduce((s,v)=>s+v.qty*v.price,0),rate=Number(move[1])*(/^(fall|drop|down)/.test(move[0])?-1:1)
  const diff=x.qty*x.price*rate/100
  return {text:'Demo scenario · '+x.symbol+' '+pct(rate)+'\nPortfolio change: '+pct(diff*100/total)+' ('+diff.toFixed(2)+' USD). All other prices stay fixed in this illustration.'}
 }
 let k=intent(q)
 if(tips[k])return {text:tips[k],link:k}
 if(k==='portfolio'){
  if(c.hidden)return {text:'Balances are hidden. Show them first to inspect your allocation.'}
  if(c.samples){
   const a=c.samples[0],b=c.samples.at(-1)
   if(!b)return {text:'Select a watch-only address and refresh balances first.'}
   return {text:c.network+' · Last saved snapshot '+new Date(b.date).toLocaleString()+'\n'+b.eth.toFixed(6)+' ETH and '+b.usdc.toFixed(2)+' USDC. '+(a===b?'Refresh after a minute to compare.':'Change since '+new Date(a.date).toLocaleString()+': '+(b.eth-a.eth).toFixed(6)+' ETH and '+(b.usdc-a.usdc).toFixed(2)+' USDC. Balance changes include transfers.')}
  }
  const held=m.filter(x=>x.qty>0).sort((a,b)=>b.qty*b.price-a.qty*a.price)
  if(!held.length)return {text:'Your demo portfolio is empty.'}
  if(held.some(x=>!x.fresh))return {text:'Waiting for fresh quotes for all demo holdings. Try again after the market feed reconnects.'}
  const total=held.reduce((n,x)=>n+x.qty*x.price,0)
  const share=x=>100*x.qty*x.price/total
  return {text:'Demo allocation · Kraken USD\n'+held.map(x=>x.symbol+'  '+share(x).toFixed(1)+'%').join('  ·  ')+'\nA 10% move in '+held[0].symbol+' alone would move this portfolio by about '+(share(held[0])/10).toFixed(2)+'%, with everything else unchanged.'}
 }
 if(k==='market'||matches.length||/^(and |what about )?(bitcoin|btc|eth|xrp|sol|usdt|usdc|ethereum|solana)\??$/.test(q)){
  if(!m.length)return {text:'Open the trading desk for live market analysis.',link:'desk'}
  if(!matches.length&&/\b(doge|ada|bnb|ltc|dogecoin|cardano)\b/.test(q))return {text:'Supported markets include '+m.map(x=>x.symbol).join(', ')+'.'}
  const group=matches.length?matches:/compare|movers|markets/.test(q)?m.slice().sort((a,b)=>b.change-a.change):[m[last??c.selected]||m[0]]
  const lines=group.map(x=>!x.fresh?x.symbol+' · Fresh quote unavailable.':x.symbol+'  $'+x.price.toLocaleString('en-US',{maximumFractionDigits:6})+'  ·  24h '+pct(x.change)+(x.hour?'  ·  1h '+pct((x.price/x.hour-1)*100):''))
  const x=group[0]
  return {index:m.indexOf(x),text:'Kraken USD · '+new Date().toLocaleTimeString()+'\n'+lines.join('\n')+(group.length===1&&x.fresh&&x.hour?'\n'+((x.price-x.hour)*x.change<0?'The last hour runs against the daily move.':'The 1h and 24h changes are measured from earlier five-minute closes.')+' Prices alone cannot explain the cause.':'')}
 }
 return {text:'Try “Compare BTC and ETH”, “Portfolio breakdown” or “How do I request USDC?” I can also check a paraphrased message for scam signals.'}
}
