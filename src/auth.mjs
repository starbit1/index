import {Account,Client,OAuthProvider} from 'appwrite'
import {getAddress,verifyMessage,hexlify,toUtf8Bytes,randomBytes} from 'ethers'
const api=new Account(new Client().setEndpoint('https://nyc.cloud.appwrite.io/v1').setProject('6b2e59a60030a77af6b2'))
const root=new URL('./',location.href),googleState='starbit.oauth',walletKey='starbit.proof'
const $=id=>document.getElementById(id),store=sessionStorage
const mount=$('identity'),dialog=$('accountDialog')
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
 const b=button('',openProfile,'who');b.append(profile(p),text('span','▾'));b.setAttribute('aria-label','Profile for '+p.name);mount.append(b)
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
 store.setItem(googleState,JSON.stringify({state,time:Date.now(),live:location.pathname.endsWith('live.html')}))
 api.createOAuth2Token({provider:OAuthProvider.Google,success:success.href,failure:new URL('auth.html?failed=1',root).href})
 }catch{warn('Enable browser storage and try again.')}
 },'idaction google')
 const wallet=button('Sign in with wallet',walletLogin,'idaction')
 const info=document.createElement('details')
 info.append(text('summary','Restoring a wallet with a seed phrase?'),text('p','Use the recovery option inside your trusted wallet app. After restoring it, return here and choose Sign in with wallet. Never enter or share your recovery phrase on STARBIT.'))
 dialog.append(google,wallet,text('p','Google creates a STARBIT account. Wallet sign-in verifies an address in this tab for one hour. Neither option authorises a payment.'),info)
}
function openProfile(){
 if(!user)return login()
 panel('My profile');dialog.append(profile(user))
 if(user.email)dialog.append(text('p',user.email,'idemail'))
 if(user.address)dialog.append(text('p',user.address,'idemail'))
 dialog.append(text('p',user.address?'Verified in this tab only. Sign in again when the session expires.':'Signed in with Google. Your email is visible only inside this profile.'))
 dialog.append(button('Sign out',logout,'idaction'))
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
 const p={id:'google-'+a.$id,name:a.name||'STARBIT member',email:a.email,type:'Member · Google'}
 setUser(p)
 try{
 const session=await api.getSession({sessionId:'current'})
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
 if(!flow||flow.state!==q.get('request')||Date.now()-flow.time>600000||!q.get('secret'))throw Error()
 const body=q.get('tokenId')?{tokenId:q.get('tokenId'),secret:q.get('secret')}:{userId:q.get('userId'),secret:q.get('secret')}
 if(!body.tokenId&&!body.userId)throw Error()
 if(body.tokenId)await api.createSession(body)
 else{
 const res=await fetch('https://nyc.cloud.appwrite.io/v1/account/sessions',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Appwrite-Project':'6b2e59a60030a77af6b2'},body:JSON.stringify(body)})
 if(!res.ok)throw Error()
 const fallback=res.headers.get('X-Fallback-Cookies');if(fallback)localStorage.setItem('cookieFallback',fallback)
 }
 await api.get()
 store.removeItem(walletKey)
 location.replace(new URL(flow.live?'live.html':'./',root).href)
}
async function init(){
 if(!mount){try{await callback()}catch{$('result').textContent='Google sign-in was cancelled or could not finish. Return to STARBIT and try again.'}return}
 setUser(null)
 try{
 const proof=store.getItem(walletKey)
 if(proof){try{await accept(JSON.parse(proof),window.ethereum);return}catch{store.removeItem(walletKey)}}
 await googleProfile()
 }catch{}
}
init()
