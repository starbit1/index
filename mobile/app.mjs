import {Filesystem,Directory,Encoding} from '@capacitor/filesystem'
import {Share} from '@capacitor/share'
import {Capacitor} from '@capacitor/core'
import {NativeBiometric as sensor,AccessControl} from '@capgo/capacitor-native-biometric'
import {createWallet,restore,enroll,unlock,store,seal,open} from './vault.mjs'
import {signer} from './signer.mjs'
import {mountWallet} from '../src/live.mjs'
import {answer} from '../src/nova-model.mjs'
const $=id=>document.getElementById(id),on=(id,f)=>$(id).onclick=f
const native=Capacitor.isNativePlatform(),gate=$('gate'),dialog=$('auth')
let record,active=false,timer,working=false,failures=0,next=0
const restart=()=>{active=false;document.body.replaceChildren();location.reload()}
if(location.hostname==='localhost'&&native)document.documentElement.classList.add('native')
const pinBox='<label>Wallet PIN<input id="pin" type="password" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="8–12 digits"></label>'
const back='<button class="plain" id="back">Back</button>'
const warn=msg=>$('warn').textContent=msg
function page(html){
 gate.innerHTML=html+'<p role="alert" id="warn"></p>'
 if($('back'))on('back',restart)
}
function task(id,fn){
 on(id,async()=>{
  if(working)return
  working=true
  const button=$(id);button.disabled=true
  try{warn('');await fn()}catch(e){warn(e.publicMessage||'Could not complete that step. Check your details and device storage.')}
  finally{button.disabled=false;working=false}
 })
}
function requireThat(ok,msg){if(!ok)throw Object.assign(Error(),{publicMessage:msg})}
function resetTimer(){
 clearTimeout(timer)
 timer=setTimeout(restart,120000)
}
for(const event of ['keydown','pointerdown','input'])document.addEventListener(event,resetTimer)
window.addEventListener('pagehide',()=>{active=false;document.body.replaceChildren()})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&($('words')||$('phrase')||$('verify')||$('again')))restart()})
function setup(wallet,fresh){
 const words=wallet.mnemonic.phrase.split(' ')
 if(fresh){
  page('<h2>Write down these words</h2><p>Use paper, in order. Anyone with these words controls the wallet. Never send them to support or save a screenshot.</p><ol class="words" id="words"></ol><button id="saved">I wrote them down</button>'+back)
  for(const word of words){const li=document.createElement('li');li.textContent=word;$('words').append(li)}
  on('saved',()=>finish(true))
 }else finish(false)
 function finish(confirmWords){
  page('<h2>Protect your wallet</h2><p id="public"></p>'+(confirmWords?'<label>Words 3, 7 and 11, in order<input type="password" id="verify" autocomplete="off" autocapitalize="none"></label>':'')+pinBox+'<label>Repeat PIN<input type="password" id="again" inputmode="numeric" maxlength="12" autocomplete="off"></label><p>There is no PIN reset. Clearing storage removes this wallet. Keep your offline backup.</p><button id="create">Save on this device</button>'+back)
  $('public').textContent=wallet.address
  task('create',async()=>{
   if(confirmWords)requireThat($('verify').value.trim().toLowerCase().split(/\s+/).join(' ')===[words[2],words[6],words[10]].join(' '),'Check the selected words.')
   const pin=$('pin').value
   requireThat(pin===$('again').value,'PINs do not match.')
   let data
   try{data=await enroll(wallet,pin)}catch{requireThat(false,'Use 8–12 digits without an obvious sequence.')}
   await store('add',data)
   record=await store()
   await unlock(record,pin)
   show()
  })
 }
}
function start(){
 page('<h2>Get started</h2><p>Keys stay on this device. STARBIT cannot recover them. Balance checks share your public address with blockchain providers.</p><p>Early release · Use an empty test wallet. Never bring existing savings into this beta.</p><button id="new">Create a wallet</button><button id="import" class="plain">Restore encrypted backup</button>'+(native?'<button class="plain" id="recover">Restore 12 words</button>':'<p>Recovery words are restored in the native app only. Never type them into a website.</p>'))
 task('new',()=>setup(createWallet(),true))
 on('import',()=>{
  page('<h2>Restore backup</h2><p>Select an encrypted STARBIT .json file. This file stays on your device.</p><input type="file" id="file" accept=".json,application/json"><label>Backup password<input type="password" id="pass" autocomplete="off"></label><button id="restore">Decrypt locally</button>'+back)
  task('restore',async()=>{
   const file=$('file').files[0]
   requireThat(file&&file.size<8192,'Choose a STARBIT backup file.')
   try{const words=await open(JSON.parse(await file.text()),$('pass').value);setup(restore(words),false)}catch{requireThat(false,'Wrong password or invalid backup.')}
  })
 })
 if(native)on('recover',()=>{
  page('<h2>Restore offline</h2><p>Enter the 12 English words in order. Only the default Ethereum account is supported. No additional passphrase.</p><input id="phrase" type="password" autocomplete="off" spellcheck="false" autocorrect="off" autocapitalize="none"><button id="recoverNow">Check words</button>'+back)
  task('recoverNow',()=>{try{setup(restore($('phrase').value),false)}catch{requireThat(false,'Check the words and order.')}})
 })
}
const server=()=> 'family.starbit.wallet.'+record.address
async function verify(pin){
 requireThat(Date.now()>=next,'Wait before trying again.')
 try{const w=await unlock(record,pin);failures=0;return w}
 catch{next=Date.now()+Math.min(60000,500*2**failures++);requireThat(false,'Unable to unlock. Check your PIN and try again.')}
}
const bioEnabled=()=>native&&localStorage.getItem('biometric')===record.address
async function bioPin(){
 const result=await sensor.getSecureCredentials({server:server(),title:'STARBIT Wallet',reason:'Verify wallet access'})
 return result.password
}
function locked(){
 page('<h2>Welcome back</h2><p>Unlock your local wallet.</p>'+pinBox+'<button id="enter">Unlock</button>'+(bioEnabled()?'<button id="face" class="plain">Use biometrics</button>':''))
 task('enter',async()=>{await verify($('pin').value);show()})
 if(bioEnabled())task('face',async()=>{await verify(await bioPin());show()})
}
function authorize(title,info,extra='',useBio=true){
 return new Promise((ok,fail)=>{
  $('action').textContent=title;$('detail').textContent=info;$('fields').innerHTML=pinBox+extra
  $('error').textContent='';$('touch').hidden=!useBio||!bioEnabled()
  let sent=false
  const cancel=()=>{if(!sent){sent=true;$('fields').replaceChildren();fail({code:4001})}}
  dialog.onclose=cancel
  on('reject',()=>dialog.close())
  const submit=async bio=>{
   if(sent||$('approve').disabled)return
   $('touch').disabled=$('approve').disabled=true
   try{
    const pin=bio?await bioPin():$('pin').value
    const wallet=await verify(pin)
    if(!dialog.open||!active||sent)return
    const password=$('password')?.value
    if(password!==undefined)requireThat(password.length>=16&&password===$('repeat').value,'Choose a matching password of 16 or more characters.')
    if($('erase'))requireThat($('erase').value==='REMOVE','Type REMOVE to confirm.')
    if(title==='Enable biometrics')await sensor.setCredentials({server:server(),username:record.address,password:pin,accessControl:AccessControl.BIOMETRY_CURRENT_SET})
    if(!dialog.open||!active||sent)return
    sent=true;dialog.close();$('fields').replaceChildren();ok(password?{wallet,password}:wallet)
   }catch(e){$('error').textContent=e.publicMessage||'Authentication failed. Use your PIN.'}
   finally{$('touch').disabled=$('approve').disabled=false}
  }
  on('approve',()=>submit(false));on('touch',()=>submit(true))
  dialog.showModal();$('pin').focus()
 })
}
function security(id,fn){
 on(id,async()=>{try{await fn()}catch(e){if(!e?.code||e.code!==4001)$('message').textContent='Could not complete that action. Check device support and permissions.'}})
}
function show(){
 gate.replaceChildren();$('safeStart').hidden=true;$('lock').hidden=false
 const op=localStorage.getItem('chain')==='op'
 $('chain').value=op?'op':'base'
 $('chain').onchange=()=>{localStorage.setItem('chain',$('chain').value);restart()}
 $('watch').href='https://starbit.family/wallet.html#watch='+record.address+'&network='+$('chain').value
 on('lock',restart)
 on('analyze',()=>{
  const q=$('question').value;$('question').value=''
  const result=answer(q,{hidden:true})
  $('finding').textContent=result.risk?result.text:'No matching warning rule. This does not prove safety. Never send money to release funds or give out recovery words.'
 })
 $('bio').hidden=!native
 const bioLabel=()=>$('bio').textContent=bioEnabled()?'Disable biometrics':'Enable biometrics'
 bioLabel()
 security('bio',async()=>{
  const remove=bioEnabled()
  await authorize(remove?'Disable biometrics':'Enable biometrics','Use your PIN to change biometric access on this device.','',false)
  if(remove){await sensor.deleteCredentials({server:server()});localStorage.removeItem('biometric')}
  else localStorage.setItem('biometric',record.address)
  bioLabel()
 })
 security('backup',async()=>{
  const {wallet,password}=await authorize('Encrypted backup','Keep this password separate from the file. Anyone with both controls your funds.','<label>Backup password · 16+ characters<input id="password" type="password" autocomplete="off"></label><label>Repeat password<input id="repeat" type="password" autocomplete="off"></label>',false)
  const encrypted=JSON.stringify(await seal(wallet.mnemonic.phrase,password))
  if(native){
   const path='STARBIT-'+Date.now()+'.json',directory=Directory.Cache
   const {uri}=await Filesystem.writeFile({path,directory,data:encrypted,encoding:Encoding.UTF8})
   try{await Share.share({title:'Save encrypted backup',files:[uri]})}
   finally{await Filesystem.deleteFile({path,directory}).catch(()=>{})}
   return
  }
  const file=new File([encrypted],'STARBIT-backup.json',{type:'application/json'})
  if(navigator.canShare?.({files:[file]}))return navigator.share({files:[file]})
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 })
 security('remove',async()=>{
  await authorize('Remove wallet','This deletes the local key. You need a backup to recover. Type REMOVE to proceed.','<input id="erase" autocomplete="off" placeholder="REMOVE">',false)
  if(bioEnabled())await sensor.deleteCredentials({server:server()})
  await store('delete');localStorage.clear();restart()
 })
 active=true;resetTimer();document.querySelector('main').hidden=false
 mountWallet(signer(record.address,op,authorize,()=>active),op)
}
async function boot(){
 if(window.top!==window.self||!window.isSecureContext||!crypto.subtle)return page('Open the standalone wallet directly over HTTPS.')
 try{record=await store();resetTimer();record?locked():start()}catch{page('Local storage unavailable. Enable private device storage and reload.')}
}
boot()
