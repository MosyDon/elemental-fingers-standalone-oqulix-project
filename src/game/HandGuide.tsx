import {memo} from 'react'
import {poses,type Pose} from '../gestures'
import {spells,recipes,type Element} from './combat'
import {Sigil} from './Sigil'

const fingers = [
  {pose:'index', x:34, tipX:27, tipY:17},
  {pose:'middle', x:46, tipX:44, tipY:8},
  {pose:'ring', x:58, tipX:61, tipY:13},
  {pose:'little', x:70, tipX:78, tipY:25}
] as const
const skin='#efd0a7', outline='#644a38', accent='#246e6a'
// Palm view. The highlighted finger folds toward the thumb while the other three stay open.
export const HandSign=memo(function HandSign({pose}:{pose:Pose}){
  const target=fingers.find(f=>f.pose===pose)
  function digit(d:string,active=false){
    return <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={d} stroke={outline} strokeWidth="12"/>
      <path d={d} stroke={active?'#86ccbc':skin} strokeWidth="9"/>
    </g>
  }
  return <svg className="hand-sign" viewBox="0 0 92 94" role="img" aria-label={spells[pose].input}>
    {fingers.map(({pose:id,x,tipX,tipY})=><g key={id}>
      {pose!=='fist'&&id!==pose&&digit('M'+x+' 52 Q'+x+' 38 '+tipX+' '+tipY)}
    </g>)}
    <path d="M29 45 Q34 39 42 42 Q52 38 59 42 Q68 38 75 46 L75 59 Q73 70 65 79 L64 88 Q51 93 38 88 L36 81 Q24 73 22 60 Q19 49 29 45Z" fill={skin} stroke={outline} strokeWidth="2"/>
    {pose==='fist'?<>
      {fingers.map(({x},i)=><g key={x}>{digit('M'+(x+1)+' '+(42+i)+' q-3 -10 -6 -2 l-1 11')}</g>)}
      {digit('M27 64 Q19 55 29 52 L53 51')}
    </>:target?<>
      {digit('M'+target.x+' 47 Q'+(target.x+2)+' 22 '+(target.x-7)+' 35 L'+(target.x-6)+' 48',true)}
      {digit('M28 69 Q14 57 24 56 L'+(target.x-6)+' 48',true)}
      <circle cx={target.x-6} cy="48" r="5.2" fill="#fff9df" stroke={accent} strokeWidth="2.7"/>
    </>:digit('M32 70 Q23 64 12 47')}
    <path d="M39 75 Q48 64 61 66" fill="none" stroke={outline} opacity=".55" strokeWidth="1.7"/>
  </svg>
})
export const GestureStrip=memo(function GestureStrip({active,suggestShield=false}:{active?:Pose;suggestShield?:boolean}){
  return <div className="sign-strip" aria-label="Hand signs">{poses.map(p=><div key={p} className={'sign-card'+(active===p?' recognized':'')+(p==='palm'&&suggestShield?' suggested':'')}>
    <HandSign pose={p}/><div><span className="sign-element" style={{color:spells[p].color}}><Sigil id={p}/>{p==='palm'?'Shield':spells[p].element}</span>
    <small>{spells[p].input}</small></div></div>)}</div>
})


function ElementIcon({id}:{id:Element}){
  return <span className="element-token" role="img" aria-label={spells[id].element} title={spells[id].element} style={{color:spells[id].color}}><Sigil id={id}/></span>
}
export const ComboGuide=memo(function ComboGuide({first}:{first:Element|null}){
  return <div className="combo-guide" role="status">
    <strong>{first?'Choose another element':'Choose an element'}</strong>
    {first?recipes.filter(r=>r.pair.includes(first)).map(r=><span className="combo-option" key={r.name}>
      <ElementIcon id={first}/> + <ElementIcon id={r.pair.find(p=>p!==first)!}/> → {r.name}
    </span>): (['index','middle','ring','little'] as const).map(p=><ElementIcon key={p} id={p}/>)}
  </div>
})
