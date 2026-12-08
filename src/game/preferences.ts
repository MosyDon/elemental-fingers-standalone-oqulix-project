import {defaults,encounters,type Options} from './encounters.ts'
const key='guardian.preferences'
type Preferences={options:Options;preview:boolean}
export function readPreferences():Preferences{
  const fallback={options:{...defaults},preview:true}
  try {
    const data=JSON.parse(localStorage.getItem(key)??'null')
    if(!data||typeof data!=='object')return fallback
    const o=data.options??{}
    return {options:{
      character:o.character==='female'?'female':'male',
      mode:o.mode==='Practice'?'Practice':'Adventure',
      difficulty:['Easy','Medium','Hard'].includes(o.difficulty)?o.difficulty:defaults.difficulty,
      stage:Number.isInteger(o.stage)&&o.stage>=0&&o.stage<encounters.length?o.stage:defaults.stage
    },preview:typeof data.preview==='boolean'?data.preview:true}
  }catch{return fallback}
}
export function writePreferences(options:Options,preview:boolean){
  try{localStorage.setItem(key,JSON.stringify({options,preview}))}catch{/* Storage is optional. */}
}
export function shortcut(e:KeyboardEvent){
  if(e.repeat||e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return
  const el=e.target as HTMLElement|null
  if(el?.isContentEditable||el?.closest?.('input,select,textarea,[role="textbox"],[role="slider"]'))return
  const key=e.key.toLowerCase()
  if(key==='p'||key==='b'||key==='f'||key==='m')return key
}

