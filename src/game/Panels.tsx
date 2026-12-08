import {memo,useState,type CSSProperties} from 'react'
import {poses,type Pose} from '../gestures'
import {recipes,spells} from './combat'
import type {Session} from './session'
import {encounters} from './encounters'
import {downloadReport,type SessionDates} from './sessionReport'
import {Sigil} from './Sigil'

function Pair({pair}:{pair:typeof recipes[number]['pair']}){return <i className="symbol-pair"><span className={pair[0]}><Sigil id={pair[0]}/></span><b>+</b><span className={pair[1]}><Sigil id={pair[1]}/></span></i>}

export const Spellbook=memo(function Spellbook({active}:{active?:Pose}){
  return <><p>Hold until the spell casts, then release before repeating.</p>
    <div className="cards">{poses.map(p=><div className={'card '+(p===active?'active':'')} style={{'--ink':spells[p].color} as CSSProperties} key={p}>
      <span className="gem"><Sigil id={p}/></span><div><strong>{spells[p].name}</strong><small>{spells[p].input}</small></div></div>)}</div>
    <h3>Elemental combinations</h3><p>Close your fist, release, then cast two different elements in either order. Your first element stays stored.</p>
    <div className="recipes">{recipes.map(r=><div key={r.name}><Pair pair={r.pair}/>
      <strong>{r.name}</strong><small>{r.pair.map(p=>spells[p].element).join(' + ')}{r.healing?' · up to 30 HP':''}</small></div>)}</div></>
})
export function Meter({value,max,label,name}:{value:number;max:number;label:string;name:string}){
  return <div className="meter"><div><small>{label}</small><span>{value} / {max} HP</span></div><strong>{name}</strong>
    <div className="healthtrack" role="meter" aria-label={name+' health'} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i className="trail" style={{width:value/max*100+'%'}}/><i style={{width:value/max*100+'%'}}/></div></div>
}
export function Results({game,dates,replay,menu}:{game:Session;dates:SessionDates;replay:()=>void;menu:()=>void}){
  const s=game.stats,o=game.battle.options,seconds=Math.floor(s.time/1000)
  const totals=[
    ['Active time',Math.floor(seconds/60)+'m '+seconds%60+'s'],['Confirmed repetitions',Object.values(s.reps).reduce((a,b)=>a+b,0)],
    ['Individual attacks',s.individual],['Combined attacks',s.combos],['Successful blocks',s.blocks],['Damage dealt',s.damage],['Health restored',s.healing],['Enemies defeated',s.kills]
  ]
  return <section className="resultspanel" style={{backgroundImage:'linear-gradient(90deg,#130e1bf5,#181324db),url(/art/'+encounters[o.stage].scene+'.png)'}}>
    <div className="eyebrow">{o.mode} · {o.mode==='Adventure'?o.difficulty+' · Stage '+(o.stage+1)+' of 3':'Training target'} · {encounters[o.stage].name}</div>
    <h1>{game.ending}</h1><p>{game.ending==='Guardian ascendant'?'Malakar has fallen. The guardian flame returns to the grove.':'Session results'}</p>
    <div className="statgrid">{totals.map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>
    <h3>Confirmed gestures</h3><div className="repstrip">{poses.map(p=><span key={p}>{spells[p].input} <b>{s.reps[p]}</b></span>)}</div>
    <div className="actions"><button className="primary" onClick={()=>downloadReport(game,dates)}>Download Session Report</button><button className="secondary" onClick={replay}>Replay</button><button className="secondary" onClick={menu}>Main menu</button></div>
  </section>
}
export function Grimoire(){
  const [page,setPage]=useState<'arts'|'combos'>('arts')
  return <><nav className="book-tabs" aria-label="Book pages">{(['arts','combos'] as const).map(p=><button key={p} aria-pressed={p===page} onClick={()=>setPage(p)}>{p==='arts'?'Elemental arts':'Combinations'}</button>)}</nav><div className="spread" data-page={page}>
    <section className="folio"><h3>Elemental arts</h3><p>Hold until the spell casts. Release before repeating.</p>
      <dl>{poses.map(p=><div key={p}><i className={"book-symbol "+p}><Sigil id={p}/></i><dt>{spells[p].name}</dt><dd>{spells[p].input}</dd></div>)}</dl>
    </section>
    <section className="folio"><h3>Confluences</h3><p>Close your fist to charge. Release, then cast both elements in either order.</p>
      <dl className="recipes">{recipes.map(r=><div key={r.name}><Pair pair={r.pair}/><dt>{r.name}</dt><dd>{r.pair.map(p=>spells[p].element).join(' + ')}</dd></div>)}</dl>
    </section></div></>
}
