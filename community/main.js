import {randomBytes,createHash} from 'node:crypto'
import {getAddress,verifyMessage,ZeroAddress} from 'ethers'
const id=()=>randomBytes(16).toString('hex')
const key=x=>createHash('sha256').update(x).digest('hex').slice(0,30)
const valid=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{2,19}$/.test(x)
class RequestError extends Error {}
function need(ok,why='Invalid request'){if(!ok)throw new RequestError(why)}
const row=r=>JSON.parse(r.body)
const eq=(attribute,value)=>({method:'equal',attribute,values:[value]})
export async function run(user,p,db){
 need(user&&typeof user==='string'&&user.length<65,'Sign in with a verified account.')
 const own='u'+key(user),me=await db.get(own)
 const put=(k,kind,peer,data)=>db.add(k,{kind,owner:user,peer,body:JSON.stringify(data)})
 const publicProfile=async h=>{
 need(valid(h))
 const record=await db.get('h'+h)
 if(!record)return null
 const a=await db.get('u'+key(record.owner))
 return a&&row(a).handle===h?row(a):null
 }
 if(p.action==='me')return me?row(me):{}
 if(p.action==='claim'){
 const h=p.handle
 need(!me&&valid(h)&&!/(admin|support|staff|official|starbit|moderator|escrow)/.test(h),'Choose another username. Use 3–20 lowercase characters starting with a letter.')
 const r=await db.get('h'+h)
 need(!r||r.owner===user,'Username taken.')
 if(!r)await put('h'+h,'alias','-',{})
 await put(own,'profile','-',{handle:h})
 return {handle:h}
 }
 need(me,'Claim a username first.')
 const profile=row(me),name=profile.handle
 if(p.action==='resolve'){need(valid(p.handle)&&!await db.get('b'+key(p.handle+':'+name)),'Address unavailable.');const a=await publicProfile(p.handle);need(a?.address,'No verified Base address for this username.');return a}
 if(p.action==='challenge'){
 const address=getAddress(p.address)
 need(address!==ZeroAddress)
 const origin=p.origin
 need(['https://starbit.family','https://starbit1.github.io','https://starbit-caribbean.grittychair4.chatgpt.site'].includes(origin))
 const nonce=id(),created=new Date(),expires=new Date(+created+300000)
 const message=origin.slice(8)+' wants you to sign in with your Ethereum account:\n'+address+'\n\nLink your public Base receiving address to STARBIT @'+name+'. No token approval or transfer.\n\nURI: '+origin+(origin.includes('github')?'/index/':'/')+'\nVersion: 1\nChain ID: 8453\nNonce: '+nonce+'\nIssued At: '+created.toISOString()+'\nExpiration Time: '+expires.toISOString()
 const prev=await db.get('c'+key(user));if(prev)await db.remove(prev.$id)
 await put('c'+key(user),'challenge','-',{message,address,expires:+expires})
 return {message}
 }
 if(p.action==='link'){
 const r=await db.get('c'+key(user));need(r&&r.owner===user,'Request a new challenge.')
 const c=row(r)
 need(Date.now()<c.expires&&verifyMessage(c.message,p.signature)===c.address,'Invalid or expired signature.')
 await db.remove(r.$id)
 const data={handle:name,address:c.address}
 await db.update(own,{body:JSON.stringify(data)});return data
 }
 if(p.action==='unlink'){await db.update(own,{body:JSON.stringify({handle:name})});return {handle:name}}
 const list=async(kind,opts=[])=>db.list([eq('kind',kind),...opts,{method:'orderDesc',attribute:'$createdAt'},{method:'limit',values:[100]}])
 // Trust decisions and case outcomes are restricted to the operator console.
 const blocked=async(from,to)=>!!await db.get('b'+key(from+':'+to))
 const allowed=async h=>!await blocked(name,h)&&!await blocked(h,name)
 async function blockList(){
   const rows=[]
   for(;;){
     const page=await db.list([eq('kind','block'),{method:'or',values:[eq('owner',user),eq('peer',name)]},{method:'orderAsc',attribute:'$id'},{method:'limit',values:[100]},{method:'offset',values:[rows.length]}])
     rows.push(...page)
     if(page.length<100)return rows
   }
 }
 const visibility=async()=>new Set((await blockList()).flatMap(r=>r.owner===user?[r.peer]:r.peer===name?[row(r).from]:[]))
 if(p.action==='block'||p.action==='unblock'){
   need(p.handle!==name&&await publicProfile(p.handle),'Unknown member.')
   const k='b'+key(name+':'+p.handle),r=await db.get(k)
   if(p.action==='block'&&!r)await put(k,'block',p.handle,{from:name})
   if(p.action==='unblock'&&r?.owner===user)await db.remove(k)
   return {ok:true}
 }
 if(p.action==='safety'){
   const [trust,requests,cases,blocks]=await Promise.all([db.get('v'+key(user)),db.get('m'+key(user)),list('case',[eq('owner',user)]),blockList()])
   const review=trust?.kind==='review'&&trust.owner===user?row(trust):{}
   const verified=review.identity==='approved'&&Number.isSafeInteger(review.expires)&&review.expires>Date.now()
   return {verified,merchant:verified&&review.merchant==='approved',requested:!!requests,
     blocked:blocks.filter(r=>r.owner===user).map(r=>r.peer),
     cases:cases.filter(r=>r.owner===user).map(r=>({id:r.$id,against:r.peer,reason:row(r).reason,time:r.$createdAt,
       status:['In review','Resolved','Dismissed'].includes(row(r).status)?row(r).status:'Received'}))}
 }
 if(p.action==='merchantInterest'){
   const k='m'+key(user)
   if(!await db.get(k))await put(k,'interest','-',{name})
   return {ok:true}
 }
 if(p.action==='report'){
   need(['Impersonation','Payment pressure','Suspicious offer','Harassment','Transaction dispute'].includes(p.reason))
   need(valid(p.handle)&&p.handle!==name&&await publicProfile(p.handle),'Unknown member.')
   let evidence
   if(p.listing){
     need(typeof p.listing==='string'&&/^[a-f0-9]{32}$/.test(p.listing))
     const ad=await db.get(p.listing)
     need(ad?.kind==='ad'&&row(ad).name===p.handle,'Listing unavailable.')
     evidence={listing:p.listing,offer:row(ad)}
   }else{
     const msg=await db.get(typeof p.message==='string'&&/^[a-f0-9]{32}$/.test(p.message)?p.message:'invalid')
     need(msg?.kind==='chat'&&msg.peer===name&&row(msg).from===p.handle,'Select a received message.')
     evidence={message:msg.$id,text:row(msg).text}
   }
   const k='r'+key(user+':'+(p.listing||p.message))
   const prior=await db.get(k)
   if(!prior){
     const recent=await list('case',[eq('owner',user)])
     need(recent.filter(r=>r.owner===user&&Date.parse(r.$createdAt)>Date.now()-3600000).length<10,'Hourly report limit reached.')
     await put(k,'case',p.handle,{reason:p.reason,status:'Received',...evidence})
   }
   return {id:k}
 }
 if(['publish','send'].includes(p.action)){
   const restriction=await db.get('s'+key(user))
   need(!restriction||restriction.kind!=='suspension','Marketplace access restricted.')
 }
 if(p.action==='publish'){
 const {side,amount,price,currency,country}=p
 need(['Buy','Sell'].includes(side)&&['XCD','JMD','BBD','TTD','BSD','GYD','DOP','HTG','USD'].includes(currency))
 need(typeof country==='string'&&/^[A-Za-z .&-]{3,40}$/.test(country))
 need([price,amount].every(x=>typeof x==='string'&&/^\d{1,7}(\.\d{1,4})?$/.test(x)&&+x>0),'Enter positive amounts with up to four decimals.')
 const existing=await list('ad',[eq('owner',user)])
 need(existing.filter(x=>row(x).expires>Date.now()).length<5,'Close a listing first.')
 await put(id(),'ad','-',{name,side,amount,price,currency,country,expires:Date.now()+86400000})
 return {ok:true}
 }
 if(p.action==='list'){const hidden=await visibility();return {items:(await list('ad')).filter(r=>!hidden.has(row(r).name)).map(r=>({...row(r),mine:r.owner===user,id:r.$id})).filter(x=>x.expires>Date.now())}}
 if(p.action==='close'){
 need(/^[0-9a-f]{32}$/.test(p.id));const r=await db.get(p.id)
 need(r?.kind==='ad'&&r.owner===user,'Not your listing.');await db.remove(r.$id);return {ok:true}
 }
 if(p.action==='send'){
 need(p.handle!==name&&await publicProfile(p.handle),'Unknown recipient.')
 need(await allowed(p.handle),'Conversation unavailable.')
 const text=typeof p.text==='string'?p.text.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,''):null
 need(typeof text==='string'&&text.trim()&&text.length<=500&&!/([a-z0-9-]+\.[a-z]{2,}\b|https?:|www\.|\d[\d -]{7,}|0x[a-f\d]{16}|seed\s*phrase|recovery\s*phrase|private\s*key|whatsapp|telegram|one.time (code|password)|@[a-z0-9.-]+\.)/i.test(text),'No links, keys, payment details or long numbers in chat.')
 const last=(await list('chat',[eq('owner',user)]))[0]
 need(!last||Date.now()-Date.parse(last.$createdAt)>1500,'Wait a moment before sending again.')
 await put(id(),'chat',p.handle,{from:name,to:p.handle,text})
 return {ok:true}
 }
 if(p.action==='inbox'){
 const hidden=await visibility()
 const records=await list('chat',[{method:'or',values:[eq('owner',user),eq('peer',name)]}])
 return {items:records.filter(r=>(r.owner===user||r.peer===name)&&!hidden.has(r.owner===user?r.peer:row(r).from)).map(r=>({...row(r),id:r.$id,time:r.$createdAt})).reverse()}
 }
 need(false)
}
export default async ({req,res,error})=>{
 const headers={'content-type':'application/json','X-Appwrite-Project':process.env.APPWRITE_FUNCTION_PROJECT_ID,'X-Appwrite-Key':req.headers['x-appwrite-key']}
 const endpoint=process.env.APPWRITE_FUNCTION_API_ENDPOINT+'/tablesdb/starbit_auth/tables/community/rows'
 async function api(method,path='',payload){
 const r=await fetch(endpoint+path,{method,headers,body:payload?JSON.stringify(payload):undefined})
 if(method==='GET'&&r.status===404&&!path.startsWith('?'))return null
 if(r.status===409)throw new RequestError('Already registered. Please refresh.')
 if(!r.ok){error('Storage status '+r.status);throw Error('Storage')}
 return r.status===204?null:r.json()
 }
 const db={get:k=>api('GET','/'+k),add:(rowId,data)=>api('POST','',{rowId,data,permissions:[]}),remove:k=>api('DELETE','/'+k),update:(k,data)=>api('PATCH','/'+k,{data}),list:async queries=>{
 const q=new URLSearchParams();queries.forEach((v,i)=>q.append('queries['+i+']',JSON.stringify(v)))
 return (await api('GET','?'+q)).rows}}
 try{
 const uid=req.headers['x-appwrite-user-id']
 need(uid&&req.headers['x-appwrite-user-jwt'],'Verified member session required.')
 const account=await fetch(process.env.APPWRITE_FUNCTION_API_ENDPOINT+'/account',{headers:{'X-Appwrite-Project':headers['X-Appwrite-Project'],'X-Appwrite-JWT':req.headers['x-appwrite-user-jwt']}})
 need(account.ok,'Complete account verification first.')
 const a=await account.json()
 need(a.$id===uid&&a.emailVerification&&a.status,'Verified email required.')
 return res.json(await run(uid,req.bodyJson,db))
 }catch(e){return res.json({error:e instanceof RequestError?e.message.slice(0,150):'Unable to complete request. Check details and retry.'},400)}
}
