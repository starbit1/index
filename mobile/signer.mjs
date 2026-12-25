import {keccak256,toQuantity} from 'ethers'
import {check,fmt,order,now} from '../src/protocol.mjs'
const readable=new Set(['eth_chainId','eth_getBalance','eth_getTransactionCount','eth_getCode','eth_call','eth_getTransactionReceipt','eth_gasPrice','eth_estimateGas'])
export function signer(address,op,authorize,active){
 const chainId=op?10:8453
 const urls=op?['https://mainnet.optimism.io','https://optimism-rpc.publicnode.com']:['https://mainnet.base.org','https://base-rpc.publicnode.com']
 async function send(url,method,params){
  const r=await fetch(url,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method,params})})
  const j=await r.json()
  if(!r.ok||j.error||j.id!==1||!('result' in j))throw Error('RPC failed')
  return j.result
 }
 async function rpc(method,params=[]){
  check(readable.has(method)&&active(),'Unlock the wallet first.')
  for(const url of urls){
   try{
    const id=await send(url,'eth_chainId',[])
    if(id!==toQuantity(chainId))continue
    if(method==='eth_chainId')return id
    const value=await send(url,method,params)
    if(method==='eth_getTransactionReceipt'||typeof value==='string'&&/^0x[a-f0-9]*$/i.test(value))return value
   }catch{}
  }
  throw Error('Network unavailable or transaction simulation failed. Check balances, address and network.')
 }
 return {
  request:async({method,params})=>['eth_accounts','eth_requestAccounts'].includes(method)?[address]:rpc(method,params),
  async offer(d){
   check(!op&&d.maker===address&&d.expiry>now(),'Check the offer.')
   const {domain,types,message}=order(d).payload
   delete types.EIP712Domain
   const wallet=await authorize('Sign Base offer',fmt(BigInt(d.u),'USDC')+' for '+fmt(BigInt(d.e),'ETH')+' · Buyer '+d.buyer)
   check(active()&&wallet.address===address&&d.expiry>now(),'Offer expired.')
   return wallet.signTypedData(domain,types,message)
  },
  async broadcast(t,deadline){
   check(t.from===address&&active(),'Wallet changed.')
   const [gas,price,nonce]=await Promise.all([rpc('eth_estimateGas',[t]),rpc('eth_gasPrice'),rpc('eth_getTransactionCount',[address,'pending'])])
   const gasLimit=BigInt(gas)*12n/10n,gasPrice=BigInt(price)
   check(gasLimit>0n&&gasLimit<=3000000n&&gasPrice>0n&&gasLimit*gasPrice<=10000000000000000n,'Fee exceeds wallet safety limit.')
   const signer=await authorize('Sign & send · '+(op?'Optimism':'Base'),'To contract or wallet '+t.to+' · Execution cap '+fmt(gasLimit*gasPrice,'ETH')+' plus L1 data costs. This submits a real transaction.')
   check(active()&&signer.address===address&&now()<deadline,'Session or quote expired.')
   check(await rpc('eth_getTransactionCount',[address,'pending'])===nonce,'Account activity changed. Review again.')
   const raw=await signer.signTransaction({chainId,type:0,to:t.to,value:BigInt(t.value),data:t.data,gasLimit,gasPrice,nonce:Number(BigInt(nonce))})
   check(active()&&now()<deadline,'Session or quote expired.')
   const hash=keccak256(raw)
   try{
    const url=await Promise.any(urls.map(async u=>{if(await send(u,'eth_chainId',[])!==toQuantity(chainId))throw Error();return u}))
    check(active()&&now()<deadline,'Review again.')
    if(await send(url,'eth_sendRawTransaction',[raw])!==hash)throw Error()
   }catch{throw Error('Submission uncertain. Check the explorer before retrying. Transaction '+hash)}
   return hash
  }
 }
}
