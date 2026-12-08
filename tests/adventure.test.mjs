import test from 'node:test'
import assert from 'node:assert/strict'
import {balance,defaults,movesFor,encounters} from '../src/game/encounters.ts'
import {startSession,session} from '../src/game/session.ts'
import {combat,newBattle,recipes} from '../src/game/combat.ts'

const run=(s,...actions)=>actions.reduce(session,s)
const pause=(why,on)=>({type:'pause',why,on})
const obs=(gesture,event)=>({type:'observe',gesture,event})
const cast=p=>obs(p,p)
const tick=ms=>({type:'tick',ms})
function enter(s){return run(s,{type:'begin'},pause('tracking',false),obs('neutral'))}
function playing(o={}){return enter(startSession({...defaults,...o}))}

test('cosmetic selection and stage balance',()=>{
  for(const stage of [0,1,2])for(const difficulty of ['Easy','Medium','Hard']){
    const a=playing({stage,difficulty}),b=playing({stage,difficulty,character:'female'})
    assert.equal(a.battle.max,b.battle.max)
    assert.equal(run(a,cast('index')).battle.boss,run(b,cast('index')).battle.boss)
    assert.equal(a.battle.player,b.battle.player)
  }
  assert.deepEqual(['Easy','Medium','Hard'].map(d=>balance(1,d).interval),[12000,10000,8000])
  assert.deepEqual(['Easy','Medium','Hard'].map(d=>balance(1,d).hp),[180,220,260])
  assert.deepEqual(movesFor(2,'Hard'),encounters[2].moves)
  assert.ok(!movesFor(1,'Easy').includes('Bark Armor'))
})
test('enemy armor reduces actual damage, expires, and a ward blocks a strike',()=>{
  let s=playing({stage:1,difficulty:'Medium'})
  for(let i=0;i<3;i++)s=run(s,tick(10000))
  assert.equal(s.battle.cue.title,'Bark Armor raised')
  s=run(s,cast('index'))
  assert.equal(s.battle.cue.damage,4);assert.equal(s.stats.damage,4)
  s=run(s,tick(5500),cast('middle'))
  assert.equal(s.battle.cue.damage,12)
  s=run(s,cast('palm'),tick(4500));assert.equal(s.stats.blocks,1)
})
test('hard Malakar enrages once, attacks faster and hits harder',()=>{
  for(const difficulty of ['Easy','Medium','Hard']){
    let b={...newBattle({...defaults,stage:2,difficulty}),boss:Math.ceil(balance(2,difficulty).hp*.30)}
    b=combat(b,{type:'cast',pose:'index'})
    assert.equal(b.enraged,difficulty==='Hard')
    assert.equal(b.cue.enraged,difficulty==='Hard')
    const next=combat(b,{type:'tick',ms:b.untilAttack})
    assert.equal(next.untilAttack,balance(2,difficulty).interval*(difficulty==='Hard'?.82:1))
    assert.equal(next.cue.damage,balance(2,difficulty).damage+(difficulty==='Hard'?4:0))
  }
})
test('campaign requires rest and a fresh encounter start, restores HP, aggregates actual damage',()=>{
  let s=playing(),total=0
  for(let stage=0;stage<3;stage++){
    assert.equal(s.battle.options.stage,stage)
    assert.equal(s.battle.player,100)
    total+=s.battle.max
    s=run(s,tick(s.battle.untilAttack))
    assert.ok(s.battle.player<100)
    while(s.screen==='fight')s=run(s,cast('ring'))
    assert.equal(s.stats.kills,stage+1)
    assert.equal(s.stats.damage,total)
    if(stage===2)break
    assert.equal(s.screen,'rest')
    assert.equal(run(s,tick(30000),cast('index')),s)
    s=run(s,{type:'next'})
    assert.equal(s.screen,'intro')
    s=enter(s)
  }
  assert.equal(s.screen,'results');assert.equal(s.ending,'Guardian ascendant')
})
test('practice all enemies and both recipe orders: physical and spell counts remain separate',()=>{
  for(let stage=0;stage<3;stage++){
    let s=playing({stage,mode:'Practice'})
    for(const recipe of recipes)for(const order of [recipe.pair,[...recipe.pair].reverse()]){
      s=run(s,cast('fist'),cast(order[0]),cast('palm'),tick(60000),cast(order[1]))
      assert.equal(s.battle.cue.title,recipe.name)
    }
    assert.equal(s.stats.combos,12);assert.equal(s.stats.individual,12)
    assert.equal(s.stats.time,720000);assert.equal(s.stats.damage,0)
    assert.equal(s.battle.player,100);assert.equal(s.battle.boss,s.battle.max)
    assert.equal(Object.values(s.stats.reps).reduce((a,b)=>a+b),48)
    assert.equal(run(s,{type:'end'}).ending,'Practice complete')
    const fresh=startSession(s.battle.options)
    assert.equal(fresh.stats.time,0);assert.equal(fresh.stats.combos,0);assert.equal(fresh.battle.energy,0)
  }
})
test('overlapping manual, book and tracking pauses hold time, spells and stored element; require release',()=>{
  let s=run(playing(),cast('fist'),cast('index'),tick(500))
  for(const why of ['manual','book','tracking'])s=run(s,pause(why,true))
  for(const why of ['manual','book']){
    s=run(s,pause(why,false))
    assert.equal(run(s,tick(30000),cast('middle')),s)
  }
  s=run(s,pause('tracking',false),cast('middle'),cast('middle'))
  assert.equal(s.stats.time,500);assert.equal(s.stats.combos,0);assert.equal(s.battle.first,'index')
  s=run(s,obs('neutral'),cast('middle'))
  assert.equal(s.stats.combos,1);assert.equal(s.stats.reps.middle,1)
})
test('healing uses restored HP and final attack uses remaining enemy HP',()=>{
  let s=playing();s={...s,battle:{...s.battle,player:89,boss:14}}
  s=run(s,cast('fist'),cast('little'),cast('middle'))
  assert.equal(s.stats.healing,11);assert.equal(s.battle.cue.healing,11)
  assert.equal(s.battle.cue.damage,2);assert.equal(s.stats.damage,14)
})
test('defeat, deliberate end and replay reset all repetitions',()=>{
  let s=run(playing(),cast('index'))
  while(s.screen==='fight')s=run(s,tick(s.battle.untilAttack))
  assert.equal(s.ending,'Defeat');assert.equal(s.battle.player,0)
  assert.equal(run(s,cast('ring')),s)
  assert.equal(run(playing(),{type:'end'}).ending,'Adventure ended')
  assert.deepEqual(startSession(s.battle.options),startSession(defaults))
})

