import QR from "qrcode"
import {Functions,Account,Client,OAuthProvider} from 'appwrite'
import {getAddress,verifyMessage,hexlify,toUtf8Bytes,randomBytes} from 'ethers'
const client=new Client().setEndpoint('https://nyc.cloud.appwrite.io/v1').setProject('6b2e59a60030a77af6b2')
const api=new Account(client)
const root=new URL('./',location.href),googleState='starbit.oauth',walletKey='starbit.proof'
const $=id=>document.getElementById(id),store=sessionStorage
const mount=$('identity'),dialog=$('accountDialog')
if(dialog)dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()})
let user=null,provider=null,epoch=0,expiry,working=false
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e}
const button=(label,fn,cls)=>{const b=text('button',label,cls);b.type='button';b.onclick=fn;return b}
function avatar(person){
 const frame=text('span','','portrait')
 if(person.photo){
 const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer'
 img.onerror=()=>img.remove();img.src=person.photo;frame.append(img)
 }
 return frame
}
function profile(p){
 const label=text('span','','idtext');label.append(text('b',p.name),text('span',p.type))
 const block=text('span','','person');block.append(avatar(p),label);return block
}
function setUser(p){
 clearTimeout(expiry);epoch++;user=p
 mount.replaceChildren()
 if(p){
 const b=button('',openProfile,'who');b.append(profile(p),text('span','▾'));b.setAttribute('aria-label','Profile for '+p.name);if(p.otherDevices)b.classList.add('deviceAlert');mount.append(b)
 }else mount.append(button('Sign in',login,'signin'))
 window.dispatchEvent(new CustomEvent('starbit-user',{detail:p?.id||''}))
}
function panel(title){
 dialog.replaceChildren()
 const head=text('div','','idrow'),x=button('×',()=>dialog.close(),'idclose');x.setAttribute('aria-label','Close profile')
 head.append(text('h2',title),x);dialog.append(head)
 if(!dialog.open)dialog.showModal()
}
function warn(s){if(!dialog.open)login();dialog.querySelector('.idwarn')?.remove();const box=text('p',s,'idwarn');box.role='alert';dialog.append(box)}
function login(){
 panel('Sign in to STARBIT')
 const google=button('Continue with Google',()=>{
 try{
 const state=hexlify(randomBytes(24)),success=new URL('auth.html',root)
 success.searchParams.set('request',state)
 store.setItem(googleState,JSON.stringify({state,time:Date.now(),page:location.pathname.split('/').pop(),hash:location.hash}))
 api.createOAuth2Token({provider:OAuthProvider.Google,success:success.href,failure:new URL('auth.html?failed=1',root).href})
 }catch{warn('Enable browser storage and try again.')}
 },'idaction google')
 const wallet=button('Sign in with wallet',walletLogin,'idaction')
 const info=document.createElement('details')
 info.append(text('summary','Restoring a wallet with a seed phrase?'),text('p','Use the recovery option inside your trusted wallet app. After restoring it, return here and choose Sign in with wallet. Never enter or share your recovery phrase on STARBIT.'))
 dialog.append(google,wallet,option('Use a passkey',()=>passkey(true)),text('p','Google creates a STARBIT account. Wallet sign-in verifies an address in this tab for one hour. Neither option authorises a payment.'),info)
}
function openProfile(){
 if(!user)return login()
 panel('My profile')
 const banner=text('div','','bannerProfile')
 const k='starbit.cover.'+user.id
 let theme='Coast'
 try{theme=localStorage.getItem(k)||theme}catch{}
 const choose=document.createElement('select');choose.setAttribute('aria-label','Profile cover')
 for(const style of ['Coast','Reef','Dusk'])choose.add(new Option(style,style))
 if(['Coast','Reef','Dusk'].includes(theme))choose.value=theme
 banner.dataset.cover=choose.value
 choose.onchange=()=>{banner.dataset.cover=choose.value;try{localStorage.setItem(k,choose.value)}catch{}}
 banner.append(profile(user),choose);dialog.append(banner)
 if(user.email)dialog.append(text('p',user.email,'idemail'))
 if(user.address)dialog.append(text('p',user.address,'idemail'))
 dialog.append(text('p',user.address?'Verified in this tab only. Sign in again when the session expires.':'Signed in with Appwrite. Your email is visible only inside this profile.'))
 dialog.append(button('Sign out',logout,'idaction'))
 if(user.otherDevices)dialog.append(text('p','New session detected on another device. Review your active sessions.','idwarn'))
 if(!user.address)dialog.append(option('Security & devices',security),option('Username & P2P',()=>location.href='members.html'))
 for(const [label,path] of [['STARBIT Lite','./#lite'],['STARBIT Pro','./#pro'],['STARBIT Business','business.html']])dialog.append(option(label,()=>{dialog.close();location.href=path}))
 if(user.admin)dialog.append(text('p','Administrator · Authenticator verification required'),option('Admin dashboard',()=>location.href='admin.html'))
}
function detach(){
 clearTimeout(expiry)
 for(const key of ['accountsChanged','chainChanged','disconnect'])provider?.removeListener?.(key,clearWallet)
 provider=null
}
function clearWallet(){
 detach();store.removeItem(walletKey)
 if(user?.address){dialog.close();setUser(null);window.dispatchEvent(new Event('starbit-logout'))}
}
async function logout(){
 if(working)return
 working=true
 try{
 if(user?.address){clearWallet();return}
 try{await api.deleteSession({sessionId:'current'})}catch(e){if(e.code!==401)throw e}
 dialog.close();setUser(null);window.dispatchEvent(new Event('starbit-logout'))
 }catch{warn('Sign-out could not be confirmed. Check your connection and try again.')}finally{working=false}
}
function message(a,nonce,time){
 return location.host+' wants you to sign in with your Ethereum account:\n'+a+'\n\nSign in to STARBIT on this device. No transfer or token approval.\n\nURI: '+root.href+'\nVersion: 1\nChain ID: 8453\nNonce: '+nonce+'\nIssued At: '+new Date(time).toISOString()+'\nExpiration Time: '+new Date(time+3600000).toISOString()
}
async function accept(proof,w){
 const {a,nonce,time,sig}=proof,remaining=time+3600000-Date.now()
 if(!Number.isSafeInteger(time)||remaining<=0||remaining>3600000||!/^[a-f0-9]{40}$/.test(nonce)||verifyMessage(message(a,nonce,time),sig)!==a)throw Error()
 const [users,chain]=await Promise.all([w.request({method:'eth_accounts'}),w.request({method:'eth_chainId'})])
 if(chain!=='0x2105'||!users[0]||getAddress(users[0])!==a)throw Error()
 detach();provider=w
 for(const key of ['accountsChanged','chainChanged','disconnect'])w.on?.(key,clearWallet)
 store.setItem(walletKey,JSON.stringify(proof))
 setUser({id:'wallet-'+a,address:a,name:a.slice(0,6)+'…'+a.slice(-4),type:'Wallet · Local'})
 expiry=setTimeout(clearWallet,remaining);dialog.close()
}
async function walletLogin(){
 if(working)return
 const w=window.ethereum
 if(!w?.request)return warn('Open STARBIT in your wallet browser or install a compatible wallet extension.')
 working=true
 try{
 const accounts=await w.request({method:'eth_requestAccounts'})
 if(await w.request({method:'eth_chainId'})!=='0x2105')await w.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x2105'}]})
 const a=getAddress(accounts[0]),nonce=hexlify(randomBytes(20)).slice(2),time=Date.now()
 const sig=await w.request({method:'personal_sign',params:[hexlify(toUtf8Bytes(message(a,nonce,time))),a]})
 await accept({a,nonce,time,sig},w)
 }catch(e){warn(e.code===4001?'Request cancelled.':'Could not verify the signature. Use a standard Ethereum account on Base.')}finally{working=false}
}
async function googleProfile(){
 const ticket=epoch
 const a=await api.get()
 if(ticket!==epoch)return
 const p={admin:Array.isArray(a.labels)&&a.labels.includes('starbitAdmin'),id:'google-'+a.$id,name:a.name||'STARBIT member',email:a.email,type:'Member · STARBIT'}
 setUser(p)
 watchSessions(p)
 try{
 const session=await api.getSession({sessionId:'current'})
 if(user===p&&['google','passkey'].includes(session.provider)){p.type=session.provider==='google'?'Member · Google':'Member · Passkey';setUser(p)}
 if(session.provider!=='google'||!session.providerAccessToken)return
 const r=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+session.providerAccessToken},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
 if(!r.ok)return
 const info=await r.json(),url=new URL(info.picture)
 if(user===p&&url.protocol==='https:'&&url.hostname.endsWith('.googleusercontent.com')&&(!info.email||info.email===a.email)){
 p.photo=url.href;setUser(p)
 }
 }catch{}
}
async function callback(){
 const q=new URLSearchParams(location.search)
 history.replaceState(null,'',location.pathname)
 const flow=JSON.parse(store.getItem(googleState)||'null')
 store.removeItem(googleState)
 if(!flow||!Number.isFinite(flow.time)||flow.time>Date.now()||flow.state!==q.get('request')||Date.now()-flow.time>600000||!q.get('secret'))throw Error()
 const body=q.get('tokenId')?{tokenId:q.get('tokenId'),secret:q.get('secret')}:{userId:q.get('userId'),secret:q.get('secret')}
 if(!body.tokenId&&!body.userId)throw Error()
 if(body.tokenId)await api.createSession(body)
 else{
 const res=await fetch('https://nyc.cloud.appwrite.io/v1/account/sessions',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Appwrite-Project':'6b2e59a60030a77af6b2'},body:JSON.stringify(body)})
 if(!res.ok)throw Error()
 const fallback=res.headers.get('X-Fallback-Cookies');if(fallback)localStorage.setItem('cookieFallback',fallback)
 }
 store.removeItem(walletKey)
 const back=new URL(['members.html','live.html','wallet.html','admin.html','business.html'].includes(flow.page)?flow.page:'./',root)
 if(/^#(lite|pro|receive|swap|bill=[a-f0-9]{32})$/.test(flow.hash))back.hash=flow.hash
 location.replace(back.href)
}
async function init(){
 if(!mount){try{await callback()}catch{$('result').textContent='Google sign-in was cancelled or could not finish. Return to STARBIT and try again.'}return}
 setUser(null)
 try{
 const proof=store.getItem(walletKey)
 if(proof){try{await accept(JSON.parse(proof),window.ethereum);return}catch{store.removeItem(walletKey)}}
 await googleProfile()
 }catch(e){if(e.type==='user_more_factors_required')challenge()}
}
function option(label,handler){
 return button(label,async e=>{
 const b=e.currentTarget;b.disabled=true
 try{await handler()}catch(err){
 if(err?.type==='user_more_factors_required')return challenge()
 warn(err?.name==='NotAllowedError'?'Request cancelled or unavailable on this device.':err?.code===429?'Too many attempts. Wait before retrying.':'Could not complete this step. Check your details and try again.')
 }finally{b.disabled=false}
 },'idaction secondary')
}
function input(label){
 const i=document.createElement('input');i.className='field';i.placeholder=label;i.setAttribute('aria-label',label);i.autocomplete='off';return i
}
async function passkey(signin){
 if(!window.PublicKeyCredential||!PublicKeyCredential.parseCreationOptionsFromJSON)return warn('This browser does not support passkeys. Use Google instead.')
 if(signin){
 const c=await api.createPasskeyToken()
 const k=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(c.publicKey)})
 const t=await api.updatePasskeyToken({challengeId:c.$id,credential:k.toJSON()})
 await api.createSession({tokenId:t.$id,secret:t.secret})
 dialog.close();await googleProfile()
 }else{
 const c=await api.createPasskey({name:'STARBIT '+new Date().toLocaleDateString()})
 const k=await navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON(c.publicKey)})
 await api.updatePasskeyVerification({passkeyId:c.passkeyId,credential:k.toJSON()})
 await security()
 }
}
async function watchSessions(p){
 try{
 const list=await api.listSessions(),k='starbit.devices.'+p.id
 if(user!==p||!list.sessions)return
 const others=list.sessions.filter(d=>!d.current).map(d=>d.$id)
 const old=JSON.parse(localStorage.getItem(k)||'[]')
 if(others.some(id=>!old.includes(id))){
 p.otherDevices=true
 mount.querySelector('button')?.classList.add('deviceAlert')
 }
 }catch{}
}
async function security(){
 const [a,devices,keys]=await Promise.all([api.get(),api.listSessions(),api.listPasskeys().catch(()=>({passkeys:[]}))])
 if(!user||user.address)return
 user.otherDevices=false
 mount.querySelector('button')?.classList.remove('deviceAlert')
 localStorage.setItem('starbit.devices.'+user.id,JSON.stringify(devices.sessions.filter(d=>!d.current).map(d=>d.$id)))
 panel('Account security')
 dialog.append(text('p','Two-step verification · '+(a.mfa?'Enabled':'Off')))
 if(!a.mfa)dialog.append(option('Set up authenticator',setupMfa))
 dialog.append(option('Add a passkey',()=>passkey(false)))
 for(const k of keys.passkeys)dialog.append(option('Remove '+k.name,async()=>{if(confirm('Remove this passkey?')){await api.deletePasskey({passkeyId:k.$id});await security()}}))
 dialog.append(text('h3','Active sessions'))
 for(const d of devices.sessions){
 dialog.append(text('p',[d.clientName,d.osName,d.countryName,new Date(d.$createdAt).toLocaleString(),d.current?'This session':''].filter(Boolean).join(' · ')))
 if(!d.current)dialog.append(option('Sign out this device',async()=>{await api.deleteSession({sessionId:d.$id});await security()}))
 }
 dialog.append(option('Sign out other devices',async()=>{if(confirm('End all other STARBIT sessions?')){await api.deleteSessions({current:false});await security()}}))
 dialog.append(option('Lock this session',async()=>{if(confirm('Sign out and require a new login on this device?'))await logout()}))
}
async function setupMfa(){
 const f=await api.listMfaFactors()
 panel('Two-step verification')
 if(f.totp)return backup()
 const a=await api.createMfaAuthenticator({type:'totp'})
 const canvas=document.createElement('canvas'),otp=input('Six-digit code')
 dialog.append(text('p','Scan with your authenticator. Keep the setup key private.'),canvas,text('p',a.secret,'idemail'),otp,option('Verify authenticator',async()=>{
 await api.updateMfaAuthenticator({type:'totp',otp:otp.value.trim()});await backup()
 }))
 await QR.toCanvas(canvas,a.uri,{width:195})
}
async function backup(){
 panel('Recovery codes')
 const f=await api.listMfaFactors()
 const codes=f.recoveryCode?await api.getMfaRecoveryCodes():await api.createMfaRecoveryCodes()
 const saved=document.createElement('input');saved.type='checkbox';saved.id='saved'
 const label=text('label',' I saved these codes offline.');label.htmlFor='saved'
 dialog.append(text('p','Save these single-use recovery codes privately before enabling two-step verification.'),text('pre',codes.recoveryCodes.join('\n')),saved,label,option('Enable two-step verification',async()=>{
 if(!saved.checked)return warn('Save the codes first.')
 await api.updateMFA({mfa:true});await security()
 }))
}
function challenge(){
 panel('Verify your sign-in')
 const otp=input('Authenticator or recovery code')
 const verify=async factor=>{
 const c=await api.createMfaChallenge({factor})
 await api.updateMfaChallenge({challengeId:c.$id,otp:otp.value.trim()})
 dialog.close();await googleProfile()
 }
 dialog.append(otp,option('Verify authenticator code',()=>verify('totp')),option('Use recovery code',()=>verify('recoverycode')),option('Cancel sign-in',logout))
}
const functions=new Functions(client)
async function community(action,data={}){
 if(!user||user.address)throw Error('Sign in with a verified Google account or passkey.')
 const response=await functions.createExecution({functionId:'starbit-community',body:JSON.stringify({...data,action}),headers:{'content-type':'application/json'},async:false})
 const result=JSON.parse(response.responseBody)
 if(result.error)throw Error(result.error)
 return result
}
window.starbit={community,login,get member(){return !!user&&!user.address},get id(){return user?.id||''}}

init()
