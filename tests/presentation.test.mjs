import test from 'node:test'
import assert from 'node:assert/strict'
import {GameAudio} from '../src/game/audio.ts'
import {combat,newBattle} from '../src/game/combat.ts'

function audioFixture(){
  const audio=new GameAudio(),starts=[],stops=[]
  // Exercise the production scheduling and cancellation paths using a silent audio destination.
  const buffer={duration:2.25}
  audio.ctx={state:'running',currentTime:1,
    createBufferSource(){return {connect(){},disconnect(){},start(...args){starts.push(args)},stop(){stops.push(this);this.onended?.()}}},
    createGain(){return {connect(){},disconnect(){},gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){}}}}}
  audio.bus={}
  return {audio,buffer,starts,stops}
}
const flush=()=>new Promise(r=>setImmediate(r))
test('an audio decode completing after pause or exit cannot start a stale attack',async()=>{
  const {audio,buffer,starts}=audioFixture()
  let resolve
  audio.samples.set('fireball',new Promise(r=>{resolve=r}))
  audio.play({id:1,kind:'index',title:'Fireball'})
  audio.hush();resolve(buffer);await flush()
  assert.equal(starts.length,0)
})
test('sample playback respects mute, accounts for decoding delay and stops active voices',async()=>{
  const {audio,buffer,starts,stops}=audioFixture()
  audio.samples.set('thunderbolt',Promise.resolve(buffer))
  audio.play({id:1,kind:'ring',title:'Thunderbolt'})
  audio.ctx.currentTime+=.10
  await flush()
  assert.equal(starts.length,1);assert.ok(Math.abs(starts[0][1]-.1)<1e-6)
  audio.hush();assert.equal(stops.length,1);assert.equal(audio.sources.size,0)
  audio.bus={gain:{value:1}}
  audio.levels({mute:true,music:.4,sfx:.6})
  audio.play({id:2,kind:'ring',title:'Thunderbolt'});await flush()
  assert.equal(starts.length,1)
})
test('presentation ticks retain the resolved attack cue and do not charge damage twice',()=>{
  const start=newBattle(),hit=combat(start,{type:'cast',pose:'index'})
  let s=hit
  for(let i=0;i<20;i++)s=combat(s,{type:'tick',ms:90})
  assert.equal(s.cue,hit.cue);assert.equal(start.boss-s.boss,hit.cue.damage)
})

