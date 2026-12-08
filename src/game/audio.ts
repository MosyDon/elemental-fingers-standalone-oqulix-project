import type {Cue} from './combat'
export type Mix={music:number;sfx:number;mute:boolean}
export type Theme='menu'|'forest'|'citadel'|'enrage'
export function savedMix():Mix {
  try {
    const m=JSON.parse(localStorage.getItem('guardian.mix')??'{}')
    return {music:Number.isFinite(m.music)?Math.max(0,Math.min(1,m.music)):.42,sfx:Number.isFinite(m.sfx)?Math.max(0,Math.min(1,m.sfx)):.65,mute:m.mute===true}
  } catch{return {music:.42,sfx:.65,mute:false}}
}
export class GameAudio {
  private ctx?:AudioContext
  private bus?:GainNode
  private noise?:AudioBuffer
  private track?:HTMLAudioElement
  private theme?:Theme
  private sources=new Set<AudioScheduledSourceNode>()
  private mix=savedMix()
  private epoch=0
  private samples=new Map<string,Promise<AudioBuffer|null>>()
  private loadSample(name:string){
    let pending=this.samples.get(name)
    if(!pending){
      const ctx=this.ctx!
      pending=fetch('/audio/spells/'+name+'.ogg').then(async r=>{
        if(!r.ok)throw Error(r.statusText)
        return ctx.decodeAudioData(await r.arrayBuffer())
      }).catch(()=>null)
      this.samples.set(name,pending)
    }
    return pending
  }
  private sample(name:string,duration?:number){
    const ctx=this.ctx
    if(!ctx||!this.bus||this.mix.mute||this.mix.sfx===0)return
    const epoch=this.epoch,at=ctx.currentTime
    void this.loadSample(name).then(buffer=>{
      if(!buffer||epoch!==this.epoch||ctx.state==='closed')return
      const offset=ctx.currentTime-at,length=duration??buffer.duration
      if(offset>=length)return
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      source.buffer=buffer;gain.gain.value=.88
      if(duration){
        const end=ctx.currentTime+length-offset
        gain.gain.setValueAtTime(.88,Math.max(ctx.currentTime,end-.035))
        gain.gain.linearRampToValueAtTime(0,end)
      }
      source.connect(gain);gain.connect(this.bus!)
      source.onended=()=>{this.sources.delete(source);source.disconnect();gain.disconnect()}
      this.sources.add(source);source.start(0,offset,length-offset)
    })
  }
  unlock(){
    try{
      if(!this.ctx){
        this.ctx=new AudioContext();this.bus=this.ctx.createGain()
        const limiter=this.ctx.createDynamicsCompressor();this.bus.connect(limiter);limiter.connect(this.ctx.destination)
        this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate*2,this.ctx.sampleRate)
        const data=this.noise.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
        this.levels(this.mix)
        for(const name of ['fireball','water-blast','thunderbolt','nature-strike','magic-charge','steam-explosion','plasma-strike','thunderstorm','wildfire','arcane-storm','thorn-shot','root-lash','cinderfall','thorn-barrage','burning-roots','infernal-meteor','abyssal-flame','cataclysm'])void this.loadSample(name)
      }
      void this.ctx.resume().catch(()=>{})
    }catch{/* Browsers without audio still support combat. */}
  }
  levels(m:Mix){
    this.mix=m
    if(this.bus)this.bus.gain.value=m.mute?0:m.sfx
    if(this.track)this.track.volume=m.mute?0:m.music
  }
  music(theme:Theme|null){
    if(!this.ctx)return
    if(!theme){this.track?.pause();return}
    if(this.theme!==theme){
      this.track?.pause();this.track=new Audio('/audio/'+theme+'.ogg');this.track.loop=true;this.theme=theme
    }
    this.levels(this.mix)
    if(this.track?.paused)void this.track.play().catch(()=>{})
  }
  hush(){this.epoch++;for(const source of this.sources){try{source.stop()}catch{}}this.sources.clear()}
  private voice(delay:number,duration:number,freq:number,end:number,level:number,type:OscillatorType|'noise'){
    const ctx=this.ctx
    if(!ctx||!this.bus||this.mix.mute||this.mix.sfx===0)return
    const at=ctx.currentTime+delay,gain=ctx.createGain(),filter=ctx.createBiquadFilter()
    const source=type==='noise'?ctx.createBufferSource():ctx.createOscillator()
    if(source instanceof OscillatorNode){
      source.type=type as OscillatorType;source.frequency.setValueAtTime(freq,at);source.frequency.exponentialRampToValueAtTime(end,at+duration)
      filter.type='lowpass';filter.frequency.value=2500
    }else{
      source.buffer=this.noise!;source.loop=true;filter.type='bandpass';filter.Q.value=.75
      filter.frequency.setValueAtTime(freq,at);filter.frequency.exponentialRampToValueAtTime(end,at+duration)
    }
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+Math.min(.045,duration/5));gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
    source.connect(filter);filter.connect(gain);gain.connect(this.bus)
    source.onended=()=>{this.sources.delete(source);source.disconnect();filter.disconnect();gain.disconnect()}
    this.sources.add(source);source.start(at);source.stop(at+duration+.01)
  }
  chime(kind:'ui'|'rest'|'victory'|'defeat'|'enrage'|'expire'){
    const notes={ui:[440],rest:[392,494,587],victory:[330,392,494,660],defeat:[294,247,196],enrage:[98,92,73],expire:[622,415]}[kind]
    notes.forEach((n,i)=>this.voice(i*.12,kind==='ui'?.12:.72,n,n*.998,.13,kind==='enrage'?'sawtooth':'sine'))
    if(kind==='enrage'||kind==='defeat')this.voice(.05,1,220,48,.36,'noise')
  }
  play(c:Cue){
    const v=this.voice.bind(this)
    const move=c.move??''
    const name=(move||c.title).toLowerCase().replaceAll(' ','-')
    if(c.kind==='warn'){
      if(!/Armor|Shield/.test(move))this.sample(name,.25)
      v(0,.56,move==='Cataclysm'?82:165,196,.09,'triangle');return
    }
    if(c.kind==='palm'||c.kind==='armor'||c.kind==='block'){
      const at=c.kind==='block'?.52:0
      if(c.kind==='block')this.sample(name,at)
      for(const [i,n] of [330,495,825].entries())v(at+i*.04,.8,n,n,.085,'sine')
      v(at,.65,90,85,.09,'triangle');return
    }
    if(c.title==='Healing Bloom'){
      v(.14,.40,430,1800,.20,'noise')
      for(const [i,n] of [523,659,784].entries())v(.52+i*.08,.8,n,n,.13,'sine')
      return
    }
    this.sample(c.kind==='fist'?'magic-charge':name)
  }
  dispose(){this.hush();this.track?.pause();void this.ctx?.close()}
}
