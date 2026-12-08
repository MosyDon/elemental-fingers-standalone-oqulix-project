import type {CSSProperties,ReactNode} from 'react'
import {encounters} from './encounters'
import type {Session} from './session'
import {Sigil} from './Sigil'
import {Effects} from './Effects'
import {warning,spells} from './combat'

export function Arena({title=false,game,children}:{title?:boolean;game?:Session;children:ReactNode}){
  const b=game?.battle,stage=b?.options.stage??1,e=encounters[stage],cue=b?.cue
  const attacking=cue && cue.kind in spells && cue.damage!==undefined
  const light=attacking?spells[cue.kind as keyof typeof spells].color:'#f7aa6b'
  const finished=b?.phase==='victory'
  const paused=game?.screen==='fight'&&!!game.pauses.length
  return <section style={{'--hit-light':light} as CSSProperties} className={'arena stage-'+stage+' '+(title?'cover':'playing')+(finished?' fallen':'')+(b?.enraged?' enraged':'')+(paused?' frozen':'')} aria-label={e.place+' battlefield'}>
    <div className="landscape" style={{backgroundImage:'url(/art/'+e.scene+'.png)'}}/><div className="mist"/>
    {!title&&<div className={'figure caster '+(b?.energy===100?'charged ':'')+(cue?.kind==='enemy'?'wounded':'')}><img key={cue?.id} className={cue?.kind==='enemy'?'recoil':cue?.kind==='warn'||cue?.kind==='block'?'':'casting'} src={'/art/'+b?.options.character+'.png'} alt="Spellweaver"/></div>}
    <div className={'figure boss '+(b&&warning(b)&&game?.screen==='fight'?'preparing':'')}><img key={cue?.id} className={attacking?'recoil':cue?.kind==='enemy'||cue?.kind==='block'?'casting':''} src={'/art/'+e.sprite+'.png'} alt={e.name}/></div>
    <div className="sparks" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{left:(i*37%100)+'%',top:(35+i*13%60)+'%',animationDelay:-(i%7)+'s'}}/>)}</div><div className="ground"/>
    {!!b?.shield&&<div className="ward"><Sigil id="palm"/></div>}
    {!!b?.armor&&<div className="bossarmor"><Sigil id="palm"/></div>}
    {game&&<Effects effects={game.effects} time={game.stats.time}/>}
    {game?.effects.map(f=><div key={f.id} className={'floatset '+(f.combo?'major':'')}>
      {(f.damage!==undefined||f.kind==='block')&&<b className={'floatnum '+(f.kind==='enemy'||f.kind==='block'?'onplayer':'onboss')}>{f.kind==='block'?'BLOCKED':b?.options.mode==='Practice'?'HIT':(f.shielded?'SHIELDED · ':'')+'−'+f.damage}</b>}
      {f.healing!==undefined&&<b className="floatnum onplayer heal">+{f.healing} HP</b>}
    </div>)}
    {children}</section>
}
