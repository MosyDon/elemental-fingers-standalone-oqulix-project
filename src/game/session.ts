import {combat,newBattle,type Battle,type Cue} from './combat.ts'
import type {Options} from './encounters.ts'
import type {Gesture,Pose} from '../gestures'
export type Pause='manual'|'book'|'tracking'|'hidden'|'audio'|'end'|'reset'
export type Session={
  battle:Battle; pauses:Pause[]; screen:'intro'|'fight'|'rest'|'results'; ending:string
  guard:'sample'|Pose|null; stats:{time:number;reps:Record<Pose,number>;individual:number;combos:number;blocks:number;damage:number;healing:number;kills:number}
  effects:(Cue & {at:number})[]
}
export function startSession(options:Options):Session {
  return {battle:newBattle(options),pauses:['tracking'],screen:'intro',ending:'',guard:'sample',effects:[],
    stats:{time:0,reps:{index:0,middle:0,ring:0,little:0,palm:0,fist:0},individual:0,combos:0,blocks:0,damage:0,healing:0,kills:0}}
}
export type Command={type:'begin'|'next'|'end'}|{type:'pause';why:Pause;on:boolean}|{type:'tick';ms:number}
  |{type:'observe';gesture:Gesture;held?:Pose|null;event?:Pose}
export function session(s:Session,a:Command):Session {
  if(a.type==='end') return {...s,screen:'results',ending:s.battle.options.mode==='Practice'?'Practice complete':'Adventure ended',effects:[]}
  if(a.type==='next' && s.screen==='rest') return {...s,screen:'intro',battle:newBattle({...s.battle.options,stage:s.battle.options.stage+1}),effects:[],pauses:['tracking'],guard:'sample'}
  if(a.type==='begin' && s.screen==='intro') return {...s,screen:'fight'}
  if(s.screen!=='fight') return s
  if(a.type==='pause'){
    if(s.pauses.includes(a.why)===a.on)return s
    return {...s,pauses:a.on?[...s.pauses,a.why]:s.pauses.filter(p=>p!==a.why),guard:'sample',effects:[]}
  }
  if(s.pauses.length)return s
  let battle:Battle,stats=s.stats
  if(a.type==='observe'){
    const current=a.held ?? a.gesture
    if(s.guard==='sample')return {...s,guard:current==='neutral'?null:current}
    if(s.guard && (current===s.guard || a.gesture===s.guard))return s
    if(!a.event)return s.guard?{...s,guard:null}:s
    battle=combat(s.battle,{type:'cast',pose:a.event})
    stats={...stats,reps:{...stats.reps,[a.event]:stats.reps[a.event]+1}}
  }else if(a.type==='tick'){
    battle=combat(s.battle,a)
    stats={...stats,time:stats.time+a.ms}
  }else return s
  let effects=s.effects.filter(f=>stats.time-f.at<1650),screen=s.screen as Session['screen'],ending=''
  const c=battle.cue
  if(c && c!==s.battle.cue){
    effects=[...effects.slice(-9),{...c,at:stats.time}]
    const attack=c.kind==='index'||c.kind==='middle'||c.kind==='ring'||c.kind==='little'
    stats={...stats,damage:stats.damage+(attack?(c.damage??0):0),healing:stats.healing+(c.healing??0),
      individual:stats.individual+Number(attack&&!c.combo),combos:stats.combos+Number(!!c.combo),blocks:stats.blocks+Number(c.kind==='block')}
    if(battle.phase==='victory'){
      stats.kills++;screen=battle.options.stage===2?'results':'rest';ending='Guardian ascendant'
    }else if(battle.phase==='defeat'){screen='results';ending='Defeat'}
  }
  return {...s,battle,stats,effects,screen,ending,guard:a.type==='observe'?null:s.guard}
}
