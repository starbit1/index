import edge from './edge.mjs'
import assert from 'node:assert/strict'
const env={ASSETS:{fetch:async()=>new Response('ok')},RPC_LIMIT:{limit:async()=>({success:true})},BASE_RPC:'https://provider.invalid/private'}
const request=(method,params=[],origin='https://starbit.family')=>{
 const body=JSON.stringify({jsonrpc:'2.0',id:1,method,params})
 return edge.fetch(new Request('https://starbit.family/rpc/base',{body,method:'POST',headers:{origin,'content-type':'application/json','content-length':String(body.length)}}),env)
}
assert.equal((await edge.fetch(new Request('http://starbit.family/'),env)).status,308)
assert.equal((await edge.fetch(new Request('https://starbit.family/auth.html'),env)).headers.get('cache-control'),'no-store')
assert.equal((await request('eth_sendTransaction')).status,400)
assert.equal((await request('eth_call',[{},'0x12'])).status,400)
assert.equal((await request('eth_chainId',[],'https://example.com')).status,403)
globalThis.fetch=async()=>Response.json({id:1,result:'0x2105',extra:'private'})
assert.deepEqual(await (await request('eth_chainId')).json(),{id:1,jsonrpc:'2.0',result:'0x2105'})
globalThis.fetch=async()=>Response.json({id:1,result:'0xa'})
assert.equal((await request('eth_chainId')).status,502)
env.RPC_LIMIT.limit=async()=>({success:false})
assert.equal((await request('eth_chainId')).status,429)
console.log('Edge redirect, access, method, network and rate checks passed')
