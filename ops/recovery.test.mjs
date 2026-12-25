import {snapshot} from './worker/main.mjs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
let uploaded,deleted=[]
const mock=async (path,method,body,opt)=>{
 if(opt)return null
 if(path.includes('/rows?'))return {rows:path.includes('cursorAfter')?[]:Array.from({length:100},(_,i)=>({$id:String(i)}))}
 if(method==='POST')uploaded=Buffer.from(await body.get('file').arrayBuffer())
 if(path.endsWith('download'))return uploaded
 if(method==='DELETE')deleted.push(path)
 return {files:[{$id:'daily-2026-12-18'},{$id:'daily-2026-12-19'},{$id:'other'}]}
}
assert.equal(await snapshot(mock,Date.parse('2026-12-25')),'verified')
assert.equal(JSON.parse(gunzipSync(uploaded)).tables.community.length,100)
assert.equal(deleted.length,1)
await assert.rejects(snapshot((path,...args)=>path.endsWith('download')?Buffer.from('bad'):mock(path,...args),Date.now()),/verification/)
assert.equal(deleted.length,1)
console.log('Snapshot pagination, round trip and retention passed')
