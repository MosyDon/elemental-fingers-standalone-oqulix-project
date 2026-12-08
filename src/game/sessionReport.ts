import type {Session} from './session'
import {encounters} from './encounters.ts'
export type SessionDates={start:string;end:string}
export function sessionReport(s:Session,dates:SessionDates){
  const o=s.battle.options,stats=s.stats,r=stats.reps,seconds=Math.floor(stats.time/1000)
  const adventure=o.mode==='Adventure'
  const fields:Record<string,string|number>={
    'Session start (UTC)':dates.start,'Session end (UTC)':dates.end,Mode:o.mode,
    Difficulty:adventure?o.difficulty:'',Spellcaster:o.character,'Practice target':adventure?'':encounters[o.stage].name,
    Outcome:s.ending,'Active seconds':Number((stats.time/1000).toFixed(3)),'Active duration':Math.floor(seconds/60)+'m '+seconds%60+'s',
    'Confirmed repetitions':Object.values(r).reduce((a,b)=>a+b,0),'Index contacts':r.index,'Middle contacts':r.middle,
    'Ring contacts':r.ring,'Little contacts':r.little,'Open palms':r.palm,'Closed fists':r.fist,
    'Individual attacks':stats.individual,'Combined attacks':stats.combos,'Successful blocks':stats.blocks,
    'Enemies defeated':stats.kills,'Total encounters':adventure?encounters.length:1,
    'Campaign progress':adventure?stats.kills+' of '+encounters.length+' cleared; stage '+(o.stage+1):'',
    'Damage dealt':stats.damage,'Healing':stats.healing
  }
  const row=(cells:(string|number)[])=>cells.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(',')
  return '\uFEFF'+row(Object.keys(fields))+'\r\n'+row(Object.values(fields))+'\r\n'
}
export function downloadReport(session:Session,dates:SessionDates){
  const url=URL.createObjectURL(new Blob([sessionReport(session,dates)],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download='elemental-fingers-session-'+dates.end.slice(0,19).replace(/[T:]/g,'-')+'.csv'
  document.body.append(link)
  try{link.click()}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
}

