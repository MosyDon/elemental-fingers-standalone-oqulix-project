import {FilesetResolver, HandLandmarker} from '@mediapipe/tasks-vision'
import {classify, physicalSide, RepetitionGate, type Point, type Pose, type Reading, type Side} from './gestures'

export type Frame = {
  world?: Point[]; width?: number; height?: number; rawSide?: string; score?: number; held?: Pose | null
  points: Point[]; side?: Side; reading?: Reading; status: string; validity: string
  fps: number; latency: number; aspect: number; event?: Pose
}
export const idle: Frame = {points: [], status:'Waiting', validity:'Camera off', fps:0, latency:0, aspect:4/3}
export function startTracker(video: HTMLVideoElement, frame: (f: Frame)=>void, fail: (s:string)=>void, ready:()=>void) {
  let stopped = false, raf = 0
  let stream: MediaStream | undefined, model: HandLandmarker | undefined
  const stop = () => {
    stopped = true
    cancelAnimationFrame(raf)
    stream?.getTracks().forEach(t => t.stop())
    if (video.srcObject === stream) video.srcObject = null
    model?.close()
    model = undefined
  }
  function error(e: unknown) {
    if (stopped) return
    stop()
    const message = e instanceof Error ? e.message : String(e)
    fail(e instanceof DOMException && e.name === 'NotAllowedError' ?
      'Camera access denied. Allow camera access in this site’s permissions, then retry.' : message)
  }
  async function run() {
    if (!navigator.mediaDevices?.getUserMedia) throw Error('Open the lab on localhost or HTTPS to access your webcam.')
    stream = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:'user', width:{ideal:640},height:{ideal:480}}})
    if (stopped) { stream.getTracks().forEach(t => t.stop()); return }
    stream.getVideoTracks()[0].onended = () => error(Error('Camera disconnected. Reconnect and start again.'))
    video.srcObject = stream
    await video.play()
    if (stopped) return
    const runtime = await FilesetResolver.forVisionTasks('/wasm')
    if (stopped) return
    const create = (delegate:'CPU'|'GPU') => HandLandmarker.createFromOptions(runtime,{
      baseOptions:{modelAssetPath:'/models/hand-v1.task',delegate}, runningMode:'VIDEO', numHands:2,
      minHandDetectionConfidence:0.65, minHandPresenceConfidence:0.65, minTrackingConfidence:0.6
    })
    try { model = await create('GPU') } catch(e) { if (stopped) return; model = await create('CPU') }
    if (stopped) { model.close(); return }
    ready()
    const gates = {Left:new RepetitionGate(),Right:new RepetitionGate()}
    let previous = -1, last = 0, fps = 0, stalled = false
    let finishedAt = performance.now()
    function tick() {
      if (stopped || !model) return
      try {
        const now = performance.now()
        // Only time outside the previous inference/dispatch can indicate a frozen
        // stream. Also invalidate on resume if no animation callbacks ran.
        if (!stalled && (document.hidden || now-finishedAt > 2000)) {
          for (const gate of Object.values(gates)) gate.update(null,now)
          frame({...idle, validity:'Waiting for video',aspect:video.videoWidth/video.videoHeight || idle.aspect})
          stalled = true
        }
        if (!document.hidden && video.readyState >= 2 && previous !== video.currentTime) {
          previous = video.currentTime
          const start = performance.now()
          const result = model.detectForVideo(video,now)
          const latency = performance.now()-start
          const points = result.landmarks.length === 1 ? result.landmarks[0] : []
          const label = result.handedness[0]?.[0]
          // The input is raw camera video. Mirror only the displayed preview.
          const side = physicalSide(label?.categoryName)
          const world = points.length ? result.worldLandmarks[0] ?? [] : []
          const width = video.videoWidth, height = video.videoHeight
          const inFrame = points.length === 21 && points.every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)
          const reading = inFrame && side ? classify(points,world,width,height,label.score,gates[side].held) : null
          let status = 'Waiting for tracking', event: Pose | undefined
          for (const hand of ['Left','Right'] as const) {
            const outcome = gates[hand].update(hand === side ? reading : null,now)
            if (hand === side) { status = outcome.status; event = outcome.event }
          }
          fps = last && !stalled && now > last ? (fps ? fps*0.8+200/(now-last) : 1000/(now-last)) : 0
          frame({points,world,width,height,rawSide:points.length ? label?.categoryName : undefined,
            score:points.length ? label?.score : undefined,held:side ? gates[side].held : null,side:points.length ? side : undefined,reading:reading ?? undefined,status,event,
            validity:reading ? 'Valid' : result.landmarks.length > 1 ? 'Show one hand' : !points.length ? 'No hand' : !inFrame ? 'Hand cropped' : !side || label.score < 0.65 ? 'Uncertain hand ID' : 'Invalid landmark geometry',
            fps,latency,aspect:video.videoWidth/video.videoHeight})
          last = now
          finishedAt = performance.now()
          stalled = false
        }
        raf = requestAnimationFrame(tick)
      } catch(e) { error(e) }
    }
    raf = requestAnimationFrame(tick)
  }
  void run().catch(error)
  return stop
}
