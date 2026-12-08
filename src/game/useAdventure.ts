import {useCallback,useEffect,useRef,useState} from 'react'
import {startTracker,type Frame} from '../tracker'
import type {Gesture} from '../gestures'
import {session,startSession,type Command,type Session} from './session'
import type {Options} from './encounters'

type Feedback={gesture?:Gesture;side?:string;status:string;validity:string}
const off:Feedback={status:'Waiting',validity:'Camera off'}
export function useAdventure(){
  const [game,render]=useState<Session|null>(null)
  const current=useRef<Session|null>(null)
  const [feedback,setFeedback]=useState(off),[error,setError]=useState(''),[attempt,retry]=useState(0)
  const video=useRef<HTMLVideoElement>(null)
  const dates=useRef({start:'',end:''})
  const lastTime=useRef(0)
  const send=useCallback((action:Command)=>{
    const old=current.current
    if(!old)return
    const next=session(old,action)
    if(next.screen==='results' && old.screen!=='results')dates.current.end=new Date().toISOString()
    if(old!==next){current.current=next;render(next)}
  },[])
  function start(options:Options){dates.current={start:new Date().toISOString(),end:''};current.current=startSession(options);render(current.current);setError('');setFeedback(off)}
  function leave(){current.current=null;render(null);setFeedback(off)}
  const active=game?.screen==='fight'
  useEffect(()=>{
    if(!active||!video.current)return
    let live=true,validAt=0,previousFeedback=''
    lastTime.current=performance.now()
    function pause(why:'tracking'|'hidden',on:boolean){
      if(current.current?.pauses.includes(why)!==on)lastTime.current=performance.now()
      send({type:'pause',why,on})
    }
    const hidden=()=>pause('hidden',document.hidden)
    document.addEventListener('visibilitychange',hidden);hidden()
    const stop=startTracker(video.current,(f:Frame)=>{
      if(!live)return
      const sample={gesture:f.reading?(f.held??f.reading.gesture):undefined,side:f.side,status:f.status,validity:f.validity}
      const key=JSON.stringify(sample)
      if(key!==previousFeedback){setFeedback(sample);previousFeedback=key}
      validAt=f.reading?performance.now():0
      pause('tracking',!f.reading)
      if(f.reading)send({type:'observe',gesture:f.reading.gesture,held:f.held,event:f.event})
    },message=>{if(live){setError(message);pause('tracking',true);setFeedback(off)}},()=>{if(live)setError('')})
    const timer=window.setInterval(()=>{
      const now=performance.now(),ms=now-lastTime.current
      lastTime.current=now
      if(!validAt||now-validAt>2000){pause('tracking',true);return}
      if(!document.hidden)send({type:'tick',ms:Math.min(2000,ms)})
    },90)
    return ()=>{live=false;stop();clearInterval(timer);document.removeEventListener('visibilitychange',hidden)}
  },[active,attempt,send])
  function control(a:Command){lastTime.current=performance.now();send(a)}
  return {game,dates:dates.current,feedback,error,video,start,leave,control,reconnect:()=>{setError('');retry(i=>i+1)}}
}
