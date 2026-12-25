import {strict as assert} from 'node:assert'
import {createWallet,enroll,open,restore,seal,unlock} from './vault.mjs'
import {signer} from './signer.mjs'
import {order,make,transfer} from '../src/protocol.mjs'
import {Transaction,keccak256} from 'ethers'
import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import {indexedDB} from 'fake-indexeddb'
const key=createWallet(),other=createWallet(),pin='32840629'
assert.equal(key.mnemonic.phrase.split(' ').length,12)
assert.equal(restore(key.mnemonic.phrase).address,key.address)
assert.throws(()=>restore('abc'))
const rec=await enroll(key,pin)
assert.equal(rec.key.extractable,false)
assert(!JSON.stringify(rec).includes(key.mnemonic.phrase))
await assert.rejects(unlock(rec,'00000000'))
await assert.rejects(unlock({...rec,address:other.address},pin))
assert.equal((await unlock(rec,pin)).address,key.address)
const file=await seal(key.mnemonic.phrase,'generated fixture only')
await assert.rejects(open(file,'wrong'))
assert.equal(restore(await open(file,'generated fixture only')).address,key.address)
let chain='0x2105',raw='',mock=async(url,{body})=>{
 const {method,params}=JSON.parse(body)
 const result={eth_chainId:chain,eth_getTransactionCount:'0x0',eth_estimateGas:'0x5208',eth_gasPrice:'0x100000',eth_getCode:'0x',eth_getBalance:'0x1',eth_call:'0x'+'0'.repeat(63)+'1'}[method]
 if(method==='eth_sendRawTransaction'){raw=params[0];return Response.json({id:1,result:keccak256(raw)})}
 if(result===undefined)throw Error('Unexpected RPC')
 return Response.json({id:1,result})
}
globalThis.fetch=mock
const signed=signer(key.address,false,async()=>key,()=>true)
const d=make(key.address,other.address,1000000n,1000000000000000n)
order(d).verify(await signed.offer(d))
await assert.rejects(signed.request({method:'eth_sign'}))
for(const op of [false,true]){
 chain=op?'0xa':'0x2105'
 const provider=signer(key.address,op,async()=>key,()=>true),t=transfer(key.address,other.address,1n,'ETH')
 await provider.broadcast(t,Infinity)
 const tx=Transaction.from(raw)
 assert.equal(tx.from,key.address);assert.equal(tx.to,other.address);assert.equal(tx.chainId,BigInt(chain))
 await assert.rejects(provider.broadcast(t,0))
}
await assert.rejects(signed.request({method:'eth_chainId'}))
console.log('Device encryption, restore, PIN, signing, order and wrong-chain tests passed')
chain='0x2105'
function boot(){
 const {window:w}=new JSDOM(readFileSync('mobile/www/index.html','utf8'),{url:'https://starbit-wallet.appwrite.network',runScripts:'outside-only'})
 Object.defineProperty(w,'crypto',{value:crypto})
 Object.assign(w,{isSecureContext:true,indexedDB,TextEncoder,TextDecoder,AbortSignal,fetch:mock,structuredClone,Uint8Array,ArrayBuffer,DataView})
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(v){this.returnValue=v;this.open=false;this.onclose?.()}
 w.HTMLCanvasElement.prototype.getContext=()=>({createImageData:(x,y)=>({data:new Uint8ClampedArray(x*y*4)}),clearRect(){},putImageData(){}})
 w.eval(readFileSync('mobile/www/app.js','utf8'))
 const el=id=>w.document.getElementById(id)
 return [w,el]
}
const wait=async f=>{for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,40))}throw Error('UI timeout '+f.toString())}
const [w,q]=boot()
try{
 await wait(()=>q('new'));q('new').click()
 await wait(()=>q('words'))
 const words=[...q('words').children].map(l=>l.textContent)
 q('saved').click();q('verify').value=[words[2],words[6],words[10]].join(' ')
 q('pin').value=q('again').value=pin
 q('create').click();await wait(()=>q('send'))
 assert.equal(q('account').textContent,restore(words.join(' ')).address)
 assert.equal(q('words'),null);assert.equal(q('pin'),null)
 q('question').value='guaranteed profit';q('analyze').click();assert.match(q('finding').textContent,/warning|verify/i)
 q('recipient').value=other.address;q('n').value='0.01';q('send').click()
 await wait(()=>q('review').open);q('confirm').click();await wait(()=>q('auth').open)
 q('pin').value=pin;q('approve').click()
 await wait(()=>q('activity').textContent.includes('Submitted'))
}finally{w.close()}
const [v,z]=boot()
try{
 await wait(()=>z('enter'));z('pin').value=pin;z('enter').click();await wait(()=>z('send'))
 assert(z('account').textContent.startsWith('0x'))
}finally{v.close()}
console.log('Create, backup confirmation, local signing, Nova, reload and unlock UI passed')
