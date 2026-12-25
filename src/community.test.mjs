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
const live=await call('ana','challenge',{...args,origin:'https://starbit.family'})
assert(live.message.includes('URI: https://starbit.family/\n'))
await assert.rejects(call('ana','challenge',{...args,origin:'https://starbit.family.invalid'}))
await call('bob','merchantInterest',{verified:true,merchant:'approved'})
await call('bob','merchantInterest')
const state=await call('bob','safety')
assert(state.requested&&!state.verified&&!state.merchant)
for(const action of ['approve','release','settle','verify','refund','suspend','resolveCase'])await assert.rejects(call('bob',action))
const messageId=(await call('bob','inbox')).items[0].id
const complaint={message:messageId,handle:'ana',reason:'Impersonation'}
await assert.rejects(call('eve','report',complaint))
const saved=await call('bob','report',complaint)
assert.equal(saved.id,(await call('bob','report',complaint)).id)
assert.equal((await call('eve','safety')).cases.length,0)
assert.equal((await call('bob','safety')).cases[0].status,'Received')
await call('ana','publish',{amount:'10',price:'2.7',currency:'XCD',country:'Grenada',side:'Sell'})
const listing=(await call('bob','list')).items[0].id
await call('bob','report',{listing,handle:'ana',reason:'Transaction dispute'})
await call('bob','block',{handle:'ana'})
assert.equal((await call('bob','list')).items.length,0)
assert.equal((await call('ana','inbox')).items.length,0)
await assert.rejects(call('ana','send',{handle:'bob',text:'Hi'}),/unavailable/)
await assert.rejects(call('bob','send',{handle:'ana',text:'Hi'}),/unavailable/)
await call('bob','unblock',{handle:'ana'})
assert.equal((await call('bob','inbox')).items.length,1)
await call('ana','close',{id:listing})
assert.equal((await call('bob','safety')).cases.length,2)
for(const text of ['example.com','telegram','recovery phrase','privatekey','see\u200bd phrase'])await assert.rejects(call('bob','send',{handle:'ana',text}),/No links/)
console.log('Official domain, case ownership, blocked chats, abuse filters and settlement lock passed.')
await assert.rejects(call('eve','admin',{admin:true,labels:['starbitAdmin']}))
const admin=(action,fields={})=>run('operator',{action,...fields},db,true)
await admin('moderate',{operation:'In review',target:saved.id})
assert.equal((await call('bob','safety')).cases[0].status,'In review')
await admin('moderate',{operation:'Restrict',target:'ana'})
await assert.rejects(call('ana','send',{handle:'eve',text:'hello'}),/restricted/)
await admin('moderate',{operation:'Restore',target:'ana'})
assert.equal((await admin('admin')).events.length,3)
const invoice={recipient:'bob',description:'Island tour',amount:'12.50'}
await assert.rejects(call('ana','issue',invoice))
await call('ana','link',{signature:await w.signMessage(live.message)})
const bill=await call('ana','issue',{...invoice,address:'0x0',status:'Acknowledged'})
assert.equal((await call('bob','bill',bill)).address,w.address)
assert.equal((await call('bob','bill',bill)).status,'Open')
await assert.rejects(call('eve','bill',bill))
await assert.rejects(call('bob','finishBill',{...bill,status:'Acknowledged'}))
await call('ana','finishBill',{...bill,status:'Acknowledged'})
await assert.rejects(call('ana','finishBill',{...bill,status:'Void'}))
assert.equal((await call('bob','bills')).items[0].status,'Acknowledged')
assert.equal((await call('eve','bills')).items.length,0)
await assert.rejects(call('ana','issue',{...invoice,amount:'-1'}))
const shared=await call('ana','issue',{...invoice,recipient:''})
await call('ana','unlink')
await assert.rejects(call('bob','bill',shared))
console.log('Admin authorization, audit trail, restrictions, linked requests, receipt isolation and duplicate close passed.')
await assert.rejects(call('bob','caseEvidence',{target:saved.id,admin:true}))
assert.equal((await admin('caseEvidence',{target:saved.id})).message,'Hello')
assert((await admin('admin')).events.some(e=>e.operation==='View evidence'))
// Verify the trusted account lookup rather than relying on a client claim.
const handler=(await import('../community/main.js')).default
const previous=globalThis.fetch
try{
 for(const [labels,status,verified,uid,expected,mfa=true,factors=['oauth2','totp'],sessionUser='operator'] of [
   [['starbitAdmin'],true,true,'operator',400,false],
   [['starbitAdmin'],true,true,'operator',400,true,['oauth2']],
   [['starbitAdmin'],true,true,'operator',400,true,['oauth2','totp'],'other'],
   [[],true,true,'operator',400],[['starbitAdmin'],true,true,'operator',200],
   [['starbitAdmin'],false,true,'operator',400],[['starbitAdmin'],true,false,'operator',400],
   [['starbitAdmin'],true,true,'another',400],[['starbitAdminBackup'],true,true,'operator',400]
 ]){
  globalThis.fetch=async url=>url.endsWith('/account')?Response.json({mfa,labels,status,emailVerification:verified,$id:uid}):url.endsWith('/sessions/current')?Response.json({userId:sessionUser,current:true,factors}):url.includes('?')?Response.json({rows:[]}):new Response(null,{status:404})
  const response=await handler({req:{headers:{'x-appwrite-user-id':'operator','x-appwrite-user-jwt':'fixture'},bodyJson:{action:'admin',admin:true,labels:['starbitAdmin']}},res:{json:(data,code=200)=>({data,code})},error:()=>{}})
  assert.equal(response.code,expected)
  if(expected===200)assert.deepEqual(response.data.people,[])
 }
}finally{globalThis.fetch=previous}
console.log('Verified-account admin label, unauthorized requests and account mismatch tests passed.')
for(let i=0;i<2;i++)await assert.rejects(call('bob','send',{handle:'ana',text:'Guaranteed returns of 20% daily'}),/scam language/)
assert.equal((await admin('admin')).events.filter(e=>e.operation==='Risk alert').length,1)
