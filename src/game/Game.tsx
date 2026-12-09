import {useEffect,useEffectEvent,useRef,useState} from 'react'
import {GestureStrip,ComboGuide} from './HandGuide'
import {Arena} from './Arena'
import {GameAudio,savedMix,type Theme} from './audio'
import {Sigil} from './Sigil'
import {nextMove,warning} from './combat'
import {balance,encounters,isArmor,type Options,type Difficulty} from './encounters'
import {Meter,Results,Grimoire} from './Panels'
import {useAdventure} from './useAdventure'
import {readPreferences,writePreferences,shortcut} from './preferences'
import './game.css'
import './adventure.css'
import './cinematic.css'
import './patient.css'

export default function Game(){
  const {game,dates,start,leave,control,video,feedback,error,reconnect}=useAdventure()
  const [page,setPage]=useState<'title'|'character'|'mode'>('title')
  const [saved]=useState(readPreferences)
  const [options,choose]=useState<Options>(saved.options)
  const [panel,setPanel]=useState<'book'|'audio'|'end'|'reset'|null>(null),dialog=useRef<HTMLDialogElement>(null)
  const [preview,setPreview]=useState(saved.preview),[full,setFull]=useState(false),[notice,setNotice]=useState('')
  const [mix,setMix]=useState(savedMix),audio=useRef<GameAudio|null>(null),root=useRef<HTMLDivElement>(null)
  const [report,setReport]=useState(false)
  const b=game?.battle,screen=game?.screen,fight=screen==='fight',e=encounters[b?.options.stage??1]
  const paused=!!game?.pauses.length,manual=game?.pauses.includes('manual'),lost=game?.pauses.includes('tracking')
  const theme:Theme|null=fight?(paused?null:b!.enraged?'enrage':b!.options.stage===2?'citadel':'forest'):screen==='results'||screen==='rest'?null:'menu'
  function unlock(){
    if(audio.current)return
    audio.current=new GameAudio();audio.current.unlock();audio.current.levels(mix);audio.current.music(theme)
  }
  useEffect(()=>writePreferences(options,preview),[options,preview])
  useEffect(()=>()=>audio.current?.dispose(),[])
  useEffect(()=>{audio.current?.levels(mix);try{localStorage.setItem('guardian.mix',JSON.stringify(mix))}catch{}},[mix])
  useEffect(()=>{audio.current?.music(theme);if(fight&&paused)audio.current?.hush()},[theme,fight,paused])
  const cue=b?.cue
  useEffect(()=>{
    if(!cue || (fight&&paused))return
    audio.current?.play(cue)
    if(cue.enraged)audio.current?.chime('enrage')
  },[cue])
  const shieldUp=!!b?.shield,prevShield=useRef(false)
  useEffect(()=>{if(prevShield.current&&!shieldUp&&fight)audio.current?.chime('expire');prevShield.current=shieldUp},[shieldUp,fight])
  useEffect(()=>{
    setReport(false)
    if(!game)return
    if(screen==='intro')audio.current?.hush()
    if(screen==='rest')audio.current?.chime('rest')
    if(screen==='results'){
      if(b?.phase==='battle')audio.current?.hush()
      audio.current?.chime(game.ending==='Defeat'?'defeat':game.ending==='Guardian ascendant'?'victory':'rest')
      const t=setTimeout(()=>setReport(true),b?.phase==='battle'?0:1200);return ()=>clearTimeout(t)
    }
  },[screen])
  useEffect(()=>{
    const sync=()=>setFull(document.fullscreenElement===root.current)
    document.addEventListener('fullscreenchange',sync);return ()=>document.removeEventListener('fullscreenchange',sync)
  },[])
  useEffect(()=>{if(panel)dialog.current?.showModal();else dialog.current?.close()},[panel])
  useEffect(()=>{
    // Decode the selected character and upcoming scenery during menu/rest time.
    if(fight)return
    const index=game?Math.min(2,game.battle.options.stage+(screen==='rest'?1:0)):options.mode==='Practice'?options.stage:0
    for(const asset of [options.character,encounters[index].scene,encounters[index].sprite]){const img=new Image();img.src='/art/'+asset+'.png';void img.decode().catch(()=>{})}
  },[page,fight,screen,options.character,options.stage,options.mode])
  function openPanel(value:NonNullable<typeof panel>){control({type:'pause',why:value,on:true});setPanel(value)}
  function closePanel(){if(panel)control({type:'pause',why:panel,on:false});setPanel(null)}
  function home(){audio.current?.hush();leave();setPage('title')}
  function begin(){audio.current?.hush();start({...options,stage:options.mode==='Practice'?options.stage:0})}
  function nav(to:typeof page){setPage(to);audio.current?.chime('ui')}
  async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await root.current?.requestFullscreen();setNotice('')}catch{setNotice('Fullscreen is unavailable in this browser window.')}}
  const handleKey=useEffectEvent((event:KeyboardEvent)=>{
    const key=shortcut(event)
    if(!key)return
    if(panel){
      if(key==='b'&&panel==='book'){event.preventDefault();closePanel()}
      return
    }
    if(key==='p'&&!fight)return
    event.preventDefault();unlock()
    if(key==='p')control({type:'pause',why:'manual',on:!manual})
    else if(key==='b')openPanel('book')
    else if(key==='f')void fullscreen()
    else setMix(v=>({...v,mute:!v.mute}))
  })
  useEffect(()=>{
    const listener=(event:KeyboardEvent)=>handleKey(event)
    window.addEventListener('keydown',listener)
    return ()=>window.removeEventListener('keydown',listener)
  },[])
  function finish(){
    closePanel()
    if(panel==='reset')begin()
    else control({type:'end'})
  }
  const confirming=panel==='end'||panel==='reset'
  const panelTitle=panel==='end'?'End this session?':panel==='reset'?'Reset practice?':panel==='audio'?'Audio settings':'Spellbook'
  const hand=feedback.gesture

  const status=game&&b?(b.enraged?'Enraged · ':'')+(warning(b)?nextMove(b)+(isArmor(nextMove(b))?' · armor forming':' incoming · open palm to guard'):b.armor?'Enemy shield · reduced damage':cue?.title??'Ready to cast'):''
  return <div className="game" onPointerDownCapture={unlock} onKeyDownCapture={unlock}>
    <div className="game-viewport" ref={root}><header className="top"><div className="brandmark"><Sigil id="crest"/><span>Elemental Fingers</span></div><nav>
      {fight&&<><button className="navbtn" onClick={()=>control({type:'pause',why:'manual',on:!manual})}>{manual?'Resume':'Pause'}</button>
        <button className="navbtn" onClick={()=>setPreview(v=>!v)}>{preview?'Hide webcam':'Show webcam'}</button></>}
      <button className="navbtn" onClick={()=>openPanel('book')}><Sigil id="book"/>Spellbook</button>
      <button className="navbtn" onClick={()=>openPanel('audio')}><Sigil id={mix.mute?'mute':'sound'}/>Audio</button>
      <button className="navbtn" onClick={fullscreen}>{full?'Exit fullscreen':'Fullscreen'}</button></nav></header>
    {notice&&<p role="status">{notice}</p>}
    <main className="shell">
    {!game && page==='title'&&<Arena title><div className="coverwash"/><div className="hero"><div className="eyebrow"><i/>Rise of the Elemental Guardian</div>
      <h1>Elemental<br/><em>Fingers</em></h1><p>Cast spells with your fingertips.</p>
      <div className="actions"><button className="primary" onClick={()=>{choose({...options,mode:'Adventure'});nav('character')}}>Start adventure</button><button className="secondary" onClick={()=>{choose({...options,mode:'Practice'});nav('character')}}>Practice</button></div><button className="textbtn" onClick={()=>openPanel('book')}>How to play</button></div></Arena>}
    {!game && page==='character'&&<section className="setup"><div className="eyebrow">Rise of the Elemental Guardian</div><h1>Choose your Spellweaver</h1>
      <div className="portraits">{(['male','female'] as const).map(c=><button className={'portrait '+(options.character===c?'selected':'')} aria-pressed={options.character===c} key={c} onClick={()=>choose({...options,character:c})}>
        <img src={'/art/'+c+'.png'} alt=""/><span>{c==='male'?'Male':'Female'} Spellweaver {options.character===c?'✧':''}</span></button>)}</div>
      <div className="actions"><button className="primary" onClick={()=>nav('mode')}>Continue ⟶</button><button className="secondary" onClick={()=>nav('title')}>Back</button></div></section>}
    {!game && page==='mode'&&<section className="setup"><h1>Choose your session</h1>
      <div className="choices">{(['Adventure','Practice'] as const).map(m=><button key={m} aria-pressed={options.mode===m} onClick={()=>choose({...options,mode:m})}><strong>{m}</strong><small>{m==='Adventure'?'Meet three guardians':'Play at your own pace'}</small></button>)}</div>
      <h3>{options.mode==='Adventure'?'Difficulty':'Training target'}</h3>
      <div className="choices">{options.mode==='Adventure'?(['Easy','Medium','Hard'] as Difficulty[]).map((d,i)=><button key={d} aria-pressed={options.difficulty===d} onClick={()=>choose({...options,difficulty:d})}><strong>{d}</strong><small>{['More time to respond','Varied attacks','Faster challenges'][i]}</small></button>):
        encounters.map((target,i)=><button key={target.name} aria-pressed={options.stage===i} onClick={()=>choose({...options,stage:i})}><img src={'/art/'+target.sprite+'.png'} alt=""/><strong>{target.name}</strong><small>{target.place}</small></button>)}</div>
      <div className="actions"><button className="primary" onClick={begin}>Continue ⟶</button><button className="secondary" onClick={()=>nav('character')}>Back</button></div></section>}
    {game&&b&&(screen!=='results'||!report)&&<><Arena game={game}>
      {(fight||screen==='rest')&&<div className="battlehead"><Meter label="Player" name="Spellweaver" value={b.player} max={100}/>
        <div className="stageid"><small>{b.options.mode==='Practice'?'Practice':'Stage '+(b.options.stage+1)+' / 3 · '+b.options.difficulty}</small>{e.place}</div>
        <Meter label={e.title} name={e.name} value={b.boss} max={b.max}/></div>}
      {screen==='intro'&&<><div className="coverwash"/><div className="hero intro"><div className="eyebrow">{b.options.mode==='Practice'?'Training ground':'Encounter '+(b.options.stage+1)+' of 3'} · {e.place}</div>
        <h2>{e.name}</h2>{!game.stats.kills&&<><p className="guide-instruction">Hold to cast. Release to repeat.</p><GestureStrip/></>}
        <p className="privacy">Your camera works locally. Footage is never recorded or uploaded.</p>
        <div className="actions"><button className="primary" onClick={()=>control({type:'begin'})}>Enable camera & play</button><button className="secondary" onClick={()=>openPanel('book')}>How to Play</button></div><button className="textbtn" onClick={()=>game.stats.kills||game.stats.time?openPanel('end'):home()}>Main menu</button></div></>}
      {fight&&(warning(b)?<div className="combatline attack-warning"><div role="status"><small>{isArmor(nextMove(b))?'Enemy defense':'Incoming attack'}</small><strong>{nextMove(b)}</strong></div><span>{isArmor(nextMove(b))?'Armor forming':'Raise Barrier'} · {Math.ceil(b.untilAttack/1000)}s</span><progress aria-label="Time until enemy action" max={balance(b.options.stage,b.options.difficulty).warning} value={b.untilAttack}/></div>:<div className="combatline" role="status">{status}</div>)}
      {fight&&(lost||manual)&&!panel&&<div className="veil"><div className="modalbox"><div className="eyebrow">Battle paused</div><h2>{manual?'Time to rest':error?'Camera unavailable':'Find your stance'}</h2>
        <p>{manual?'Resume when you’re ready.':error||'Allow webcam access and show one whole hand to continue.'}</p>
        {manual&&<button className="primary" onClick={()=>control({type:'pause',why:'manual',on:false})}>Resume battle</button>}
        {error&&<button className="primary" onClick={reconnect}>Retry camera</button>}
        <button className="textbtn" onClick={()=>openPanel('end')}>End session</button></div></div>}
      {screen==='rest'&&<div className="veil resting"><div className="modalbox"><div className="eyebrow">Stage {b.options.stage+1} cleared</div><h2>{e.name} challenge complete</h2><p>Rest your hand. Your health will be restored before the next encounter.</p>
        <button className="primary" onClick={()=>control({type:'next'})}>Continue to {encounters[b.options.stage+1].place}</button><button className="textbtn" onClick={()=>openPanel('end')}>End session</button></div></div>}
    </Arena>
    </>}
    <div className="guidance-dock">
      {fight&&b&&<GestureStrip active={hand&&hand!=='neutral'?hand:undefined} suggestShield={!paused&&warning(b)&&!isArmor(nextMove(b))}/>}
    <video className={fight&&preview&&!error?'cam visible':'cam'} ref={video} autoPlay playsInline muted aria-label="Mirrored webcam preview"/>
    </div>
    {fight&&b&&<div className="sessionactions">{b.energy>0&&<ComboGuide first={b.first}/>}
      {b.options.mode==='Practice'&&<button className="secondary" onClick={()=>openPanel('reset')}>Reset practice</button>}
        <button className="secondary" onClick={()=>openPanel('end')}>End session</button></div>}
    {game&&report&&screen==='results'&&<Results game={game} dates={dates} replay={begin} menu={home}/>}

    </main>
    <dialog ref={dialog} aria-label={panelTitle} className={panel==='book'?'book grimoire':'book'} onCancel={closePanel} onClose={()=>{if(panel)closePanel()}}>
      <div className="bookhead"><h2>{panelTitle}</h2><button className="close-control" aria-label="Close dialog" onClick={closePanel}>Close ✕</button></div>
      {confirming?<><p>{panel==='end'?'Your current encounter will end. You can view and download your completed statistics.':'Start a fresh practice session and clear these repetition counts?'}</p><div className="actions"><button className="primary" autoFocus onClick={closePanel}>Continue playing</button><button className="secondary" onClick={finish}>{panel==='end'?'End Session':'Reset Session'}</button></div></>:panel==='audio'?<div className="mix">{(['music','sfx'] as const).map(k=><label key={k}>{k==='music'?'Music':'Sound effects'} · {Math.round(mix[k]*100)}%
        <input type="range" min="0" max="1" step=".01" value={mix[k]} onChange={ev=>setMix({...mix,[k]:Number(ev.target.value)})}/></label>)}
        <button className="secondary" aria-pressed={mix.mute} onClick={()=>setMix({...mix,mute:!mix.mute})}>{mix.mute?'Unmute':'Mute all'}</button></div>:<Grimoire/>}
    </dialog></div></div>
}
