import {randomBytes,createHash} from 'node:crypto'
import {getAddress,verifyMessage,ZeroAddress} from 'ethers'
const id=()=>randomBytes(16).toString('hex')
const key=x=>createHash('sha256').update(x).digest('hex').slice(0,30)
const valid=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{2,19}$/.test(x)
class RequestError extends Error {}
function need(ok,why='Invalid request'){if(!ok)throw new RequestError(why)}
const row=r=>JSON.parse(r.body)
const eq=(attribute,value)=>({method:'equal',attribute,values:[value]})
export async function run(user,p,db,admin=false){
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
 const list=async(kind,opts=[])=>db.list([eq('kind',kind),...opts,{method:'orderDesc',attribute:'$createdAt'},{method:'limit',values:[100]}])
 if(['admin','moderate','caseEvidence'].includes(p.action)){
   need(admin===true,'Administrator access required.')
   if(p.action==='caseEvidence'){
     need(typeof p.target==='string'&&/^r[a-f0-9]{30}$/.test(p.target))
     const r=await db.get(p.target)
     need(r?.kind==='case')
     const info=row(r)
     await put(id(),'audit','-',{target:p.target,operation:'View evidence',actor:me?row(me).handle:'Administrator',result:'Applied'})
     return info.offer?{offer:info.offer}:{message:info.text}
   }
   if(p.action==='admin'){
     const [people,cases,ads,interest,restrictions,events]=await Promise.all(['profile','case','ad','interest','suspension','audit'].map(k=>list(k)))
     return {
       people:people.map(r=>({handle:row(r).handle,linked:!!row(r).address,created:r.$createdAt})),
       cases:cases.map(r=>({id:r.$id,subject:r.peer,reason:row(r).reason,status:row(r).status,time:r.$createdAt})),
       offers:ads.filter(r=>row(r).expires>Date.now()).map(r=>({id:r.$id,...row(r)})),
       interest:interest.map(r=>row(r).name),restricted:restrictions.map(r=>r.peer),
       events:events.map(r=>({...row(r),time:r.$createdAt}))
     }
   }
   const {operation,target}=p
   need(typeof target==='string')
   let apply
   if(['In review','Resolved','Dismissed'].includes(operation)){
     need(/^r[a-f0-9]{30}$/.test(target))
     const r=await db.get(target)
     need(r?.kind==='case'&&['Received','In review'].includes(row(r).status),'Case is no longer open.')
     apply=()=>db.update(target,{body:JSON.stringify({...row(r),status:operation})})
   }else if(operation==='Remove listing'){
     need(/^[a-f0-9]{32}$/.test(target)&&(await db.get(target))?.kind==='ad')
     apply=()=>db.remove(target)
   }else{
     need(['Restrict','Restore'].includes(operation)&&valid(target))
     const alias=await db.get('h'+target)
     need(alias?.kind==='alias'&&alias.owner!==user&&await publicProfile(target),'Invalid target.')
     const k='s'+key(alias.owner),r=await db.get(k)
     need(operation==='Restrict'?!r:r?.kind==='suspension','Refresh this member’s status.')
     apply=()=>operation==='Restrict'?put(k,'suspension',target,{}):db.remove(k)
   }
   const log=id(),event={target,operation,actor:me?row(me).handle:'Administrator'}
   await put(log,'audit','-',{...event,result:'Requested'})
   await apply()
   await db.update(log,{body:JSON.stringify({...event,result:'Applied'})})
   return {ok:true}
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
 if(['publish','send','issue'].includes(p.action)){
   const restriction=await db.get('s'+key(user))
   need(!restriction||restriction.kind!=='suspension','Marketplace access restricted.')
 }
 if(p.action==='issue'){
   const {amount,description}=p,recipient=p.recipient||'-'
   need(profile.address,'Link your receiving wallet in My profile first.')
   need(typeof amount==='string'&&/^\d{1,7}(\.\d{1,6})?$/.test(amount)&&Number(amount)>0,'Enter a positive amount with up to 6 decimal places.')
   need(typeof description==='string'&&/^[\p{L}\p{N} .,'&()#-]{1,64}$/u.test(description)&&description.trim()&&!/(www\.|\d[ -]?\d{7}|[a-z0-9-]+\.[a-z]{2,}\b)/i.test(description),'Use a short description without links or sensitive information.')
   if(recipient!=='-')need(recipient!==name&&valid(recipient)&&await publicProfile(recipient)&&await allowed(recipient),'Recipient unavailable.')
   const recent=await list('invoice',[eq('owner',user)])
   need(recent.filter(r=>r.owner===user&&Date.parse(r.$createdAt)>Date.now()-3600000).length<30,'Hourly request limit reached.')
   const billId=id()
   await put(billId,'invoice',recipient,{name,amount,description,address:profile.address,expires:Date.now()+7*86400000})
   return {id:billId}
 }
 if(['bill','finishBill','bills'].includes(p.action)){
   const view=(r,end)=>({id:r.$id,...row(r),time:r.$createdAt,recipient:r.peer,mine:r.owner===user,
     status:end?row(end).status:row(r).expires<Date.now()?'Expired':'Open',closed:end?.$createdAt})
   if(p.action==='bills'){
     const scope={method:'or',values:[eq('owner',user),eq('peer',name)]}
     const records=(await list('invoice',[scope])).filter(r=>r.owner===user||r.peer===name)
     const ends=records.length?await db.list([eq('kind','billEnd'),{method:'equal',attribute:'$id',values:records.map(r=>'e'+r.$id)},{method:'limit',values:[100]}]):[]
     return {items:records.map(r=>view(r,ends.find(e=>e.$id==='e'+r.$id)))}
   }
   need(typeof p.id==='string'&&/^[a-f0-9]{32}$/.test(p.id))
   const r=await db.get(p.id)
   need(r?.kind==='invoice'&&(r.owner===user||r.peer===name||r.peer==='-'),'Request unavailable.')
   const bill=view(r,await db.get('e'+p.id))
   if(p.action==='finishBill'){
     need(bill.mine&&bill.status==='Open'&&['Void','Acknowledged'].includes(p.status),'Only the issuer can close an open request.')
     await put('e'+p.id,'billEnd',r.peer,{status:p.status})
     return {ok:true}
   }
   if(!bill.mine&&bill.status==='Open'){
     need(await allowed(bill.name)&&!(await db.get('s'+key(r.owner)))&&(await publicProfile(bill.name))?.address===bill.address,'This payment address is no longer available.')
   }
   return bill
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
 if(/guaranteed?\s+(profit|return)|double your|\d+\s*%\s*(daily|weekly)|pay.{0,30}(unlock|release|withdraw)|send.{0,25}(otp|security code)|remote access/i.test(text.normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,''))){
   const k='f'+key(user+':'+Math.floor(Date.now()/3600000))
   if(!await db.get(k))await put(k,'audit','-',{operation:'Risk alert',target:name,actor:'Message screening',result:'Blocked high-risk wording'})
   need(false,'Possible scam language blocked. Never share codes or pay to release funds.')
 }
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
 let privileged=false
 if(['admin','caseEvidence','moderate'].includes(req.bodyJson?.action)){
   need(Array.isArray(a.labels)&&a.labels.includes('starbitAdmin'),'Administrator access required.')
   need(a.mfa===true,'Enable two-step verification under Profile → Security & devices. Then sign out and sign in again.')
   const session=await fetch(process.env.APPWRITE_FUNCTION_API_ENDPOINT+'/account/sessions/current',{headers:{'X-Appwrite-Project':headers['X-Appwrite-Project'],'X-Appwrite-JWT':req.headers['x-appwrite-user-jwt']}})
   const active=session.ok?await session.json():null
   need(active?.userId===uid&&active.current===true&&Array.isArray(active.factors)&&active.factors.includes('totp'),'Sign out and sign in again using your authenticator to open the admin dashboard.')
   privileged=true
 }
 return res.json(await run(uid,req.bodyJson,db,privileged))
 }catch(e){return res.json({error:e instanceof RequestError?e.message.slice(0,150):'Unable to complete request. Check details and retry.'},400)}
}
