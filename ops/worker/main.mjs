import {gzipSync,gunzipSync} from 'node:zlib'
const folder='/storage/buckets/starbit-recovery/files'
const day=ms=>new Date(ms).toISOString().slice(0,10)
export async function snapshot(request,now){
 const id='daily-'+day(now)
 const path=folder+'/'+id
 if(await request(path,'GET',null,true))return 'present'
 const tables={}
 for(const name of ['identity','community']){
  const rows=tables[name]=[]
  for(;;){
   const q=[{method:'limit',values:[100]},{method:'orderAsc',attribute:'$id'}]
   if(rows.length)q.push({method:'cursorAfter',values:[rows.at(-1).$id]})
   const params=new URLSearchParams(q.map((value,i)=>['queries['+i+']',JSON.stringify(value)]))
   const batch=await request('/tablesdb/starbit_auth/tables/'+name+'/rows?'+params)
   rows.push(...batch.rows)
   if(batch.rows.length<100)break
  }
 }
 const data=gzipSync(JSON.stringify({format:1,created:now,tables}))
 if(data.length>=5000000)throw Error('snapshot size')
 const body=new FormData()
 body.append('fileId',id)
 body.append('file',new Blob([data],{type:'application/gzip'}),id+'.json.gz')
 await request(folder,'POST',body)
 const copy=await request(path+'/download')
 if(!copy.equals(data)||JSON.parse(gunzipSync(copy)).format!==1)throw Error('verification')
 const files=await request(folder+'?queries[0]='+encodeURIComponent(JSON.stringify({method:'limit',values:[100]})))
 for(const f of files.files)if(/^daily-\d{4}-\d\d-\d\d$/.test(f.$id)&&f.$id<'daily-'+day(now-6*86400000))await request(folder+'/'+f.$id,'DELETE')
 return 'verified'
}
export default async ({req,res,log,error})=>{
 const headers={'X-Appwrite-Key':req.headers['x-appwrite-key'],'X-Appwrite-Project':process.env.APPWRITE_FUNCTION_PROJECT_ID}
 async function request(path,method='GET',body=null,optional=false){
  const r=await fetch(process.env.APPWRITE_FUNCTION_API_ENDPOINT+path,{method,headers,body,signal:AbortSignal.timeout(10000),redirect:'error'})
  if(optional&&r.status===404)return null
  if(!r.ok)throw Error('storage or table '+r.status+' '+path.split('?')[0].split('/')[1])
  if(method==='DELETE')return
  return path.endsWith('/download')?Buffer.from(await r.arrayBuffer()):r.json()
 }
 const report={}
 await Promise.all(['index.html','wallet.html','admin.html','nova.js'].map(async file=>{
  try{
   const r=await fetch('https://starbit.family/'+file,{signal:AbortSignal.timeout(7500),redirect:'error'})
   const body=await r.text()
   report[file]=r.ok&&body.includes(file==='nova.js'?'novaLog':'STARBIT')
  }catch{report[file]=false}
 }))
 try{report.snapshot=await snapshot(request,Date.now())}catch(e){report.snapshot=false;error(/^storage or table|^verification$|^snapshot size$/.test(e.message)?e.message:'Snapshot failed')}
 const ok=Object.values(report).every(Boolean)
 log(JSON.stringify(report))
 if(!ok)error('STARBIT health check requires attention')
 return res.json(report,ok?200:503)
}
