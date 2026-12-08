import test from 'node:test'
import assert from 'node:assert/strict'
import {newBattle,combat,warning,recipes,bossMax} from '../src/game/combat.ts'

const cast=(s,pose)=>combat(s,{type:'cast',pose})
const tick=(s,ms)=>combat(s,{type:'tick',ms})
for(const recipe of recipes) test(recipe.name+' works in either order after charging',()=>{
  for(const pair of [recipe.pair,[...recipe.pair].reverse()]) {
    let s={...newBattle(),player:60}
    s=cast(s,'fist')
    s=cast(s,pair[0])
    s=tick(s,10000)
    s=cast(s,'palm')
    s=tick(s,6000)
    s=cast(s,pair[1])
    assert.equal(s.cue.title,recipe.name)
    assert.equal(s.player,recipe.healing?90:60)
    assert.equal(s.boss,bossMax-12-(recipe.healing?12:36))
    assert.equal(s.energy,0)
    assert.equal(s.first,null)
  }
})
test('ordinary spells, repeated elements, barrier and recharge preserve deliberate combo order',()=>{
  let s=newBattle()
  for(const p of ['index','ring','fist','index','index','palm','fist']) s=cast(s,p)
  assert.equal(s.first,'index');assert.equal(s.boss,bossMax-48)
  assert.equal(cast(s,'middle').cue.title,'Steam Explosion')
})
test('warning precedes impact and barrier must cover the attack',()=>{
  const s=tick(newBattle(),11000)
  assert.ok(warning(s));assert.equal(s.cue.kind,'warn')
  assert.equal(tick(s,5000).cue.kind,'enemy')
  assert.equal(tick(cast(s,'palm'),5000).player,100)
  assert.equal(tick(cast(newBattle(),'palm'),16000).player,82)
})
test('victory and defeat are terminal and replay clears the encounter',()=>{
  for(const ending of ['victory','defeat']) {
    let s=newBattle()
    for(let i=0;i<16;i++) s=ending==='victory'?cast(s,'ring'):tick(s,16000)
    assert.equal(s.phase,ending)
    assert.equal(cast(s,'fist'),s)
    assert.equal(tick(s,5000),s)
    assert.deepEqual(combat(s,{type:'restart'}),newBattle())
  }
})

