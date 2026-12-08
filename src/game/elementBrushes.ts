type Point={x:number;y:number}
export type Body=Point & {height:number;width:number;foot:number}
export type Stage={caster:Body;boss:Body;hand:Point;ward:Point}
export const hitTime=.52
export const limit=(x:number)=>Math.max(0,Math.min(1,x))
const noise=(i:number)=>{const f=Math.sin(i*54.21+17.43)*7325.7;return f-Math.floor(f)}
const circle=2*Math.PI
const motion=new Image(),icons=new Image()
motion.src='/art/element-motion.png';icons.src='/art/spell-atlas.png'

// Feather each cell once. Animated overlapping textures then have no hard sheet boundaries.
function tiles(image:HTMLImageElement,rows:number){
  const result:HTMLCanvasElement[]=[]
  function slice(){
    const sw=image.naturalWidth/4,sh=image.naturalHeight/rows
    for(let i=0;i<4*rows;i++){
      const tile=document.createElement('canvas');tile.width=256;tile.height=256
      const g=tile.getContext('2d')!
      g.drawImage(image,i%4*sw,Math.floor(i/4)*sh,sw,sh,0,0,256,256)
      g.globalCompositeOperation='destination-in'
      for(const [x,y] of [[256,0],[0,256]]){
        const edge=g.createLinearGradient(0,0,x,y)
        for(const [at,alpha] of [[0,0],[.055,1],[.945,1],[1,0]])edge.addColorStop(at,'rgba(0,0,0,'+alpha+')')
        g.fillStyle=edge;g.fillRect(0,0,256,256)
      }
      result.push(tile)
    }
  }
  if(image.complete&&image.naturalWidth)slice();else image.addEventListener('load',slice,{once:true})
  return result
}
const moving=tiles(motion,4),symbols=tiles(icons,3)
export class Brushes {
  constructor(readonly g:CanvasRenderingContext2D,readonly seed:number){}
  image(bank:HTMLCanvasElement[],index:number,x:number,y:number,w:number,h:number,a:number,rot=0){
    const tile=bank[index];if(!tile||a<=0||w<=0||h<=0)return
    const g=this.g;g.save();g.translate(x,y);g.rotate(rot);g.globalAlpha*=limit(a);g.drawImage(tile,-w/2,-h/2,w,h);g.restore()
  }
  symbol(i:number,x:number,y:number,w:number,h:number,a=1,rot=0){this.image(symbols,i,x,y,w,h,a,rot)}
  texture(row:number,frame:number,x:number,y:number,w:number,h:number,a=1,rot=0){
    const f=Math.max(0,Math.min(3,frame)),i=Math.floor(f)
    this.image(moving,row*4+i,x,y,w,h,a*(1-(f-i)),rot)
    if(i<3)this.image(moving,row*4+i+1,x,y,w,h,a*(f-i),rot)
  }
  line(points:Point[],color:string,width:number){
    const g=this.g;g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.stroke()
  }
  glow(x:number,y:number,r:number,color:string){
    if(r<=0)return
    const g=this.g,grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,'transparent')
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
  }
  sparks(p:Point,r:number,t:number,color:string,count=23,gravity=.5){
    const g=this.g
    for(let i=0;i<count;i++){
      const a=noise(i+this.seed)*circle,d=r*(.2+.8*noise(i+21)),vx=Math.cos(a)*d,vy=Math.sin(a)*d
      const x=p.x+t*vx,y=p.y+t*vy+gravity*r*t*t
      g.strokeStyle=color;g.lineWidth=.8+noise(i)*2;g.beginPath();g.moveTo(x-vx*.038,y-vy*.038);g.lineTo(x,y);g.stroke()
    }
  }
  flame(p:Point,r:number,t:number,heading=0){
    const g=this.g;g.save();g.translate(p.x,p.y);g.rotate(heading)
    for(let i=5;i>=0;i--){
      const z=i/5,wave=Math.sin(t*24-i*.85)
      this.texture(0,1.4+1.35*Math.sin(t*18-i*.67),-r*(.43+3.7*z),wave*r*.27*z,
        r*(3.2-z*.6),r*(2.35-z*1.6),1-z*.5,wave*.10)
    }
    this.glow(0,0,r*1.25,'rgba(255,187,63,.82)')
    for(let i=0;i<12;i++){
      const z=(noise(i)+t*(.9+noise(i+3)))%1
      this.glow(-r*z*5,r*(noise(i+24)-.5)*1.6*z,r*(.04+.09*(1-z)),'#ffcc74')
    }
    g.restore()
  }
  blast(b:Body,t:number,magnitude=1){
    const r=b.height*magnitude,p=limit(t/.94)
    this.glow(b.x,b.y,r*.59*(.6+p),'rgba(255,100,22,'+(.48*(1-p))+')')
    for(let i=0;i<6;i++){
      const theta=i*circle/6,spread=r*.25*Math.sin(p*Math.PI*.75)
      this.texture(1,Math.min(3,p*3.6+noise(i)*.36),b.x+Math.cos(theta)*spread,b.y+Math.sin(theta)*spread-r*p*.09,
        r*(.44+.42*Math.sqrt(p)),r*(.5+.45*Math.sqrt(p)),1-p*.7,Math.sin(theta)*.19)
    }
    this.sparks(b,r*.74,p,'#ffc275',28,.35)
  }
  vapor(p:Point,r:number,t:number,density=.75){
    for(let i=0;i<7;i++){
      const angle=noise(i+this.seed)*circle,wind=Math.sin(t*3+i)
      this.texture(3,limit(t+.12*noise(i))*3,p.x+Math.cos(angle)*r*t*.40+wind*r*.035,p.y-r*t*(.18+noise(i+1)*.34),
        r*(.32+t*.72),r*(.35+t*.58),density*(1-t*.7),wind*.24)
    }
  }
  water(b:Body,t:number){
    const r=b.height,p=limit(t/.94)
    for(let i=0;i<5;i++){
      const a=(i-2)*.45,d=r*.20*Math.sqrt(p)
      this.texture(2,Math.min(3,p*3.4),b.x+Math.sin(a)*d,b.foot-r*.25-d*Math.cos(a),r*(.75+p*.32),r*(.84+p*.28),.92,a)
    }
    this.sparks({x:b.x,y:b.foot-r*.4},r*.75,p,'#b8edff',29,.72)
    if(p>.2)this.vapor(b,r*.8,p,.29)
  }
  bolt(from:Point,to:Point,t:number,scale:number,seed=0){
    const g=this.g,dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy)||1
    const points:Point[]=[]
    for(let i=0;i<=26;i++){
      const q=i/26,envelope=Math.sin(q*Math.PI)
      const zig=(noise(i+seed+this.seed)-.5)*scale*.15+Math.sin(i*1.73+t*12+seed)*scale*.025
      points.push({x:from.x+q*dx+envelope*zig*dy/length,y:from.y+q*dy-envelope*zig*dx/length})
    }
    this.line(points,'rgba(128,91,255,.22)',Math.max(4,scale*.035))
    this.line(points,'#b9a0ff',Math.max(2,scale*.014));this.line(points,'#fffcff',Math.max(1,scale*.0055))
    for(let k=3;k<23;k+=3){
      const base=points[k],side=k%2?1:-1,reach=scale*(.12+.24*noise(k+seed))
      const branch=Array.from({length:7},(_,j)=>({x:base.x+side*reach*j/6+Math.sin(j*3+t*9)*j,y:base.y+j*reach*.085+(noise(k*j+seed)-.5)*reach*.19}))
      this.line(branch,'#b8b5ff',Math.max(1,scale*.006))
      this.line([branch[3],{x:branch[3].x+side*reach*.2,y:branch[3].y-7},{x:branch[3].x+side*reach*.38,y:branch[3].y-5}],'#c1bfff',1)
    }
    g.lineCap='round'
  }
  roots(b:Body,growth:number,t:number,burning=false){
    const r=b.height,g=this.g
    for(let i=0;i<7;i++){
      const side=i%2?1:-1,base=b.x+side*r*(.14+noise(i)*.32)
      const point=(q:number)=>({x:base+side*r*q*(-.28+Math.sin(q*8+i+t*.5)*.21),y:b.foot-r*q*(.64+.33*noise(i+6))})
      let prev=point(0)
      for(let j=1;j<=22;j++){
        const q=Math.min(growth,j/22),p=point(q),w=r*.044*(1-q*.9)
        this.line([prev,p],burning?'#9b5230':'#72824c',w)
        this.line([{x:prev.x-2,y:prev.y},p],burning?'#ffa12d':'#b1cf81',w*.25)
        if(j%3===0){
          this.line([prev,{x:p.x+side*w*1.6,y:p.y-w*1.5},p],burning?'#ff9450':'#9bb977',1.6)
          if(burning)this.texture(0,1.5+Math.sin(t*17+j),p.x,p.y-w*2,w*7,w*5,.88,-1.55)
          else {g.fillStyle='#87bd70';g.beginPath();g.ellipse(p.x,p.y,w*.85,w*.28,side*.78,0,circle);g.fill()}
        }
        prev=p;if(q>=growth)break
      }
    }
    this.sparks({x:b.x,y:b.foot},r*.42,growth,'#af996e',20,.32)
  }
  vortex(b:Body,t:number){
    const g=this.g,r=b.height
    for(let j=0;j<6;j++){
      const path=Array.from({length:31},(_,i)=>{const q=i/30,a=t*8+q*4+j,radius=r*(.2+q*.32)
        return {x:b.x+Math.sin(a)*radius,y:b.foot-r*(j/7+q*.24)+Math.cos(a)*radius*.22}})
      this.line(path,j%2?'#a3edc0':'rgba(185,161,255,.7)',1+j%3)
      for(let k=4;k<30;k+=8){g.fillStyle='#afdc8b';g.beginPath();g.ellipse(path[k].x,path[k].y,5,1.8,t*6+k,0,circle);g.fill()}
    }
  }
  charge(b:Body,t:number){
    const g=this.g,h=b.height,w=Math.min(b.width,h*.85)
    const gather=limit(t/.32),eruption=limit((t-.25)/.24),peak=limit((t-.88)/.22)
    const fade=limit((1.50-t)/.36),power=eruption*fade
    g.save()
    this.glow(b.x,b.foot-h*.48,h*.65,'rgba(133,93,218,'+(.16*gather*fade)+')')
    // Each ribbon grows from a fixed root and bends at its shoulder and tip.
    // Keep the strongest light on the flanks so the costume stays legible.
    for(let layer=0;layer<3;layer++){
      const count=layer===0?9:7
      for(let i=0;i<count;i++){
        const side=i%2?1:-1,seed=noise(i+layer*17)
        const phase=t*(7+layer*3)+i*2.3,flow=Math.sin(phase)
        const x=b.x+side*w*(.19+seed*.24+layer*.04)
        const base=b.foot-h*.025,reach=h*power*(.57+.43*seed+.10*Math.sin(phase*.8)+peak*.13)
        if(reach<1)continue
        const spread=w*(.10+seed*.10),edge=x+side*spread
        const tip=x+side*w*(.02+.13*flow)
        const grad=g.createLinearGradient(x,base,x,base-reach)
        grad.addColorStop(0,layer===0?'rgba(136,93,226,.04)':'rgba(255,166,40,.08)')
        grad.addColorStop(.32,layer===0?'rgba(139,106,237,.36)':layer===1?'rgba(255,169,44,.75)':'rgba(255,228,159,.88)')
        grad.addColorStop(.76,layer===0?'rgba(112,207,241,.20)':'rgba(255,219,122,.54)')
        grad.addColorStop(1,'rgba(255,246,197,.05)')
        g.fillStyle=grad;g.beginPath();g.moveTo(x,base)
        g.bezierCurveTo(edge+side*w*.18,base-reach*.20,edge-side*w*.12,base-reach*.48,edge+side*w*.08,base-reach*.64)
        g.quadraticCurveTo(edge,base-reach*.57,tip,base-reach)
        g.bezierCurveTo(x+side*w*.13,base-reach*.57,x-side*w*.05,base-reach*.25,x,base);g.fill()
      }
    }
    for(let i=0;i<28;i++){
      const seed=noise(i+this.seed),side=i%2?1:-1,q=(t*(.6+.4*seed)+seed)%1
      const x=b.x+side*w*((1-gather)*(.8+seed)+.27+.24*seed+.10*Math.sin(6*q+i))
      const y=b.foot-h*q*(.65+.6*power)
      this.line([{x:x+side*2,y:y+h*(.018+.075*power)},{x,y}],i%4?'rgba(255,220,136,.8)':'#aaeaff',.8+seed*1.7)
    }
    for(let i=0;i<8;i++){
      const q=(t*.59+i/8)%1,a=i*2.4+t*(i%2?.9:-.8)
      g.save();g.globalAlpha*=Math.sin(q*Math.PI)*fade;g.translate(b.x+Math.cos(a)*w*.65,b.foot-h*(q+.09))
      g.rotate(Math.sin(a)*.55)
      this.line([{x:-4,y:5},{x:-2,y:-7},{x:5,y:-3},{x:-1,y:0},{x:5,y:5}],i%2?'#ffe5a3':'#b2edff',1.9);g.restore()
    }
    if(t>.88){
      const pulse=limit((t-.88)/.48)
      g.strokeStyle='rgba(255,234,182,'+(1-pulse)+')';g.lineWidth=2+2*(1-pulse)
      g.beginPath();g.ellipse(b.x,b.foot-h*.025,w*(.24+pulse*.76),h*(.035+pulse*.13),0,0,circle);g.stroke()
    }
    g.restore()
  }
}

