const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict')
const {Wallet,getBytes}=require('ethers')
const wait=()=>new Promise(r=>setTimeout(r,80))
const wallet=Wallet.createRandom(),events={}
function setup(google=false){
 const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://starbit.family/',runScripts:'outside-only'})
 const w=dom.window
 Object.assign(w,{TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,DataView,Response,Request,Headers})
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 w.ethereum={on:(name,fn)=>events[name]=fn,request:async({method,params})=>{
 if(method==='eth_chainId')return '0x2105'
 if(method==='personal_sign')return wallet.signMessage(getBytes(params[0]))
 if(['eth_accounts','eth_requestAccounts'].includes(method))return [wallet.address]
 throw Error(method)
 }}
 w.fetch=async(url,options)=>{
 if(!google)return Response.json({message:'Guest',code:401},{status:401})
 if(options?.method==='DELETE'){google=false;return new Response(null,{status:204})}
 if(String(url).includes('googleapis'))return Response.json({picture:'https://lh3.googleusercontent.com/test'})
 if(String(url).endsWith('/sessions'))return Response.json({sessions:[{current:true,clientName:'Test browser',osName:'Test OS',$createdAt:new Date().toISOString()}]})
 if(String(url).includes('/passkeys'))return Response.json({passkeys:[]})
 if(String(url).includes('/sessions/current'))return Response.json({provider:'google',providerAccessToken:'example'})
 return Response.json({name:'Test User',email:'test@example.com',labels:['starbitAdmin'],$id:'test'})
 }
 w.eval(fs.readFileSync('dist/auth.js','utf8'))
 return w
}
;(async()=>{
 for(const google of [false,true]){
 const w=setup(google),$=s=>w.document.querySelector(s)
 await wait()
 if(!google){
 $('.signin').click()
 assert($('.google'));assert.equal($('details input'),null)
 $('.idaction:not(.google)').click()
 await wait()
 }
 assert($('.who'),w.document.body.textContent.slice(-300))
 assert(!$('.signin'));assert(!$('.who').textContent.includes('@'))
 if(google)assert($('.portrait img'),'missing image')
 $('.who').click();assert($('.idemail').textContent.includes(google?'@':wallet.address))
 if(google){
 assert($('#accountDialog').textContent.includes('Admin dashboard'))
 $('.secondary').click();await wait();assert($('#accountDialog').textContent.includes('Test browser'))
 assert($('#accountDialog').textContent.includes('Add a passkey'));$('.idclose').click();await wait();$('.who').click()
 }
 $('.idaction').click();await wait();assert($('.signin'))
 w.close()
 }
 console.log('Signed wallet login, mock Google profile, photo, private email and sign out passed')
})().catch(e=>{console.error(e);process.exitCode=1})
