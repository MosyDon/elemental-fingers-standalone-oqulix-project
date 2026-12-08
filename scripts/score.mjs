// Render the original looping score. Run from the project root with Node and FFmpeg.
import {spawnSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
mkdirSync('public/audio',{recursive:true})
const sr=24000,tau=2*Math.PI
const scores={
  menu:{bpm:70,root:50,chords:[0,-5,-2,-7],melody:[12,15,19,17,14,10,7,12]},
  forest:{bpm:92,root:50,chords:[0,3,-2,-5],melody:[7,12,15,14,7,10,14,12]},
  citadel:{bpm:104,root:43,chords:[0,1,-2,-5],melody:[12,13,7,3,10,7,1,0]},
  enrage:{bpm:122,root:43,chords:[0,-1,1,-2],melody:[12,7,13,7,15,12,8,1]}
}
for(const [scene,{bpm,root,chords,melody}] of Object.entries(scores)){
  const beat=60/bpm,n=Math.round(sr*beat*32),mix=new Float32Array(n)
  let seed=1987
  function note(at,midi,duration,voice,volume){
    const hz=440*2**((midi-69)/12),len=Math.floor(duration*sr),start=Math.round(at*sr)
    for(let i=0;i<len;i++){
      const t=i/sr,p=tau*hz*t,decay=Math.exp(-3*t/duration)
      let sample=0
      if(voice==='bow'){
        const phase=p+.028*Math.sin(t*29),env=Math.min(1,t/.22,(duration-t)/.34)
        sample=env*(Math.sin(phase)+.42*Math.sin(2*phase)+.19*Math.sin(3*phase)+.38*Math.sin(phase*1.003)+.24*Math.sin(phase*.997))
      }else if(voice==='harp')sample=decay*Math.min(1,t/.009)*(Math.sin(p)+.48*Math.sin(p*2.002)*Math.exp(-t*4)+.21*Math.sin(p*3.997)*Math.exp(-t*7))
      else if(voice==='flute')sample=Math.min(1,t/.13,(duration-t)/.18)*(Math.sin(p+.085*Math.sin(31*t))+.13*Math.sin(p*2))*(.75+.25*decay)
      else {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        sample=Math.exp(-7*t/duration)*(Math.sin(p+3*(1-Math.exp(-32*t)))+.32*(seed/2147483648-1)*Math.exp(-28*t))
      }
      mix[(start+i)%n]+=sample*volume
    }
  }
  for(let bar=0;bar<8;bar++){
    const base=root+chords[bar%4],start=bar*4*beat
    for(const [j,interval] of [0,7,15].entries())note(start+j*.035,base+interval,4.15*beat,'bow',.065-j*.012)
    for(let step=0;step<8;step++)note(start+step*beat/2,base+[0,7,12,15,19,15,12,7][step],beat*1.45,'harp',scene==='menu'?.12:.09)
    note(start+.5*beat,root+melody[bar]+12,beat*1.7,'flute',.105)
    note(start+2.5*beat,root+melody[(bar+1)%8]+12,beat*1.3,'flute',.068)
    if(scene!=='menu')for(const offset of (scene==='enrage'?[0,.75,1.5,2,2.75,3.5]:[0,1.5,2.75]))note(start+offset*beat,base-12,beat*.85,'drum',.24)
  }
  const pcm=Buffer.alloc(n*4)
  for(let i=0;i<n;i++)for(let ch=0;ch<2;ch++){
    let v=mix[i]
    for(const [j,delay] of [.067,.139,.257,.411].entries())v+=mix[(i+n-Math.round((delay+ch*.011)*sr))%n]*(.19/(1+j*.6))
    pcm.writeInt16LE(Math.round(Math.tanh(v)*28000),4*i+ch*2)
  }
  const out=spawnSync('ffmpeg',['-loglevel','error','-y','-f','s16le','-ar',String(sr),'-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','4','public/audio/'+scene+'.ogg'],{input:pcm})
  if(out.status!==0)throw Error(String(out.stderr??out.error))
}

