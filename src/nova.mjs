import {answer} from './nova-model.mjs'
const create=tag=>document.createElement(tag)
const launch=create('button'),panel=create('dialog')
launch.id='guide'
launch.setAttribute('aria-label','Ask Nova')
launch.innerHTML='<img src="Icon.svg" width="26" alt=""> Nova'
panel.id='nova'
panel.setAttribute('aria-label','Nova assistant')
panel.innerHTML=`<div class="novaTop"><img src="Icon.svg" width="36" alt=""><div><strong>Nova</strong><small>On-device assistant</small></div><button type="button">Clear</button><button type="button" aria-label="Close Nova">×</button></div>
<div id="novaLog" role="log" aria-live="polite"></div>
<div id="novaTopics"></div>
<form autocomplete="off"><input required maxlength="500" spellcheck="false" aria-label="Ask Nova a question" placeholder="Ask Nova…"><button aria-label="Send question">↑</button></form>
<small>Never enter keys, recovery words or codes. Closing clears this chat.</small>`
document.body.append(launch,panel)
const [clear,close]=panel.querySelectorAll('button'),log=panel.querySelector('#novaLog'),input=panel.querySelector('input')
let last
function bubble(message,kind){
 const p=create('div')
 p.className=kind
 p.textContent=message
 log.append(p)
 return p
}
function reset(){
 last=undefined
 log.replaceChildren()
 input.value=''
 bubble('What would you like to check? I can explain a chart, review exposure or flag suspicious messages. Paraphrase any offer and leave out personal details.','reply')
}
const links={desk:['index.html#pro','Trading desk'],send:['index.html#send','Practice sending'],receive:['business.html','Business']}
function ask(value){
 const question=value.trim()
 input.value=''
 if(!question)return
 if(/[a-z0-9]{32,}|\b\d{6,}\b|(?:\b[a-z]+\s+){11}[a-z]+$/i.test(question)){
  bubble('Please shorten and paraphrase. Remove all codes, addresses and recovery words. Never send funds or share secrets to unlock a wallet.','warning')
  return
 }
 const result=answer(question,window.novaSnapshot?.()||{},last)
 if(!result.risk)bubble(question,'prompt')
 const box=bubble(result.text,result.risk?'warning':'reply')
 if(result.index!=null){
  last=result.index
  const action=create('button')
  action.textContent='Open chart →'
  action.onclick=()=>{panel.close();window.assetDetail(result.index)}
  box.append(action)
 }else if(links[result.link]){
  const a=create('a')
  ;[a.href,a.textContent]=links[result.link]
  box.append(a)
 }
 log.scrollTop=log.scrollHeight
}
for(const title of (location.pathname.endsWith('wallet.html')?['Wallet changes','Scam check','Request USDC']:['Market snapshot','Portfolio breakdown','What are fees?','How to send money','Scam check'])){
 const btn=create('button')
 btn.textContent=title
 btn.onclick=()=>ask(title)
 panel.querySelector('#novaTopics').append(btn)
}
launch.onclick=()=>{reset();panel.showModal();input.focus()}
clear.onclick=reset
close.onclick=()=>panel.close()
panel.onclose=reset
window.addEventListener('pagehide',reset)
document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
panel.querySelector('form').onsubmit=e=>{e.preventDefault();ask(input.value)}
