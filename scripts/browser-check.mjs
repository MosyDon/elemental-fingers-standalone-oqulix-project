// Local Edge integration check. The simulated tracker exists only on the temporary Vite test server.
import {createServer,preview} from 'vite'
import {spawn,spawnSync} from 'node:child_process'
import {mkdtemp,rm,realpath,readFile,readdir} from 'node:fs/promises'
import {resolve,dirname,join} from 'node:path'
import assert from 'node:assert/strict'
const cwd=await realpath(process.cwd()), profile=await mkdtemp(resolve(cwd,'.browser-check-'))
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let edge,prod,dev,closeBrowser
try {
  prod=await preview({preview:{host:'127.0.0.1',port:0}})
  const origin='http://127.0.0.1:'+prod.httpServer.address().port
  const binary=process.argv.includes('--chrome')?'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe':'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  edge=spawn(process.env.EDGE_BINARY??binary,
    ['--headless','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],
    {windowsHide:true,stdio:'ignore'})
  const waits=new Map(),errors=[]
  let seq=0,endpoint
  for(let i=0;i<150&&!endpoint;i++){
    if(edge.exitCode!==null)throw Error('Edge exited '+edge.exitCode)
    try{const [port,path]=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/);if(path)endpoint='ws://127.0.0.1:'+port+path}catch{}
    if(!endpoint)await sleep(200)
  }
  if(!endpoint)throw Error('Edge did not expose its local debugging endpoint')
  const ws=new WebSocket(endpoint)
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no})
  ws.onmessage=ev=>{
    const m=JSON.parse(ev.data)
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)
    waits.get(m.id)?.(m)
  }
  function call(method,params={},sessionId){
    const id=++seq
    return new Promise((ok,no)=>{
      const timer=setTimeout(()=>no(Error(method+' timed out')),14000)
      waits.set(id,m=>{clearTimeout(timer);waits.delete(id);m.error?no(Error(m.error.message)):ok(m.result)})
      ws.send(JSON.stringify({id,method,params,sessionId}))
    })
  }
  closeBrowser=()=>ws.send(JSON.stringify({id:++seq,method:'Browser.close'}))
  console.log('Connected to local headless browser')
  const {targetId}=await call('Target.createTarget',{url:'about:blank'})
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true})
  const tab=(method,params)=>call(method,params,sessionId)
  const js=async expression=>{
    const r=await tab('Runtime.evaluate',{expression,returnByValue:true,userGesture:true,awaitPromise:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description)
    return r.result.value
  }
  async function see(expr){
    for(let i=0;i<230;i++){if(await js('Boolean('+expr+')'))return;await sleep(80)}
    throw Error('Missing '+expr+' on '+(await js('document.body.innerText.slice(0,500)')))
  }
  async function click(label){
    const expr='Array.from(document.querySelectorAll("button")).find(b=>b.offsetWidth&&b.textContent.trim()==='+JSON.stringify(label)+')'
    await see(expr);await js(expr+'.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));'+expr+'.click()');await sleep(70)
  }
  const viewport=(width,height)=>tab('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  async function review(label){
    if(!process.argv.includes('--review-art'))return
    const {width,height}=await js('({width:innerWidth,height:innerHeight})')
    const shot=await tab('Page.captureScreenshot',{format:'jpeg',quality:65,clip:{x:0,y:0,width,height,scale:.4}})
    console.log('PREVIEW '+label+' '+shot.data)
  }
  async function key(key){
    const windowsVirtualKeyCode=key==='Escape'?27:key.toUpperCase().charCodeAt(0)
    for(const type of ['keyDown','keyUp'])await tab('Input.dispatchKeyEvent',{type,key,windowsVirtualKeyCode})
    await sleep(90)
  }
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:profile})
  await viewport(1366,768)
  await tab('Runtime.enable')
  await tab('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(navigator.mediaDevices,"getUserMedia",{value:async()=>{window.cameraRequests=(window.cameraRequests||0)+1;throw new DOMException("Denied for test","NotAllowedError")}})'})
  await tab('Page.navigate',{url:origin})
  await see('document.querySelector(".hero h1") && document.querySelector(".boss img").naturalWidth>0')
  await review('title')
  await key('b');await see('document.querySelector("dialog[open]")')
  for(const [w,h] of [[1366,768],[1920,1080],[390,844]]){
    await viewport(w,h)
    if(w===390)await click('Combinations')
    await see('Array.from(document.querySelectorAll("dialog dt")).filter(n=>n.offsetWidth).length==='+ (w===390?6:12))
    assert.ok(await js('document.querySelector("dialog").clientWidth<=innerWidth'))
    if(w!==1920)await review(w===1366?'window-book':'narrow-book')
  }
  await key('Escape');await see('!document.querySelector("dialog[open]")');await viewport(1366,768)
  await click('How to play')
  assert.equal(await js('document.querySelectorAll("dialog .illustrated-row .hand-sign").length'),6)
  await click('Close ✕')
  // Decode each asset in the production browser, including the bundled score.
  assert.ok(await js(`(async()=>{
    for(const name of ['male','female','grove','cinderwood','citadel','thornling','cinder-warden','malakar','spell-atlas','element-motion','grimoire']){
      const i=new Image();i.src='/art/'+name+'.png';await i.decode()
    }
    const ctx=new AudioContext()
    try{for(const n of ['menu','forest','citadel','enrage']){
      const a=await ctx.decodeAudioData(await (await fetch('/audio/'+n+'.ogg')).arrayBuffer());if(a.duration<10)return false
    }
      for(const n of ['fireball','water-blast','thunderbolt','nature-strike','magic-charge','steam-explosion','plasma-strike','thunderstorm','wildfire','arcane-storm','thorn-shot','root-lash','cinderfall','thorn-barrage','burning-roots','infernal-meteor','abyssal-flame','cataclysm']){
        const a=await ctx.decodeAudioData(await (await fetch('/audio/spells/'+n+'.ogg')).arrayBuffer());if(a.duration<1||a.numberOfChannels!==2)return false
      }
    }finally{await ctx.close()}return true
  })()`))
  await click('Start adventure');await see('document.querySelectorAll(".portrait").length===2')
  await js('document.querySelectorAll(".portrait")[1].click()')
  await tab('Page.reload');await see('document.querySelector(".hero h1")')
  assert.ok(await js('!document.querySelector("video").srcObject'))
  await click('Start adventure');await see('document.querySelectorAll(".portrait")[1]?.getAttribute("aria-pressed")==="true"')
  await click('Continue ⟶');await click('Continue ⟶')
  await see('document.querySelector(".privacy")?.textContent.includes("locally")')
  assert.deepEqual(await js('Array.from(document.querySelectorAll(".intro .hand-sign"),n=>n.getAttribute("aria-label"))'),['Thumb + index','Thumb + middle','Thumb + ring','Thumb + little','Open palm','Closed fist'])
  for(const [w,h] of [[390,844],[1024,640],[1366,768]]){
    await viewport(w,h)
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth+2 && Array.from(document.querySelectorAll(".intro .sign-card")).every(c=>c.offsetWidth>0)'))
  }
  await review('intro')
  for(const fullscreen of [false,true]){
    if(fullscreen)await click('Fullscreen')
    await click('How to Play');await see('document.querySelector("dialog[open] .recipes")')
    if(!fullscreen)await review('intro-help')
    await click('Close ✕')
    assert.ok(await js('!!document.querySelector(".intro") && !window.cameraRequests'))
    if(fullscreen)await click('Exit fullscreen')
  }
  await click('Enable camera & play')
  await see('document.body.innerText.includes("Camera unavailable")');await click('Retry camera')
  await see('document.body.innerText.includes("Camera unavailable")')
  await tab('Page.navigate',{url:origin+'/?lab'});await see('document.querySelector("h1")?.textContent.includes("tracking lab")')
  console.log('PASS production menu, characters, asset and audio decode, camera denial and retry, diagnostic lab')
  dev=await createServer({server:{host:'127.0.0.1',port:0},plugins:[{
    name:'simulate-confirmed-input',enforce:'pre',transform(code,id){
      if(id.endsWith('/src/game/Effects.tsx'))return code+'\nexport {drawSpell}'
      if(!id.endsWith('/src/tracker.ts'))return
      return code.replace('export function startTracker','function originalTracker')+`
        export function startTracker(video,frame,fail,ready){
          ready();const send=(event)=>frame({...idle,validity:'Valid',side:'Right',reading:{gesture:event??'neutral'},status:'Ready',event})
          window.simulate=send;send();const timer=setInterval(()=>send(),130)
          return ()=>{clearInterval(timer);delete window.simulate}
        }`
    }}]})
  await dev.listen();await tab('Page.navigate',{url:'http://127.0.0.1:'+dev.httpServer.address().port})
  await see('document.querySelector(".hero h1")')
  // Render each enemy move independently of the real encounter clock.
  assert.ok(await js(`(async()=>{
    const {drawSpell}=await import('/src/game/Effects.tsx')
    const {Brushes}=await import('/src/game/elementBrushes.ts')
    await Promise.all(['element-motion','spell-atlas'].map(name=>{
      const image=new Image();image.src='/art/'+name+'.png';return image.decode()
    }))
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=500
    const g=canvas.getContext('2d',{willReadFrequently:true})
    const stage={caster:{x:210,y:285,width:180,height:265,foot:415},boss:{x:750,y:245,width:300,height:355,foot:415},hand:{x:260,y:190},ward:{x:330,y:285}}
    for(const move of ['Thorn Shot','Root Lash','Cinderfall','Thorn Barrage','Burning Roots','Infernal Meteor','Abyssal Flame','Cataclysm','Bark Armor','Obsidian Shield']){
      const shield=/Armor|Shield/.test(move)
      for(const kind of shield?['armor']:['enemy','block']){
        for(const t of [.35,.76,1.2]){
          g.clearRect(0,0,1000,500);drawSpell(new Brushes(g,4),{kind,id:4,title:move,move},t,stage)
          if(!g.getImageData(0,0,1000,500).data.some(x=>x))throw Error('Empty '+move+' '+kind+' at '+t)
          if(kind==='block'&&t>.52&&g.getImageData(0,0,300,500).data.some(x=>x))throw Error('Barrier penetrated by '+move)
        }
      }
    }
    return true
  })()`))
  console.log('PASS all enemy attack and armor renders, blocked impacts stop outside caster')
  await click('Start adventure');await click('Continue ⟶')
  await js('Array.from(document.querySelectorAll(".choices button")).find(b=>b.textContent.startsWith("Hard")).click()')
  await click('Continue ⟶')
  for(const [i,name] of ['Thornling','Cinder Warden','Malakar'].entries()){
    await see('document.querySelector(".intro h2")?.textContent==='+JSON.stringify(name))
    await click('Enable camera & play');await see('typeof window.simulate==="function"')
    if(!i){
      for(const [w,h] of [[1920,1080],[1024,640],[390,844],[1366,768]]){
        await viewport(w,h)
        assert.ok(await js('document.documentElement.scrollWidth<=innerWidth+2'))
        if(w>=1024)assert.ok(await js('document.querySelector(".arena").offsetHeight>innerHeight*.48 && document.documentElement.scrollHeight<=innerHeight+5'))
      }
      await review('window-play')
      await click('Hide webcam');await see('!document.querySelector("video").classList.contains("visible")');await click('Show webcam')
      await click('Fullscreen');await see('document.fullscreenElement===document.querySelector(".game-viewport")')
      assert.ok(await js('document.fullscreenElement.contains(document.querySelector(".sign-strip")) && document.querySelectorAll(".sign-card .hand-sign").length===6'))
      assert.ok(await js('document.fullscreenElement.scrollHeight<=document.fullscreenElement.clientHeight+2'))
      await review('fullscreen-play')
      await key('p');await key('b')
      await see('document.fullscreenElement.contains(document.querySelector("dialog[open]")) && document.querySelectorAll("dialog .recipes>div").length===6')
      assert.ok(await js('document.querySelectorAll("dialog .folio dt").length===12 && document.querySelector("dialog").scrollHeight<=document.querySelector("dialog").clientHeight+2'))
      await review('grimoire')
      await js('window.simulate("index")');await click('Close ✕');await see('document.body.innerText.includes("Time to rest")')
      await click('End session');await see('document.querySelector("dialog[open] h2").textContent.includes("End this session")');await click('Continue playing');await see('document.body.innerText.includes("Time to rest")');await key('p');await key('m');await click('Audio')
      assert.equal(await js('document.querySelectorAll("dialog input[type=range]").length'),2)
      await click('Unmute');await click('Close ✕');await key('f')
      await see('!document.fullscreenElement && document.querySelector(".sign-strip").offsetHeight>0')
      await click('Fullscreen');await js('document.exitFullscreen()');await see('!document.fullscreenElement && document.querySelectorAll(".sign-card").length===6')
    }
    if(i===0){
      await see('document.querySelector(".attack-warning progress")')
      await see('document.querySelector(".suggested .hand-sign")?.getAttribute("aria-label")==="Open palm" && !document.querySelector(".suggested.recognized")');await review('incoming');await js('window.simulate("palm")')
      await see('!document.querySelector(".attack-warning")')
      await see('!document.querySelector(".suggested")');await js('window.simulate("fist")');await see('document.querySelectorAll(".combo-guide .element-token").length===4');await sleep(670);await review('male-charge')
      await see('document.querySelector(".caster.charged")')
    }
    if(i===1){
      // Hard Cinder Warden's third warning is defensive Bark Armor.
      for(let turn=0;turn<4;turn++){
        await see('document.querySelector(".attack-warning")')
        if(turn===2)assert.ok(await js('document.querySelector(".attack-warning").textContent.includes("Bark Armor") && !document.querySelector(".suggested")'))
        if(turn!==2)await js('window.simulate("palm")')
        await see('!document.querySelector(".attack-warning")')
      }
    }
    await sleep(200)
    await js('window.simulate("fist");window.simulate("index");window.simulate("middle")')
    await see('document.querySelector(".combatline")?.textContent.includes("Steam Explosion")')
    await js('for(let i=0;i<35;i++)window.simulate("ring")')
    if(i<2){await see('document.querySelector(".resting")');await js('document.querySelector(".resting .primary").click()')}
  }
  await see('document.querySelector(".resultspanel>p")?.textContent==="All three guardians cleared" && !document.querySelector(".session-detail").open')
  await review('results');await click('Download Session Report');await click('Download Session Report')
  let reports=[]
  for(let i=0;i<50;i++){reports=(await readdir(profile)).filter(n=>n.endsWith('.csv'));if(reports.length>=1)break;await sleep(100)}
  assert.ok(reports.length)
  const csv=await readFile(join(profile,reports[0]),'utf8')
  const [headers,values]=csv.slice(1).trimEnd().split('\r\n').map(line=>line.slice(1,-1).split('","'))
  const record=Object.fromEntries(headers.map((h,i)=>[h,values[i]]))
  assert.equal(record['Enemies defeated'],'3');assert.equal(record.Outcome,'Guardian ascendant')
  assert.equal(record['Confirmed repetitions'],await js('document.querySelectorAll(".statgrid b")[1].textContent'))
  await click('Replay');await see('document.querySelector(".intro h2")?.textContent==="Thornling"')
  await click('Main menu');await click('Practice');await js('document.querySelectorAll(".portrait")[1].click()');await click('Continue ⟶')
  await js('Array.from(document.querySelectorAll(".choices button")).find(b=>b.textContent.startsWith("Practice")).click()')
  await js('Array.from(document.querySelectorAll(".choices button")).find(b=>b.textContent.startsWith("Malakar")).click()')
  await click('Continue ⟶');await click('Enable camera & play');await see('typeof window.simulate==="function"')
  await sleep(180)
  assert.ok(await js('(async()=>{for(let i=0;i<4;i++){window.simulate("ring");await new Promise(r=>setTimeout(r,25));if(document.querySelector(".recognized .hand-sign")?.getAttribute("aria-label")==="Thumb + ring")return true}return false})()'))
  await js('window.simulate("fist")');await sleep(680);await review('female-charge');await js('window.simulate("index")')
  await see('document.querySelectorAll(".combo-option").length===3 && document.querySelector(".combo-guide").textContent.includes("Wildfire")');await sleep(650);await review('stored-combo')
  for(const [a,b,title] of [['index','middle','Steam Explosion'],['index','ring','Plasma Strike'],['middle','ring','Thunderstorm'],['middle','little','Healing Bloom'],['index','little','Wildfire'],['ring','little','Arcane Storm']]){
    for(const [first,second] of [[a,b],[b,a]]){
      await js('window.simulate("fist");window.simulate('+JSON.stringify(first)+');window.simulate('+JSON.stringify(second)+')')
      await see('document.querySelector(".combatline").textContent.includes('+JSON.stringify(title)+')')
      await sleep(600)
    }
  }
  await sleep(1850)
  assert.ok(await js('!Array.from(document.querySelector(".magic-canvas").getContext("2d").getImageData(0,0,document.querySelector(".magic-canvas").width,document.querySelector(".magic-canvas").height).data).some(v=>v)'))
  await click('Reset practice');await click('Reset Session');await click('Enable camera & play');await see('typeof window.simulate==="function"')
  await viewport(390,844);await see('document.documentElement.scrollWidth<=innerWidth+1')
  await click('End session');await click('End Session');await see('document.querySelector(".resultspanel>p")?.textContent==="Practice complete"')
  assert.equal(await js('document.querySelectorAll(".statgrid b")[1].textContent'),'0')
  assert.deepEqual(errors,[])
  console.log('PASS three stages, combos, victory, replay, fullscreen spellbook, pause stack, audio controls, preview, practice target/reset/results and narrow layout')
} finally {
  if(closeBrowser){closeBrowser();await sleep(800)}
  if(edge && edge.exitCode===null)spawnSync('taskkill',['/PID',String(edge.pid),'/T','/F'],{windowsHide:true})
  await sleep(450)
  await dev?.close();await prod?.close()
  if(dirname(await realpath(profile))===cwd)await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:250})
}
