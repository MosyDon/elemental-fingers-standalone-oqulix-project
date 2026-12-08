export const fingers = ['index', 'middle', 'ring', 'little'] as const
export const poses = [...fingers, 'palm', 'fist'] as const
export type Pose = typeof poses[number]
export type Gesture = Pose | 'neutral'
export type Point = { x: number; y: number; z: number }
export type Side = 'Left' | 'Right'
type Bend = 'extended' | 'bent' | 'curled'

export function physicalSide(raw: string | undefined): Side | undefined {
  return raw === 'Right' || raw === 'Left' ? raw : undefined
}
type Joints = {pip: number; dip: number; reach: number}
export type Reading = {
  gesture: Gesture; candidate: Pose; rejection: string | null
  gaps2D: number[]; gaps3D: number[]; depthGaps: number[]
  palmPixels: number; palmMeters: number
  states: Bend[]; joints: Joints[]; thumb: 'spread' | 'near palm'
}

const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z)
const palmScale = (p: Point[]) => (distance(p[0],p[9]) + distance(p[5],p[17])) / 2
function angle(a: Point, b: Point, c: Point) {
  const ab = distance(a,b), bc = distance(b,c), ac = distance(a,c)
  return Math.acos(Math.max(-1, Math.min(1, (ab*ab + bc*bc - ac*ac)/(2*ab*bc)))) * 180 / Math.PI
}
const complete = (p: Point[]) => p.length === 21 && p.every(v => [v.x,v.y,v.z].every(Number.isFinite))
const contactGap = 0.28, releaseGap = 0.44

export function classify(image: Point[], world: Point[], width: number, height: number, score: number, held?: Pose | null): Reading | null {
  if (!complete(image) || !complete(world) || !Number.isFinite(score) || score < 0.65 ||
      !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  const pixels = image.map(p => ({x:p.x*width, y:p.y*height, z:0}))
  const palmPixels = palmScale(pixels), palmMeters = palmScale(world)
  if (palmMeters < 1e-6 || palmPixels < 1) return null
  const states: Bend[] = [], joints: Joints[] = []
  const gaps2D: number[] = [], gaps3D: number[] = [], depthGaps: number[] = []
  for (const base of [5,9,13,17]) {
    const [mcp,pip,dip,tip] = world.slice(base,base+4)
    const bones = [distance(mcp,pip),distance(pip,dip),distance(dip,tip)]
    if (bones.some(d => d < 0.02*palmMeters)) return null
    const proximal = angle(mcp,pip,dip), distal = angle(pip,dip,tip)
    // Chord / full chain length is less sensitive to individual phalanx proportions.
    const reach = distance(mcp,tip) / (bones[0]+bones[1]+bones[2])
    joints.push({pip:proximal,dip:distal,reach})
    const tipIndex = base+3
    const projectedReach = distance(pixels[base],pixels[tipIndex])/palmPixels
    const outward = distance(pixels[0],pixels[tipIndex]) > distance(pixels[0],pixels[base+1])
    const curled = proximal < 115 && distance(tip,mcp)/bones[0] < 1.65
    const extended = reach >= 0.79 && proximal >= 124 && distal >= 112
    const visibleExtension = outward && projectedReach > 0.65 && reach >= 0.75
    states.push(curled ? 'curled' : extended || visibleExtension ? 'extended' : 'bent')
    gaps2D.push(distance(pixels[4],pixels[tipIndex])/palmPixels)
    gaps3D.push(distance(world[4],tip)/palmMeters)
    depthGaps.push(Math.abs(world[4].z-tip.z)/palmMeters)
  }
  const thumb = distance(pixels[4],pixels[5])/palmPixels > 0.55 ? 'spread' : 'near palm'
  const [first,second] = gaps2D.map((gap,i)=>({gap,i})).sort((a,b)=>a.gap-b.gap)
  const extendedCount = states.filter(state=>state==='extended').length
  let candidate: Pose, rejection: string | null = null
  // Stabilize an already counted fist when one finger briefly reads as bent
  // and the folded thumb projects onto the index. A fresh pinch is unaffected.
  const holdingFist = held === 'fist' && first.i === 0 && first.gap <= contactGap &&
    thumb === 'near palm' && extendedCount === 0 && states.filter(s=>s==='curled').length === 3
  if (states.every(state=>state==='curled') || holdingFist) candidate = 'fist'
  else if (first.gap <= contactGap) {
    candidate = fingers[first.i]
    // Allow the observed middle-tip depth jitter only when competing tips
    // are visibly separated and the middle tip is well inside the contact band.
    const isolatedMiddle = candidate === 'middle' && first.gap <= 0.25 && second.gap > releaseGap
    const worldGapLimit = first.gap <= 0.16 ? 1.30 : isolatedMiddle ? 0.68 : 0.60
    if (second.gap-first.gap < 0.14 || second.gap <= contactGap)
      rejection = 'Two fingertips are too close to distinguish.'
    // For marginal image proximity, require agreement from world geometry.
    // A tight visible contact tolerates larger monocular depth error.
    else if (gaps3D[first.i] > worldGapLimit)
      rejection = 'Projected tips overlap but world separation is too large.'
  } else if (extendedCount >= 2 && first.gap > releaseGap) {
    candidate = 'palm'
    if (thumb !== 'spread') rejection = 'Thumb is close to the palm.'
    else if (extendedCount < 3 || states.includes('curled')) rejection = 'Too few comfortably extended fingers or a finger is curled.'
  } else {
    candidate = fingers[first.i]
    rejection = 'Nearest visible fingertip is outside the contact gap.'
  }
  return {gesture:rejection ? 'neutral' : candidate,candidate,rejection,gaps2D,gaps3D,depthGaps,
    palmPixels,palmMeters,states,joints,thumb}
}

export const confirmMs = 220, releaseMs = 160
// A missing observation breaks timers but preserves the latch on an activated pose.
export class RepetitionGate {
  held: Pose | null = null
  candidate: Pose | null = null
  since = 0
  releaseSince: number | null = null

  update(r: Reading | null, now: number): {status: string; event?: Pose} {
    if (!r) {
      this.candidate = null
      this.releaseSince = null
      return {status: 'Waiting for tracking'}
    }
    if (this.held) {
      const idx = fingers.findIndex(f => f === this.held)
      const released = idx >= 0 ? r.gaps2D[idx] > releaseGap :
        this.held === 'fist' ? r.states.some(s => s === 'extended') :
        r.gesture !== 'palm' && (r.states.some(s => s !== 'extended') || r.thumb === 'near palm' || Math.min(...r.gaps2D) <= contactGap)
      if (!released) {
        this.releaseSince = null
        return {status: 'Confirmed · release to repeat'}
      }
      if (this.releaseSince === null) {
        this.releaseSince = now
        return {status: 'Checking release'}
      }
      if (now-this.releaseSince < releaseMs) return {status: 'Checking release'}
      this.held = null
      this.releaseSince = null
    }
    if (r.gesture === 'neutral') {
      this.candidate = null
      return {status: 'Ready'}
    }
    if (this.candidate !== r.gesture) {
      this.candidate = r.gesture
      this.since = now
      return {status: 'Confirming'}
    }
    if (now-this.since < confirmMs) return {status: 'Confirming'}
    this.held = this.candidate
    this.candidate = null
    return {status: 'Confirmed · release to repeat', event: this.held}
  }
}
