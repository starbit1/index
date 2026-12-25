const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('dist/'+f,'utf8')
const tick=()=>new Promise(r=>setTimeout(r,30))
function make(page){
 const w=new JSDOM(read(page),{url:'https://starbit.family/'+page,runScripts:'outside-only'}).window
 Object.assign(w,{TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,DataView,AbortSignal,confirm:()=>true})
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 return [w,s=>w.document.querySelector(s)]
}
;(async()=>{
 const [w,$]=make('members.html')
 let cases=[],calls=[]
 w.starbit={member:true,id:'mock',community:async(action,data)=>{
 calls.push(action)
 if(action==='me')return {handle:'anna'}
 if(action==='list')return {items:[{name:'bob',id:'ad',country:'Grenada',side:'Buy',amount:'1',price:'2',currency:'XCD',expires:Date.now()+60000}]}
 if(action==='report'){cases.push({id:'case1',time:new Date(),against:data.handle,status:'Received',reason:data.reason});return {id:'case1'}}
 if(action==='safety')return {blocked:[],cases}
 throw Error('Unexpected action')
 }}
 try{
 w.eval(read('members.js'));await tick()
 $('#report0').click();assert($('#reportDialog').open)
 $('#submitCase').click();await tick()
 assert($('#content').textContent.includes('case1'))
 const n=calls.length
 for(const i of [0,0,1,0])$('#practice').querySelectorAll('button')[i].click()
 assert($('#practice').textContent.includes('returned to seller'));assert.equal(calls.length,n)
 w.starbit.member=false;w.starbit.id='';w.dispatchEvent(new w.Event('starbit-user'))
 assert(!$('#content')&&$('#enter'))
 }finally{w.close()}
 const [a,q]=make('wallet.html')
 const rpc=[]
 a.fetch=async(url,opts)=>{const {method}=JSON.parse(opts.body);rpc.push(method);return Response.json({id:1,result:method==='eth_chainId'?(url.includes('publicnode')?'0x2105':'0xa'):method==='eth_call'?'0xf4240':'0x15'})}
 a.eval(read('wallet.js'));q('#watch').value='invalid';q('#track').click();assert.equal(rpc.length,0)
 q('#watch').value='0x'+'12'.repeat(20);q('#alias').value='<b>my wallet</b>';q('#track').click();await tick()
 assert.equal(q('#usdcBal').textContent,'1.0 USDC');assert(!q('#savedList b'))
 assert.deepEqual(rpc,['eth_chainId','eth_chainId','eth_blockNumber','eth_getBalance','eth_call'])
 q('#privacy').click();assert.equal(q('#usdcBal').textContent,'••••')
 q('#savedList .plain').click();assert(!q('#savedList button'));a.close()
 const [m,d]=make('index.html')
 m.eval("const modal=document.querySelector('dialog'),page=0;function show(t,h){modal.innerHTML=h;modal.showModal()}\n"+read('menu.js')+"\nstarMenu.render()")
 d('nav button:last-child').click();d('#editMenu').click();d('[aria-label="Move Markets up"]').click()
 d('#menuRows div:nth-child(2) button').click()
 d('#savePins').click()
 assert.equal(d('nav button').textContent,'Markets')
 assert.deepEqual(JSON.parse(m.localStorage.getItem('starbit.menu.v1')),[1,5,6,7])
 d('nav button:last-child').click();d('#editMenu').click();d('#resetPins').click();d('#savePins').click()
 assert.equal(d('nav button').textContent,'Home');m.close()
 console.log('Dispute practice, reports, sign-out, watch-only balances, privacy, menu order, visibility and reset passed.')
})().catch(e=>{console.error(e);process.exitCode=1})
