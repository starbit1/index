const studio=(()=>{
 const svg=window.sb.glyph
 const groups={lite:['Watchlist','Portfolio','Activity'],pro:['Chart','Markets','Tools'],quick:['Trade','Send','Receive','Charts','Activity','Buy','Sell','Convert']}
 const defaults={lite:[0,1,2],pro:[0,1,2],quick:[1,2,5,6]}
 const find=k=>{
  try{
   const a=JSON.parse(sb.read('layout.'+k,'null'))
   if(Array.isArray(a)&&a.length&&new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&groups[k][i])&&(k!=='quick'||a.length<=4))return a
  }catch{}
  return defaults[k].slice()
 }
 function saveLayout(k,items){sb.write('layout.'+k,JSON.stringify(items))}
 function editor(k){
  let list=find(k)
  const labels=groups[k]
  show(k==='quick'?'Quick actions':'Dashboard layout','<p>Choose '+(k==='quick'?'up to four shortcuts':'your widgets')+' and use the arrows to reorder them.</p><div id=menuRows></div><div class=menuBottom><button id=resetPins>Restore defaults</button><button id=savePins>Save layout</button></div>')
  function rows(){
   const root=$('#menuRows');root.replaceChildren()
   for(const i of [...list,...labels.map((_,i)=>i).filter(i=>!list.includes(i))]){
    const row=document.createElement('div'),j=list.indexOf(i)
    function add(label,click,disabled,title){
     const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.setAttribute('aria-label',title||label);b.onclick=()=>{click();rows()};row.append(b);return b
    }
    add((j<0?'+ ':'✓ ')+labels[i],()=>j<0?list.push(i):list.splice(j,1),j<0?k==='quick'&&list.length===4:list.length===1).setAttribute('aria-pressed',j>=0)
    if(j>=0)for(const n of [-1,1])add(n<0?'↑':'↓',()=>{list.splice(j,1);list.splice(j+n,0,i)},j+n<0||j+n>=list.length,'Move '+labels[i]+(n<0?' up':' down'))
    root.append(row)
   }
  }
  rows();$('#resetPins').onclick=()=>{list=defaults[k].slice();rows()}
  $('#savePins').onclick=()=>{saveLayout(k,list);modal.close();draw()}
 }
 function head(title,k){
  return '<div class="row pageTitle"><div><small class="kicker">STARBIT / '+(k==='pro'?'PRO':'LITE')+'</small><h1>'+title+'</h1></div><div class="row"><button class="demo" data-sb="profile">Demo mode</button><button class="layoutBtn" aria-label="Customize" data-sb="edit-'+k+'">'+svg('Settings')+'<span>Customize</span></button></div></div>'
 }
 function actions(){
  return '<div class=actions>'+find('quick').map(i=>'<button data-sb="quick-'+i+'">'+(i<3?icon(groups.quick[i]):svg(groups.quick[i]))+groups.quick[i]+'</button>').join('')+'<button aria-label="Customize quick actions" data-sb="edit-quick">⋯</button></div>'
 }
 function tiles(){
  const ids=state.stars.length?[...new Set([...state.stars,0,1,3,4])].slice(0,4):[0,1,3,4]
  return '<div class=tickers>'+ids.map(i=>'<button data-sb="asset-'+i+'"><span>'+asset(i)+'</span><strong>'+chartPrice(coins[i][2])+'</strong><span class="'+(coins[i][3]<0?'neg':'pos')+'">'+(coins[i][3]>=0?'+':'')+num(coins[i][3])+'%'+(feeds[i].status==='Live'?'':feeds[i].rows.length?' · delayed':' · demo')+'</span></button>').join('')+'</div>'
 }
 function overview(){
  const p=state.history.slice(0,4)
  const recent='<section class=recent><div class=row><h2>Recent activity</h2><button class=link data-sb="go-4">View all →</button></div>'+(p.map(h=>'<div class="entry row"><span>'+h.title+'<small>'+h.time+'</small></span><b>'+ (hide?'••••':h.amount)+'</b></div>').join('')||'<div class=empty>'+svg('Activity')+'<p>Your demo transactions will appear here.</p></div>')+'</section>'
  $('main').innerHTML=head('Overview','lite')+hero()+tiles()+'<div class="widgetGrid"></div><footer>STARBIT Lite · Practice balances · Local currency conversions are estimates</footer>'
  organize('lite',[markets(),wallet(),recent])
 }
 function organize(k,html){
  const box=$('.widgetGrid'),list=find(k)
  box.classList.toggle('single',list.length===1)
  let source=null
  list.forEach((i,index)=>{
   const wrap=document.createElement('div');wrap.className='widget w'+i
   wrap.innerHTML='<span class=grip title="Drag to rearrange" draggable=true>⠿</span>'+html[i]
   wrap.firstChild.ondragstart=e=>{source=index;e.dataTransfer.setData('text/plain',String(index));box.classList.add('moving')}
   wrap.firstChild.ondragend=()=>{source=null;box.classList.remove('moving')}
   wrap.ondragover=e=>{if(source!==null)e.preventDefault()}
   wrap.ondrop=e=>{e.preventDefault();if(source===null||index===source)return;list.splice(index,0,list.splice(source,1)[0]);saveLayout(k,list);draw()}
   box.append(wrap)
  })
 }
 return {find,overview,editor,actions,head,organize}
})()
