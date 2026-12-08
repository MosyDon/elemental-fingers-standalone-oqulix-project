import {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {HandLandmarker} from '@mediapipe/tasks-vision'
import {fingers, poses, type Pose, type Gesture, type Side} from './gestures'
import {idle, startTracker} from './tracker'
import {useCapture} from './useCapture'
import './style.css'

const guide: Record<Pose,[string,string,string]> = {
  index:['Index contact','Fireball','Touch thumb to index tip.'],
  middle:['Middle contact','Water Blast','Touch thumb to middle tip.'],
  ring:['Ring contact','Thunderbolt','Touch thumb to ring tip.'],
  little:['Little contact','Nature Strike','Touch thumb to little tip.'],
  palm:['Open palm','Protective Barrier','Open all fingers with the thumb comfortably apart.'],
  fist:['Closed fist','Magic Charge','Gently curl all four fingers into a loose fist.']
}
type Entry = {pose:Pose; side:Side; time:string; id:number}
function App() {
  const video = useRef<HTMLVideoElement>(null)
  const stop = useRef<(()=>void)|undefined>(undefined)
  const capture = useCapture()
  const [intended,setIntended] = useState<Gesture>('index')
  const [physicalHand,setPhysicalHand] = useState<Side>('Right')
  const sequence = useRef(0)
  const [phase,setPhase] = useState<'off'|'starting'|'live'>('off')
  const [problem,setProblem] = useState('')
  const [f,setFrame] = useState(idle)
  const [history,setHistory] = useState<Entry[]>([])
  const [counts,setCounts] = useState<Partial<Record<Pose,number>>>({})
  useEffect(()=>()=>stop.current?.(),[])
  function toggle() {
    if (phase !== 'off') {
      stop.current?.(); capture.finish(); setPhase('off'); setFrame(idle); return
    }
    setPhase('starting'); setProblem('')
    stop.current = startTracker(video.current!, frame => {
      capture.sample(frame)
      setFrame(frame)
      if (!frame.event || !frame.side) return
      const item = {pose:frame.event,side:frame.side,time:new Date().toLocaleTimeString(),id:++sequence.current}
      setHistory(prev=>[item,...prev].slice(0,20))
      setCounts(prev=>({...prev,[item.pose]:(prev[item.pose] ?? 0)+1}))
    }, message => {capture.finish(); setProblem(message); setPhase('off'); setFrame(idle)},()=>setPhase('live'))
  }
  const r = f.reading
  const gesture = r && (f.held ?? r.gesture)
  const current = !gesture ? '—' : gesture === 'neutral' ? 'Neutral' : guide[gesture][0]
  return <><header><div className="brand"><span className="mark">EF</span>Elemental Fingers</div><span>OQULIX / Movement lab</span></header>
    <main><div className="intro"><div><h1>Gesture tracking lab</h1><p>Check finger movement and repetitions with your webcam.</p></div>
      <button onClick={toggle}>{phase==='off'?'Start camera':phase==='starting'?'Cancel startup':'Stop camera'}</button></div>
    {problem && <p className="error" role="alert">{problem}</p>}
    <div className="grid"><section className="panel camera"><div className="heading"><h2>Camera preview</h2><span className="chip">{phase==='live'?'Live':phase==='starting'?'Starting':'Offline'}</span></div>
      <div className="screen" style={{aspectRatio:f.aspect}}><video ref={video} autoPlay playsInline muted/>
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Hand landmark overlay">
          {HandLandmarker.HAND_CONNECTIONS.map(({start,end})=>{const a=f.points[start],b=f.points[end]
            return a && b && <line key={start+'-'+end} x1={a.x*1000} y1={a.y*1000} x2={b.x*1000} y2={b.y*1000}/>})}
          {f.points.map((p,i)=><circle key={i} cx={p.x*1000} cy={p.y*1000} r="6"/>)}</svg>
        {phase!=='live' && <div className="placeholder"><b>{phase==='starting'?'Connecting camera…':'Camera is off'}</b><span>{phase==='off'?'Start the camera to see your hand landmarks.':'Allow camera access when prompted.'}</span></div>}
      </div><div className="metrics"><div><small>Tracking</small><strong>{f.validity}</strong></div><div><small>Inference FPS</small><strong>{f.fps?f.fps.toFixed(1):'—'}</strong></div><div><small>Inference time</small><strong>{phase==='live' && f.latency ? f.latency.toFixed(1)+' ms':'—'}</strong></div></div></section>
    <section className="panel"><div className="heading"><h2>Hand diagnostics</h2><span className="chip">{f.side?f.side+' hand':'No hand ID'}</span></div>
      <div className="signal"><small>Current gesture</small><h3>{current}</h3><span>{f.status}</span></div>
      <p className="note">Raw candidate · {r ? guide[r.candidate][0] : '—'}<br/>
        {r?.rejection ?? (r ? 'Passed geometry checks' : f.validity)}<br/>
        Held gesture · {f.held ? guide[f.held][0] : '—'}</p>
      <table><caption>Finger measurements</caption><thead><tr><th>Finger</th><th>State</th><th>2D gap</th><th>3D gap</th><th>PIP / DIP</th></tr></thead><tbody>
        {fingers.map((name,i)=><tr key={name}><td>{name}</td><td>{r?.states[i] ?? '—'}</td>
          <td>{r?.gaps2D[i].toFixed(2) ?? '—'}</td><td>{r?.gaps3D[i].toFixed(2) ?? '—'}</td>
          <td>{r ? Math.round(r.joints[i].pip)+'° / '+Math.round(r.joints[i].dip)+'°' : '—'}</td></tr>)}</tbody></table>
      <p className="note">Gaps in palm units · World joint angles<br/>
        Palm scale · {r ? r.palmPixels.toFixed(1)+' px / '+(r.palmMeters*100).toFixed(1)+' cm' : '—'}<br/>
        Thumb · {r?.thumb ?? '—'} · Model hand · {f.rawSide ?? '—'} {f.score !== undefined && '('+f.score.toFixed(2)+')'}</p>
    </section></div>
    <details className="panel capture"><summary>Diagnostic capture</summary>
      <p>Choose the gesture and hand you intend to show. Each trial collects three seconds of landmark data in memory. Export it before capturing another trial.</p>
      <div className="controls"><label>Intended gesture <select value={intended} disabled={capture.recording} onChange={e=>setIntended(e.target.value as Gesture)}>
        {poses.map(p=><option key={p} value={p}>{guide[p][0]}</option>)}<option value="neutral">Neutral</option></select></label>
        <label>Physical hand <select value={physicalHand} disabled={capture.recording} onChange={e=>setPhysicalHand(e.target.value as Side)}>
          <option>Right</option><option>Left</option></select></label>
        <button disabled={phase!=='live' || capture.recording} onClick={()=>capture.begin(intended,physicalHand)}>{capture.recording?'Capturing…':'Capture 3 seconds'}</button>
        <button disabled={!capture.trial || capture.recording} onClick={capture.copy}>Copy JSON</button>
        <button disabled={!capture.trial || capture.recording} onClick={capture.download}>Download JSON</button></div>
      <p role="status">{capture.message}</p></details>
    <div className="lower"><section className="panel"><div className="heading"><h2>Gesture guide</h2><span className="chip">Session reps</span></div>
      <p>Show one whole hand. Hold each gesture briefly, then relax and separate the fingertips before repeating. Keep movements comfortable.</p>
      {poses.map(p=><div className="guide" key={p}><div><b>{guide[p][0]}</b><small>{guide[p][1]}</small></div><span>{guide[p][2]}</span><strong aria-label={guide[p][0]+' repetitions'}>{counts[p] ?? 0}</strong></div>)}
      </section><section className="panel"><div className="heading"><h2>Activation history</h2><span className="chip">Latest 20</span></div>
      {history.length ? <ol>{history.map(h=><li key={h.id}><b>{guide[h.pose][0]}</b><span>{h.side} · {h.time}</span></li>)}</ol>:
      <p>Confirmed gestures will appear here with the hand and time.</p>}</section></div></main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
