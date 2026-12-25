import {addr,token,USDC,fmt} from './protocol.mjs'
const el=id=>document.getElementById(id)
const networks={
 base:{url:'https://mainnet.base.org',explorer:'https://basescan.org',token:USDC},
 op:{url:'https://mainnet.optimism.io',explorer:'https://optimistic.etherscan.io',token:'0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85'}
}
const net=()=>networks[el('network').value]
const historyKey=(network,address)=>'starbit.samples.'+network+'.'+address
let samples=[]
const key='starbit.watch.v1'
let entries=[],selected='',serial=0,bals=[],hidden=false
const text=(id,value)=>el(id).textContent=value
const notice=value=>text('status',value)
function render(){
 const list=el('savedList');list.replaceChildren()
 for(const {address,name} of entries){
  const row=document.createElement('div'),choose=document.createElement('button'),small=document.createElement('small'),remove=document.createElement('button')
  choose.textContent=name;small.textContent='Watch only · '+address.slice(0,7)+'…'+address.slice(-5)
  choose.append(small);choose.setAttribute('aria-pressed',String(selected===address))
  choose.onclick=()=>select(address)
  remove.textContent='Remove';remove.className='plain';remove.setAttribute('aria-label','Remove '+name)
  remove.onclick=()=>{
   if(!confirm('Remove this watch-only address from this browser?'))return
   for(const k of Object.keys(networks))try{localStorage.removeItem(historyKey(k,address))}catch{}
   entries=entries.filter(e=>e.address!==address);save()
   if(selected===address)select('');else render()
  }
  row.append(choose,remove);list.append(row)
 }
}
function save(){try{localStorage.setItem(key,JSON.stringify(entries))}catch{notice('Storage is unavailable. Changes may not persist.')}}
el('network').onchange=()=>select(selected)
function balances(){
 el('analytics').hidden=hidden||!samples.length
 el('series').replaceChildren();text('delta','')
 if(!hidden&&samples.length){
 const a=samples[0],b=samples.at(-1)
 text('delta',samples.length===1?'First snapshot recorded. Refresh after a minute to compare balances.':'Since '+new Date(a.date).toLocaleString()+' · '+(b.eth-a.eth).toFixed(6)+' ETH / '+(b.usdc-a.usdc).toFixed(2)+' USDC')
 for(const field of ['eth','usdc']){
 const values=samples.map(x=>x[field]),min=Math.min(...values),max=Math.max(...values)
 const pts=values.map((x,i)=>[4+292*i/Math.max(1,values.length-1),max===min?26:47-40*(x-min)/(max-min)].join(',')).join(' ')
 if(values.length>1)el('series').insertAdjacentHTML('beforeend','<b>'+field.toUpperCase()+'</b><svg viewBox="0 0 300 54" width="100%" aria-label="Balance over time"><polyline points="'+pts+'" stroke="#0ab693" stroke-width="2" fill="none"/></svg>')
 }
 }

 text('privacy',hidden?'Show balances':'Hide balances')
 text('ethBal',hidden?'••••':bals[0]||'— ETH')
 text('usdcBal',hidden?'••••':bals[1]||'— USDC')
}
async function rpc(url,method,params){
 const response=await fetch(url,{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(12000)})
 const {result,error,id}=await response.json()
 if(error||id!==1||!response.ok||typeof result!=='string'||!/^0x[0-9a-f]+$/i.test(result))throw Error()
 return BigInt(result)
}
async function select(address){
 const turn=++serial
 selected=address;samples=[];bals=[];render();balances()
 el('history').hidden=!address;el('reload').disabled=true
 text('label',entries.find(e=>e.address===address)?.name||'Your Base portfolio')
 text('publicAddress',address||'Connect a wallet or track a public address.')
 text('stamp',address?'Checking Base…':'No address selected')
 if(!address)return
 el('scan').href=net().explorer+'/address/'+address
 try{
  const network=el('network').value
  const base=network==='base'
  const endpoints=[net().url,'https://'+(base?'base':'optimism')+'-rpc.publicnode.com']
  if(document.querySelector('meta[name=managed-rpc]'))endpoints.splice(0,2,'/rpc/'+network)
  let block,eth,usdc,source
  for(const url of endpoints){
   try{
    if(await rpc(url,'eth_chainId',[])!==(base?8453n:10n))continue
    if(turn!==serial)return
    block='0x'+(await rpc(url,'eth_blockNumber',[])).toString(16)
    if(turn!==serial)return
    ;[eth,usdc]=await Promise.all([rpc(url,'eth_getBalance',[address,block]),rpc(url,'eth_call',[{to:net().token,data:token.encodeFunctionData('balanceOf',[address])},block])])
    source=new URL(url,location.href).hostname
    break
   }catch{if(turn!==serial)return}
  }
  if(!source)throw Error()
  if(turn!==serial)return
  const k=historyKey(el('network').value,address)
  try{samples=JSON.parse(localStorage.getItem(k)||'[]').filter(x=>[x.eth,x.usdc,x.date].every(Number.isFinite)).slice(-29)}catch{samples=[]}
  const sample={eth:Number(eth)/1e18,usdc:Number(usdc)/1e6,date:Date.now()}
  if(samples.length&&samples.at(-1).date>sample.date-60000)samples.pop()
  samples.push(sample)
  try{localStorage.setItem(k,JSON.stringify(samples))}catch{}
  bals=[fmt(eth,'ETH'),fmt(usdc,'USDC')];balances()
  text('stamp','Watch only · Block '+BigInt(block)+' · '+source)
 }catch{if(turn===serial)text('stamp','Balances unavailable. Retry or check the explorer.')}
 finally{if(turn===serial)el('reload').disabled=false}
}
function add(raw,name){
 const address=addr(raw)
 if(!entries.some(e=>e.address===address)){
  if(entries.length>=12)throw Error('Remove an address to add another.')
  entries.push({address,name:name||'Wallet '+(entries.length+1)});save()
 }
 select(address)
}
el('track').onclick=()=>{
 notice('')
 try{add(el('watch').value,el('alias').value.trim().slice(0,24));el('watch').value=el('alias').value='';el('watchForm').open=false}
 catch(e){notice(e.message)}
}
el('connectBase').onclick=async()=>{
 notice('')
 if(!window.ethereum?.request)return notice('Open STARBIT in a wallet browser, or add a watch-only address.')
 try{
 const [address]=await window.ethereum.request({method:'eth_requestAccounts'})
 add(address,'Browser wallet '+(entries.length+1))
 }catch{notice('Could not add this account. Check wallet access and try again.')}
}
el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(selected);text('stamp','Address copied')}catch{text('stamp','Select the address above to copy it.')}}
el('privacy').onclick=()=>{hidden=!hidden;balances()}
el('reload').onclick=()=>select(selected)
try{
 const loaded=JSON.parse(localStorage.getItem(key)||'[]')
 entries=loaded.slice(0,12).map(x=>({address:addr(x.address),name:String(x.name).slice(0,24)}))
}catch{notice('Unable to restore the saved address list.')}
render()
if(entries.length)text('publicAddress','Choose a saved address to check its balances.')

window.novaSnapshot=()=>({hidden,network:el('network').value==='base'?'Base':'OP Mainnet',samples:hidden?[]:samples.slice()})

if(location.hash.startsWith('#watch=')){
 const q=new URLSearchParams(location.hash.slice(1))
 history.replaceState(null,'',location.pathname)
 try{
  const a=addr(q.get('watch'))
  el('watchForm').open=true
  el('network').value=q.get('network')==='op'?'op':'base'
  el('watch').value=a
  el('alias').value='STARBIT Wallet'
  notice('Verify the full address and network before adding it. No keys are shared.')
  el('watch').focus()
 }catch{notice('Invalid watch address.')}
}
