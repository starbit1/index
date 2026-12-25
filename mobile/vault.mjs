import {HDNodeWallet,Mnemonic} from 'ethers'
const bytes=new TextEncoder()
const plain=new TextDecoder()
export const random=n=>crypto.getRandomValues(new Uint8Array(n))
export const pack=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
export const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export function restore(words){
 const clean=words.trim().toLowerCase().replace(/\s+/g,' ')
 if(clean.split(' ').length!==12||!Mnemonic.isValidMnemonic(clean))throw Error('Check the 12 English words and their order.')
 return HDNodeWallet.fromPhrase(clean)
}
export function createWallet(){return HDNodeWallet.createRandom()}
export const deviceKey=()=>crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
async function derive(secret,salt){
 const base=await crypto.subtle.importKey('raw',bytes.encode(secret),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:650000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(value,secret){
 const salt=random(16),iv=random(12)
 const key=typeof secret==='string'?await derive(secret,salt):secret
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes.encode('STARBIT Wallet v1')},key,bytes.encode(value))
 return {format:'SB1',salt:pack(salt),iv:pack(iv),data:pack(encrypted)}
}
export async function open(blob,secret){
 if(blob.format!=='SB1'||blob.data.length>4096)throw Error('Invalid backup')
 const key=typeof secret==='string'?await derive(secret,unpack(blob.salt)):secret
 return plain.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(blob.iv),additionalData:bytes.encode('STARBIT Wallet v1')},key,unpack(blob.data)))
}
export async function enroll(wallet,pin){
 if(!/^\d{8,12}$/.test(pin)||/^(\d)\1+$/.test(pin)||'01234567890123456789'.includes(pin)||'98765432109876543210'.includes(pin))throw Error('Choose 8–12 digits without an obvious sequence.')
 const key=await deviceKey()
 const box=await seal(JSON.stringify(await seal(wallet.mnemonic.phrase,pin)),key)
 return {address:wallet.address,key,box}
}
export async function unlock(record,pin){
 try{
  const wallet=restore(await open(JSON.parse(await open(record.box,record.key)),pin))
  if(wallet.address!==record.address)throw Error()
  return wallet
 }catch{throw Error('Could not unlock. Check your PIN and device storage.')}
}
export async function store(method='get',value){
 const db=await new Promise((ok,fail)=>{
  const req=indexedDB.open('starbit-vault',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('wallet')
  req.onsuccess=()=>ok(req.result)
  req.onerror=()=>fail(Error('Private storage unavailable.'))
 })
 try{return await new Promise((ok,fail)=>{
  const tr=db.transaction('wallet',method==='get'?'readonly':'readwrite')
  const bucket=tr.objectStore('wallet')
  const req=method==='add'?bucket.add(value,'local'):bucket[method]('local')
  tr.oncomplete=()=>ok(req.result)
  tr.onabort=()=>fail(Error('Storage failed. Check existing wallet and available space.'))
 })}finally{db.close()}
}
