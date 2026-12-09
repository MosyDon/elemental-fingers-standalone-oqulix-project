import {useState} from 'react'
import {HandSign} from './HandGuide'
import {poses} from '../gestures'
import {recipes,spells} from './combat'
import type {Session} from './session'
import {encounters} from './encounters'
import {downloadReport,type SessionDates} from './sessionReport'
import {Sigil} from './Sigil'

function Pair({pair}:{pair:typeof recipes[number]['pair']}){return <i className="symbol-pair"><span className={pair[0]}><Sigil id={pair[0]}/></span><b>+</b><span className={pair[1]}><Sigil id={pair[1]}/></span></i>}

export function Meter({value,max,label,name}:{value:number;max:number;label:string;name:string}){
  return <div className="meter"><div><small>{label}</small><span>{value} / {max} HP</span></div><strong>{name}</strong>
    <div className="healthtrack" role="meter" aria-label={name+' health'} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i className="trail" style={{width:value/max*100+'%'}}/><i style={{width:value/max*100+'%'}}/></div></div>
}
export function Results({game,dates,replay,menu}:{game:Session;dates:SessionDates;replay:()=>void;menu:()=>void}){
  const s=game.stats,o=game.battle.options,seconds=Math.floor(s.time/1000)
  const totals=[
    ['Time played',Math.floor(seconds/60)+'m '+seconds%60+'s'],['Hand movements',Object.values(s.reps).reduce((a,b)=>a+b,0)],
    ['Individual attacks',s.individual],['Combined attacks',s.combos],['Successful blocks',s.blocks],['Damage dealt',s.damage],['Health restored',s.healing],['Enemies defeated',s.kills]
  ]
  return <section className="resultspanel" style={{backgroundImage:'linear-gradient(90deg,#130e1bf5,#181324db),url(/art/'+encounters[o.stage].scene+'.png)'}}>
    <div className="eyebrow">{o.mode} · {o.mode==='Adventure'?o.difficulty+' · Stage '+(o.stage+1)+' of 3':'Training target'} · {encounters[o.stage].name}</div>
    <h1>Session complete</h1><p>{o.mode==='Practice'?'Practice complete':game.ending==='Guardian ascendant'?'All three guardians cleared':s.kills+' of 3 guardians cleared'}</p>
    <div className="statgrid">{totals.slice(0,2).map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>
    <details className="session-detail"><summary>Session details</summary><p>{game.ending}</p><div className="statgrid">{totals.slice(2).map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div><h3>Hand movements</h3><div className="repstrip">{poses.map(p=><span key={p}>{spells[p].input} <b>{s.reps[p]}</b></span>)}</div></details>
    <div className="actions"><button className="primary" onClick={()=>downloadReport(game,dates)}>Download Session Report</button><button className="secondary" onClick={replay}>Replay</button><button className="secondary" onClick={menu}>Main menu</button></div>
  </section>
}
export function Grimoire(){
  const [page,setPage]=useState<'arts'|'combos'>('arts')
  return <><nav className="book-tabs" aria-label="Book pages">{(['arts','combos'] as const).map(p=><button key={p} aria-pressed={p===page} onClick={()=>setPage(p)}>{p==='arts'?'Elemental arts':'Combinations'}</button>)}</nav><div className="spread" data-page={page}>
    <section className="folio"><h3>Hand signs</h3><p>Copy, hold, then release.</p>
      <dl>{poses.map(p=><div className="illustrated-row" key={p}><HandSign pose={p}/><i className={"book-symbol "+p}><Sigil id={p}/></i><dt>{spells[p].name}</dt><dd>{spells[p].input}</dd></div>)}</dl>
    </section>
    <section className="folio"><h3>Combinations</h3><p className="combo-lesson"><HandSign pose="fist"/> Charge → two different elements</p>
      <dl className="recipes">{recipes.map(r=><div key={r.name}><Pair pair={r.pair}/><dt>{r.name}</dt><dd>{r.pair.map(p=>spells[p].element).join(' + ')}</dd></div>)}</dl>
    </section></div><footer className="help-keys">P · Pause　 B · Spellbook　 F · Fullscreen　 M · Mute　 Esc · Close</footer></>
}
