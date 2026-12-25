import QR from 'qrcode'
import {getAddress,formatUnits} from 'ethers'
import {USDC as baseToken,LOP,ROUTER,QUOTER,token,limit,now,check,addr,amount,fmt,tx,transfer,quote,swap,order,make,fill} from './protocol.mjs'
import jsQR from 'jsqr'
export function mountWallet(local=null,op=false){
const chainHex=op?'0xa':'0x2105',network=op?'OP Mainnet':'Base',chainId=op?'10':'8453'
const USDC=op?getAddress('0x0b2c639c533813f4aa9d7837caf62653d097ff85'):baseToken
const explorer=op?'https://optimistic.etherscan.io':'https://basescan.org'
const $=s=>document.querySelector(s),el=id=>document.getElementById(id),v=id=>el(id).value.trim()
let wallet,account,session=0,busy=false,mode=op?'Send':({'#receive':'Receive','#swap':'Swap'})[location.hash]||'Send',records=[],offered=null,connected=false
const request=(method,params=[])=>wallet.request({method,params})
const call=(to,data)=>request('eth_call',[{to,data},'latest'])
const read=async(name,...args)=>BigInt(await call(USDC,token.encodeFunctionData(name,args)))
function note(s,error=false){
 el('message').textContent=s;el('message').className=error?'error':''
 if(s&&el('message').getBoundingClientRect().top<0)el('message').scrollIntoView({block:'center'})
}
function guard(s){check(account&&session===s,'Wallet changed. Reconnect and review again.')}
async function verify(s){
 guard(s)
 const [chain,users]=await Promise.all([request('eth_chainId'),request('eth_accounts')])
 guard(s);check(chain===chainHex&&users.length&&getAddress(users[0])===account,'Select the connected account on Base and try again.')
}
function disconnect(){
 session++;account=null;connected=false;offered=null;records=[]
 for(const event of ['chainChanged','accountsChanged','disconnect'])wallet?.removeListener?.(event,disconnect)
 $('dialog').close();el('account').textContent='No wallet connected'
 el('connect').textContent='Connect wallet'
 el('eth').textContent='— ETH';el('usdc').textContent='— USDC'
 render();activity();note('Disconnected from STARBIT. You can also revoke site access in your wallet.')
}
async function connect(){
 if(connected)return disconnect()
 wallet=local||window.ethereum
 check(wallet?.request,'Open this page in an Ethereum wallet browser or enable a browser wallet extension, then reconnect.')
 if(await request('eth_chainId')!==chainHex)await request('wallet_switchEthereumChain',[{chainId:'0x2105'}])
 const users=await request('eth_requestAccounts')
 check(users?.length&&await request('eth_chainId')===chainHex,'Connect a wallet on Base mainnet.')
 account=addr(users[0]);connected=true;session++
 el('account').textContent=account;el('connect').textContent='Disconnect'
 for(const event of ['chainChanged','accountsChanged','disconnect']){
 wallet.removeListener?.(event,disconnect);wallet.on?.(event,disconnect)
 }
 records=load('transactions').filter(r=>/^0x[0-9a-f]{64}$/i.test(r?.hash)&&typeof r.name==='string').slice(0,30)
 offered=load('offers')[0]||null
 render();note('Connected to '+network+'.');await refresh()
}
function load(k){try{return JSON.parse(localStorage.getItem('starbit.'+(op?'op':'base')+'.'+account+k)||'[]')}catch{return []}}
function save(k,data){try{localStorage.setItem('starbit.'+(op?'op':'base')+'.'+account+k,JSON.stringify(data))}catch{}}
function activity(){
 const panel=el('activity');panel.replaceChildren()
 if(!records.length)panel.textContent='Transactions submitted here appear on this device.'
 for(const r of records){
 const box=document.createElement('div'),a=document.createElement('a')
 box.textContent=r.name+' · '+(r.status||'Submitted')
 if(Number.isFinite(r.submitted)){
 const time=document.createElement('small');time.textContent=new Date(r.submitted).toLocaleString();box.append(time)
 if(r.status==='Submitted'&&Date.now()-r.submitted>300000)box.append('Still pending. Check the explorer before trying again.')
 }
 if(r.block)box.append(' · Block '+r.block)
 a.href=explorer+'/tx/'+r.hash;a.target='_blank';a.rel='noopener noreferrer';a.textContent='View on the explorer ↗'
 box.append(a);panel.append(box)
 if(r.status==='Confirmed'||r.status==='Failed'){
 const b=document.createElement('button');b.className='plain';b.textContent='Download record';b.onclick=()=>run(()=>receipt(r.hash));box.append(b)
 }
 }
 if(account){const a=document.createElement('a');a.textContent='All wallet activity ↗';a.href=explorer+'/address/'+account;a.target='_blank';a.rel='noopener noreferrer';panel.append(a)}
}
async function refresh(){
 const s=session
 await verify(s)
 const [eth,usdc]=await Promise.all([request('eth_getBalance',[account,'latest']),read('balanceOf',account)])
 guard(s);el('eth').textContent=fmt(BigInt(eth),'ETH');el('usdc').textContent=fmt(usdc,'USDC')
 const pending=records.filter(r=>!['Confirmed','Failed'].includes(r.status))
 for(const r of pending.sort((a,b)=>(a.checked||0)-(b.checked||0)).slice(0,4)){
 r.checked=Date.now()
 const receipt=await request('eth_getTransactionReceipt',[r.hash])
 guard(s);if(receipt&&receipt.transactionHash?.toLowerCase()===r.hash.toLowerCase()){r.status=BigInt(receipt.status)===1n?'Confirmed':'Failed';r.block=BigInt(receipt.blockNumber).toString()}
 }
 save('transactions',records);activity()
}
function review(title,summary){
 return new Promise(resolve=>{
 const dlg=$('dialog')
 el('heading').textContent=title;el('summary').textContent=network+' mainnet · Real funds\nFrom '+account+'\n\n'+summary
 dlg.returnValue='';dlg.onclose=()=>resolve(dlg.returnValue==='yes')
 el('cancel').onclick=()=>dlg.close('no');el('confirm').onclick=()=>dlg.close('yes')
 dlg.showModal();el('cancel').focus()
 })
}
async function submit(s,name,t,detail,deadline=Infinity,bill=null,payment=null){
 await verify(s);check(t.from===account,'Address changed.')
 if(payment){
  const {to,unit,value}=payment
  const recent=load('transactions').filter(r=>r.status!=='Failed'&&Date.now()-r.submitted<600000&&r.payment)
  check(!recent.some(r=>r.payment.to===to&&r.payment.unit===unit&&r.payment.value===value),'Duplicate transfer blocked for 10 minutes. Check wallet activity.')
  const contacts=load('contacts')
  const similar=contacts.some(({address})=>address!==to&&address.slice(0,6).toLowerCase()===to.slice(0,6).toLowerCase()&&address.slice(-4).toLowerCase()===to.slice(-4).toLowerCase())
  check(!similar,'Possible address impersonation. This address resembles a saved contact. Verify the full address independently.')
  check(recent.length<3,'Three transfers in ten minutes. Pause and verify activity before sending again.')
  const alerts=[]
  if(!contacts.some(c=>c.address===to))alerts.push('Unsaved recipient. Verify the entire address independently.')
  if(BigInt(value)>=(unit==='ETH'?1000000000000000000n:1000000000n))alerts.push('Large payment. Verify amount and destination on a second channel.')
  if(alerts.length)detail='Review carefully · '+alerts.join(' ')+'\n\n'+detail
 }
 const [gas,rate]=await Promise.all([request('eth_estimateGas',[t]),request('eth_gasPrice')])
 guard(s)
 const approx=BigInt(gas)*BigInt(rate)
 const ok=await review(name,detail+'\n\nTransaction target\n'+t.to+'\nEstimated execution fee ≈ '+fmt(approx,'ETH')+' plus L1 data fees. Check final cost in your wallet.')
 if(!ok)return
 await verify(s);check(now()<deadline,'Quote or offer expired. Review again.')
 if(bill){
 const fresh=await invoice()
 check(fresh.id===bill&&paymentRef()===bill,'Request changed.')
 await verify(s)
 }
 const a=account
 const hash=local?await local.broadcast(t,deadline,bill):await request('eth_sendTransaction',[t])
 check(/^0x[0-9a-f]{64}$/i.test(hash),'Wallet did not return a transaction hash. Check wallet history before retrying.')
 if(a!==account||session!==s)return
 records.unshift({name,hash,bill,payment,status:'Submitted',submitted:Date.now()});records=records.slice(0,30);save('transactions',records);activity()
 note('Submitted. Wait for confirmation before repeating or continuing.')
 return hash
}
async function allowance(s,spender,n,title){
 const old=await read('allowance',account,spender);guard(s)
 if(old>=n)return true
 await submit(s,'Approve '+title,tx(account,USDC,token.encodeFunctionData('approve',[spender,n])),
 'Authorise '+title+' to spend up to '+fmt(n,'USDC')+'. This is a separate transaction. The allowance remains until spent or revoked. After confirmation, review your order again.\nSpender '+spender)
 return false
}
async function run(task){
 if(busy)return
 busy=true;note('')
 document.querySelectorAll('main button,main input,main select,main textarea').forEach(b=>b.disabled=true)
 try{await task(session)}catch(e){
 note(e?.code===4001?'Wallet request declined.':e?.code===4902?'Add Base mainnet in your wallet first.':e?.code?'Wallet or network request failed. Check balances, gas, permissions and wallet activity before retrying.':String(e?.message||'Action failed.').slice(0,200),true)
 }finally{busy=false;document.querySelectorAll('main button,main input,main select,main textarea').forEach(b=>b.disabled=false)}
}
function action(id,fn){el(id).onclick=()=>run(async s=>{await verify(s);await fn(s)})}
const unitPicker='<label>Asset on '+network+'<select id="unit"><option>ETH</option><option>USDC</option></select></label>'
const amountBox='<label>Amount<input inputmode="decimal" autocomplete="off" id="n" placeholder="0.00"></label>'
async function send(s){
 const to=addr(v('recipient')),unit=v('unit'),n=amount(v('n'),unit)
 check(to!==USDC&&to!==account,'Enter another wallet address.')
 const code=await request('eth_getCode',[to,'latest'])
 guard(s);check(code==='0x','Direct sends support standard wallet addresses only. Contract recipients are disabled.')
 const dest=transfer(account,to,n,unit);if(unit==='USDC')dest.to=USDC
 await submit(s,'Send '+unit,dest,'Send '+fmt(n,unit)+' on '+network+' to\n'+to+'\nVerify this full address with the recipient.',Infinity,null,{to,unit,value:String(n)})
}
async function exchange(s){
 const input=v('unit'),out=input==='ETH'?'USDC':'ETH',n=amount(v('n'),input)
 if(input==='USDC'&&!await allowance(s,ROUTER,n,'Uniswap Router'))return
 const get=async x=>BigInt((await call(QUOTER,quote(input,x))).slice(0,66))
 const result=await get(n),min=result*995n/1000n
 check(min>0n,'Amount is too small.')
 if(n>=1000000n&&result>1000000n){
 const sample=await get(n/100n)
 check(result>=sample*98n,'Estimated price impact exceeds 2%. Try a smaller amount.')
 }
 guard(s)
 const end=now()+120
 await submit(s,'Swap '+input+' → '+out,swap(account,input,n,min,end),
 'Uniswap v3 · ETH/USDC · 0.05% pool\nPay '+fmt(n,input)+'\nQuoted '+fmt(result,out)+'\nMinimum '+fmt(min,out)+' (0.5% slippage)\nReceive in your connected wallet. Quote expires in two minutes. Compare the rate before signing.',end)
}
async function valid(s,d){
 const o=order(d)
 check(d.expiry>now(),'This offer has expired.')
 const [hash,bits]=await Promise.all([call(LOP,limit.encodeFunctionData('hashOrder',[o.args])),call(LOP,limit.encodeFunctionData('bitInvalidatorForOrder',[d.maker,BigInt(d.nonce)>>8n]))])
 guard(s);check(hash===o.hash,'Order verification failed.')
 check(!(BigInt(bits)&(1n<<(BigInt(d.nonce)&255n))),'Offer already filled or cancelled.')
 return o
}
function describe(d){return 'Seller '+addr(d.maker)+'\nBuyer '+addr(d.buyer)+'\nSeller gives '+fmt(BigInt(d.u),'USDC')+' for '+fmt(BigInt(d.e),'ETH')+'\nExpires '+new Date(d.expiry*1000).toLocaleString()+'\n1inch v4 · Full exchange in one transaction.'}
async function compare(d){
 const n=BigInt(d.e),u=BigInt(d.u)
 const ref=BigInt((await call(QUOTER,quote('ETH',n))).slice(0,66))
 check(ref>0n,'No comparable quote for this amount.')
 const diff=(u-ref)*10000n/ref
 check(diff>=-500n&&diff<=500n,'Offer differs by more than 5% from the current Uniswap quote of '+fmt(ref,'USDC')+'. Request a new offer.')
 return '\nUniswap comparison for the same ETH · '+fmt(ref,'USDC')+' ('+(Number(diff)/100).toFixed(2)+'% offer difference).'
}
async function offer(s){
 const u=amount(v('give'),'USDC'),e=amount(v('want'),'ETH'),buyer=addr(v('buyer'))
 check(account!==buyer,'Choose a different buyer.')
 check(await request('eth_getCode',[account,'latest'])==='0x','Use a standard externally owned wallet to sign offers.')
 check(await read('balanceOf',account)>=u,'Insufficient USDC balance.')
 guard(s)
 const comparison=await compare({e,u});guard(s)
 if(!await allowance(s,LOP,u,'1inch orders'))return
 const d=make(account,buyer,u,e),o=await valid(s,d)
 if(!await review('Sign a binding offer',describe(d)+comparison+'\n\nSigning lets this buyer fill the order without another prompt. No fiat payment or escrow. Verify the agreed amounts.'))return
 await verify(s);check(d.expiry>now(),'Expired.')
 const sig=local?await local.offer(d):await request('eth_signTypedData_v4',[account,JSON.stringify(o.payload)])
 guard(s);o.verify(sig)
 offered={...d,sig};save('offers',[offered]);render()
 note('Offer signed. Share the code only with the intended buyer. Save a copy until it expires.')
}
async function accept(s){
 const raw=v('code');check(raw.startsWith('STARBIT1.')&&raw.length<2000,'Paste a STARBIT offer code.')
 const d=JSON.parse(atob(raw.slice(9)))
 const t=fill(d,account)
 await valid(s,d)
 const comparison=await compare(d)
 await submit(s,'Buy USDC from peer',t,describe(d)+comparison+'\nYou pay '+fmt(BigInt(d.e),'ETH')+' plus gas. Confirm the exchange rate and seller independently.',d.expiry)
}
async function cancelOrder(s){
 const d=offered,o=await valid(s,d);o.verify(d.sig)
 check(d.maker===account,'Wrong seller.')
 await submit(s,'Cancel offer',tx(account,LOP,limit.encodeFunctionData('cancelOrder',[o.traits,o.hash])),describe(d)+'\nThe buyer can still fill until cancellation confirms.')
}
function copy(id,text){el(id).onclick=()=>run(async()=>{await navigator.clipboard.writeText(text);note('Copied. Check the pasted value before sharing.')})}
const paymentRef=()=>location.hash.match(/^#bill=([a-f0-9]{32})$/)?.[1]
async function invoice(){
 const id=paymentRef()
 check(id&&window.starbit?.member,'Sign in with your verified STARBIT account first.')
 const b=await window.starbit.community('bill',{id})
 check(b.id===id&&!b.mine&&b.status==='Open'&&Date.now()<b.expires,'This request cannot be paid.')
 return b
}
function paymentPanel(panel){
 panel.innerHTML='<h2>STARBIT Pay</h2><p>Sign in with the same STARBIT account, then load this request. Confirm the full address with the issuer. The invoice stays open until acknowledged, so check your activity first.</p><div id="paymentSummary" class="code"></div><button id="loadPayment">Load request</button><button id="signPayment" hidden>Review USDC payment</button><p><a id="invoiceLink">Return to invoice</a></p><a href="live.html">Standard transfer</a>'
 const ref=paymentRef()
 el('invoiceLink').href='business.html#bill='+ref
 let current
 action('loadPayment',async s=>{
  const b=await invoice();guard(s)
  check(b.id===ref&&panel.isConnected,'Request changed.')
  current=b
  el('paymentSummary').textContent='@'+b.name+' · '+b.description+'\n'+b.amount+' USDC on Base\n'+addr(b.address)
  el('signPayment').hidden=false
 })
 action('signPayment',async s=>{
   const b=await invoice();guard(s)
   check(current&&b.id===ref&&current.address===b.address&&current.amount===b.amount,'Reload this request.')
   const to=addr(b.address),n=amount(b.amount,'USDC')
   check(to!==account,'You cannot pay yourself.')
   check(!records.some(r=>r.bill===ref&&r.status!=='Failed'),'A payment was submitted from this wallet. Verify your activity before taking any other action.')
   check(await request('eth_getCode',[to,'latest'])==='0x','Contract recipients are disabled.')
   await submit(s,'Pay @'+b.name,transfer(account,to,n,'USDC'),b.description+'\n'+fmt(n,'USDC')+' on '+network+' to\n'+to+'\nCheck for any previous payments to this invoice.',Infinity,ref,{to,unit:'USDC',value:String(n)})
 })
}
window.addEventListener('hashchange',()=>{if(!local&&!busy){mode='Send';render()}})

function render(){
 const panel=el('panel')
 el('tabs').innerHTML=(op?['Send','Receive']:['Send','Receive','Swap','P2P']).map(t=>'<button class="'+(mode===t?'active':'')+'">'+t+'</button>').join('')
 el('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(!busy){mode=b.textContent;note('');render()}})
 if(local)mode=op&&!['Send','Receive'].includes(mode)?'Send':mode
 if(!account){
 const labels={Send:paymentRef()?'Connect your signing wallet to review this STARBIT Pay invoice.':'Send ETH or native USDC to a standard wallet address on Base.',Receive:'Show your connected Base address and QR code.',Swap:'Exchange ETH and USDC through the Uniswap v3 pool on Base.',P2P:'Create or accept a 15-minute offer to exchange USDC for ETH directly with a specific buyer.'}
 panel.innerHTML='<h2>'+mode+' on Base</h2><p>'+labels[mode]+'</p><button id="start">Connect wallet</button>';el('start').onclick=()=>run(connect);return
 }
 if(!local&&mode==='Send'&&paymentRef())return paymentPanel(panel)
 if(mode==='Send'){
 panel.innerHTML=unitPicker+'<label>Recipient wallet<input id="recipient" autocomplete="off" placeholder="0x…"></label>'+amountBox+'<button id="send">Review transfer</button>'
 recipientTools();action('send',send)
 }else if(mode==='Receive'){
 panel.innerHTML='<h2>Receive on '+network+'</h2><p>Send only ETH or native USDC using '+network+'. This QR contains your wallet address only. Select the same network in the sending wallet.</p><canvas id="qr"></canvas><div class="code" id="address"></div><button id="copy">Copy address</button>'
 el('address').textContent=account;copy('copy',account)
 QR.toCanvas(el('qr'),account,{width:220,margin:4}).catch(()=>note('QR unavailable. Verify and copy the full address.',true))
 requestTools()
 }else if(mode==='Swap'){
 panel.innerHTML='<h2>Swap on Uniswap</h2>'+unitPicker+amountBox+'<p id="route"></p><p>0.5% slippage limit · ETH for gas · USDC sales may need a separate token approval.</p><button id="exchange">Review swap</button><button id="revoke" class="plain">Revoke Uniswap USDC allowance</button>'
 el('unit').onchange=()=>el('route').textContent=v('unit')==='ETH'?'You will receive native USDC.':'You will receive ETH.'
 el('unit').onchange();action('exchange',exchange);revoke(ROUTER)
 }else{
 panel.innerHTML='<h2>Peer exchange</h2><p>Direct ETH for USDC on Base through 1inch. Both parties need access to STARBIT. Agree on the price outside the app. No cash payments or escrow. Offers must be within 5% of the Uniswap quote at review.</p><div id="maker"></div><hr><h3>Buy USDC with ETH</h3><label>Offer from seller<textarea id="code" maxlength="2000" placeholder="STARBIT1.…"></textarea></label><button id="accept">Verify and review offer</button><button id="revoke" class="plain">Revoke 1inch USDC allowance</button>'
 action('accept',accept);revoke(LOP)
 const box=el('maker')
 if(offered&&offered.expiry>now()){
 box.innerHTML='<h3>Your signed offer</h3><p id="details"></p><textarea readonly id="signed"></textarea><button id="share">Copy offer code</button><button id="cancelOffer" class="plain">Cancel on Base</button><button class="plain" id="inspect">Check status</button>'
 el('details').textContent=describe(offered)
 const code='STARBIT1.'+btoa(JSON.stringify(offered));el('signed').value=code;copy('share',code)
 action('cancelOffer',cancelOrder);action('inspect',async s=>{try{await valid(s,offered);note('Order is unexpired and unused. Filling still depends on balance and allowance.')}catch(e){if(/already filled|expired/.test(e.message)){offered=null;save('offers',[]);render()}throw e}})
 }else{
 box.innerHTML='<h3>Sell USDC for ETH</h3><label>Buyer address<input id="buyer" placeholder="0x…"></label><label>USDC you give<input id="give" inputmode="decimal"></label><label>ETH you require<input id="want" inputmode="decimal"></label><p>Valid for 15 minutes. You may need a separate USDC approval. The signed code stays on this device. Cancellation requires gas.</p><button id="offer">Review offer</button>'
 action('offer',offer)
 }
 }
}
function revoke(spender){action('revoke',s=>submit(s,'Revoke allowance',tx(account,USDC,token.encodeFunctionData('approve',[spender,0n])),'Set USDC allowance to zero for '+spender+'. This does not cancel signed orders.'))}
el('connect').onclick=()=>run(connect)
el('refresh').onclick=()=>run(refresh)
setInterval(()=>{if(account&&!busy&&!document.hidden)refresh().catch(()=>{if(account)note('Balance update unavailable. Check your wallet.',true)})},20000)
render();activity()

window.addEventListener('starbit-logout',()=>{if(connected)disconnect()})


function recipientTools(){
 const div=document.createElement('div')
 div.innerHTML='<div class="addrTools"><input id="handle" placeholder="@username" aria-label="STARBIT username"><button class="plain" id="lookup">Look up</button></div><select id="contacts" aria-label="Saved addresses"><option value="">Saved recipients</option></select><label class="scan">Scan a QR image<input id="image" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></label>'
 el('recipient').parentElement.before(div);if(local)div.querySelector('.addrTools').remove()
 const tools=document.createElement('div')
 tools.innerHTML='<div class="addrTools"><input id="nickname" placeholder="Recipient label" aria-label="Recipient label"><button id="keep" class="plain">Save locally</button></div><button class="plain" id="forget" hidden>Forget recipient</button>'
 el('recipient').parentElement.after(tools)
 const contacts=load('contacts')
 function populate(){
 const select=el('contacts');select.length=1
 contacts.forEach((c,i)=>select.add(new Option(c.label+' · '+c.address.slice(-6),i)))
 el('forget').hidden=true
 }
 function assign(a){el('recipient').value=addr(a);note('Check the full Base address with the recipient before continuing.')}
 populate()
 el('contacts').onchange=()=>{const x=v('contacts');el('forget').hidden=x==='';if(x!=='')assign(contacts[Number(x)].address)}
 if(!local)action('lookup',async s=>{
 const username=v('handle').replace(/^@/,'').toLowerCase()
 const r=await window.starbit.community('resolve',{handle:username})
 guard(s);assign(r.address);el('nickname').value='@'+username
 })
 action('keep',async()=>{
 const address=addr(v('recipient')),label=v('nickname')
 check(label&&label.length<45,'Choose a short label.')
 check(!contacts.some(c=>c.label===label||c.address===address),'Recipient or label already saved.')
 contacts.push({address,label});save('contacts',contacts);populate();note('Saved on this browser for this wallet.')
 })
 action('forget',async()=>{
 const i=v('contacts');if(i!==''&&confirm('Forget this saved recipient?')){contacts.splice(Number(i),1);save('contacts',contacts);populate();el('recipient').value=''}
 })
 el('image').onchange=()=>run(async s=>{
 const f=el('image').files[0];check(f&&f.size<10000000,'Select an image smaller than 10 MB.')
 const bmp=await createImageBitmap(f),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 const scale=Math.min(1,1400/Math.max(bmp.width,bmp.height))
 canvas.width=bmp.width*scale;canvas.height=bmp.height*scale;ctx.drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close()
 const qr=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
 const raw=qr?.data||''
 check(!raw.includes('@')||raw.match(/@(\d+)/)?.[1]===chainId,'Wrong network for this QR.')
 const data=op?raw.replace('@10','@8453'):raw
 const match=data.match(/^(?:ethereum:)?(0x[a-f0-9]{40})(?:@8453(?:\?value=\d+)?)?$/i)
 const erc=data.match(/^ethereum:(0x[a-f0-9]{40})@8453\/transfer\?address=(0x[a-f0-9]{40})&uint256=\d+$/i)
 guard(s);check(match||erc&&getAddress(erc[1])===USDC,'Use a wallet address or a supported Base request QR.')
 assign(match?match[1]:erc[2]);el('n').value='';if(erc)el('unit').value='USDC';else if(data.includes('@8453'))el('unit').value='ETH'
 note('Only the address was imported. Verify the network and enter the amount yourself.')
 })
}
function requestTools(){
 el('panel').insertAdjacentHTML('beforeend','<details><summary>Request a specific amount</summary>'+unitPicker+amountBox+'<button id="makeRequest">Create payment QR</button><div id="payment"></div></details>')
 const clear=()=>el('payment').replaceChildren()
 el('unit').onchange=el('n').oninput=clear
 action('makeRequest',async()=>{
 const unit=v('unit'),n=amount(v('n'),unit)
 const uri=unit==='ETH'?'ethereum:'+account+'@'+chainId+'?value='+n:'ethereum:'+USDC+'@'+chainId+'/transfer?address='+account+'&uint256='+n
 const canvas=document.createElement('canvas'),p=document.createElement('p'),button=document.createElement('button')
 await QR.toCanvas(canvas,uri,{width:240,margin:4})
 p.textContent='Request '+fmt(n,unit)+' on '+network+'. Use a compatible wallet. This is not proof of payment.'
 button.id='copyPay';button.textContent='Copy payment request';el('payment').replaceChildren(p,canvas,button);copy('copyPay',uri)
 })
}
async function receipt(hash){
 const r=await request('eth_getTransactionReceipt',[hash])
 check(r&&r.transactionHash.toLowerCase()===hash.toLowerCase(),'No confirmed receipt yet.')
 const body=['STARBIT • '+network+' transaction record','Hash '+hash,'Block '+BigInt(r.blockNumber),'From '+r.from,'Contract or destination '+r.to,'Status '+(BigInt(r.status)===1n?'Confirmed':'Failed'),'Execution fee '+fmt(BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice),'ETH'),'Verify amount and network fees at '+explorer+'/tx/'+hash]
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body.join('\n')],{type:'text/plain'}));a.download='STARBIT-'+hash.slice(0,12)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
el('switchAccount').onclick=()=>run(async()=>{
 check(window.ethereum,'Open in a compatible wallet browser.')
 await window.ethereum.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]})
 if(connected)disconnect();await connect()
})

if(local)return run(connect)
}
if(!document.getElementById('safeStart'))mountWallet()
