const starMenu=(()=>{
 const labels=['Overview','Markets','Trade','Demo wallet','Activity','Charts','P2P','Wallet','Pay']
 const defaults=[0,1,2,6,7],key='starbit.menu.v1'
 let pins=[...defaults]
 try{
 const saved=JSON.parse(localStorage.getItem(key))
 if(Array.isArray(saved)&&saved.length>=1&&saved.length<=5&&new Set(saved).size===saved.length&&saved.every(n=>Number.isInteger(n)&&n>=0&&n<labels.length))pins=saved
 }catch{}
 function button(label,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b
 }
 function visit(n){
  if(modal.open)modal.close()
  if(n===8)location.href='business.html'
  else if(n===7)location.href='wallet.html'
  else if(n===6)location.href='members.html'
  else go(n)
 }
 function render(){
  const nav=document.querySelector('.head nav')
  const buttons=pins.map(n=>{
   const b=button(n===3?'Demo':n===0?'Home':labels[n],()=>visit(n))
   if(page===n){b.className='on';b.setAttribute('aria-current','page')}
   return b
  })
  const more=button('More',openMenu)
  if(!pins.includes(page))more.className='on'
  for(const b of [...buttons,more])if(window.sb)b.insertAdjacentHTML('afterbegin',sb.glyph(b.textContent))
  nav.replaceChildren(...buttons)
  const trigger=document.getElementById("moreMenu");if(trigger)trigger.onclick=openMenu
 }
 function openMenu(){
  show('Menu','<div id="menuItems"></div><div class=pref2><button class=plain id=estimate>Currency calculator</button><button data-extra="learn" class=plain>Learn</button><button class=plain data-extra="help">Help</button></div><button class="cta" id="editMenu">Customize menu</button>')
  const list=document.getElementById('menuItems')
  for(const n of [...pins,...labels.map((_,i)=>i).filter(n=>!pins.includes(n))]){
   const b=button(labels[n],()=>visit(n));if(n===page)b.className='selected'
   list.append(b)
  }
  document.getElementById('editMenu').onclick=()=>editor([...pins])
  document.getElementById('estimate').onclick=()=>{
   const options=Object.keys(fx).map(k=>'<option>'+k+'</option>').join('')
   show('Currency calculator','<p>Compare estimated Caribbean currency values. No money is sent.</p><label>Amount<input type=number min=0 id=estimateAmount class=field value=100></label><div class=row><label>From<select class=field id=fxFrom>'+options+'</select></label><label>To<select class=field id=fxTo>'+options+'</select></label></div><h2 id=estimateResult role=status></h2><p>Fixed practice rates exclude fees. Local bank transfers, cash collection and remittances are unavailable.</p>')
   $('#fxFrom').value='USD';$('#fxTo').value=state.fx==='USD'?'XCD':state.fx
   const calculate=()=>{
    const n=Number($('#estimateAmount').value)
    $('#estimateResult').textContent=n>0&&n<=1e9?'≈ '+num(n*fx[$('#fxTo').value]/fx[$('#fxFrom').value])+' '+$('#fxTo').value:'Enter an amount up to 1 billion.'
   }
   modal.oninput=calculate;calculate()
  }
 }
 function editor(draft){
  show('Customize menu','<p id="pinCount"></p><div id="menuRows"></div><div class="menuBottom"><button id="resetPins">Restore defaults</button><button id="savePins">Save menu</button></div><p role="status" id="pinError"></p>')
  const list=document.getElementById('menuRows')
  function redraw(focus){
   list.replaceChildren()
   document.getElementById('pinCount').textContent=draft.length+' of 5 pinned · Unpinned screens stay in More. Saved on this browser.'
   for(const n of [...draft,...labels.map((_,i)=>i).filter(n=>!draft.includes(n))]){
    const i=draft.indexOf(n),row=document.createElement('div')
    const toggle=button((i<0?'+ ':'✓ ')+labels[n],()=>{if(i<0)draft.push(n);else draft.splice(i,1);redraw(n)})
    toggle.disabled=i<0?draft.length===5:draft.length===1
    toggle.setAttribute('aria-pressed',String(i>=0));row.append(toggle)
    if(i>=0)for(const step of [-1,1]){
      const move=button(step<0?'↑':'↓',()=>{draft.splice(i,1);draft.splice(i+step,0,n);redraw(n)})
      move.setAttribute('aria-label','Move '+labels[n]+(step<0?' up':' down'))
      move.disabled=i+step<0||i+step>=draft.length;row.append(move)
    }
    list.append(row)
    if(n===focus)toggle.focus({preventScroll:true})
   }
  }
  document.getElementById('resetPins').onclick=()=>{draft=[...defaults];redraw()}
  document.getElementById('savePins').onclick=()=>{
   try{localStorage.setItem(key,JSON.stringify(draft))}catch{document.getElementById('pinError').textContent='Browser storage unavailable. Allow local storage to save.';return}
   pins=[...draft];render();modal.close()
  }
  redraw()
 }
 return {render}
})()
