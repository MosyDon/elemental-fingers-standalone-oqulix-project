import test from 'node:test'
import assert from 'node:assert/strict'
import {classify, fingers, physicalSide, RepetitionGate} from '../src/gestures.ts'

const pt = (x,y,z=0) => ({x,y,z})
function hand(curl=false) {
  const p = [pt(0,0),pt(-.35,.2),pt(-.65,.4),pt(-.95,.6),pt(-1.3,.8)]
  for (const x of [-.51,-.17,.17,.51]) {
    p.push(pt(x,1),pt(x,1.42))
    if (curl) p.push(pt(x,1.42,-.3),pt(x,1.17,-.29))
    else p.push(pt(x,1.74),pt(x,2))
  }
  return p
}
function contact(i) {
  const p = hand()
  p[4] = {...p[8+4*i]}
  return p
}
function project(p,width=640,height=480,pixelsPerUnit=90,sign=1) {
  return p.map(({x,y,z})=>pt(.5+sign*x*pixelsPerUnit/width,.7-y*pixelsPerUnit/height,z*.1))
}
function read(p,score=.95) {
  return classify(project(p),p,640,480,score)
}
for (const [i,name] of fingers.entries()) test(name+' contact at multiple scales and on either hand',()=>{
  for (const k of [.035,1,3]) for (const sign of [-1,1]) {
    const p = contact(i).map(({x,y,z})=>pt(sign*k*x+.3,k*y-.2,k*z+.1))
    // Relax neighboring fingertips away from the target.
    for (let j=0;j<4;j++) if (j!==i) p[8+4*j].z+=.35*k
    assert.equal(read(p).gesture,name)
  }
})
test('open palm, loose fist and neutral',()=>{
  assert.equal(read(hand()).gesture,'palm')
  const fist = hand(true)
  fist[4] = {...fist[8]}
  assert.equal(read(fist).gesture,'fist')
  const p = hand()
  p[4]=pt(-.48,1.26)
  assert.equal(read(p).gesture,'neutral')
})
test('near-tied contacts stay neutral',()=>{
  const p=hand()
  p[4]=pt(-.34,2)
  assert.equal(read(p).gesture,'neutral')
})
test('rejects low quality and degenerate landmarks',()=>{
  assert.equal(read(hand(),.4),null)
  assert.equal(read([]),null)
  assert.equal(read(Array(21).fill(pt(0,0))),null)
  const p=hand()
  p[8].z=NaN
  assert.equal(read(p),null)
})
const pinch=read(contact(0).map((p,i)=>i===12 ? {...p,z:.4}:p))
const open=read(hand())
test('confirmation, held repeat suppression, release hysteresis and repeat',()=>{
  const g=new RepetitionGate()
  for (const t of [0,100,200]) assert.equal(g.update(pinch,t).event,undefined)
  assert.equal(g.update(pinch,225).event,'index')
  for (const t of [350,500,650]) assert.equal(g.update(pinch,t).event,undefined)
  const borderline={...pinch,gesture:'neutral',gaps2D:[.35,1,1,1]}
  for (const t of [700,900]) g.update(borderline,t)
  assert.equal(g.held,'index')
  g.update(open,950); g.update(pinch,1000); assert.equal(g.held,'index')
  g.update(open,1050); g.update(open,1230); assert.equal(g.held,null)
  g.update(pinch,1250); assert.equal(g.update(pinch,1480).event,'index')
})
test('loss and frame stalls cancel partial confirmations and preserve a held latch',()=>{
  const g=new RepetitionGate()
  g.update(pinch,0); g.update(null,150)
  assert.equal(g.update(pinch,230).event,undefined)
  g.update(null,590) // Tracker observed a video stall before this fresh frame.
  assert.equal(g.update(pinch,600).event,undefined)
  assert.equal(g.update(pinch,825).event,'index')
  g.update(open,900); g.update(null,950)
  g.update(open,1100)
  assert.equal(g.held,'index')
  g.update(pinch,1200); assert.equal(g.update(pinch,1450).event,undefined)
  g.update(open,1500); g.update(open,1700); assert.equal(g.held,null)
})
test('changing candidates starts a fresh confirmation window',()=>{
  const g=new RepetitionGate()
  g.update(open,0); g.update(pinch,175)
  assert.equal(g.update(pinch,230).event,undefined)
  assert.equal(g.update(pinch,405).event,'index')
})
test('aspect-corrected gaps are invariant to resolution, hand size and reflection',()=>{
  const p=hand()
  p[4]=pt(-.46,1.88)
  const baseline=read(p)
  for (const [w,h] of [[640,480],[1280,720],[480,640]]) for (const sign of [-1,1]) for (const size of [50,110]) {
    const r=classify(project(p,w,h,size,sign),p,w,h,.93)
    assert.equal(r.gesture,'index')
    for (let i=0;i<4;i++) assert.ok(Math.abs(r.gaps2D[i]-baseline.gaps2D[i])<1e-8)
    assert.ok(Math.abs(r.palmPixels/size-r.palmMeters)<1e-8)
  }
})
test('tight projected contacts survive depth error and a different nearest world tip',()=>{
  for (const [i,name] of fingers.entries()) {
    const p=hand()
    const base=5+4*i
    // A finger flexed toward the camera, with neighboring fingertips still raised.
    p[base+2]=pt(p[base].x,1.60,-.22)
    p[base+3]=pt(p[base].x,1.54,-.43)
    const tip=p[base+3]
    p[4]=pt(tip.x-.04,tip.y-.06,tip.z)
    p[3]=pt((p[2].x+p[4].x)/2,1.1,-.25)
    const world=p.map(v=>({...v}))
    world[4].z+=1.08
    const r=classify(project(p),world,640,480,.94)
    assert.equal(r.gesture,name)
    assert.ok(r.gaps3D[i]>.95 && r.depthGaps[i]>.95)
    assert.ok(Math.min(...r.gaps3D)<r.gaps3D[i])
  }
})
test('projected overlap with excessive depth or competing tips is rejected',()=>{
  const p=contact(0), image=project(p)
  p[4].z=1.6
  const r=classify(image,p,640,480,.95)
  assert.equal(r.candidate,'index'); assert.equal(r.gesture,'neutral')
  assert.match(r.rejection,/world separation/)
  const crowded=hand()
  crowded[4]=pt(-.34,2)
  assert.match(read(crowded).rejection,/Two fingertips/)
})
test('comfortable flexion of index and middle can still form an open palm',()=>{
  const p=hand()
  for (const base of [5,9]) {
    p[base+2]=pt(p[base].x,1.67,-.21)
    p[base+3]=pt(p[base].x,1.84,-.42)
  }
  const r=read(p)
  assert.ok(r.joints[0].pip<150 && r.joints[0].pip>125)
  assert.deepEqual(r.states,Array(4).fill('extended'))
  assert.equal(r.gesture,'palm')
})
test('raw subject hand labels pass through on the unmirrored inference path',()=>{
  for (const name of ['Right','Left']) assert.equal(physicalSide(name),name)
  assert.equal(physicalSide('Unknown'),undefined)
})
test('palm with one relaxed finger and fist each stay latched across a sustained hold',()=>{
  const p=hand()
  p[7]=pt(p[5].x,1.45,-.32)
  p[8]=pt(p[5].x,1.5,-.61)
  const palm=read(p)
  assert.equal(palm.states[0],'bent')
  assert.equal(palm.gesture,'palm')
  for (const r of [palm,read(hand(true))]) {
    const gate=new RepetitionGate()
    const events=[0,120,240,360,480,600,720,840].flatMap(t=>gate.update(r,t).event ?? [])
    assert.deepEqual(events,[r.gesture])
  }
})


for (const step of [40,400,800,1200]) test('counts holds, releases and sequences at '+step+' ms intervals',()=>{
  const gate=new RepetitionGate()
  const history=[]
  let time=0
  function observe(reading,count) {
    for (let i=0;i<count;i++) {
      const {event}=gate.update(reading,time)
      if (event) history.push(event)
      time+=step
    }
  }
  const neutral={...open,gesture:'neutral',thumb:'near palm'}
  const all=[...fingers.map((_,i)=>read(contact(i))),open,read(hand(true))]
  for (const pose of all) {
    const before=history.length
    observe(pose,1)
    assert.equal(history.length,before)
    observe(pose,10)
    observe(null,2)
    observe(pose,10)
    assert.deepEqual(history.slice(before),[pose.gesture])
    observe(neutral,1)
    assert.equal(gate.held,pose.gesture)
    observe(neutral,6)
    assert.equal(gate.held,null)
    observe(pose,10)
    assert.deepEqual(history.slice(before),[pose.gesture,pose.gesture])
    observe(neutral,7)
  }
})
test('one slow observation on either side of loss cannot confirm or release',()=>{
  const gate=new RepetitionGate()
  gate.update(pinch,0)
  gate.update(null,1000)
  assert.equal(gate.update(pinch,2200).event,undefined)
  assert.equal(gate.update(pinch,3400).event,'index')
  gate.update(open,4600)
  gate.update(null,5800)
  gate.update(open,7000)
  assert.equal(gate.held,'index')
  gate.update(pinch,8200)
  assert.equal(gate.held,'index')
})
test('sustained second contact releases the first and activates independently',()=>{
  const gate=new RepetitionGate()
  const points=contact(1)
  points[8].x-=0.2 // Separate the index beyond the existing release threshold.
  const middle=read(points)
  const events=[pinch,pinch,middle,middle,middle,middle].flatMap((r,i)=>gate.update(r,i*800).event ?? [])
  assert.deepEqual(events,['index','middle'])
})
test('one bent finger in a held fist cannot turn thumb overlap into index contact',()=>{
  const p=hand(true)
  p[4]={...p[8]}
  p[19]=pt(p[17].x,1.45,-.32)
  p[20]=pt(p[17].x,1.5,-.61)
  const fresh=read(p)
  assert.equal(fresh.gesture,'index')
  assert.equal(classify(project(p),p,640,480,.95,'fist').gesture,'fist')
  const index=contact(0)
  assert.equal(classify(project(index),index,640,480,.95,'fist').gesture,'index')
})

function measuredMiddle(gap2D,gap3D,competitorGap=0.8) {
  const p=hand()
  const scale=read(p).palmMeters
  const middle=p[12]
  p[4]=pt(middle.x,middle.y-gap2D*scale,Math.sqrt(gap3D**2-gap2D**2)*scale)
  // The recording gives target gaps only. Set the other tips explicitly to
  // model either a clearly separated runner-up or an ambiguous projection.
  p[8]=pt(p[4].x-competitorGap*scale,p[4].y)
  p[16].x=middle.x+0.7*scale
  const r=read(p)
  assert.ok(Math.abs(r.gaps2D[1]-gap2D)<1e-8)
  assert.ok(Math.abs(r.gaps3D[1]-gap3D)<1e-8)
  return r
}
test('reported middle contact gap sequence passes and counts once',()=>{
  const pairs=[[.23,.64],[.21,.64],[.24,.49],[.24,.60],[.23,.56],[.24,.58],[.23,.62]]
  const gate=new RepetitionGate()
  const events=[]
  pairs.forEach(([image,world],i)=>{
    const r=measuredMiddle(image,world)
    assert.equal(r.gesture,'middle')
    const {event}=gate.update(r,i*400)
    if (event) events.push(event)
  })
  assert.deepEqual(events,['middle'])
  const jitter=measuredMiddle(.23,.73)
  assert.equal(jitter.gesture,'neutral')
  assert.equal(gate.update(jitter,3000).event,undefined)
  assert.equal(gate.held,'middle')
  gate.update(open,3400)
  gate.update(open,3800)
  assert.equal(gate.held,null)
})
test('middle tolerance rejects ambiguous tips, weak projections and excessive world separation',()=>{
  assert.match(measuredMiddle(.23,.64,.30).rejection,/Two fingertips/)
  for (const r of [measuredMiddle(.23,.64,.40),measuredMiddle(.27,.64),measuredMiddle(.23,.75)]) {
    assert.equal(r.candidate,'middle')
    assert.equal(r.gesture,'neutral')
    assert.match(r.rejection,/world separation/)
  }
})
