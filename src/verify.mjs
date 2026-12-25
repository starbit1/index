import * as p from './protocol.mjs'
import {execFileSync} from 'node:child_process'
import {Wallet} from 'ethers'
import assert from 'node:assert/strict'
const rpc=(method,params)=>{const r=JSON.parse(execFileSync('curl',['--max-time','12','-sS','https://mainnet.base.org','-H','Content-Type: application/json','-d',JSON.stringify({method,params,id:1,jsonrpc:'2.0'})]));if(r.error)throw Error(JSON.stringify(r.error));return r.result}
const seller=Wallet.createRandom(),buyer=Wallet.createRandom(),a=seller.address,b=buyer.address
const d=p.make(a,b,1000000n,1000000000000000n),o=p.order(d)
d.sig=await seller.signTypedData(o.payload.domain,{Order:o.payload.types.Order},o.payload.message)
assert.throws(()=>p.fill({...d,u:'999'},b));assert.throws(()=>p.fill(d,a));assert.throws(()=>p.amount('0','ETH'));assert.throws(()=>p.addr(p.USDC))
const t=p.fill(d,b)
console.log('local signature, buyer and amount checks passed')
const call=(to,data)=>rpc('eth_call',[{to,data},'latest'])
assert.equal(rpc('eth_chainId',[]),'0x2105')
assert.equal(call(p.LOP,p.limit.encodeFunctionData('hashOrder',[o.args])),o.hash)
console.log('Base hash matches')
for(const unit of ['ETH','USDC']){
const n=unit==='ETH'?BigInt(d.e):BigInt(d.u)
const out=BigInt(call(p.QUOTER,p.quote(unit,n)).slice(0,66))
assert(out>0n);console.log(unit,'quote',out)
if(unit==='ETH'){
const swap=p.swap(b,unit,n,out*995n/1000n,p.now()+120)
console.log('swap call',rpc('eth_call',[swap,'latest',{[b]:{balance:'0x1000000000000000000'}}]).length)
}}
const approve=p.tx(a,p.USDC,p.token.encodeFunctionData('approve',[p.LOP,d.u]))
const backwards=p.tx(a,p.USDC,p.token.encodeFunctionData('approve',[p.ROUTER,d.u]))
const balance='0x1000000000000000000'
const calls=[p.swap(a,'ETH',3000000000000000n,2000000n,p.now()+500),approve,t,backwards,p.swap(a,'USDC',1000000n,1n,p.now()+500),p.transfer(b,a,100000n,'USDC'),p.transfer(a,b,10000n,'ETH'),t]
const sim=rpc('eth_simulateV1',[{blockStateCalls:[{stateOverrides:{[a]:{balance},[b]:{balance}},calls}],validation:false},'latest'])
console.log(sim[0].calls.map(x=>[x.status,x.error]))
assert.deepEqual(sim[0].calls.map(x=>x.status),calls.map((_,i)=>i===7?'0x0':'0x1'))
