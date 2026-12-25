import {addr,token,USDC,fmt} from './protocol.mjs'
const el=id=>document.getElementById(id)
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
   entries=entries.filter(e=>e.address!==address);save()
   if(selected===address)select('');else render()
  }
  row.append(choose,remove);list.append(row)
 }
}
function save(){try{localStorage.setItem(key,JSON.stringify(entries))}catch{notice('Storage is unavailable. Changes may not persist.')}}
function balances(){
 text('privacy',hidden?'Show balances':'Hide balances')
 text('ethBal',hidden?'••••':bals[0]||'— ETH')
 text('usdcBal',hidden?'••••':bals[1]||'— USDC')
}
async function rpc(method,params){
 const response=await fetch('https://mainnet.base.org',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(12000)})
 const {result}=await response.json()
 if(!response.ok||typeof result!=='string'||!/^0x[0-9a-f]+$/i.test(result))throw Error()
 return BigInt(result)
}
async function select(address){
 const turn=++serial
 selected=address;bals=[];render();balances()
 el('history').hidden=!address;el('reload').disabled=true
 text('label',entries.find(e=>e.address===address)?.name||'Your Base portfolio')
 text('publicAddress',address||'Connect a wallet or track a public address.')
 text('stamp',address?'Checking Base…':'No address selected')
 if(!address)return
 el('scan').href='https://basescan.org/address/'+address
 try{
  const block='0x'+(await rpc('eth_blockNumber',[])).toString(16)
  if(turn!==serial)return
  const [eth,usdc]=await Promise.all([rpc('eth_getBalance',[address,block]),rpc('eth_call',[{to:USDC,data:token.encodeFunctionData('balanceOf',[address])},block])])
  if(turn!==serial)return
  bals=[fmt(eth,'ETH'),fmt(usdc,'USDC')];balances()
  text('stamp','Watch only · Block '+BigInt(block))
 }catch{if(turn===serial)text('stamp','Balances unavailable. Retry or check BaseScan.')}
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
