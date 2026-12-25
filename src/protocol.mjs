import {Interface,getAddress,ZeroAddress,parseUnits,formatUnits,TypedDataEncoder,verifyTypedData,Signature,toQuantity,randomBytes,hexlify} from 'ethers'
export const USDC=getAddress('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'), WETH='0x4200000000000000000000000000000000000006', ROUTER=getAddress('0x2626664c2603336E57B271c5C0b26F421741e481'), QUOTER=getAddress('0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a'), LOP=getAddress('0x111111125421ca6dc452d289314280a0f8842a65')
export const token=new Interface(['function balanceOf(address) view returns(uint256)','function transfer(address,uint256) returns(bool)','function approve(address,uint256) returns(bool)','function allowance(address,address) view returns(uint256)'])
const quoter=new Interface(['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns(uint256,uint160,uint32,uint256)'])
const router=new Interface(['function exactInputSingle((address,address,uint24,address,uint256,uint256,uint160)) payable returns(uint256)','function unwrapWETH9(uint256,address) payable','function refundETH() payable','function multicall(uint256,bytes[]) payable returns(bytes[])'])
const tuple='(uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256)'
export const limit=new Interface(['function hashOrder('+tuple+') view returns(bytes32)','function fillOrder('+tuple+',bytes32,bytes32,uint256,uint256) payable returns(uint256,uint256,bytes32)','function cancelOrder(uint256,bytes32)','function bitInvalidatorForOrder(address,uint256) view returns(uint256)'])
export const now=()=>Math.floor(Date.now()/1000)
export function check(ok,msg){if(!ok)throw Error(msg)}
export function addr(raw){
 let a
 try{a=getAddress(raw.trim())}catch{}
 check(a&&/^0x[0-9a-f]{40}$/i.test(raw.trim())&&BigInt(a)>65535n&&![ROUTER,LOP,QUOTER,USDC,WETH].includes(a),'Enter a valid recipient wallet address on Base.')
 return a
}
export function amount(raw,unit){
 const d=unit==='ETH'?18:6
 check(/^\d{1,14}(\.\d+)?$/.test(raw)&&((raw.split('.')[1]||'').length<=d),'Enter a positive '+unit+' amount with up to '+d+' decimal places.')
 const x=parseUnits(raw,d);check(x>0n,'Amount must be positive.');return x
}
export const fmt=(value,unit)=>formatUnits(value,unit==='ETH'?18:6)+' '+unit
export const tx=(from,to,data='0x',v=0n)=>({from,to,data,value:toQuantity(v)})
export const transfer=(a,b,n,unit)=>unit==='ETH'?tx(a,b,'0x',n):tx(a,USDC,token.encodeFunctionData('transfer',[b,n]))
export function quote(input,n){
 return quoter.encodeFunctionData('quoteExactInputSingle',[[input==='ETH'?WETH:USDC,input==='ETH'?USDC:WETH,n,500,0]])
}
export function swap(a,input,n,min,deadline){
 const buy=input==='ETH'
 const calls=[router.encodeFunctionData('exactInputSingle',[[buy?WETH:USDC,buy?USDC:WETH,500,buy?a:ROUTER,n,min,0]]),buy?router.encodeFunctionData('refundETH'):router.encodeFunctionData('unwrapWETH9',[min,a])]
 return tx(a,ROUTER,router.encodeFunctionData('multicall',[deadline,calls]),buy?n:0n)
}
const domain={name:'1inch Aggregation Router',version:'6',chainId:8453,verifyingContract:LOP}
const types={Order:['salt','maker','receiver','makerAsset','takerAsset','makingAmount','takingAmount','makerTraits'].map((name,i)=>({name,type:i>=1&&i<=4?'address':'uint256'}))}
export function make(maker,buyer,u,e){
 return {maker,buyer,u:String(u),e:String(e),expiry:now()+900,nonce:hexlify(randomBytes(5)),salt:hexlify(randomBytes(32))}
}
export function order(d){
 const maker=addr(d.maker),buyer=addr(d.buyer),tail=BigInt(buyer)&((1n<<80n)-1n)
 check(tail!==0n&&maker!==buyer&&Number.isSafeInteger(d.expiry)&&d.expiry>0&&d.expiry<=now()+1000&&/^0x[a-f0-9]{10}$/.test(d.nonce)&&/^0x[a-f0-9]{64}$/.test(d.salt),'Invalid offer details.')
 for(const n of [d.u,d.e])check(typeof n==='string'&&/^[1-9]\d{0,32}$/.test(n),'Invalid offer amount.')
 const traits=(1n<<255n)|(1n<<247n)|(BigInt(d.nonce)<<120n)|(BigInt(d.expiry)<<80n)|tail
 const msg={salt:d.salt,maker,receiver:ZeroAddress,makerAsset:USDC,takerAsset:WETH,makingAmount:d.u,takingAmount:d.e,makerTraits:traits}
 const args=Object.values(msg).map(v=>BigInt(v))
 const hash=TypedDataEncoder.hash(domain,types,msg)
 const payload=TypedDataEncoder.getPayload(domain,types,msg)
 return {hash,payload,traits,args,verify:sig=>check(verifyTypedData(domain,types,msg,sig)===maker,'Invalid seller signature.')}
}
export function fill(d,account){
 const o=order(d);o.verify(d.sig)
 check(addr(d.buyer)===account&&d.expiry>now(),'Offer expired or addressed to a different buyer.')
 const s=Signature.from(d.sig)
 return tx(account,LOP,limit.encodeFunctionData('fillOrder',[o.args,s.r,s.yParityAndS,d.u,(1n<<255n)|BigInt(d.e)]),BigInt(d.e))
}
