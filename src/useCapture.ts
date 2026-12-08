import {useEffect, useRef, useState} from 'react'
import type {Frame} from './tracker'
import type {Gesture,Side} from './gestures'

type Trial = {
  schema: 'elemental-fingers/1.1'
  intended: Gesture; physicalHand: Side
  samples: (Frame & {elapsedMs:number})[]
}
export function useCapture() {
  const active = useRef<Trial | null>(null)
  const startTime = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const [recording,setRecording] = useState(false)
  const [trial,setTrial] = useState<Trial | null>(null)
  const [message,setMessage] = useState('')
  useEffect(()=>()=>window.clearTimeout(timer.current),[])
  function finish() {
    window.clearTimeout(timer.current)
    if (!active.current) return
    setTrial(active.current)
    setMessage(active.current.samples.length+' frames captured.')
    active.current = null
    setRecording(false)
  }
  function begin(intended: Gesture, physicalHand: Side) {
    if (active.current) return
    active.current = {schema:'elemental-fingers/1.1',intended,physicalHand,samples:[]}
    startTime.current = performance.now()
    setMessage('')
    setRecording(true)
    timer.current = window.setTimeout(finish,3000)
  }
  function sample(frame: Frame) {
    if (!active.current) return
    const elapsedMs = Math.round(performance.now()-startTime.current)
    if (elapsedMs <= 3000) active.current.samples.push({...frame,elapsedMs})
  }
  async function copy() {
    if (!trial) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(trial))
      setMessage('JSON copied.')
    } catch {setMessage('Clipboard unavailable. Use Download JSON.')}
  }
  function download() {
    if (!trial) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(trial)],{type:'application/json'}))
    const link = document.createElement('a')
    link.href = url
    link.download = 'elemental-'+trial.physicalHand+'-'+trial.intended+'-'+Date.now()+'.json'
    link.click()
    window.setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return {begin,finish,sample,copy,download,recording,trial,message}
}

