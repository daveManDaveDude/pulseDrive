import {itinerary,options,messages,TOTAL,location,sideTrip,replan,CHOOSE_AT,RETURN_AT,TRIP,EXTENSION,STRETCH} from './campaign.js'
import {DEPTH,CRAFT_SCALE,HULL_RADIUS,tumour,positionTissue,acquire,hitTissue,moveFragments,roll} from './combat.js'
import {current} from './bosses.js'
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const mix=(a,b,t)=>a+(b-a)*t
// Ease into a sustained turn, but arrest momentum quickly on release.
// Applying this per axis lets the pilot trim one axis while holding the other.
function steer(v,target,dt,combat,transit){
  const braking=Math.abs(target)<Math.abs(v)
  const rate=transit?(v*target<0?26:braking?31:11)
    :(v*target<0?21:braking?(combat?26:21):combat?12:10)
  return mix(v,target,1-Math.exp(-dt*rate))
}

// Keep full deflection at full speed. Give the thumb more room for small
// corrections, with a tiny dead zone for finger jitter near the centre.
export function stickResponse(distance,range){
  const t=clamp((distance-2)/(range-2),0,1)
  return t*(.48+.52*t)
}
export function seeded(seed){
  return ()=> ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
// This centreline is shared by the ship, wall, pickups and every cell.
export const cx=d=> 5.5*Math.sin(d*.032)+2*Math.sin(d*.056+1.35)+7*Math.cos(d*.018+.2)
export const cy=d=> 3.6*Math.sin(d*.034+.9)+1.8*Math.sin(d*.051-1.2)
export const radius=d=>8.9+.37*Math.sin(d*.12)+.3*Math.sin(d*.28+.9)-1.05*clamp((d-800)/900,0,1)

export const FLOW=.78
const CRUISE=12, CROSS_FLOW=2.05
const WALL_APPROACH=2.45
function ease(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
export const PICKUP_REACH=1.65
export const pickupNames={repair:'Repair',shield:'Shield',rapid:'Rapid fire'}
export function impactDamage(type,level){
  const base={red:12,white:18,virus:14,bacterium:18}
  return base[type]+Math.floor((level-1)/2)
}
function makeCourse(m){
  if(m.escape)return []
  const rnd=seeded(33928+m.seed),items=[]
  const add=(type,d,x,y,r)=>items.push({type,d,x,y,r,phase:rnd()*6.28,used:false})
  if(m.level===1){
    // Leave the opening seconds clear while the pilot gets their bearings.
    ;[[-1.3,-5.9,3.5,1.28],[1.3,6.4,2.6,1.34],[4.7,-4.8,-1.4,1.28],
      [9.5,3.5,4.45,1.32],[-1.7,2.7,6.48,1.05],[4.05,-2.4,5.5,1.19],
      [3.1,5.1,-2.6,1.47],[19,5.2,-4.4,1.65],[14,-2,1.6,.83],[27,-3,-3,1.46]]
      .forEach(([d,x,y,r])=>add('red',d*1.36/FLOW,x,y,r))
  }
  const spacing=7.45-.41*(m.level-1)
  for(let d=m.level===1?55:10;d<m.end-18;d+=spacing*(.7+rnd()*.6)){
    const a=rnd()*Math.PI*2,rho=1.36-.09*m.level+Math.pow(rnd(),.82)*5.45
    const white=d>75&&rnd()<.06+.004*m.level
    add(white?'white':'red',d,Math.cos(a)*rho,Math.sin(a)*rho,white?1.36+rnd()*.44:.73+rnd()*.61)
  }
  // Move some existing cells through the middle of the vessel. Vary the
  // angle and the spacing without adding traffic or tracking the player.
  const stream=seeded(132+m.seed)
  const across=m.site.feature==='Crosscurrents'
  for(let at=m.level===1?45:20;at<m.end-40;at+=25){
    const centre=at+stream()*4-2
    if(m.forksOverlap(centre))continue
    const d=[centre,centre-5,centre+5].find(v=>!m.contacts.some(c=>Math.abs(c.d-v)<4))
    if(d===undefined)continue
    const o=items.reduce((nearest,v)=>Math.abs(v.d-d)<Math.abs(nearest.d-d)?v:nearest)
    const a=stream()*Math.PI*2,rho=.38+stream()*.44
    // Drift with the same crosscurrent as an unpowered craft at cruise.
    // This is the integral of the flow along the route, independent of input.
    const bend=across?CROSS_FLOW/(2*CRUISE)*(Math.sin(.022*d)/.022-Math.sin(.07*d)/.07):0
    o.d=d
    o.x=clamp(bend+Math.cos(a)*rho,-5.7,5.7);o.y=Math.sin(a)*rho
    o.r=Math.max(o.r,1.16)
  }
  // Short bands of cells break up open stretches. The gaps rotate between
  // bands so a pilot cannot just cruise down the centre of every vessel.
  for(let d=145;d<m.end-68;d+=142-4*m.level){
    const a=rnd()*Math.PI
    for(const i of [-1,0,1]){
      if(!i&&items.some(o=>Math.abs(o.d-d)<6&&Math.hypot(o.x,o.y)<1))continue
      add('red',d+3*i,3*i*Math.cos(a),3*i*Math.sin(a),1.23)
    }
  }
  // Give a damaged pilot a chance to recover early and before each boss.
  // Keep the approach clear and require steering off the centre line.
  const stops=[m.level===1?Math.round(m.end*.56):134,m.end-79]
  if(m.site.feature==='Extra repair')stops.push(Math.round(m.end*.64))
  for(const [i,d] of stops.entries()){
    const angle=m.level*2.4+i*2.17
    add('repair',d,2.95*Math.cos(angle),2.95*Math.sin(angle),1)
  }
  return items.filter(o=>o.type==='repair'||stops.every(d=>Math.abs(o.d-d)>10))
    .sort((a,b)=>a.d-b.d)
}

function drift(at,d,turn){
  const against=Math.min(at,turn)-Math.min(d,turn)
  return (at-d)*FLOW+against*.44
}
export function pose(o,d,t,turn=0){
  const cell=o.type==='red'||o.type==='white'
  if(!cell) return {x:o.x,y:o.y,z:o.d-d}
  // Meet cells faster when retracing an arterial branch upstream.
  const z=drift(o.d,d,turn)
  return {x:o.x+.42*Math.sin(t*.74+o.phase),y:o.y+.47*Math.cos(t*.65+o.phase),z}
}

export const SHOT_INTERVAL=.2
export const LASER_RANGE=36
const APPROACH=LASER_RANGE-DEPTH
export const microbes={
  virus:{name:'Virus',hp:1,points:100,radius:1.19,color:0xd475ff},
  bacterium:{name:'Bacterium',hp:3,points:200,radius:1.42,color:0x9bff45}
}

function makeContacts(m){
  if(m.escape)return []
  const rnd=seeded(4522+m.seed),list=[]
  const swarm=m.site.feature==='Microbe swarms'
  const add=(d,x,y,rod)=>{
    const type=rod?'bacterium':'virus'
    list.push({id:list.length,type,d,x,y,phase:rnd()*6.28,hp:microbes[type].hp,flash:0})
  }
  if(m.level===1){add(34,1.9,-.6,false);add(89,-1.7,1.5,true)}
  for(let d=m.level===1?155:48;d<m.end-52;d+=46-1.75*m.level+rnd()*10){
    const a=rnd()*Math.PI*2,rho=1+rnd()*2.1
    const x=rho*Math.sin(a),y=rho*Math.cos(a)
    add(d,x,y,rnd()<.29+.023*m.level)
    if(swarm||m.level>=3&&list.length%4===1)add(d+16,-x,-y,false)
  }
  return list
}
export function contactPose(o,d,t,turn=0){
  if(o.bonus){
    const a=o.phase+o.turn*t
    return {x:o.x+o.orbit*Math.cos(a),y:o.y+o.orbit*Math.sin(a),z:drift(o.d,d,turn)}
  }
  return {x:o.x+.63*Math.sin(o.phase+1.28*t),y:o.y+.55*Math.cos(o.phase+.94*t),z:drift(o.d,d,turn)}
}

export class Mission {
  constructor(event=()=>{},level=1,previous='chest',choice=0,escape=false){
    this.event=event
    this.level=level
    this.escape=escape
    this.previous=previous
    this.site=itinerary(level,previous,choice,escape)
    this.route=this.site.route
    this.end=this.site.length
    this.seed=(level-1)*2741+choice*1447
    this.offset=(level-1)*179+choice*421
    this.paths=options(level)
    if(!escape)this.trip=sideTrip(level,previous,this.route)
    this.history=[]
    this.facts=messages(level,this.site)
    this.contacts=makeContacts(this)
    this.items=makeCourse(this).filter(o=>o.type==='repair'||!this.contacts.some(c=>
      Math.abs(o.d-c.d)<3.5&&Math.hypot(o.x-c.x,o.y-c.y)<o.r+1.68))
    this.base=this.site
    this.picked=choice===1
    this.entered=this.returned=this.shield=this.mid=false
    this.detour=this.bonusKills=this.trips=this.shattered=this.launchTime=0
    this.rapid=this.clears=0
    this.waves={}
    this.lastFork=null
    if(!escape){
      const {at,dir}=this.trip
      this.decision={kind:'destination',at:CHOOSE_AT}
      this.bonusFork={kind:'bonus',at,dir}
      this.returnFork={kind:'return',at:at+RETURN_AT,dir}
      // Keep the decision zone readable, and leave time to cross the lane.
      const clear=o=>!this.forksOverlap(o.d)
      this.items=this.items.filter(o=>o.type==='repair'||clear(o))
      this.contacts=this.contacts.filter(clear)
      this.contacts.forEach((c,i)=>c.id=i)
    }
    this.body=tumour(level,seeded(17+this.seed))
    this.x=this.y=this.vx=this.vy=this.d=this.speed=this.time=this.battle=this.flow=0
    this.hull=this.boost=100
    this.bpm=72
    this.score=this.repairs=this.hits=this.streak=this.checkpoint=this.phase=this.stun=this.cooldown=0
    this.quarry=this.shot=null
    this.viruses=this.bacteria=this.nextFact=this.current=0
    this.aimed=null
    this.invulnerable=0
    this.rocks=[]
    this.state='ready'
    this.braking=this.fine=this.boosting=this.exhausted=false
    this.save=null
    positionTissue(this)
  }
  forksOverlap(d){
    if(this.paths.length>1&&d<CHOOSE_AT+26)return true
    return d>this.trip.at-30&&d<this.trip.at+22
  }
  get segment(){return location(this.d,this.route)}
  get remaining(){return this.body.pieces.length/this.body.total}
  get danger(){
    let threat
    for(const o of this.rocks){
      if(o.age/o.duration<(this.level===2?.33:.47)||Math.hypot(o.tx-this.x,o.ty-this.y)>=o.r+HULL_RADIUS+.16)continue
      if(!threat||o.duration-o.age<threat.duration-threat.age)threat=o
    }
    return threat
  }
  get selecting(){return !this.phase&&!this.escape&&!this.picked&&this.paths.length>1}
  get offRoute(){return this.detour>0&&this.d<this.trip.at+TRIP+(this.detour===2?EXTENSION:0)}
  get upstream(){
    if(this.offRoute)return this.d>=this.trip.at+RETURN_AT+(this.detour===2?EXTENSION:0)
    return this.d<this.site.turnAt
  }
  get flowTurn(){return this.offRoute?(this.upstream?this.end:0):this.site.turnAt}
  get junction(){
    if(this.escape||this.phase)return null
    if(this.selecting)return this.decision
    if(!this.entered)return this.bonusFork
    if(this.detour&&!this.returned)return this.returnFork
    return null
  }
  get sign(){
    const fork=this.junction
    const lead=fork?.kind==='return'?51:76
    return fork&&fork.at-this.d<=lead?fork:null
  }
  // Hide objects beyond an undecided fork. They may belong to a path the
  // pilot never takes. During a turn, follow the same arc as the vessel wall.
  inView(at){
    if(this.junction&&at>this.junction.at)return false
    return !this.lastFork||this.lastFork.kind==='destination'||this.d-this.lastFork.at>=7
  }
  laneShift(z){
    if(!this.lastFork||this.lastFork.kind==='destination')return 0
    const into=this.d-this.lastFork.at
    if(into>=12)return 0
    const smooth=t=>t*t*(3-2*t)
    const separation=13.5*smooth(clamp((into+z+13)/45,0,1))
    return (this.lastFork.side+.54*this.lastFork.dir)*separation*(1-smooth(into/12))
  }
  laneRise(z){
    if(!this.lastFork)return 0
    const ahead=this.d+z-this.lastFork.at
    const t=clamp((ahead-24)/29,0,1)
    return this.laneShift(z)*.22*this.lastFork.dir*(1-t*t*(3-2*t))
  }
  get steering(){
    const f=this.junction
    if(!f)return 0
    if(f.kind==='destination')return this.x>.1?1:-1
    return this.x*f.dir>1.55?f.dir:-f.dir
  }
  get flightLimit(){
    const open=radius(this.offset+this.d)-1.62*CRAFT_SCALE
    const f=this.lastFork
    if(!f||f.kind==='destination')return open
    // Follow the camera into the chosen branch, then widen over the same
    // stretch as the wall mesh. Never snap to the narrowest radius on entry.
    const into=this.d-f.at
    const narrow=f.side===f.dir?4.25:5.45
    return mix(open,narrow,ease(into/12)*(1-ease((into-24)/29)))
  }
  get wallProximity(){
    if(this.phase||this.escape)return 0
    return 1-ease((this.flightLimit-Math.hypot(this.x,this.y))/WALL_APPROACH)
  }
  get totals(){
    const {score,repairs,hits,viruses,bacteria,time,history,trips,shattered,clears,hull}=this
    return {score,repairs,hits,viruses,bacteria,time,history:[...history],trips,shattered,clears,hull}
  }
  start(){
    if(this.state!=='ready')return
    this.state='run'
    this.event('start')
    if(!this.save){this.initial=this.totals;this.autosave(0)}
  }
  damage(amount,why){
    if(this.invulnerable>0||this.escape||this.state!=='run')return
    if(this.shield){
      this.shield=false;this.invulnerable=this.phase?1.1:1.45;this.event('block');return
    }
    this.hull=Math.max(0,this.hull-amount)
    this.invulnerable=this.phase?.71:1.45
    this.stun=.34
    this.streak=0
    this.hits++
    this.event('damage',why+'  −'+amount+'%')
    if(this.hull===0){
      this.state='lost'
      // A death grants a fresh hull on the next launch, even if the player
      // closes this tab at the debrief. Keep the actual checkpoint stats.
      if(this.save){
        this.save={...this.save,hull:100}
        this.event('checkpoint',this.save)
      }
      this.event('lost',why)
    }
  }
  // Insert encounters only on the flown path. Previously visited objects retain
  // IDs, damage and pickup state. Deterministic inserts also rebuild on reload.
  insertTrip(extended){
    const at=this.trip.at+(extended?RETURN_AT:0),length=extended?EXTENSION:TRIP
    for(const o of [...this.items,...this.contacts])if(o.d>at)o.d+=length
    for(const fact of this.facts)if(fact[0]>at)fact[0]+=length
    this.detour=extended?2:1
    this.site=replan(this.base,this.trip,extended)
    this.end=this.site.length
    this.route=this.site.route
    // Four viruses per rotating formation. Keep the last approach clear
    // so the return decision never overlaps a wave.
    for(let group=0;group<(extended?3:4);group++){
      const wave=group+(extended?4:0)
      const d=at+44+54*group,angle=wave*2.34+this.level
      for(let j=0;j<4;j++){
        const phase=angle+j*Math.PI/2
        const turning=wave%3===0
        const x=turning?0:2.46*Math.cos(phase),y=turning?0:2.25*Math.sin(phase)
        this.contacts.push({id:this.contacts.length,d:d+j*7,type:'virus',wave,
          x,y,phase,orbit:turning?2.58:.77,turn:(wave%2?1:-1)*(.74+.04*this.level),
          hp:1,flash:0,bonus:true})
      }
    }
    const rnd=seeded(this.seed+456+this.detour)
    const pickup=(type,offset,x,y)=>this.items.push({type,d:at+offset,x,y,r:1,phase:0,used:false})
    pickup('rapid',30,2.35*this.trip.dir,1)
    if(!extended)pickup('shield',89,-2.24*this.trip.dir,-1.3)
    pickup('repair',131,-1.95*this.trip.dir,1.7)
    pickup(extended?'shield':'rapid',extended?193:184,2.3*this.trip.dir,-1.1)
    for(let i=21;i<length-6;i+=8){
      if(!extended&&Math.abs(i-RETURN_AT)<34)continue
      const phase=rnd()*6.28
      this.items.push({type:'red',d:at+i,x:4.95*Math.cos(phase),y:4.95*Math.sin(phase),r:1.15,phase,used:false})
    }
    this.contacts.sort((a,b)=>a.d-b.d)
    this.items.sort((a,b)=>a.d-b.d)
  }
  autosave(d){
    this.checkpoint=d
    const {level,previous,escape,offset,picked,entered,returned,detour,bonusKills,shield,mid,streak,initial,nextFact}=this
    this.save={...this.totals,version:3,rapid:this.rapid,waves:{...this.waves},streak,d,initial,checkpoint:d,nextFact,level,previous,choice:this.site.index,escape,
      offset,picked,entered,returned,detour,bonusKills,shield,mid,lastFork:this.lastFork,
      health:this.contacts.map(c=>c.hp)}
    this.event('checkpoint',this.save)
  }
  restore(saved){
    const {health,choice,pending,...stats}=saved
    const fresh=new Mission(this.event,saved.level,saved.previous,choice,saved.escape)
    if(saved.detour)fresh.insertTrip(false)
    if(saved.detour===2)fresh.insertTrip(true)
    // Old courses were shorter and had different contact IDs. Map old
    // checkpoints by flight leg and avoid awarding kills for passed waves.
    const old=!saved.version&&!saved.escape
    if(old){
      const at=fresh.trip.at,prior=Math.round(at/STRETCH),deep=saved.detour===2
      const before=saved.detour?(deep?340:222):0,after=before?TRIP+(deep?EXTENSION:0):0
      const delta=saved.d-prior
      if(saved.lastFork?.at===CHOOSE_AT&&saved.d<CHOOSE_AT+1)stats.d=CHOOSE_AT
      else if(saved.detour&&delta<before-1){
        stats.d=at+(saved.returned?RETURN_AT:0)
      }else stats.d=Math.min(fresh.end,(saved.d-before)*STRETCH+after)
      if(saved.entered)stats.d=Math.max(at+after*(delta>=before-1?1:0),stats.d)
      if(saved.d>=Math.round(fresh.base.length/STRETCH)+before-APPROACH)stats.d=fresh.end-APPROACH
      stats.lastFork=null;stats.checkpoint=stats.d
    }
    Object.assign(fresh,stats)
    fresh.history=[...saved.history]
    fresh.waves={...saved.waves}
    fresh.contacts.forEach((c,i)=>{c.hp=old?(c.d<=fresh.d?0:c.hp):health[i]??c.hp})
    fresh.save=saved
    fresh.invulnerable=2.5
    fresh.items.forEach(o=>{if(o.d<=fresh.d)o.used=true})
    if(fresh.end-fresh.d<=APPROACH&&!fresh.escape)fresh.phase=1
    // Read pre-flight-fork campaign saves too.
    if(saved.picked===undefined){
      fresh.picked=fresh.d>=CHOOSE_AT||!!choice
      fresh.entered=!fresh.escape&&fresh.d>=fresh.trip.at
    }
    if(pending)fresh.body.pieces.length=0
    Object.assign(this,fresh)
  }
  retry(saved=this.save){
    if(!saved)return
    this.restore(saved)
    if(saved.pending)this.depart()
    else this.start()
  }
  restartLevel(){
    const respawn=this.state==='lost'
    const fresh=new Mission(this.event,this.level,this.previous,this.site.index,this.escape)
    fresh.picked=this.picked
    fresh.offset=this.offset
    Object.assign(this,fresh,this.initial)
    if(respawn)this.hull=100
    this.start()
  }
  complete(){
    this.score+=900+this.site.bonus+Math.round(this.hull*5)
    this.history.push(this.site.id)
    this.event('cleared',this.site)
    this.depart()
  }
  depart(){
    const escape=this.level===TOTAL
    const next=new Mission(this.event,escape?TOTAL:this.level+1,this.site.id,0,escape)
    // Keep momentum, input and the vessel centreline continuous across kills.
    next.offset=this.offset+this.end
    next.x=this.x;next.y=this.y;next.vx=this.vx;next.vy=this.vy
    next.speed=12;next.flow=this.flow;next.launchTime=2.1
    Object.assign(this,next,this.totals)
    this.start()
  }
  flyThrough(f,side){
    if(f.kind==='destination'){
      const index=side>0?1:0
      const chosen=new Mission(this.event,this.level,this.previous,index)
      for(const prop of ['site','base','route','end','facts','seed','contacts','items','trip','bonusFork','returnFork','body'])this[prop]=chosen[prop]
      this.picked=true
      this.nextFact=1
      this.event('routed',this.site.name+' · '+this.site.feature)
    }else if(f.kind==='bonus'){
      this.entered=true
      if(side===f.dir){
        this.insertTrip(false);this.trips++
        this.event('reroute',this.trip.spur.name)
      }else this.event('routed',this.site.name+' · On course')
    }else{
      this.returned=true
      if(side===f.dir){
        this.insertTrip(true)
        this.event('reroute','Deep sweep · Repair ahead')
      }else this.event('routed','Returning to '+this.trip.start.name.toLowerCase())
    }
    this.x*=.94;this.y*=.94
    this.lastFork={kind:f.kind,at:f.at,side,dir:f.dir||1}
    this.autosave(this.d)
  }
  lasers(keys){
    this.quarry=null
    let best=Infinity
    if(this.phase)this.aimed=acquire(this,keys.pointed)
    else for(const c of this.contacts){
      if(!c.hp||c.d<this.d-2||!this.inView(c.d))continue
      const {x,y,z}=contactPose(c,this.d,this.time,this.flowTurn)
      if(z>LASER_RANGE)break
      const gap=Math.hypot(x-this.x,y-this.y)
      const spec=microbes[c.type]
      if(z<=0){
        if(gap<spec.radius+.55*CRAFT_SCALE)this.damage(impactDamage(c.type,this.level),spec.name+' contact')
        c.hp=0
        continue
      }
      // Snap to an aligned threat. A direct click can select one off-axis.
      const direct=keys.pointed===c.id
      const priority=direct?-1:z+gap*3
      if((direct||gap<=2.08)&&priority<best){
        best=priority
        this.quarry=c
      }
    }
    if(this.state!=='run'||!keys.fire||this.cooldown>0)return
    this.cooldown=this.rapid>0?SHOT_INTERVAL/2:SHOT_INTERVAL
    const c=this.quarry
    const p=c?contactPose(c,this.d,this.time,this.flowTurn):{x:this.x,y:this.y,z:LASER_RANGE}
    const impact=this.phase?this.aimed||{x:this.x,y:this.y,z:LASER_RANGE}:p
    this.shot={x:impact.x,y:impact.y,z:impact.z,at:this.d,life:.125,combat:!!this.phase,fragment:impact.id>=1000}
    this.event('laser')
    if(this.phase){
      if(this.aimed)hitTissue(this,this.aimed)
      return
    }
    if(!c)return
    c.flash=this.time+.14
    c.hp--
    if(c.hp){
      this.event('hit',p)
      return
    }
    this.quarry=null
    const spec=microbes[c.type]
    this.streak++
    const points=spec.points+25*clamp(this.streak-2,0,4)
    this.score+=points
    if(c.type==='virus')this.viruses++
    else this.bacteria++
    this.event('destroy',{...p,...spec,type:c.type,points})
    if(c.bonus){
      this.bonusKills++
      const kills=this.waves[c.wave]=(this.waves[c.wave]||0)+1
      if(kills===4){
        this.clears++;this.score+=350
        this.event('formation')
      }
      if(this.bonusKills===3){
        this.score+=800
        this.event('bonus')
      }
      if(this.bonusKills===12||this.bonusKills===22){this.score+=750;this.event('sweep')}
    }
  }
  fight(dt,keys){
    this.battle+=dt
    // Decelerate through the last stretch. The guns remain live as soon
    // as the mass comes within normal firing range.
    this.speed=Math.sqrt(20*Math.max(0,this.end-this.d))
    this.d=Math.min(this.end,this.d+this.speed*dt)
    positionTissue(this)
    moveFragments(this,dt)
    if(this.state==='run'&&this.phase)this.lasers(keys)
  }
  update(dt,keys){
    if(this.state!=='run')return
    this.time+=dt
    this.rapid=Math.max(0,this.rapid-dt)
    this.launchTime=Math.max(0,this.launchTime-dt)
    this.stun=Math.max(0,this.stun-dt)
    this.invulnerable=Math.max(0,this.invulnerable-dt)
    if(this.shot){
      this.shot.life-=dt
      if(this.shot.life<=0)this.shot=null
    }
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.bpm=72+2.7*Math.sin(this.time*1.42)+1.1*Math.sin(this.time*.26)+Math.min(this.battle,8)
    this.flow=(this.flow+dt*this.bpm/60)%1
    if(this.phase)roll(this,!!keys.boost,dt)
    if(this.boost>20)this.exhausted=false
    this.boosting=!!keys.boost&&!this.exhausted&&!keys.brake&&(!this.phase||!!(keys.x||keys.y))
    this.boost=clamp(this.boost+dt*(this.boosting?-29:11),0,100)
    if(this.boost===0)this.exhausted=true
    this.fine=!!(this.phase&&keys.brake)
    this.braking=!!(!this.phase&&keys.brake)
    const transit=!this.phase&&!this.escape
    const speed=this.phase?(this.fine?3.8:this.boosting?13.6:9.3)
      :this.escape?10.4:keys.brake?5.1:this.boosting?9.2:8.2
    const scale=speed/Math.max(1,Math.hypot(keys.x,keys.y))
    const [wind,lift]=this.phase?current(this):[0,0]
    // Keep the current proportional to distance travelled. Braking should
    // give time to adjust without being swept sideways at full strength.
    this.current=transit&&this.site.feature==='Crosscurrents'
      ?CROSS_FLOW*Math.min(1.2,this.speed/CRUISE)*Math.sin(this.d*.046)*Math.sin(this.d*.024):wind
    const limit=this.flightLimit
    let tx=keys.x*scale,ty=keys.y*scale
    const near=this.wallProximity
    if(near>0){
      // Soften only the outward component. A turn back in or a slide
      // parallel to the wall keeps the pilot's full steering authority.
      const r=Math.hypot(this.x,this.y),nx=this.x/r,ny=this.y/r
      const outward=Math.max(0,tx*nx+ty*ny)
      tx-=.82*near*outward*nx
      ty-=.82*near*outward*ny
      if(this.current*nx>0)this.current*=1-.9*near
    }
    this.vx=steer(this.vx,tx,dt,this.phase,transit)
    this.vy=steer(this.vy,ty,dt,this.phase,transit)
    this.x+=(this.vx+this.current)*dt
    this.y+=(this.vy+lift)*dt
    const r=Math.hypot(this.x,this.y)
    if(r>limit){
      this.x*=limit/r
      this.y*=limit/r
      // Rebound into the lumen on glancing hits too. The shared impact
      // cooldown stops a held direction from charging damage every frame.
      const dot=(this.vx*this.x+this.vy*this.y)/limit
      const push=Math.max(0,dot+Math.max(3.8,.55*dot))
      this.vx-=push*this.x/limit
      this.vy-=push*this.y/limit
      const penalty=transit?(this.boosting?10:6):(this.boosting?15:10)
      this.damage(penalty,'Wall contact')
    }
    if(this.state!=='run')return
    if(this.phase){this.fight(dt,keys);return}
    const pace=this.escape?16:this.site.feature==='Fast current'?15:CRUISE
    const boost=this.escape?32:25
    const goal=(keys.brake?(this.escape?7:5.5):this.boosting?boost:pace)
      +(this.escape?1.4:.85)*Math.sin(this.flow*6.283)
    const paceLimit=this.stun?6:this.sign?10.4:boost
    this.speed=mix(this.speed,Math.min(goal,paceLimit),1-Math.exp(-dt*3.7))
    const fork=this.junction
    const wasOffRoute=this.offRoute
    this.d=Math.min(this.end,this.d+this.speed*dt)
    if(fork&&this.d>=fork.at)this.flyThrough(fork,this.steering)
    // Follow a contracting wall inwards before it can register a hit on
    // a pilot who already released the controls. Steering into it still hurts.
    const contraction=limit-this.flightLimit
    if(near>0&&contraction>0&&r>0){
      const follow=1-contraction*near/Math.min(r,limit)
      this.x*=follow;this.y*=follow
    }
    if(wasOffRoute&&!this.offRoute){
      this.event('routed',this.site.name+' · Back on course')
      this.autosave(this.d)
    }
    const fact=this.facts[this.nextFact]
    if(fact&&this.d>=fact[0]){this.event('fact',fact);this.nextFact++}
    if(this.escape){
      if(this.d===this.end){
        this.state='won'
        this.speed=0
        this.event('won')
      }
      return
    }
    if(this.end-this.d<=APPROACH){
      this.phase=1
      this.braking=false
      this.body.boostHeld=!!keys.boost
      this.autosave(this.d)
      this.boosting=false
      this.current=0
      this.quarry=null
      this.invulnerable=1.1
      this.event('battle')
      this.fight(dt,keys)
      return
    }
    this.lasers(keys)
    if(this.state!=='run')return
    for(const o of this.items){
      if(o.used||o.d>this.d)continue
      const {x,y}=pose(o,this.d,this.time)
      const gap=Math.hypot(this.x-x,this.y-y)
      o.used=true
      if(pickupNames[o.type]){
        if(gap>PICKUP_REACH)continue
        const before=this.hull
        this.score+=200
        if(o.type==='rapid')this.rapid=8
        if(o.type==='shield')this.shield=true
        if(o.type==='repair'){
          this.repairs++
          this.hull=Math.min(100,before+26)
          this.boost=100
        }
        this.event(o.type,this.hull-before)
      }else if(gap<o.r*.81+.6*CRAFT_SCALE){
        this.damage(impactDamage(o.type,this.level),o.type==='white'?'White cell contact':'Red cell contact')
      }
      if(this.state==='lost')return
    }
    if(this.d>=this.end*.5&&!this.mid&&!this.offRoute){
      this.mid=true
      this.autosave(this.d)
      this.event('save')
    }
  }
}
