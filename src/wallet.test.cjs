const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict')
const {Wallet,AbiCoder,TypedDataEncoder,Interface}=require('ethers')
const dom=new JSDOM(fs.readFileSync('src/signing.fixture.html','utf8'),{url:'https://starbit.example/live.html',runScripts:'outside-only'})
const w=dom.window,doc=w.document,$=id=>doc.getElementById(id),click=id=>$(id).click()
Object.assign(w,{TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,DataView})
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(s){this.open=false;this.returnValue=s;this.onclose?.()}
w.HTMLCanvasElement.prototype.getContext=()=>({createImageData:(x,y)=>({data:new Uint8ClampedArray(x*y*4)}),clearRect(){},putImageData(){}})
const maker=Wallet.createRandom(),buyer=Wallet.createRandom(),events={},sent=[]
let user=maker,hash
const coder=AbiCoder.defaultAbiCoder()
const iface=new Interface(['function hashOrder((uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256)) view returns(bytes32)'])
w.ethereum={on:(name,fn)=>events[name]=fn,request:async({method,params})=>{
switch(method){
case 'eth_chainId':return '0x2105'
case 'eth_requestAccounts':case 'eth_accounts':return [user.address]
case 'eth_getBalance':return '0x1234567812345678'
case 'eth_getCode':return '0x'
case 'eth_estimateGas':return '0x10000'
case 'eth_gasPrice':return '0x100000'
case 'eth_call':{
 const data=params[0].data
 if(data.startsWith(iface.getFunction('hashOrder').selector)){
 const args=iface.decodeFunctionData('hashOrder',data)[0]
 const names=['salt','maker','receiver','makerAsset','takerAsset','makingAmount','takingAmount','makerTraits']
 const types={Order:names.map((name,i)=>({name,type:i>0&&i<5?'address':'uint256'}))}
 const vals=Object.fromEntries(names.map((name,i)=>[name,i>0&&i<5?'0x'+args[i].toString(16).padStart(40,'0'):args[i]]))
 return TypedDataEncoder.hash({name:'1inch Aggregation Router',version:'6',chainId:8453,verifyingContract:params[0].to},types,vals)
 }
 if(data.startsWith('0x70a08231')||data.startsWith('0xdd62ed3e'))return coder.encode(['uint256'],[999999999n])
 if(data.startsWith('0xc6a5026a'))return coder.encode(['uint256'],[BigInt(data.slice(138,202).replace(/^/,'0x'))*1600n/1000000000000n])
 return coder.encode(['uint256'],[0n])
}
case 'eth_signTypedData_v4':{const d=JSON.parse(params[1]);return user.signTypedData(d.domain,{Order:d.types.Order},d.message)}
case 'eth_sendTransaction':sent.push(params[0]);return '0x'+'ab'.repeat(32)
default:throw Error(method)
}}}
const wait=()=>new Promise(r=>setTimeout(r,30)),tab=n=>doc.querySelectorAll('nav button')[n].click()
async function confirm(){await wait();assert(doc.querySelector('dialog').open,$('message').textContent);click('confirm');await wait()}
;(async()=>{
w.eval(fs.readFileSync('dist/live.js','utf8'))
click('connect');await wait();assert.equal($('account').textContent,maker.address)
tab(1);assert.equal($('address').textContent,maker.address);assert.equal($('qr').width,220)
$('n').value='0.01';click('makeRequest');await wait();assert($('copyPay'))
tab(0);$('recipient').value=buyer.address;$('nickname').value='Recipient';click('keep');await wait();assert.equal($('contacts').options.length,2);$('n').value='0.001';click('send');await wait();click('cancel');await wait();assert.equal(sent.length,0)
click('send');await confirm();assert.equal(sent[0].to,buyer.address)
click('send');await wait();assert.equal(sent.length,1);assert.match($('message').textContent,/Duplicate transfer/)
tab(2);$('n').value='0.001';click('exchange');await confirm();assert.equal(sent.length,2)
tab(3);$('give').value='1.6';$('want').value='0.001';$('buyer').value=buyer.address;click('offer');await confirm()
assert($('signed'),$('message').textContent);const code=$('signed').value
events.accountsChanged();user=buyer;click('connect');await wait();$('code').value=code;click('accept');await confirm();assert.equal(sent.length,3)
const bill={id:'f'.repeat(32),status:'Open',address:maker.address,name:'ana',amount:'12.5',description:'Tour',expires:Date.now()+50000}
w.starbit={member:true,community:async()=>({...bill})}
w.location.hash='bill='+bill.id;await wait()
click('loadPayment');await wait();assert($('paymentSummary').textContent.includes(maker.address))
click('signPayment');await wait();bill.status='Void';click('confirm');await wait();assert.equal(sent.length,3)
bill.status='Open';click('signPayment');await confirm();assert.equal(sent.length,4);assert(sent[3].data.includes(maker.address.slice(2).toLowerCase()))
click('signPayment');await wait();assert.equal(sent.length,4);assert.match($('message').textContent,/submitted/)
console.log('Invoice review, invalidation during confirmation, USDC transfer and repeat warning passed')
console.log('mock wallet passed: QR, cancelled send, submitted send, swap, offer signing and acceptance by another account');w.close()
})().catch(e=>{console.error(e,$('message').textContent);w.close();process.exitCode=1})
