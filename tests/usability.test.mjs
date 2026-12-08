import test from 'node:test'
import assert from 'node:assert/strict'
import {readPreferences,writePreferences,shortcut} from '../src/game/preferences.ts'
import {sessionReport} from '../src/game/sessionReport.ts'
import {startSession,session} from '../src/game/session.ts'
import {defaults} from '../src/game/encounters.ts'

test('preferences survive refresh and tolerate damaged or unavailable storage',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let stored=null
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>stored,setItem:(_,v)=>stored=v}})
    const options={character:'female',difficulty:'Hard',mode:'Practice',stage:2}
    writePreferences(options,false)
    assert.deepEqual(readPreferences(),{options,preview:false})
    for(const bad of ['{','null','{"options":{"difficulty":3,"stage":99},"preview":"yes"}']){
      stored=bad
      assert.deepEqual(readPreferences(),{options:defaults,preview:true})
    }
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('denied')}})
    assert.deepEqual(readPreferences(),{options:defaults,preview:true})
    writePreferences(options,false)
  }finally{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage}
})
test('interface keys ignore repeats, input controls and native key combinations',()=>{
  for(const key of ['p','b','f','m'])assert.equal(shortcut({key}),key)
  for(const extra of [{repeat:true},{ctrlKey:true},{shiftKey:true},{target:{isContentEditable:true}},{target:{closest:()=>true}},{key:'Escape'},{key:'1'}])assert.equal(shortcut({key:'p',...extra}),undefined)
})
test('canceling an end request preserves other pauses, statistics and the held gesture guard',()=>{
  let s=session(startSession(defaults),{type:'begin'})
  const run=a=>s=session(s,a)
  for(const why of ['manual','end'])run({type:'pause',why,on:true})
  run({type:'pause',why:'end',on:false})
  assert.deepEqual(s.pauses,['tracking','manual'])
  for(const why of s.pauses)run({type:'pause',why,on:false})
  run({type:'observe',gesture:'neutral'})
  run({type:'observe',gesture:'fist',event:'fist'})
  for(const on of [true,false])run({type:'pause',why:'end',on})
  run({type:'observe',gesture:'fist',held:'fist',event:'fist'})
  assert.equal(s.stats.reps.fist,1)
  assert.equal(s.battle.energy,100)
})
test('CSV separates gesture repetitions from spells, uses session timestamps and quotes fields',()=>{
  const dates={start:'2026-12-09T01:30:00Z',end:'2026-12-09T01:30:05Z'}
  let s=startSession({...defaults,mode:'Practice',stage:2})
  for(const a of [{type:'begin'},{type:'pause',why:'tracking',on:false},{type:'observe',gesture:'neutral'},...['fist','index','middle'].map(event=>({type:'observe',gesture:event,event})),{type:'tick',ms:1250},{type:'end'}])s=session(s,a)
  const csv=sessionReport(s,dates)
  const [head,row]=csv.slice(1).trimEnd().split('\r\n').map(line=>line.slice(1,-1).split('","'))
  const data=Object.fromEntries(head.map((h,i)=>[h,row[i]]))
  assert.equal(csv.charCodeAt(0),0xfeff)
  assert.equal(data['Session start (UTC)'],dates.start)
  assert.equal(data['Session end (UTC)'],dates.end)
  assert.equal(data['Confirmed repetitions'],'3')
  assert.equal(data['Individual attacks'],'1')
  assert.equal(data['Combined attacks'],'1')
  assert.equal(data['Active seconds'],'1.25')
  assert.equal(data['Practice target'],'Malakar')
  assert.equal(data.Difficulty,'')
  assert.equal(data.Outcome,'Practice complete')
  assert.ok(sessionReport({...s,ending:'One, "two"\nthree'},dates).includes('"One, ""two""\nthree"'))
})

