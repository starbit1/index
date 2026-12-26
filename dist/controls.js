// Only known UI actions can be dispatched. No expressions are evaluated from markup.
document.addEventListener('change',e=>{
 const field=e.target.dataset.field,value=e.target.value
 if(field==='market'&&/^[0-5]$/.test(value))assetDetail(+value)
 if(field==='strategy')syncStrategy()
 if(field==='currency'&&Object.hasOwn(fx,value)){state.fx=value;save();draw()}
})
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-sb]')
 if(!button||button.disabled)return
 const [action,arg,market]=button.dataset.sb.split('-')
 const i=Number(arg)
 if(arg&&action!=='edit'&&action!=='hours'&&!/^[0-5]$/.test(arg))return
 switch(action){
 case 'profile':return profile()
 case 'hide':hide=!hide;sb.write('private',hide?'yes':'no');return draw()
 case 'close':return modal.close()
 case 'history':modal.close();return go(4)
 case 'clear':state=initial();save();modal.close();return go(0)
 case 'reset':return resetDemo()
 case 'select':return button.select()
 case 'advanced':return toggleAdvanced()
 case 'star':return toggleStar()
 case 'refresh':return refresh()
 case 'rule':return placeRule()
 case 'asset':return assetDetail(i)
 case 'tab':tab=i;return draw()
 case 'buy':case 'sell':return openOrder(0,i,action==='sell')
 case 'order':return openOrder(0,selected)
 case 'hours':if([1,6,24,48].includes(i)&&/^[0-5]$/.test(market)){hours=i;plot(+market)}return
 case 'candles':candles=!candles;return plot(i)
 case 'go':return go(i)
 case 'quick':return i<3?openOrder(i):go(i===3?5:4)
 case 'edit':if(['lite','pro','quick'].includes(arg))studio.editor(arg)
 }
})
function paintAllocation(){
 const wheel=document.querySelector('.donut')
 if(!wheel)return
 let p=0
 const slices=coins.map((_,i)=>i).filter(i=>val(i)>0).sort((a,b)=>val(b)-val(a)).map(i=>{
  const start=p;p+=val(i)/total()*100
  return coins[i][4]+' '+start+'% '+Math.max(start,p-.55)+'%, var(--surface) 0 '+p+'%'
 })
 wheel.style.background='conic-gradient('+(slices.join(',')||'var(--soft),var(--soft)')+')'
}
