const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('dist/'+f,'utf8')
const wait=()=>new Promise(r=>setTimeout(r,60))
const bill={name:'shop',address:'0x'+'de'.repeat(20),status:'Open',recipient:'anna',mine:true,time:new Date().toISOString(),expires:Date.now()+500000,description:'Books',amount:'12',id:'1'.repeat(32)}
const roles={people:[{handle:'shop',created:new Date()}],cases:[{id:'r'+'2'.repeat(30),reason:'Impersonation',subject:'shop',status:'Received',time:bill.time}],offers:[],interest:[],restricted:[],events:[]}
async function test(page,allowed){
 const w=new JSDOM(read(page),{url:'https://starbit.family/'+page,runScripts:'outside-only'}).window
 const q=s=>w.document.querySelector(s)
 Object.assign(w,{TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,DataView,confirm:()=>true})
 w.HTMLCanvasElement.prototype.getContext=()=>({createImageData:(x,y)=>({data:new Uint8ClampedArray(x*y*4)}),clearRect(){},putImageData(){}})
 const calls=[]
 w.starbit={id:'x',member:true,community:async(action,p)=>{
  calls.push(action)
  if(action==='admin'){if(!allowed)throw Error('Administrator access required.');return roles}
  if(action==='caseEvidence')return {message:'<img onerror=1> test'}
  if(action==='moderate'){roles.cases[0].status=p.operation;return {}}
  if(action==='me')return {handle:'shop',address:bill.address}
  if(action==='bills')return {items:[]}
  if(action==='issue'){assert.equal(p.recipient,'anna');return {id:bill.id}}
  if(action==='bill')return bill
  if(action==='finishBill'){bill.status=p.status;return {ok:true}}
  throw Error('Unexpected API call')
 }}
 try{
 w.eval(read('office.js'));await wait()
 if(page==='business.html'){
  assert(q('#reportExport'));assert(q('.statLines'))
  q('#amount').value='12';q('#person').value='@Anna';q('#memo').value='Books'
  q('#issue').click();await wait()
  assert.equal(q('#qr').width,210);assert(q('#paid'));q('#paid').click();await wait()
  assert.equal(q('.sheet h2').textContent,'Receipt');assert(!q('#paid'))
 }else if(!allowed){
  assert(!q('#queue'));assert(w.document.body.textContent.includes('Administrator access required'))
 }else{
  q('#risks').click();assert(q('#queue').textContent.includes('No matching'))
  q('#pending').click();assert(q('#queue').textContent.includes('Impersonation'))
  q('#queue button').click();await wait();assert(!q('#queue img'));assert(q('#queue').textContent.includes('onerror'))
  q('#queue button').click();await wait();assert(q('#queue').textContent.includes('In review'));assert(calls.includes('moderate'))
 }
 w.starbit.member=false;w.starbit.id='';w.dispatchEvent(new w.Event('starbit-user'));assert(q('#enter')&&!q('#queue')&&!q('#qr'))
 }finally{w.close()}
}
;(async()=>{await test('business.html');await test('admin.html',false);await test('admin.html',true);console.log('Business requests, invoice QR, receipt, restricted admin, case evidence, moderation and logout passed.')})().catch(e=>{console.error(e);process.exitCode=1})
