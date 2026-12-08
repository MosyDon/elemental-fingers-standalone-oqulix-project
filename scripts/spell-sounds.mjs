// Original stereo sound design. FFmpeg only encodes the authored PCM to local Vorbis files.
import {mkdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const rate=32000,impact=.52,seconds=2.25,tau=2*Math.PI
const cues=['fireball','water-blast','thunderbolt','nature-strike','magic-charge','steam-explosion','plasma-strike','thunderstorm','wildfire','arcane-storm','thorn-shot','root-lash','cinderfall','thorn-barrage','burning-roots','infernal-meteor','abyssal-flame','cataclysm']
mkdirSync('public/audio/spells',{recursive:true})
for(const [index,name] of cues.entries()){
  if(process.argv[2] && process.argv[2]!==name)continue
  const n=Math.ceil(rate*seconds),left=new Float32Array(n),right=new Float32Array(n)
  let seed=(index+347)*979
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function layer(at,duration,gain,pan,shape){
    const start=Math.round(at*rate),size=Math.min(n-start,Math.round(duration*rate))
    for(let i=0;i<size;i++){
      const t=i/rate,u=t/duration,decay=Math.min(1,(size-i)/100)
      const v=shape(t,u)*gain*decay
      left[start+i]+=v*Math.sqrt((1-pan)/2);right[start+i]+=v*Math.sqrt((1+pan)/2)
    }
  }
  // Two independent filter memories create a moving band of turbulence.
  function air(at,dur,lo,hi,gain,pan=0,attack=.035,power=1.6){
    let l=0,h=0
    layer(at,dur,gain,pan,(t,u)=>{
      const white=rng()*2-1,cut=1-.55*u
      h+=(white-h)*(1-Math.exp(-tau*hi*cut/rate));l+=(white-l)*(1-Math.exp(-tau*lo*cut/rate))
      return (h-l)*Math.min(1,t/attack)*((1-u)**power)
    })
  }
  function resonant(at,dur,hz,end,gain,pan=0,decay=5){
    let phase=0
    layer(at,dur,gain,pan,(t,u)=>{
      phase+=tau*(end+(hz-end)*Math.exp(-u*5))/rate
      return (Math.sin(phase)+.14*Math.sin(2.03*phase))*Math.exp(-decay*u)*Math.min(1,t/.004)
    })
  }
  function pops(at,dur,count,wood=false){
    for(let i=0;i<count;i++){
      const a=at+dur*rng(),v=.10+.29*rng(),pan=rng()*1.6-.8
      air(a,.012+rng()*.04,wood?630:1800,wood?3700:9500,v,pan,.001,4)
      if(wood)resonant(a,.065,160+rng()*230,95+rng()*80,v*.7,pan)
    }
  }
  function combustion(at,dur,weight){
    let brown=0,swirl=0
    layer(at,dur,weight*.85,.04,(t,u)=>{
      brown=brown*.96+(rng()*2-1)*.21;swirl=swirl*.998+(rng()*2-1)*.035
      return Math.tanh(brown*(1.2+Math.abs(swirl)*3))*(.65+.35*Math.sin(19*t+4*Math.sin(6*t)))*Math.min(1,t/.045)*(1-u)**.8
    })
    air(at,dur,100,1050,weight*.85,.13,.07,1.2);pops(at,dur,Math.ceil(15*dur))
  }
  function boom(at,weight){
    air(at,.16,130,6800,weight*1.7,.18,.002,3);resonant(at,.75,134,38,weight*.84,.08)
    air(at+.022,.85,28,240,weight*2.9,-.1,.025,1.8)
  }
  function fire(){
    pops(0,.12,5);combustion(.035,.43,.5);air(.17,.36,280,2700,1.45,-.17,.13,.65)
    boom(impact,1);combustion(impact+.05,1.15,.96)
  }
  function liquid(at,dur,count){
    for(let i=0;i<count;i++){
      const start=at+rng()*dur,f=440+2400*rng(),pan=rng()*1.6-.8
      resonant(start,.035+.076*rng(),f*.61,f,.19+rng()*.2,pan,4)
    }
  }
  function water(){
    liquid(0,.26,14);air(.15,.44,220,3200,1.50,-.22,.16,.7)
    air(impact,.50,320,8500,1.85,.15,.008,2);air(impact+.05,.67,80,1850,1.18,-.1,.035,2.4)
    liquid(impact+.03,.76,38);resonant(impact,.21,175,80,.27)
  }
  function discharge(at,size){
    for(let i=0;i<5;i++)air(at+i*.012,.028+i*.008,380,10800,size*(1.7-i*.16),i%2?.24:-.18,.0007,2.3)
    for(let i=0;i<4;i++){
      const d=at+.035+i*.10
      air(d,.72,30,340-i*35,size*(3.2-i*.4),i%2?.38:-.32,.012,1.7)
      resonant(d,.64,86-i*8,37+i*2,size*.29,i%2?.27:-.2,3)
    }
  }
  function lightning(){
    for(let i=0;i<11;i++)air(.03+i*.039,.012+i*.002,2300,9700,.32+i*.02,-.3+i*.04,.001,3)
    discharge(impact,1)
  }
  function timber(at,weight){
    pops(at,.27,15,true);air(at,.34,110,950,weight*1.3,.13,.009,2.4)
    for(const [i,note] of [138,229,351].entries())resonant(at+.014*i,.23,note,note*.75,weight*.32)
    air(at+.10,.65,1150,6200,.52,-.19,.08,1.6)
  }
  function wind(at,dur,v){
    air(at,dur,260,2400,1.15*v,-.52,.13,.9);air(at+.075,dur,380,3600,.94*v,.48,.14,1.4)
  }
  function thorns(count){
    for(let i=0;i<count;i++){
      air(.13+i*.055,.26,1100,6300,.72,i%2?.3:-.25,.07,1)
      timber(impact+i*.062,.70)
    }
  }
  switch(name){
    case 'fireball':fire();break
    case 'water-blast':water();break
    case 'thunderbolt':lightning();break
    case 'nature-strike':wind(.02,.48,.6);pops(.15,.32,8,true);timber(impact,1.1);timber(.83,.6);break
    case 'magic-charge':
      for(let i=0;i<7;i++){resonant(.02+i*.067,.47,120+i*34,230+i*56,.21,-.55+i*.16,1.6)}
      wind(.01,.88,.66);air(.19,.87,35,195,1.20,-.12,.25,.65);resonant(.31,.74,57,91,.34,0,1.15)
      for(const [i,f] of [330,494,659,880].entries())resonant(.90+i*.04,.71,f,f,.19)
      air(.92,.45,160,1800,.67,.1,.012,2);break
    case 'steam-explosion':liquid(0,.34,19);combustion(.10,.38,.5);boom(impact,.9);air(impact,1.19,2200,11800,1.85,.12,.008,1);liquid(.92,.48,12);break
    case 'plasma-strike':fire();discharge(impact+.015,.77);resonant(.1,.42,140,590,.25);break
    case 'thunderstorm':air(0,1.95,1600,8700,.89,-.25,.16,.55);liquid(.13,1.3,47);discharge(impact,1);discharge(1.04,.65);break
    case 'wildfire':pops(.06,.45,15,true);timber(impact,.8);combustion(impact,1.49,1.35);timber(1.02,.55);break
    case 'arcane-storm':wind(0,1.56,1.5);pops(.25,.75,16,true);discharge(impact,.88);discharge(1.13,.66);break
    case 'thorn-shot':thorns(1);break
    case 'thorn-barrage':thorns(4);break
    case 'root-lash':pops(.04,.42,12,true);wind(.2,.32,.6);timber(impact,1.25);break
    case 'cinderfall':pops(.05,.42,16,true);fire();timber(impact+.1,.9);break
    case 'burning-roots':timber(.12,.5);timber(impact,1.05);combustion(.55,1.22,1.1);break
    case 'infernal-meteor':wind(.02,.52,1.65);resonant(.04,.46,450,68,.46);boom(impact,1.4);combustion(.57,1.28,1.18);break
    case 'abyssal-flame':combustion(0,.52,.92);wind(.15,.64,1.25);combustion(impact,1.5,1.48);resonant(impact,.78,91,47,.48);break
    case 'cataclysm':air(0,.5,30,300,2.5,-.2,.1,.45);for(let i=0;i<4;i++)boom(impact+i*.14,1-i*.1);combustion(.61,1.28,1.25);break
  }
  const pcm=Buffer.alloc(n*4)
  for(let i=0;i<n;i++)for(const [ch,s] of [left,right].entries()){
    const echo=(s[i-2100]||0)*.16+(s[i-4850]||0)*.09
    pcm.writeInt16LE(Math.round(Math.tanh((s[i]+echo)*1.24)*22400),i*4+ch*2)
  }
  const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','s16le','-ar',String(rate),'-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','5','public/audio/spells/'+name+'.ogg'],{input:pcm})
  if(result.status!==0)throw Error(String(result.stderr??result.error))
}
