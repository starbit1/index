import {answer} from './nova-model.mjs'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
const c={markets:[{symbol:'BTC',name:'Bitcoin',price:300,qty:1,fresh:true,hour:250,change:-3},{symbol:'ETH',name:'Ethereum',price:50,qty:2,fresh:true,hour:50,change:4}]}
assert.match(answer('Portfolio breakdown',c).text,/75.0%.*\n.*7.50%/)
assert.match(answer('my holdings',{...c,hidden:true}).text,/hidden/)
assert.match(answer('compare BTC and ETH',c).text,/BTC.*20.00%\nETH/)
assert.equal(answer('market snapshot',c,1).index,1)
assert.match(answer('wallet changes',{samples:[{eth:1,usdc:5,date:0},{eth:2,usdc:3,date:60000}]}).text,/-2.00 USDC/)
assert.equal(answer('Guaranteed 10% daily on BTC',c).risk,true)
assert.equal(answer('send recovery phrase',c).risk,true)
assert.equal(answer('request USDC',c).link,'receive')
c.markets[0].fresh=false
assert.doesNotMatch(answer('BTC',c).text,/300/)
assert.match(answer('portfolio',c).text,/Waiting/)
const {window:w}=new JSDOM('<body>',{url:'https://starbit.family/',runScripts:'outside-only'})
w.novaSnapshot=()=>c
w.eval(readFileSync('dist/nova.js','utf8'))
const $=s=>w.document.querySelector(s)
$('#nova').showModal=()=>{}
$('#guide').click()
$('#nova input').value='<img src=x onerror=alert(1)>'
$('#nova form').requestSubmit()
assert.equal($('#novaLog img'),null)
$('#nova').dispatchEvent(new w.Event('close'))
assert.equal($('.prompt'),null)
assert.equal(w.localStorage.length,0)
console.log('Nova privacy, risk, DOM, market and allocation tests passed')
c.markets[0].fresh=true
c.markets[0].closes=[400,...Array(288).fill(300)]
assert.match(answer('24h drawdown',c).text,/-25.00%/)
assert.match(answer('What if BTC drops 10%?',c).text,/-7.50%/)
assert.doesNotMatch(answer('What if BTC drops 10%?',{...c,hidden:true}).text,/USD/)
