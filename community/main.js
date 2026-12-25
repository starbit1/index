import {randomBytes,createHash} from 'node:crypto'
import {getAddress,verifyMessage,ZeroAddress} from 'ethers'
const id=()=>randomBytes(16).toString('hex')
const key=x=>createHash('sha256').update(x).digest('hex').slice(0,30)
const valid=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{2,19}$/.test(x)
function need(ok,why='Invalid request'){if(!ok)throw new TypeError(why)}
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
 if(p.action==='resolve'){const a=await publicProfile(p.handle);need(a?.address,'No verified Base address for this username.');return a}
 if(p.action==='challenge'){
 const address=getAddress(p.address)
 need(address!==ZeroAddress)
 const origin=p.origin
 need(['https://starbit1.github.io','https://starbit-caribbean.grittychair4.chatgpt.site'].includes(origin))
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
 if(p.action==='list')return {items:(await list('ad')).map(r=>({...row(r),mine:r.owner===user,id:r.$id})).filter(x=>x.expires>Date.now())}
 if(p.action==='close'){
 need(/^[0-9a-f]{32}$/.test(p.id));const r=await db.get(p.id)
 need(r?.kind==='ad'&&r.owner===user,'Not your listing.');await db.remove(r.$id);return {ok:true}
 }
 if(p.action==='send'){
 need(p.handle!==name&&await publicProfile(p.handle),'Unknown recipient.')
 const text=p.text
 need(typeof text==='string'&&text.trim()&&text.length<=500&&!/(https?:|www\.|\d[\d -]{7,}|0x[a-f\d]{16}|seed phrase|private key|@[a-z0-9.-]+\.)/i.test(text),'No links, keys, payment details or long numbers in chat.')
 const last=(await list('chat',[eq('owner',user)]))[0]
 need(!last||Date.now()-Date.parse(last.$createdAt)>1500,'Wait a moment before sending again.')
 await put(id(),'chat',p.handle,{from:name,to:p.handle,text})
 return {ok:true}
 }
 if(p.action==='inbox'){
 const records=await list('chat',[{method:'or',values:[eq('owner',user),eq('peer',name)]}])
 return {items:records.filter(r=>r.owner===user||r.peer===name).map(r=>({...row(r),time:r.$createdAt})).reverse()}
 }
 need(false)
}
export default async ({req,res,error})=>{
 const headers={'content-type':'application/json','X-Appwrite-Project':process.env.APPWRITE_FUNCTION_PROJECT_ID,'X-Appwrite-Key':req.headers['x-appwrite-key']}
 const endpoint=process.env.APPWRITE_FUNCTION_API_ENDPOINT+'/tablesdb/starbit_auth/tables/community/rows'
 async function api(method,path='',payload){
 const r=await fetch(endpoint+path,{method,headers,body:payload?JSON.stringify(payload):undefined})
 if(method==='GET'&&r.status===404&&!path.startsWith('?'))return null
 if(r.status===409)throw new TypeError('Already registered. Please refresh.')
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
 }catch(e){return res.json({error:e instanceof TypeError&&!e.cause?e.message.slice(0,150):'Unable to complete request. Check details and retry.'},400)}
}
