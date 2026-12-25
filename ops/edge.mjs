const chains={base:['BASE_RPC','0x2105','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'],op:['OP_RPC','0xa','0x0b2c639c533813f4aa9d7837caf62653d097ff85']}
const hex=(x,n)=>typeof x==='string'&&new RegExp('^0x[a-f0-9]{'+n+'}$','i').test(x)
function valid(method,p,token){
 if(!Array.isArray(p))return false
 if(['eth_chainId','eth_blockNumber'].includes(method))return !p.length
 if(p.length!==2||!hex(p[1],'1,16'))return false
 if(method==='eth_getBalance')return hex(p[0],40)
 const call=p[0]
 return method==='eth_call'&&call&&Object.keys(call).length===2&&call.to?.toLowerCase()===token&&/^0x70a082310{24}[0-9a-f]{40}$/i.test(call.data)
}
const fail=status=>new Response(null,{status,headers:{'cache-control':'no-store'}})
async function rpc(request,env,network){
 if(!Object.hasOwn(chains,network))return fail(404)
 if(request.method!=='POST'||request.headers.get('origin')!=='https://starbit.family'||!request.headers.get('content-type')?.startsWith('application/json'))return fail(403)
 if(!Number(request.headers.get('content-length'))||Number(request.headers.get('content-length'))>1024)return fail(413)
 if(!(await env.RPC_LIMIT.limit({key:request.headers.get('cf-connecting-ip')||'unknown'})).success)return fail(429)
 const [key,chain,token]=chains[network]
 let q
 try{q=await request.json()
 if(q.id!==1||q.jsonrpc!=='2.0'||!valid(q.method,q.params,token))return fail(400)
 }catch{return fail(400)}
 try{
  const endpoint=new URL(env[key])
  if(endpoint.protocol!=='https:')return fail(503)
  const r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method:q.method,params:q.params}),signal:AbortSignal.timeout(6500),redirect:'error'})
  if(!r.ok)return fail(502)
  const a=await r.json()
  if(a.error||a.id!==1||!hex(a.result,'1,64')||q.method==='eth_chainId'&&a.result!==chain)return fail(502)
  return Response.json({id:1,jsonrpc:'2.0',result:a.result},{headers:{'cache-control':'no-store'}})
 }catch{return fail(503)}
}
export default {async fetch(request,env){
 const url=new URL(request.url)
 if(!['www.starbit.family','starbit.family'].includes(url.hostname))return fail(404)
 if(url.protocol!=='https:'||url.hostname!=='starbit.family'){
  if(request.method!=='GET'&&request.method!=='HEAD')return fail(403)
  return Response.redirect('https://starbit.family'+url.pathname+url.search,308)
 }
 if(url.pathname.startsWith('/rpc/'))return rpc(request,env,url.pathname.slice(5))
 if(!['GET','HEAD'].includes(request.method))return fail(405)
 if(url.pathname==='/healthz')url.pathname='/release.txt'
 if(url.pathname==='/')url.pathname='/index.html'
 const asset=await env.ASSETS.fetch(new Request(url,request))
 const r=new Response(asset.body,asset)
 for(const [k,v] of Object.entries({'Strict-Transport-Security':'max-age=86400','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; object-src 'none'",'Referrer-Policy':'no-referrer','Cache-Control':/auth|admin|wallet/.test(url.pathname)?'no-store':'no-cache'}))r.headers.set(k,v)
 if(url.pathname==='/wallet.html'&&r.status===200&&request.method==='GET'){
  r.headers.delete('content-length')
  r.headers.delete('etag')
  return new HTMLRewriter().on('head',{element(e){e.prepend('<meta name="managed-rpc" content="required">',{html:true})}}).transform(r)
 }
 return r
}}
