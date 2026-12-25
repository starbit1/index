const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const state={qty:[2,0,0,0,0,200],history:[]},feeds=[{time:Date.now(),status:'Live'}],coins=[['BTC','Bitcoin',50]]
const scope={state,coins,feeds,modal:{open:false},document:{hidden:false,getElementById:()=>({})},setInterval(){},clearTimeout(){},setTimeout(){},$:()=>null,save(){},draw(){},page:5}
vm.runInNewContext(fs.readFileSync('dist/desk.js','utf8'),scope)
const rule=(kind,above,size,price)=>{state.rules=[{kind,above,size,price,i:0}];scope.evaluateRules()}
rule('Limit buy',false,1,49);assert.equal(state.rules.length,1)
coins[0][2]=48;scope.evaluateRules();assert.deepEqual(state.qty,[3,0,0,0,0,152])
rule('Stop loss',false,2,49);assert.deepEqual(state.qty,[1,0,0,0,0,248])
rule('Limit sell',true,2,42);assert.match(state.history[0].title,/Not filled/)
feeds[0].status='Delayed';rule('Alert above',true,0,40);assert.equal(state.rules.length,1)
feeds[0].status='Live';scope.evaluateRules();assert.equal(state.rules.length,0)
console.log('Paper orders, price alerts, insufficient balance and stale data checks passed.')
