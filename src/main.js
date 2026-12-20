import {Mission,clamp,cx,cy,stickResponse} from './mission.js'
import {World} from './world.js'
import {createHud,hudUpdate,showSheet,selectStop,soundIcon,$} from './hud.js'
import {Sound} from './audio.js'
import {pickRegion} from './map.js'

function preference(key,defaultValue){
  try{return JSON.parse(localStorage.getItem('pd.'+key))??defaultValue}catch{return defaultValue}
}
function store(key,value){try{localStorage.setItem('pd.'+key,JSON.stringify(value))}catch{}}
const settings={
  sound:preference('sound',true),
  steady:preference('steady',matchMedia('(prefers-reduced-motion: reduce)').matches),
  invertY:preference('invertY',false),
  saved:preference('campaign-v1',null),
  best:preference('best',0)
}

function play(){
  const canvas=$('#view')
  const world=new World(canvas)
  createHud()
  const sounds=new Sound()
  sounds.on=settings.sound
  soundIcon(settings.sound)
  let m=new Mission(handleEvent)
  let pointed=null,clicked=null,cursor=null,lock=null
  let fineTouch=false
  let panel='',previous='',radioTime=0,feedbackTime=0,impact=0,resultDelay=0,queuedShot=false
  const held=new Set(),taps=new Set(),stick={x:0,y:0,id:null},press=new Map()
  const prevent=new Set(['KeyW','KeyA','KeyS','KeyD','KeyX','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','Enter','Escape','KeyM','KeyP','KeyH'])
  function clearInput(){
    held.clear();taps.clear();press.clear();queuedShot=false;clicked=pointed=cursor=lock=null
    stick.x=stick.y=0;stick.id=null
    $('#pad i').style.transform=''
  }
  function read(){
    if(!m.phase)fineTouch=false
    if(m.phase&&cursor&&held.has('mouseFire')){
      // Once a moving fragment is under the pointer, follow it for the
      // remaining shots. Releasing or moving to another fragment breaks lock.
      const hover=pickContact(cursor)
      if(hover?.id>=1000&&!lock)lock=hover
      if(lock&&!m.rocks.includes(lock))lock=null
      pointed=lock?.id??hover?.id
    }
    const check=(...codes)=>codes.some(c=>held.has(c))
    // Preserve a deliberate tap that begins and ends between paints.
    const active=codes=>codes.some(code=>held.has(code)||taps.has(code))
    const axis=(a,b,c)=>clamp(Number(active(a))-Number(active(b))+c,-1,1)
    return {
      x:axis(['KeyD','ArrowRight'],['KeyA','ArrowLeft'],stick.x),
      y:axis(['KeyW','ArrowUp'],['KeyS','ArrowDown'],stick.y)*(settings.invertY?-1:1),
      fire:queuedShot||check('Space','fire','mouseFire'),pointed:clicked??pointed,boost:check('ShiftLeft','ShiftRight','turbo'),
      brake:check('KeyX','brake')||(fineTouch&&!check('ShiftLeft','ShiftRight','turbo'))
    }
  }
  function open(type,back=''){
    if(resultDelay>0)return
    clearInput()
    previous=back;panel=type
    sounds.hush()
    if(panel)showSheet(type,m,settings)
    else{
      if(m.state==='run')sounds.unlock()
      $('#sheet').hidden=true
      $('#panel').innerHTML=''
      document.activeElement?.blur()
    }
  }
  function close(){
    if(panel==='result')return
    if(previous)open(previous)
    else open('')
  }
  function updateLaunch(){
    let saved=settings.saved
    if(saved){
      try{m.restore(saved)}catch{saved=settings.saved=null}
    }
    const destination=saved?.pending?'Next vessel':m.escape?'Extraction':'Level '+m.level
    $('#launchText').textContent=saved?'Continue · '+destination:'Launch mission'
    $('#newGame').hidden=!saved
  }
  function reset(mode){
    sounds.unlock()
    fineTouch=false
    world.explosions.clear()
    open('')
    impact=feedbackTime=radioTime=resultDelay=0
    if(mode==='retry')m.retry()
    else if(mode==='restart')m.restartLevel()
    else{
      m=new Mission(handleEvent)
      if(mode==='new')m.start()
      else updateLaunch()
    }
  }
  function launch(){
    document.activeElement?.blur()
    sounds.unlock()
    if(m.save?.pending)m.depart()
    else m.start()
  }
  updateLaunch()
  function soundToggle(){
    settings.sound=!settings.sound
    store('sound',settings.sound)
    sounds.toggle(settings.sound);soundIcon(settings.sound)
    sounds.event('click')
    if(panel==='pause')open('pause')
  }
  function feedback(text,color='var(--cyan)'){
    const e=$('#feedback')
    e.textContent=text
    e.style.color=color
    feedbackTime=1.45
  }
  function handleEvent(type,data){
    if(type!=='start'||!m.launchTime)sounds.event(type)
    if(type==='laser'){queuedShot=false;clicked=null}
    const ship=world.craft.root.position
    if(type==='checkpoint'||type==='won'){
      settings.saved=type==='won'?null:data
      store('campaign-v1',settings.saved)
    }
    if(type==='fact'){
      const radio=$('#radio')
      const b=document.createElement('b')
      b.textContent=data[1]
      radio.replaceChildren(b,document.createTextNode(data[2]))
      radioTime=5.9
    }
    if(type==='hit'||type==='destroy'){
      const p=ship.clone().set(cx(m.offset+m.d+data.z)+data.x+m.laneShift(data.z),cy(m.offset+m.d+data.z)+data.y+m.laneRise(data.z),-data.z)
      if(type==='hit')world.burst(p,0x94ffff,7)
      if(type==='destroy'){
        world.explosions.trigger(p,data.type,m.offset+m.d)
        feedback(data.name+' destroyed  +'+data.points+(m.streak>=3?' · '+m.streak+' streak':''),'#caffec')
        feedbackTime=.95
      }
    }
    if(type==='repair'||type==='rapid'||type==='roll'||type==='shield'){
      world.burst(ship,type==='rapid'?0xffbc32:0x33ffee,30)
      if(type==='repair')feedback((data?'Hull +'+data+'%':'Boost full')+' · +200')
      if(type==='rapid')feedback('Rapid fire · 8 s  +200','#ffdb7c')
    }
    if(type==='formation')feedback('Wave clear  +350','#ffdb7c')
    if(type==='bonus')feedback('Triple kill  +800','#ffdb7c')
    if(type==='save')feedback('Checkpoint saved')
    if(type==='damage'){
      impact=.82;world.shake=.32
      feedback(data,'#ffdbbe')
    }
    if(type==='battle'){radioTime=feedbackTime=0}
    if(type==='chip'||type==='crack'||type==='shatter'||type==='split'){
      const debris=type!=='chip'
      const pos=world.combatPoint(data,debris)
      if(type==='chip')world.shake=Math.max(world.shake,.045)
      if(type!=='shatter')world.burst(pos,debris?0xffa13c:0xff79b4,10)
      if(type==='shatter'){
        world.explosions.trigger(pos,data.counter?'return':'fragment',m.offset+m.d)
        feedback((data.counter?'Ricochet ×2':data.chain>1?'Break ×'+data.chain:'Fragment')+'  +'+data.points,'#ffe4a0')
        feedbackTime=.78
      }
    }
    if(type==='skim')feedback('Close pass  +80','#ffddac')
    if(type==='cleared'){
      world.explosions.trigger(world.combatPoint(m.body.impact),'tumour',m.offset+m.d)
      feedback(data.name+' clear · Level '+m.level+' / 10')
      radioTime=0
    }
    if(type==='reroute')feedback('Rerouting · '+data,'#ffe198')
    if(type==='routed')feedback(data)
    if(type==='shield')feedback('Shield online · +200')
    if(type==='block'){world.burst(ship,0x44dfff,33);feedback('Shield absorbed hit')}
    if(type==='sweep')feedback('Virus sweep · +750')
    if(type==='lost'||type==='won'){
      resultDelay=type==='won'?2.5:.65
      clearInput();sounds.hush()
      if(type==='won'){
        settings.best=Math.max(m.score,settings.best);store('best',settings.best)
        feedback('Crew extracted')
      }
    }
  }
  const paused=()=>panel==='pause'?close():!panel&&['ready','run'].includes(m.state)&&open('pause')
  $('#launch').onclick=launch
  $('#newGame').onclick=()=>reset('new')
  $('#pause').onclick=paused
  $('#mini').onclick=$('#localMap').onclick=()=>open('atlas')
  $('#how').onclick=$('#touchHelp').onclick=()=>open('help')
  $('#audio').onclick=soundToggle
  $('#sheet').onclick=e=>{
    const figure=e.target.closest('.bodyScan .bodyArt')
    if(figure){
      const i=pickRegion(figure,e,m.route)
      if(i!==undefined)selectStop(i,m.route)
      return
    }
    const b=e.target.closest('button')
    if(!b){if(e.target.id==='sheet')close();return}
    if(b.dataset.stop!==undefined){selectStop(Number(b.dataset.stop),m.route);return}
    const action=b.dataset.action
    sounds.event('click')
    if(action==='back')close()
    else if(action==='resume')open('')
    else if(action==='sound')soundToggle()
    else if(action==='testSound'){
      sounds.test()
      b.textContent='Testing sound…'
      setTimeout(()=>{
        b.textContent=sounds.ctx?.state==='running'?'Play chime again':'Audio unavailable · Retry'
      },950)
    }
    else if(action==='motion'){
      settings.steady=!settings.steady
      store('steady',settings.steady);open('pause')
    }
    else if(action==='invertY'){
      settings.invertY=!settings.invertY
      store('invertY',settings.invertY)
      b.setAttribute('aria-pressed',String(settings.invertY))
      b.querySelector('b').textContent=settings.invertY?'On':'Off'
    }
    else if(action==='atlas'||action==='help')open(action,panel)
    else reset(action)
  }
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    if(e.code==='Tab'&&panel){
      const all=[...document.querySelectorAll('#panel button')]
      const k=all.indexOf(document.activeElement)
      e.preventDefault();all[(k+(e.shiftKey?-1:1)+all.length)%all.length].focus()
      return
    }
    if(!prevent.has(e.code))return
    if(['Enter','Space'].includes(e.code)&&e.target.matches?.('button:focus-visible')&&(panel||m.state==='ready'))return
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='KeyP'){if(panel)close();else paused();return}
    if(e.code==='KeyM'||e.code==='KeyH'){
      const name=e.code==='KeyM'?'atlas':'help'
      if(panel===name)close()
      else if(!panel&&['ready','run'].includes(m.state))open(name)
      return
    }
    if(panel||!['ready','run'].includes(m.state))return
    if(m.state==='ready')launch()
    if(e.code==='Space')queuedShot=true
    if(/^(Arrow|Key[WASD]$)/.test(e.code))taps.add(e.code)
    held.add(e.code)
  })
  addEventListener('keyup',e=>held.delete(e.code))
  addEventListener('blur',()=>{
    clearInput()
    if(!panel&&m.state==='run')open('pause')
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&!panel&&m.state==='run')open('pause')
    if(document.hidden&&sounds.ctx)sounds.session('auto')
  })
  // A touch ending is a user activation on iOS, including after interruption.
  function wakeAudio(){
    if(!panel&&m.state==='run'&&sounds.ctx?.state!=='running')sounds.unlock()
  }
  document.addEventListener('touchend',wakeAudio,{passive:true})
  document.addEventListener('pointerup',wakeAudio,{passive:true})
  // A drag anywhere in the scene acts as an analogue stick. Touch has separate action buttons.
  function pickContact(e){
    if(m.phase)return world.pickCombat(m,e.clientX,e.clientY)
    return world.contacts.find(c=>Math.hypot(e.clientX-c.x,e.clientY-c.y)<=c.r+12)?.object
  }
  function move(e){
    if(e.currentTarget===canvas&&e.pointerId!==stick.id){
      const contact=pickContact(e)
      canvas.style.cursor=contact?'crosshair':''
      if(held.has('mouseFire')){
        cursor={clientX:e.clientX,clientY:e.clientY}
        if(contact)pointed=contact.id
        if(m.phase&&contact?.id>=1000)lock=contact
      }
    }
    if(e.pointerId!==stick.id)return
    const dx=e.clientX-stick.ox,dy=e.clientY-stick.oy,len=Math.hypot(dx,dy)
    const gain=stickResponse(len,stick.range)/Math.max(1,len)
    stick.x=dx*gain;stick.y=-dy*gain
    const travel=stick.travel/Math.max(stick.range,len)
    $('#pad i').style.transform='translate('+dx*travel+'px,'+dy*travel+'px)'
  }
  for(const el of [canvas,$('#pad')]){
    el.onpointerdown=e=>{
      if(panel||m.state!=='run'||e.button!==0)return
      const contact=el===canvas&&pickContact(e)
      if(stick.id!==null&&!contact)return
      el.setPointerCapture(e.pointerId)
      if(contact){
        cursor={clientX:e.clientX,clientY:e.clientY}
        pointed=clicked=contact.id
        lock=m.phase&&contact.id>=1000?contact:null
        queuedShot=true
        held.add('mouseFire')
        return
      }
      const box=el.getBoundingClientRect()
      const width=$('#pad').clientWidth
      Object.assign(stick,{id:e.pointerId,range:el===canvas?54:width*.37,travel:Math.max(0,width/2-21),
        ox:el===canvas?e.clientX:box.x+box.width/2,oy:el===canvas?e.clientY:box.y+box.height/2})
      move(e)
    }
    el.onpointermove=move
    el.onlostpointercapture=e=>{
      if(el===canvas&&e.pointerId!==stick.id){held.delete('mouseFire');pointed=cursor=lock=null}
      if(e.pointerId!==stick.id)return
      stick.id=null;stick.x=stick.y=0
      $('#pad i').style.transform=''
    }
  }
  for(const id of ['fire','turbo','brake']){
    const el=$('#'+id)
    el.onpointerdown=e=>{
      e.preventDefault()
      // A toggle leaves the firing thumb free on a two-thumb touchscreen.
      if(id==='brake'&&m.phase){fineTouch=!fineTouch;return}
      el.setPointerCapture(e.pointerId)
      held.add(id)
      if(id==='fire')queuedShot=true
      press.set(e.pointerId,id)
    }
    el.onlostpointercapture=e=>{held.delete(press.get(e.pointerId));press.delete(e.pointerId)}
  }
  let last=performance.now(),frameTime=16,samples=0,redraw=true
  addEventListener('resize',()=>{world.resize();redraw=true})
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(!panel&&m.state==='run')open('pause')
  })
  canvas.addEventListener('webglcontextrestored',()=>{redraw=true})
  function frame(now){
    let elapsed=Math.max(0,now-last)
    last=now
    const dt=Math.min(.12,elapsed/1000)
    if(!panel){
      if(m.state==='run'){
        const input=read()
        // Small steps keep aim and collision tests stable across frame rates.
        const count=Math.ceil(dt*90)
        for(let k=0;k<count;k++){
          m.update(dt/count,input)
          // Keep a tap made during cooldown until an actual pulse fires.
          if(!queuedShot)input.fire=held.has('Space')||held.has('fire')||held.has('mouseFire')
        }
        if(count)taps.clear()
        sounds.update(m)
      }
      feedbackTime-=dt;radioTime-=dt
      impact=Math.max(0,impact-2*dt)
      $('#impact').style.opacity=impact*(settings.steady?.35:1)
      $('#radio').style.opacity=clamp(radioTime*3,0,1)
      $('#feedback').style.opacity=clamp(feedbackTime*4,0,1)
      $('.destination').style.opacity=feedbackTime>0?'0':'1'
      if(resultDelay>0){
        resultDelay-=dt
        if(resultDelay<=0)open('result')
      }
      if(elapsed>0&&elapsed<500){
        frameTime=frameTime*.93+elapsed*.07
        if(++samples>65){
          const quality=world.quality
          if(frameTime>34)world.quality=Math.max(.58,quality-.15)
          if(frameTime<18)world.quality=Math.min(1,quality+.05)
          if(quality!==world.quality)world.resize()
          samples=0
        }
      }
    }
    if(!panel||redraw){
      world.draw(m,panel?0:dt,settings.steady)
      hudUpdate(m,world)
      redraw=false
    }
    requestAnimationFrame(frame)
  }
  frame(last)
  $('#loading').remove()
}
try{play()}catch(error){
  console.error(error)
  $('#loading').textContent='Pulse Drive could not start  ·  Please enable WebGL 2 and hardware acceleration in your browser.'
}
