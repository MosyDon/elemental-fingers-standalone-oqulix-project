import {useEffect,useRef} from 'react'
import type {Session} from './session'
import type {Cue} from './combat'
import {Brushes,hitTime,limit,type Body,type Stage} from './elementBrushes'

type Point={x:number;y:number}
const between=(a:Point,b:Point,q:number)=>({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q})
const atFoot=(b:Body)=>({x:b.x,y:b.foot})
function storm(f:Brushes,b:Body,t:number,rain:boolean){
  const r=b.height,sky={x:b.x,y:Math.max(20,b.foot-r*1.20)}
  if(rain){
    for(let i=0;i<4;i++)f.texture(3,1.5+Math.sin(i+t*3),sky.x+(i-1.5)*r*.20,sky.y+10*Math.sin(i+t*2),r*.67,r*.37,.72)
    for(let i=0;i<40;i++){
      const q=(t*1.7+i*.317)%1,x=b.x+r*((i*.618%1)-.5)-q*r*.13,y=sky.y+r*q
      f.line([{x,y},{x:x-3,y:y+10}],'rgba(172,215,247,.72)',1.3)
    }
  }
  const bolts=rain?3:1
  for(let i=0;i<bolts;i++){
    const strength=rain?limit(1-Math.abs(t-(.18+i*.24))*2):1
    if(strength<.04)continue
    f.g.save();f.g.globalAlpha*=strength
    f.bolt({x:sky.x+r*(rain?(i-1)*.36:.12),y:sky.y},{x:b.x+(i-1)*r*(rain?.17:0),y:b.foot-r*.03},t,r,7*i)
    f.g.restore()
  }
  f.glow(b.x,b.y,r*.52,'rgba(170,141,255,.28)')
}
function thorn(f:Brushes,p:Point,s:number,angle:number){
  const g=f.g;g.save();g.translate(p.x,p.y);g.rotate(angle)
  const grad=g.createLinearGradient(0,-s*.17,0,s*.17);grad.addColorStop(0,'#f7d597');grad.addColorStop(.45,'#915f41');grad.addColorStop(1,'#483a24')
  g.fillStyle=grad;g.beginPath();g.moveTo(s,0);g.quadraticCurveTo(s*.18,-s*.26,-s*.72,-s*.08)
  g.lineTo(-s,-s*.32);g.lineTo(-s*.62,s*.12);g.lineTo(-s*.94,s*.35);g.quadraticCurveTo(-s*.12,s*.13,s,0);g.fill()
  f.line([{x:-s*.67,y:0},{x:s*.88,y:0}],'#c5c985',1.1);g.restore()
}
function drawSpell(f:Brushes,c:Cue,t:number,stage:Stage){
  const g=f.g,{caster,boss,hand,ward}=stage,enemy=!!c.move,blocked=c.kind==='block'
  const spell=c.move??c.title,original=enemy?caster:boss
  const target:Body=blocked?{...original,x:ward.x,y:ward.y}:original
  const source=enemy?{x:boss.x-boss.width*.24,y:boss.y}:hand
  const radius=caster.height*.075
  const growth=limit(t/.18),q=limit((t-.15)/(hitTime-.15)),age=t-hitTime,p=limit(age/.96)
  const combo=!!c.combo
  const flame=/Fireball|Plasma|Wildfire|Cinderfall|Burning Roots|Meteor|Flame|Cataclysm/.test(spell)
  const electric=/Thunder|Plasma|Arcane/.test(spell),root=/Nature Strike|Lash|Roots|Wildfire/.test(spell)
  const wave=spell==='Water Blast',steam=spell==='Steam Explosion'
  const big=combo||/Meteor|Cataclysm/.test(spell)?1.32:1
  if(c.kind==='palm'||c.kind==='armor'){
    const b=c.kind==='palm'?caster:boss
    f.symbol(10,b.x,b.y,b.width*(1+.16*t),b.height*.87,1-p,t*.35);return
  }
  if(c.kind==='fist'){f.charge(caster,t);return}
  if(c.kind==='warn'){
    if(flame)f.flame(source,radius*(.5+growth*.4),t,-1.5)
    else if(/Thorn|Lash/.test(spell))thorn(f,source,radius*(1+growth),Math.PI)
    else f.symbol(10,source.x,source.y,65,65,.75)
    return
  }
  if(spell==='Healing Bloom'){
    f.symbol(7,caster.x,caster.y,caster.height*(.3+.85*limit(t*2)),caster.height,1-p*.72,.1*Math.sin(t*3))
    if(age>0)f.sparks(caster,caster.height*.52,p,'#f6d3ea',28,-.3);return
  }
  if(t<hitTime){
    const travel=between(source,target,q);travel.y-=Math.sin(q*Math.PI)*caster.height*.14
    if(flame||steam)f.flame(source,radius*growth*(1-q*.86),t,-1.25)
    if(electric)f.bolt({x:source.x-radius,y:source.y+radius},{x:source.x+radius*1.4,y:source.y-radius},t,radius*2)
    if(wave||steam)f.texture(2,1.5+1.2*Math.sin(t*17),source.x,source.y,radius*3.6,radius*2.7,.8*(1-q))
    if(root)f.glow(source.x,source.y,radius*2.4,'rgba(137,244,127,.75)')
    if(q===0)return
    if(root){
      const start=enemy?boss:caster,tip=between(atFoot(start),atFoot(target),q)
      for(let i=0;i<4;i++){
        const points=Array.from({length:20},(_,j)=>{const pt=between(atFoot(start),tip,j/19);pt.y+=8*Math.sin(j*.7+t*12+i);return pt})
        f.line(points,flame?'#ed8846':'#9ecb77',2+i*.6)
      }
    }else if(/Meteor|Cinderfall/.test(spell)){
      const n=spell==='Cinderfall'?5:1
      for(let i=0;i<n;i++){
        const aim={x:target.x+i*radius*.8,y:target.y},start={x:aim.x+target.height*.69,y:-35-i*20}
        const point=between(start,aim,q);f.flame(point,radius*(n===1?3.4:1.0),t+i,2.18)
        if(n>1)thorn(f,point,radius*.95,2.18)
      }
    }else if(/Thorn/.test(spell)){
      const n=spell==='Thorn Shot'?1:5
      for(let i=0;i<n;i++){
        const pt=between(source,target,limit(q*1.4-i*.095));pt.y+=Math.sin(q*Math.PI)*(i-2)*11
        thorn(f,pt,radius*1.35,Math.PI-.17*Math.cos(q*4+i))
      }
    }else if(spell==='Abyssal Flame'||spell==='Cataclysm'){
      for(let i=0;i<6;i++){
        const pt={x:travel.x+i*radius*1.25,y:target.foot-12-i%2*13}
        f.flame(pt,radius*(1.4+.6*Math.sin(i+t*7)),t+i,1.63)
      }
    }else if(spell==='Thunderstorm'||spell==='Thunderbolt'){
      const sky={x:target.x+target.height*.1,y:Math.max(18,target.foot-target.height*1.2)}
      f.vapor(sky,target.width*1.4,q*.65,.66)
      if(q>.74)f.bolt(sky,between(sky,target,(q-.74)/.26),t,target.height)
    }else if(spell==='Arcane Storm'){f.vortex(target,t)}
    else if(steam){
      f.flame({x:travel.x,y:travel.y-radius*(1-q)*3},radius,t)
      f.texture(2,q*3,travel.x,travel.y+radius*(1-q)*3,radius*4,radius*3.8)
    }else if(wave){
      for(let i=0;i<4;i++)f.texture(2,(t*7+i*.4)%3,travel.x-i*radius*.8,travel.y+Math.sin(i+t*14)*4,radius*4,radius*(2.6-i*.25),1-i*.17,-.35)
    }else{
      f.flame(travel,radius*(combo?1.5:1),t)
      if(electric)f.bolt({x:travel.x-radius*5,y:travel.y+radius},travel,t,radius*4)
    }
    return
  }
  g.save();g.globalAlpha*=limit((1.50-t)/.27)
  if(blocked){g.beginPath();g.rect(ward.x-3,0,5000,500);g.clip()}
  if(root){
    f.roots(target,limit(age*3.4),age,flame)
    if(flame){f.vapor(target,target.height,p,.48);f.sparks(target,target.height*.68,p,'#ffa653',24)}
  }else if(wave)f.water(target,age)
  else if(spell==='Thunderbolt'||spell==='Thunderstorm'){storm(f,target,age,spell==='Thunderstorm');f.sparks(target,target.height*.65,p,'#ddcaff',24)}
  else if(spell==='Arcane Storm'){
    f.vortex(target,t);storm(f,target,age,true)
    if(p>.5)f.glow(target.x,target.y,target.height*.78,'rgba(179,206,255,.32)')
  }else if(steam){
    f.water(target,age*.85);f.blast(target,age,.75);f.vapor(target,target.height*1.75,p,.91)
    g.beginPath();g.ellipse(target.x,target.y,target.height*(.2+p*.65),target.height*(.09+p*.32),-.17,0,Math.PI*2);g.strokeStyle='#ebdbc4';g.lineWidth=3*(1-p)+.5;g.stroke()
  }else if(/Thorn/.test(spell)){
    for(let i=0;i<(spell==='Thorn Shot'?1:5);i++){
      if(age<i*.055)continue
      const pt={x:target.x+i*6,y:target.y+(i-1)*12}
      thorn(f,pt,radius*1.45,Math.PI+i*.09);f.sparks(pt,target.height*.35,limit(p-i*.06),'#d7bb8d',10)
    }
  }else{
    f.blast(target,age,big)
    if(electric)f.bolt({x:target.x-target.width*.46,y:target.y-target.height*.37},atFoot(target),age,target.height)
    if(spell==='Cataclysm'||spell==='Abyssal Flame')for(let i=0;i<7;i++){
      const x=target.x+(i-3)*target.width*.17,h=target.height*(.25+.65*Math.abs(Math.sin(i+age*5)))
      f.flame({x,y:target.foot-h},radius*1.2,age+i,-1.52)
      f.line([{x:x-9,y:target.foot},{x:x+7,y:target.foot-12},{x,y:target.foot-24}],'#ff9c45',3)
    }
  }
  g.restore()
  if(blocked){g.save();g.strokeStyle='rgba(160,255,236,'+(1-p)+')';g.lineWidth=3;g.beginPath();g.ellipse(ward.x,ward.y,5+18*p,12+caster.height*.32*p,0,0,Math.PI*2);g.stroke();g.restore()}
}

function geometry(canvas:HTMLCanvasElement){
  const arena=canvas.closest('.arena')!,box=canvas.getBoundingClientRect(),scale=500/Math.max(1,box.height)
  function body(name:string):Body{
    const image=arena.querySelector<HTMLImageElement>('.figure.'+name+' img')!,r=image.getBoundingClientRect()
    const aspect=(image.naturalWidth||1)/(image.naturalHeight||1),height=Math.min(r.height,r.width/aspect)*scale,width=height*aspect
    const foot=(r.bottom-box.top)*scale
    return {height,width,foot,x:(r.left+r.width/2-box.left)*scale,y:foot-height*.49}
  }
  const caster=body('caster'),boss=body('boss'),ward=arena.querySelector('.ward')?.getBoundingClientRect()
  const stage:Stage={caster,boss,hand:{x:caster.x+caster.width*.37,y:caster.foot-caster.height*.82},
    ward:{x:ward?(ward.right-box.left)*scale:caster.x+caster.width*.58,y:caster.y}}
  const width=box.width*scale
  canvas.width=Math.min(1600,Math.max(1,Math.round(box.width)));canvas.height=Math.max(1,Math.round(canvas.width*500/width))
  return {stage,width}
}
export function Effects({effects,time}:{effects:Session['effects'];time:number}){
  const canvas=useRef<HTMLCanvasElement>(null),latest=useRef({effects,time,stamp:performance.now()})
  if(latest.current.effects!==effects||latest.current.time!==time)latest.current={effects,time,stamp:performance.now()}
  const last=effects.at(-1)?.id
  useEffect(()=>{
    const el=canvas.current,ctx=el?.getContext('2d')
    if(!el||!ctx)return
    ctx.resetTransform();ctx.clearRect(0,0,el.width,el.height)
    if(last===undefined)return
    let layout=geometry(el),raf=0
    const observer=new ResizeObserver(()=>{layout=geometry(el)});observer.observe(el)
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    function draw(now:number){
      const g=ctx!,c=el!,v=latest.current
      g.setTransform(c.width/layout.width,0,0,c.height/500,0,0);g.clearRect(0,0,layout.width,500);g.globalCompositeOperation='screen'
      let visible=false
      for(const cue of v.effects){
        const t=(v.time-cue.at+Math.max(0,now-v.stamp))/1000
        if(t>1.5)continue
        visible=true
        // Hold a steady aura for reduced motion, then let its final fade play.
        const frame=reduced?Math.max(cue.kind==='fist'?.99:.59,t):t
        drawSpell(new Brushes(g,cue.id),cue,frame,layout.stage)
      }
      if(visible)raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw)
    return ()=>{observer.disconnect();cancelAnimationFrame(raf);ctx.resetTransform();ctx.clearRect(0,0,el.width,el.height)}
  },[last])
  return <canvas ref={canvas} className="magic-canvas" aria-hidden="true"/>
}
