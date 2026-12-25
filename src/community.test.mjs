import {run} from '../community/main.js'
import assert from 'node:assert/strict'
import {Wallet} from 'ethers'
const records=new Map()
const db={get:k=>records.get(k),add:(k,v)=>{assert(!records.has(k));records.set(k,{$id:k,...v})},remove:k=>{assert(records.delete(k))},update:(k,v)=>Object.assign(records.get(k),v),list:([q])=>[...records.values()].filter(x=>x.kind===q.values[0])}
const call=(u,action,data={})=>run(u,{...data,action},db)
for(const u of ['ana','bob','eve'])await call(u,'claim',{handle:u})
await assert.rejects(call('jay','claim',{handle:'ana'}))
await assert.rejects(call('','me'))
await call('ana','publish',{amount:'20',price:'2.7',currency:'XCD',country:'Grenada',side:'Sell'})
const {items:[ad]}=await call('bob','list')
assert(!ad.mine);assert.equal(ad.name,'ana')
await assert.rejects(call('bob','close',{id:ad.id}))
await call('ana','close',{id:ad.id})
await call('ana','send',{handle:'bob',text:'Hello'})
assert.equal((await call('bob','inbox')).items.length,1)
assert.equal((await call('eve','inbox')).items.length,0)
const w=Wallet.createRandom(),args={origin:'https://starbit1.github.io',address:w.address}
const {message}=await call('ana','challenge',args)
const signature=await w.signMessage(message)
await assert.rejects(call('bob','link',{signature}))
await call('ana','link',{signature})
await assert.rejects(call('ana','link',{signature}))
assert.equal((await call('eve','resolve',{handle:'ana'})).address,w.address)
await call('ana','unlink')
await assert.rejects(call('bob','resolve',{handle:'ana'}))
console.log('Member isolation, chat privacy, listing permissions, wallet linkage, replay and unlink passed.')
