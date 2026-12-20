import {bodyMap,updateMap,atlas,detail,drawRadar} from './map.js'
import {options,itinerary,TOTAL} from './campaign.js'
import {clamp,cx,cy,microbes,SHOT_INTERVAL,PICKUP_REACH,pickupNames} from './mission.js'
import {MAX_FRAGMENTS,HULL_RADIUS} from './combat.js'
import {finale} from './bosses.js'

const icons={
  target:'<path d="M12 1 23 12 12 23 1 12Z"/><path d="M12 8 16 12 12 16 8 12Z" fill="currentColor"/>',
  sound:'<path d="M3 9H7L12 5V19L7 15H3Z" fill="currentColor"/><path d="M16 8Q20 12 16 16M19 5Q26 12 19 19"/>',
  mute:'<path d="M3 9H7L12 5V19L7 15H3Z" fill="currentColor"/><path d="M16 9 22 15M22 9 16 15"/>',
  pause:'<path d="M8 5V19 M16 5V19" stroke-width="4" stroke-linecap="butt"/>',
  options:'<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  invertY:'<path d="M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4"/>',
  play:'<path d="M6 4 20 12 6 20Z" fill="currentColor"/>',
  close:'<path d="M5 5 19 19M19 5 5 19"/>',
  pin:'<path d="M12 22C8 17 4.7 13.5 4.7 9A7.3 7.3 0 0 1 19.3 9C19.3 13.5 16 17 12 22Z"/><circle cx="12" cy="9" r="2.5"/>',
  hull:'<path d="M12 2 21 5V12Q20 19 12 22Q4 19 3 12V5Z"/><path d="M12 6 17 8V12Q16 16 12 18Z" fill="currentColor" stroke="none"/>',
  boost:'<path d="M14 1 4 14H11L10 23 20 9H13Z" fill="currentColor"/>',
  launch:'<path d="m3 5 7 7-7 7m10-14 7 7-7 7" stroke-width="3.2" stroke-linejoin="miter" stroke-linecap="butt"/>',
  laser:'<path d="M3 20 11 12M7 22 15 14M12 7l4-1 1-4 1 4 4 1-4 1-1 4-1-4Z"/>',
  pulse:'<circle cx="12" cy="12" r="3"/><path d="M8 6Q1 12 8 18M16 6Q23 12 16 18M4 3Q-4 12 4 21M20 3Q28 12 20 21"/>',
  expand:'<path d="M9 4H4V9M15 4H20V9M9 20H4V15M15 20H20V15"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9A3 3 0 1 1 14 11.2Q12 12 12 14M12 17V17.1"/>',
  book:'<path d="M3 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q8 18 3 19ZM12 6V21"/>'
}
export const icon=name=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
export const $=s=>document.querySelector(s)
const key=k=>'<kbd>'+k+'</kbd>'
const controls=(k,s)=>'<span>'+key(k)+' '+s+'</span>'
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export const touch=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0&&innerWidth<850
const help=`<p>Pilot the <b>Kestrel</b> through ten tumour sites, starting in the liver and ending in the right kidney. Choose your path at five forks. Then escape in the urine through the bladder and urethra.</p>
<div class="guide">
  <div>${touch?'Drag':key('W A S D')+' / '+key('↑ ← ↓ →')}<span>Cruise is automatic. To pull down to climb, turn on Invert Y-axis in the pause menu.</span></div>
  <div>${touch?'Bolt':key('Shift')}<span>Hold to boost. During a fight, tap with at least 35% boost to roll and deflect close debris. Release to recharge.</span></div>
  <div>${touch?'Brake / Fine':key('X')}<span>Hold to slow down and make smaller corrections in flight. In a fight, ${touch?'tap Fine to toggle':'hold X for'} precise steering and a wider lock on incoming debris.</span></div>
  <div>${touch?'Laser':key('Space')}<span>Hold to fire twin lasers. Steer until brackets turn cyan or press a target directly. Fire anywhere on the tumour. A white triangle marks the next threat. Hold on a fragment to track it. Destroy it when it glows gold to ricochet for double damage, or dodge close for points.</span></div>
  ${touch?'':'<div>'+key('M')+' '+key('Esc')+'<span>Body map and pause menu</span></div>'}
</div>
<p>Destroy <b class="violet">purple viruses</b> in one hit and <b class="lime">green bacteria</b> in three. Dodge red and white blood cells. Lasers pass through them. Amber chevrons point away from a nearby wall. Wall hits in flight cost 6% hull, or 10% under boost. Chain three kills without damage for a streak bonus.</p>
<p><b>Hull damage carries over.</b> Fly through a <b class="blue">cyan cross</b> to repair up to 26% and refill boost. Fly through a <b class="gold">gold bolt</b> for eight seconds of rapid fire or a blue shield to block one hit. The top map shows your lane and incoming hazards. The lower map tracks your route. Select either to explore the anatomy.</p>
<p>Steer towards the highlighted destination. Follow gold into a bonus vessel with four waves of viruses. Three kills earn 800 points and each full wave earns 350 extra. Follow cyan back or take Deep sweep for three more waves. Progress saves at turns and checkpoints.</p>
<p>Each tumour attacks differently. Watch for violet pods that split and blue mines that dive. Your radar plots where fragments will land. The bright ticks under a fragment show the hits it needs. A roll protects you for a fraction of a second.</p>
<p class="note">Arcade simulation · The route follows typical human anatomy. Vessel bends and distances are illustrative. Blood is shown clear and sparse, cells vastly enlarged and travel slowed. The speed display estimates motion in the body at 50× the on-screen travel rate. The pulse monitor runs in real time. Shrinking through a kidney filter, debris attacks and laser treatment are imaginary.</p>`
const labelText=(id,v)=>{const e=document.getElementById(id);if(e.textContent!==String(v))e.textContent=v}
function stat(id,name){
  return `<div class="stat ${id}">${icon(id)}<div class="bartext">${name}<span id="${id}Value">100%</span></div><div class="track"><i id="${id}Bar"></i></div></div>`
}
export function createHud(){
  if(touch)document.body.classList.add('touch')
  $('#hud').innerHTML=`
    <div id="vignette"></div><div id="impact"></div>
    <svg id="wallCue" aria-hidden="true" viewBox="0 0 32 32"><path d="M15 5L5 16l10 11"/><path d="M26 5L16 16l10 11"/></svg>
    <div id="shearLane" hidden aria-hidden="true"><i></i></div>
    <header>
      <div class="brand"><svg viewBox="0 0 57 38" fill="none" aria-hidden="true"><path fill="currentColor" d="M0 21 4 15H16L26 0H34L20 21ZM20 38 34 15H57L53 21H38L28 38Z"/><path fill="#fff" d="M27 20 38 2H53L49 8H41L34 20Z"/></svg><span>PULSE<i>DRIVE</i></span></div>
      <div class="mission">${icon('target')}<div><small id="missionTag">Level 01 / 10</small><strong id="objective">Destroy the liver tumour</strong><div id="scoreLine"></div><div id="mass"><i></i></div><div id="kills"><span>Viruses <b id="virusCount">0</b></span><span>Bacteria <b id="bacteriaCount">0</b></span></div></div></div>
    </header>
    <div class="where">
      <div class="location">${icon('pin')}<span id="vessel">Thoracic aorta</span></div>
      <div class="route"></div>
    </div>
    <div class="tools">
      <div class="hr"><svg viewBox="0 0 76 28" class="ecg"><path d="M0 15H11L15 11 19 15H26L29 19 34 2 39 26 44 12 47 15H56L61 9 66 15H76"/></svg><b id="bpm">72</b><small>BPM</small></div>
      <button class="round" id="audio" title="Sound" aria-label="Mute sound">${icon('sound')}</button>
      <button class="round" id="pause" title="Pause (Esc)" aria-label="Pause">${icon('pause')}</button>
    </div>
    <button id="localMap" aria-label="Inspect upcoming route" title="Inspect route (M)">
      <div><small id="direction"></small><span id="ahead"></span></div><strong id="nextName"></strong>
      <canvas id="radar" width="400" height="212"></canvas>
    </button>
    <button id="mini" aria-label="Open body map" title="Body map (M)"><div class="mapgrid"></div>
      <div class="maplabel">${icon('expand')} Body map ${key('M')}</div>
    </button>
    <div class="gauges">
      <div class="speed"><strong id="speed">0</strong><span>mm/s</span></div>
      ${stat('hull','Hull')}${stat('boost','Boost')}
    </div>
    <div class="launch"><button id="launch">${icon('launch')} <span id="launchText">Launch mission</span></button><button id="newGame" hidden>New campaign</button></div>
    <div class="controls">${controls('WASD','Steer')}<span>${key('Shift')} <span id="shiftLabel">Boost</span></span>${controls('Space','Lasers')}
      <span id="fineKey">${key('X')} <span id="brakeLabel">Brake</span></span>
      <button id="how" aria-label="How to play" title="How to play (H)">${icon('help')}</button></div>
    <button id="touchHelp">How to play</button>
    <div class="destination">${icon('target')}<span id="distance"></span></div>
    <div id="radio" role="status"></div>
    <div id="feedback"></div>
    <div id="fork" hidden>
      <small id="turn"></small>
      ${[0,1].map(i=>`<div id="lane${i}" class="lane"><strong id="name${i}"></strong><span id="sub${i}"></span></div><div id="arrow${i}" class="navArrow">${icon('launch')}</div>`).join('')}
    </div>
    <div id="navLine" hidden></div>
    <div id="guidance"></div>
    <div id="pickup" hidden></div>
    <div id="marks">${'<i hidden></i>'.repeat(6)}</div>
    <div id="shards">${'<i hidden></i>'.repeat(MAX_FRAGMENTS)}</div>
    <div id="rollStatus" hidden></div>
    <div id="aim"><div id="crosshair"></div></div>
    <div class="touchUI">
      <div id="pad"><i></i></div>
      <button id="fire" aria-label="Fire lasers">${icon('laser')}</button>
      <button id="turbo" aria-label="Boost">${icon('boost')}</button><button id="brake">Brake</button>
    </div>
    <div id="sheet" hidden><div id="panel" role="dialog" aria-modal="true"></div></div>
  `
}

export function showSheet(type,m,config){
  const {sound,steady,invertY,best}=config
  const pause=`<div class="menu">
    <button class="primary" data-action="resume">${icon('play')} ${m.state==='ready'?'Back to launch':'Resume flight'}</button>
    <button data-action="atlas">${icon('expand')} Body map</button>
    <button data-action="help">${icon('book')} How to play</button>
    ${m.state==='ready'?'':'<small class="optionsHeading">Options</small>'}
    <button data-action="invertY" aria-pressed="${invertY}" aria-labelledby="invertLabel" aria-describedby="dedication">
      ${icon('invertY')}<span><span id="invertLabel">Invert Y-axis</span><span id="dedication">Dedicated to Alister</span></span>
      <b>${invertY?'On':'Off'}</b>
    </button>
    <button data-action="sound">${icon(sound?'sound':'mute')} Sound <b>${sound?'On':'Off'}</b></button>
    ${sound?'<button data-action="testSound">'+icon('pulse')+' Test sound</button>':''}
    <button data-action="motion">${icon('pulse')} Reduced motion <b>${steady?'On':'Off'}</b></button>
    ${m.state==='ready'?'':'<button data-action="restart">Restart level</button><button data-action="home">Return to launch</button>'}
  </div>`
  const won=m.state==='won',end=type==='result'
  const title={pause:m.state==='ready'?'Flight options':'Flight paused',help:'How to play',atlas:'Body map',result:won?'Crew extracted':'Hull breached'}[type]
  const result=`<p>${won?'All ten tumours destroyed. The Kestrel rode the flow of urine from the bladder through the urethra. The crew is safely outside.':'Respawn with 100% hull. Your score returns to the last checkpoint.'}</p>
    <div class="numbers"><div><small>Score</small><b>${m.score}</b></div><div><small>Time</small><b>${clock(m.time)}</b></div><div><small>Tumours</small><b>${m.history.length} / ${TOTAL}</b></div></div>
    <div class="tally"><span class="violet">Viruses destroyed <b>${m.viruses}</b></span><span class="lime">Bacteria destroyed <b>${m.bacteria}</b></span></div>
    <div class="tally"><span>Bonus runs <b>${m.trips}</b></span><span>Waves cleared <b>${m.clears}</b></span><span>Fragments broken <b>${m.shattered}</b></span></div>
    ${won?'<p class="info">'+m.history.map((id,i)=>options(i+1).find(s=>s.id===id).name).join(' → ')+' → Bladder → Exit</p>':''}
    <div class="menu">${won?'<button data-action="new" class="primary">Fly again</button>':'<button data-action="retry" class="primary">Retry checkpoint</button>'}
      ${!won&&m.checkpoint?'<button data-action="restart">Restart level</button>':''}
      <button data-action="atlas">Review body map</button>
      <button data-action="home">Return to launch</button>
    </div>`
  $('#panel').className=type
  $('#panel').setAttribute('aria-label',title)
  $('#panel').innerHTML=`<div class="panelhead"><small>Pulse Drive / ${end?'Debrief':'Flight deck'}</small>
    <h2>${title}</h2>${end?'':'<button class="round" data-action="back" aria-label="Close">'+icon('close')+'</button>'}</div>
    ${type==='atlas'?atlas(m):type==='pause'?pause:type==='help'?help:result}
    ${type==='help'||type==='atlas'?'<button class="primary back" data-action="back">Back</button>':best?'<small class="best">Best score · '+best+'</small>':''}`
  if(type==='atlas'){updateMap($('#panel'),m);selectStop(m.segment,m.route)}
  $('#sheet').hidden=false
  $('#panel').scrollTop=0
  $('#panel .primary')?.focus({preventScroll:true})
}
export function selectStop(i,route){
  document.querySelectorAll('[data-stop]').forEach(b=>{
    const active=i===Number(b.dataset.stop)
    b.classList.toggle('selected',active)
    b.setAttribute('aria-pressed',String(active))
  })
  document.querySelectorAll('[data-region]').forEach(g=>g.classList.toggle('selected',i===Number(g.dataset.region)))
  $('#mapFact').innerHTML=detail(i,route)
}
export function soundIcon(on){
  $('#audio').innerHTML=icon(on?'sound':'mute')
  $('#audio').setAttribute('aria-label',on?'Mute sound':'Unmute sound')
}
let displayed
function navigate(m,w){
  const fork=m.sign
  const live=!!fork&&m.launchTime<1
  document.body.classList.toggle('forking',live)
  $('#fork').hidden=!live
  if(!live)return
  const destination=fork.kind==='destination'
  const home=fork.kind==='return'
  labelText('turn', (destination?'Steer to choose':home?'Rejoin or explore':'Steer into a vessel')+' · '+Math.ceil((fork.at-m.d)/5)+' mm')
  for(const i of [0,1]){
    const side=i*2-1,alt=destination?i===1:side===fork.dir
    const label=$('#lane'+i),arrow=$('#arrow'+i)
    const selected=m.steering===side
    const name=destination?m.paths[i].name:alt?(home?'Deep sweep':m.trip.spur.name):m.site.name
    const sub=destination?m.paths[i].feature+(alt?' · +600':''):alt?(home?'12 viruses · Shield':'16 viruses · Power-ups'):home?'Rejoin route':'Main route'
    labelText('name'+i,name)
    labelText('sub'+i,sub)
    label.classList.toggle('chosen',selected);arrow.classList.toggle('chosen',selected)
    label.classList.toggle('alt',alt);arrow.classList.toggle('alt',alt)
    arrow.style.visibility=destination||fork.at-m.d>42?'hidden':'visible'
    const point=w.portals[i]
    if(!point)continue
    arrow.style.left=clamp(point.x,w.width*.1,w.width*.9)+'px'
    arrow.style.top=clamp(point.y,w.height*.42,w.height*.57)+'px'
  }
}
export function hudUpdate(m,w){
  const {route,end}=m
  if(displayed!==m.site){
    displayed=m.site
    const alternative=m.selecting?itinerary(m.level,m.previous,1).route:null
    $('.mapgrid').innerHTML=bodyMap('mini',route,alternative)
    $('.route').innerHTML='<i id="progress"></i>'+route.slice(0,-1).map(n=>'<b style="left:'+100*n.at/end+'%"></b>').join('')+icon('target')
  }
  navigate(m,w)
  const next=route[m.segment+1]||route.at(-1)
  const fork=m.sign
  labelText('direction',m.phase?'Debris':m.selecting?'Route':fork?'Fork':m.offRoute?'Rerouted':m.upstream?'Upstream':m.escape?'Outflow':'Ahead')
  labelText('ahead',m.phase?m.rocks.length+' live':Math.ceil(((fork?.at??next.at)-m.d)/5)+' mm')
  labelText('nextName',m.phase?m.site.name+' tumour':fork?(m.selecting?m.paths[m.steering>0?1:0].name:m.steering===fork.dir?(fork.kind==='return'?'Deep sweep':m.trip.spur.name):m.site.name):next.name)
  drawRadar($('#radar'),m)
  const ready=m.state==='ready'
  if(document.body.dataset.state!==m.state){
    document.body.dataset.state=m.state
    const pause=$('#pause')
    pause.innerHTML=icon(ready?'options':'pause')
    pause.title=ready?'Flight options (Esc)':'Pause and options (Esc)'
    pause.setAttribute('aria-label',ready?'Flight options':'Pause')
  }
  document.body.classList.toggle('battle',!!m.phase&&m.remaining>0)
  labelText('speed',Math.round(m.speed*10))
  labelText('virusCount',m.viruses)
  labelText('bacteriaCount',m.bacteria)
  labelText('scoreLine',m.score.toLocaleString('en-GB')+' pts'+(m.shield?' · Shield':m.streak>=3&&!m.phase&&!m.rapid?'  /  '+m.streak+' streak':'')+(m.rapid?' · Rapid '+Math.ceil(m.rapid)+'s':''))
  labelText('bpm',Math.round(m.bpm))
  $('.ecg').style.opacity=ready?'':String(.68+.32*Math.exp(-m.flow*6))
  labelText('vessel',m.phase?m.body.profile.name+' · Phase '+m.body.stage:route[m.segment].name)
  labelText('distance',Math.ceil((end-m.d)/5)+' mm')
  const volley=m.phase?clamp(1-(m.body.next-m.battle)/m.body.profile.tempo,0,1):0
  $('#progress').style.width=((m.phase?volley:m.d/end)*100)+'%'
  $('.route').classList.toggle('charged',volley>.72)
  const banner=$('.destination')
  document.querySelectorAll('#marks i').forEach((mark,i)=>{
    const p=w.contacts[i]
    mark.hidden=ready||!p
    if(mark.hidden)return
    const c=p.object,locked=c===m.quarry
    const size=p.r*2+11
    mark.style.left=p.x+'px';mark.style.top=p.y+'px';mark.style.width=size+'px'
    mark.className=c.type+(locked?' locked':'')+(c.bonus?' formation':'')
    mark.dataset.name=microbes[c.type].name
    mark.dataset.hp='▰'.repeat(c.hp)
  })
  const danger=m.danger
  document.querySelectorAll('#shards i').forEach((mark,i)=>{
    const p=w.targets[i]
    mark.hidden=!p
    if(!p)return
    const r=p.object
    mark.style.left=p.x+'px';mark.style.top=p.y+'px'
    mark.style.width=Math.max(29,p.r*2.15+9)+'px'
    mark.className=(p.late?'golden ':r.kind+' ')+(m.aimed===r?'tracked ':'')+(danger===r?'incoming':'')
    mark.dataset.hp='▰'.repeat(r.hp)
    mark.dataset.id=r.id
  })
  banner.hidden=!!m.phase||m.escape||!!fork||m.offRoute||m.selecting||m.launchTime>0||(!ready&&w.contacts.length>0)
  if(!banner.hidden){
    const p=w.project(w.craft.root.position.clone().set(cx(m.offset+m.d+43),cy(m.offset+m.d+43),-43))
    banner.style.left=clamp(p.x,w.width*.29,w.width*.71)+'px'
    banner.style.top=clamp(p.y-38,w.height*.26,w.height*.48)+'px'
  }
  for(const k of ['boost','hull']){
    labelText(k+'Value',Math.round(m[k])+'%')
    $('#'+k+'Bar').style.width=m[k]+'%'
  }
  $('.hull').classList.toggle('low',m.hull<30)
  $('.boost').classList.toggle('low',m.exhausted)
  updateMap($('#mini'),m)
  labelText('missionTag',m.escape?'Extraction':'Level '+String(m.level).padStart(2,'0')+' / '+TOTAL)
  labelText('objective',m.escape?(m.state==='won'?'Crew safe':'Exit in the urine'):m.selecting?'Choose next tumour':!m.remaining?'Tumour destroyed':m.phase?'Tumour · '+Math.ceil(m.remaining*100)+'% left':m.site.name+' · Destroy tumour')
  $('#mass i').style.width=m.remaining*100+'%'
  $('#kills').hidden=m.escape
  labelText('brake',m.phase?'Fine':'Brake')
  labelText('brakeLabel',m.phase?'Fine':'Brake')
  $('#fineKey').hidden=ready
  $('#fineKey').classList.toggle('active',m.fine||m.braking)
  $('#brake').classList.toggle('active',m.fine||m.braking)
  if(m.phase)$('#brake').setAttribute('aria-pressed',String(m.fine))
  else $('#brake').removeAttribute('aria-pressed')
  $('#fire').hidden=$('.controls span:nth-child(3)').hidden=m.escape
  const guide=$('#guidance')
  const wall=$('#wallCue'),near=m.state==='run'?m.wallProximity:0
  wall.style.opacity=Math.min(1,near*1.5)
  if(near>0){
    const p=w.project(w.craft.root.position)
    const angle=Math.atan2(-m.y,m.x)
    const span=(w.width/w.height<.9?.125:.204)*w.height
    const gap=span*(.57+.43*Math.abs(Math.cos(angle)))+17
    wall.style.left=clamp(p.x+Math.cos(angle)*gap,20,w.width-20)+'px'
    wall.style.top=clamp(p.y+Math.sin(angle)*gap,20,w.height-20)+'px'
    wall.style.rotate=angle+'rad'
    wall.style.color=near>.87?'#ff885b':'#ffce63'
  }
  const pickup=$('#pickup')
  pickup.hidden=!w.pickup||!!fork||ready||!!m.phase
  if(!pickup.hidden){
    const {type,dx,dy}=w.pickup,aligned=Math.hypot(dx,dy)<=PICKUP_REACH
    const arrow=['→','↗','↑','↖','←','↙','↓','↘'][(8+Math.round(Math.atan2(dy,dx)*4/Math.PI))%8]
    labelText('pickup',(aligned?'✓ ':arrow+' ')+pickupNames[type]+(aligned?' aligned':''))
    pickup.className=type
  }
  const lane=m.body.shear,band=$('#shearLane')
  band.hidden=!lane
  if(lane){
    // Project the locked lane onto the ship's own depth plane. The camera
    // can move after lock, but the impact coordinates stay fixed.
    const edge=side=>w.project(w.combatPoint({x:lane.x+side*1.7,y:lane.y,z:0},true))
    const left=edge(-1),right=edge(1)
    band.style.left=(left.x+right.x)*.5+'px'
    band.style.top=(left.y+right.y)*.5+'px'
    band.style.width=Math.abs(right.x-left.x)+'px'
    band.style.rotate=Math.atan2(right.y-left.y,right.x-left.x)+'rad'
    band.style.opacity=clamp(1.05-(m.body.next-m.battle)*.6,.5,1)
  }
  let text=''
  if(danger){
    // Compare escape lanes against the whole incoming wave. With a
    // vertical curtain or crossfire the nearest piece alone can mislead.
    const lanes=[[-1,0,'← Dodge or shoot'],[1,0,'Shoot or dodge →'],[0,1,'↑ Climb or shoot'],[0,-1,'↓ Dive or shoot']]
    let best=-Infinity
    for(const [x,y,label] of lanes){
      const tx=m.x+x*2.8,ty=m.y+y*2.8
      let clearance=6.4-Math.hypot(tx,ty)
      for(const p of m.rocks){
        if(p.duration-p.age>danger.duration-danger.age+.44||p.kind==='mine')continue
        clearance=Math.min(clearance,Math.hypot(tx-p.tx,ty-p.ty)-p.r-HULL_RADIUS)
      }
      if(clearance>best){best=clearance;text=label}
    }
    if(best<0)text=m.boost>=35?'Roll or shoot':'Shoot incoming debris'
  }
  else if(lane)text=Math.abs(m.x-lane.x)>1.7?'Lane clear · Keep firing':'Move sideways or shoot the fragments'
  else if(m.phase&&m.level===1&&m.battle<3.35)text='Fire anywhere · Shoot the debris'
  else if(m.phase&&m.level===1&&m.battle<6.6)text='Gold fragments ricochet for ×2'
  else if(m.phase&&m.battle-m.body.changed<3.45)text=m.level===10?finale[m.body.stage-1]:m.body.profile.hint
  else if(m.phase&&!m.aimed)text='Steer towards the tumour'
  else if(!fork&&Math.abs(m.current)>1.25)text=m.current>0?'Current →':'← Current'
  labelText('guidance',text)
  guide.classList.toggle('evade',!!danger||!!lane&&Math.abs(m.x-lane.x)<=1.7)
  guide.hidden=!text
  const nav=$('#navLine')
  nav.hidden=!m.offRoute||!!fork
  if(m.offRoute){
    const goal=m.bonusKills<3?3:m.bonusKills<12?12:m.detour===2&&m.bonusKills<22?22:0
    const progress=m.returned&&m.detour===1?'Rejoining':goal?m.bonusKills+' / '+goal+(goal===3?' for +800':' for +750'):'Bonus secured'
    const steer=m.returned?'↑ ':m.trip.dir===1?'← ':'→ '
    const distance=Math.ceil(((m.returned?end:m.returnFork.at)-m.d)/5)
    labelText('navLine',progress+' · '+steer+m.site.name+' '+(m.returned?'':'turn in ')+distance+' mm')
  }
  $('#rollStatus').hidden=!m.phase
  labelText('shiftLabel',m.phase?(m.body.roll?'Deflecting':m.boost<35?'Charging':'Roll'):'Boost')
  if(m.phase){
    const status=m.body.roll?'Deflecting':m.boost<35?'Roll charging':(touch?'Bolt':'Shift')+' · Roll'
    labelText('rollStatus',status)
    $('#rollStatus').classList.toggle('active',!!m.body.roll)
    const aim=w.project(w.aim),cursor=$('#crosshair')
    cursor.style.left=aim.x+'px'
    cursor.style.top=aim.y+'px'
    cursor.classList.toggle('on',!!m.aimed)
    cursor.classList.toggle('fine',m.fine)
  }
  const charge=clamp(1-m.cooldown/(m.rapid?SHOT_INTERVAL/2:SHOT_INTERVAL),0,1)*100+'%'
  $('#fire').style.setProperty('--energy',charge)
  const indicator=$('.controls span:nth-child(3)')
  indicator.classList.toggle('cooling',!!m.cooldown)
  indicator.style.setProperty('--charge',charge)
}
