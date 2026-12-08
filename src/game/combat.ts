import {balance,defaults,isArmor,movesFor,type Options} from './encounters.ts'
import type {Pose} from '../gestures'
export const spells = {
  index: {name:'Fireball', element:'Fire', input:'Thumb + index', color:'#ff9670'},
  middle: {name:'Water Blast', element:'Water', input:'Thumb + middle', color:'#77caff'},
  ring: {name:'Thunderbolt', element:'Lightning', input:'Thumb + ring', color:'#cdadff'},
  little: {name:'Nature Strike', element:'Nature', input:'Thumb + little', color:'#93d7a3'},
  palm: {name:'Protective Barrier', element:'Ward', input:'Open palm', color:'#8de5db'},
  fist: {name:'Magic Charge', element:'Charge', input:'Closed fist', color:'#eac484'}
} satisfies Record<Pose,{name:string; element:string; input:string; color:string}>
export type Element = Exclude<Pose,'palm'|'fist'>
export const recipes: {pair:[Element,Element]; name:string; healing?:boolean}[] = [
  {pair:['index','middle'],name:'Steam Explosion'}, {pair:['index','ring'],name:'Plasma Strike'},
  {pair:['middle','ring'],name:'Thunderstorm'}, {pair:['middle','little'],name:'Healing Bloom',healing:true},
  {pair:['index','little'],name:'Wildfire'}, {pair:['ring','little'],name:'Arcane Storm'}
]

export const bossMax=180, playerMax=100
export type Cue = {id:number; kind:Pose|'enemy'|'block'|'warn'|'armor'; title:string; combo?:Element; move?:string;
  damage?:number; healing?:number; shielded?:boolean; enraged?:boolean}
export type Battle = {
  phase:'battle'|'victory'|'defeat'; player:number; boss:number; energy:number; first:Element|null;
  shield:number; untilAttack:number; cue:Cue|null; options:Options; max:number; turn:number; armor:number; enraged:boolean
}
export type Action = {type:'restart'} | {type:'tick'; ms:number} | {type:'cast'; pose:Pose}
export function newBattle(options:Options={...defaults,stage:1}):Battle {
  const cfg=balance(options.stage,options.difficulty)
  return {phase:'battle',player:playerMax,boss:cfg.hp,max:cfg.hp,energy:0,first:null,shield:0,untilAttack:cfg.interval,
    cue:null,options,turn:0,armor:0,enraged:false}
}
function cue(s:Battle,kind:Cue['kind'],title:string):Cue {return {id:(s.cue?.id ?? 0)+1,kind,title}}
export const warning=(s:Battle)=>s.options.mode==='Adventure' && s.untilAttack<=balance(s.options.stage,s.options.difficulty).warning
export function nextMove(s:Battle) {
  const moves=movesFor(s.options.stage,s.options.difficulty)
  return moves[s.turn%moves.length]
}
export function combat(s:Battle,a:Action):Battle {
  if(a.type==='restart') return newBattle(s.options)
  if(s.phase!=='battle') return s
  const practice=s.options.mode==='Practice'
  if(a.type==='tick') {
    const untilAttack=s.untilAttack-a.ms,shield=Math.max(0,s.shield-a.ms),armor=Math.max(0,s.armor-a.ms)
    if(practice) return {...s,shield}
    const cfg=balance(s.options.stage,s.options.difficulty),move=nextMove(s)
    if(untilAttack>0) {
      const warn=untilAttack<=cfg.warning && !warning(s)
      return {...s,untilAttack,shield,armor,cue:warn?{...cue(s,'warn',move+' gathering'),move}:s.cue}
    }
    const interval=cfg.interval*(s.enraged ? 0.82 : 1)
    const step={...s,untilAttack:interval,shield,armor,turn:s.turn+1}
    if(isArmor(move)) return {...step,armor:5500,cue:{...cue(s,'armor',move+' raised'),move}}
    const blocked=s.shield>=s.untilAttack
    const damage=blocked?0:Math.min(s.player,cfg.damage+(s.enraged?4:0)+(move==='Cataclysm'?4:0))
    const player=s.player-damage
    return {...step,player,phase:player?'battle':'defeat',
      cue:{...cue(s,blocked?'block':'enemy',move),move,damage}}
  }
  const pose=a.pose
  if(pose==='palm') return {...s,shield:8000,cue:cue(s,pose,'Protective Barrier raised')}
  if(pose==='fist') return {...s,energy:100,cue:cue(s,pose,s.first?'Charge sustained':'Magic Charge ready')}
  let first=s.first,energy=s.energy,player=s.player,power=12
  const effect=cue(s,pose,spells[pose].name)
  if(energy===100) {
    if(!first) first=pose
    else if(first!==pose) {
      const recipe=recipes.find(r=>r.pair.includes(first!) && r.pair.includes(pose))!
      effect.title=recipe.name;effect.combo=first
      power=recipe.healing?12:36
      if(recipe.healing) {effect.healing=Math.min(playerMax-player,30);player+=effect.healing}
      first=null;energy=0
    }
  }
  effect.shielded=s.armor>0
  effect.damage=practice?0:Math.min(s.boss,effect.shielded?Math.ceil(power/3):power)
  const boss=s.boss-effect.damage
  const enraged=s.enraged || (!practice && s.options.stage===2 && s.options.difficulty==='Hard' && boss>0 && boss<s.max*.3)
  effect.enraged=enraged && !s.enraged
  return {...s,boss,player,first,energy,enraged,phase:boss?'battle':'victory',cue:effect}
}

