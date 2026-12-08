export type Difficulty='Easy'|'Medium'|'Hard'
export type Mode='Adventure'|'Practice'
export type Character='male'|'female'
export type Options={mode:Mode;difficulty:Difficulty;stage:number;character:Character}
export const defaults:Options={mode:'Adventure',difficulty:'Easy',stage:0,character:'male'}
export const encounters=[
  {place:'The Forgotten Grove',name:'Thornling',title:'Keeper of the briars',scene:'grove',sprite:'thornling',story:'A thornbound sentinel stirs beneath the old arch. Raise a barrier when its thorns begin to glow.',moves:['Thorn Shot','Root Lash']},
  {place:'The Cinderwood',name:'Cinder Warden',title:'The emberbound guardian',scene:'cinderwood',sprite:'cinder-warden',story:'An ancient guardian burns from within. Watch its branches for falling embers and its bark for growing armor.',moves:['Cinderfall','Thorn Barrage','Bark Armor','Burning Roots']},
  {place:'The Obsidian Citadel',name:'Malakar',title:'The Ash Sovereign',scene:'citadel',sprite:'malakar',story:'Beyond the basalt gates waits the Ash Sovereign. Guard against his meteors and strike between his obsidian shields.',moves:['Infernal Meteor','Abyssal Flame','Obsidian Shield','Cataclysm']}
]
export function balance(stage:number,difficulty:Difficulty) {
  const level=['Easy','Medium','Hard'].indexOf(difficulty)
  return {hp:[180,220,260][level]+[-72,0,72][stage],damage:[18,22,25][level]+[-7,0,3][stage],
    interval:([12,10,8][level]+[3,0,-.5][stage])*1000,warning:[5000,4000,3000][level]}
}
export const isArmor=(move:string)=>move==='Bark Armor'||move==='Obsidian Shield'
export function movesFor(stage:number,difficulty:Difficulty) {
  const moves=encounters[stage].moves
  return difficulty==='Easy'?moves.slice(0,2):moves
}

