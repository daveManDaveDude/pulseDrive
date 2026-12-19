import test from 'node:test'
import assert from 'node:assert/strict'
import {location,mapPosition,itinerary,options,TOTAL,TRIP,EXTENSION} from '../src/campaign.js'
import {pilot} from './pilot.js'
import {Mission,radius,pose,SHOT_INTERVAL,stickResponse} from '../src/mission.js'
import {acquire,MAX_FRAGMENTS,CRAFT_SCALE} from '../src/combat.js'
import {current,motion} from '../src/bosses.js'

const neutral={x:0,y:0,fire:false,boost:false,brake:false}
function advance(m,seconds,keys=neutral){
  for(let i=0;i<seconds*90;i++)m.update(1/90,keys)
}
test('every map landmark matches its position on the flight path',()=>{
  for(let level=1;level<=TOTAL+1;level++){
    const starts=level===1?['chest']:options(level-1).map(s=>s.id)
    for(const previous of starts){
      for(const choice of level>TOTAL?[0]:options(level).map(s=>s.index)){
        const {route,length}=itinerary(level,previous,choice,level>TOTAL)
        if(level>TOTAL)assert.equal(route[0].name,'Right kidney')
        else assert.equal(route[0].id,previous)
        for(const [i,o] of route.entries()){
          assert.equal(location(o.at,route),i)
          assert.deepEqual(mapPosition(o.at,route),o.point)
          if(i)assert.equal(location(o.at-.001,route),i-1)
        }
        assert.equal(route.at(-1).at,length)
      }
    }
  }
})
test('thrust, steering, braking, charge and laser cooldown',()=>{
  const m=new Mission()
  advance(m,1)
  assert.equal(m.d,0)
  m.start()
  advance(m,.5,{...neutral,boost:true,x:1})
  assert.ok(m.x>2&&m.boost<100&&m.speed>20)
  const prev=m.boost
  advance(m,.8,{...neutral,brake:true,x:1,fire:true})
  assert.ok(m.speed<11&&m.cooldown>0&&m.cooldown<=.2&&m.boost>prev)
  assert.ok(m.x<radius(m.d))
})
test('a cell drifts downstream but the craft overtakes it',()=>{
  const red=new Mission().items.find(o=>o.type==='red'&&o.d>10)
  const a=pose(red,1,0),b=pose(red,2,.1)
  assert.ok(b.z<a.z&&2+b.z>1+a.z)
})
test('no steering fails the opening stretch, even with the guns held down',()=>{
  for(let level=1;level<=TOTAL;level++)for(const fire of [false,true]){
    const m=new Mission(()=>{},level,level===1?'chest':options(level-1)[0].id)
    m.start()
    advance(m,level===1?23:38,{...neutral,fire})
    assert.equal(m.state,'lost','Level '+level+' with fire '+fire)
    assert.equal(m.phase,0)
    assert.equal(m.hull,0)
    if(level===1)assert.ok(m.d<m.trip.at&&m.time>=18)
  }
})
test('glancing wall contact, boost, shield and sustained scraping use the impact cooldown',()=>{
  for(const boost of [false,true]){
    const m=new Mission()
    m.start()
    m.items=[];m.contacts=[]
    m.x=radius(m.d)-1.62*CRAFT_SCALE
    const keys={...neutral,x:1,boost}
    m.update(1/90,keys)
    assert.ok(m.vx<0)
    const hit=boost?10:6
    assert.equal(m.hull,100-hit)
    advance(m,1.33,keys)
    assert.equal(m.hull,100-hit)
    advance(m,.42,keys)
    assert.equal(m.hull,100-2*hit)
  }
  const m=fight()
  m.shield=true
  m.y=radius(m.d)
  m.update(1/90,neutral)
  assert.equal(m.hull,100)
  assert.equal(m.shield,false)
  m.invulnerable=0
  m.y=-radius(m.d)
  m.update(1/90,neutral)
  assert.equal(m.hull,90)
})
test('lower cruise and boost speeds, precise steering under brake',()=>{
  for(const [mode,target] of [['cruise',12],['fast',15],['brake',5.5],['boost',25]]){
    const m=new Mission()
    m.items=[];m.contacts=[]
    if(mode==='fast')m.site.feature='Fast current'
    m.start()
    const keys={...neutral,brake:mode==='brake',boost:mode==='boost'}
    advance(m,1.7,keys)
    assert.ok(Math.abs(m.speed-target)<.8,mode+' speed '+m.speed)
    advance(m,.25,{...keys,x:1})
    advance(m,.3,keys)
    assert.ok(m.x>(keys.brake?.8:1.45)&&m.x<(keys.brake?1.2:2))
  }
})
test('a sustained dodge stops clear of the wall at several frame rates',()=>{
  for(const hz of [30,60,90,144])for(const dir of [-1,1]){
    const m=new Mission()
    m.items=[];m.contacts=[];m.start()
    for(let i=0;i<Math.round(.8*hz);i++)m.update(1/hz,{...neutral,x:dir})
    const x=m.x
    assert.ok(m.wallProximity>0)
    advance(m,.6)
    assert.ok(Math.abs(x-m.x)<.35&&dir*m.x>5)
    assert.equal(m.hull,100)
  }
})
test('wall assistance preserves inward and tangential steering',()=>{
  for(const direction of [{x:1,y:0},{x:-1,y:0},{x:0,y:1}]){
    const m=new Mission()
    m.items=[];m.contacts=[];m.start()
    m.x=m.flightLimit-.7
    advance(m,.12,{...neutral,...direction})
    if(direction.x>0)assert.ok(m.vx>0&&m.vx<3)
    else if(direction.x<0)assert.ok(m.vx< -5.5)
    else assert.ok(m.vy>5.5)
    assert.equal(m.hull,100)
  }
})
test('a narrowing side branch gives a pilot room after releasing the controls',()=>{
  for(const side of [-1,1]){
    const m=new Mission()
    m.start()
    m.d=m.trip.at-.05;m.x=side*(m.flightLimit-.45);m.speed=12
    for(const o of m.items)if(o.d<m.d)o.used=true
    const open=m.flightLimit
    m.update(1/90,neutral)
    assert.equal(m.entered,true)
    assert.ok(Math.abs(open-m.flightLimit)<.1)
    advance(m,1.35)
    assert.ok(m.flightLimit<5.5&&Math.abs(m.x)<m.flightLimit)
    assert.equal(m.hull,100)
  }
})
test('damage, invulnerability, death and retry do not duplicate pickups',()=>{
  const m=new Mission()
  m.start()
  m.damage(50);m.damage(50)
  assert.equal(m.hull,50)
  const repair=m.items.find(o=>o.type==='repair')
  m.entered=true
  m.d=repair.d-.1;m.x=repair.x;m.y=repair.y
  advance(m,.2)
  assert.equal(m.hull,76)
  assert.equal(m.repairs,1)
  m.autosave(m.d)
  m.invulnerable=0;m.damage(80)
  assert.equal(m.state,'lost')
  m.retry()
  assert.equal(m.hull,100)
  assert.equal(m.repairs,1)
  assert.equal(m.items.find(o=>o.type==='repair').used,true)
  m.restartLevel()
  assert.equal(m.repairs,0)
  assert.equal(m.score,0)
})
function fight(level=1,events=[]){
  const m=new Mission((name,data)=>events.push([name,data]),level,level===1?'chest':options(level-1)[0].id)
  m.start()
  m.picked=m.entered=true
  m.d=m.end
  m.update(1/90,neutral)
  m.invulnerable=0
  return m
}
test('normal pulses remove local tissue wherever the player aims',()=>{
  const events=[],m=fight(1,events)
  const before=m.body.pieces.slice()
  const p=before.find(o=>o.x>3.2&&o.z<15)
  const q=before.find(o=>o.x< -3.2)
  m.update(1/90,{...neutral,fire:true,pointed:p.id})
  assert.equal(m.cooldown,SHOT_INTERVAL)
  assert.equal(m.shot.life,.125)
  assert.ok(!m.body.pieces.includes(p)&&m.body.pieces.includes(q))
  const missing=before.filter(o=>!m.body.pieces.includes(o))
  assert.equal(missing.length,m.body.perHit)
  assert.ok(missing.every(o=>Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)<3.2))
  const old=m.remaining
  advance(m,.14,{...neutral,fire:true,pointed:q.id})
  assert.equal(m.remaining,old)
  advance(m,.12,{...neutral,fire:true,pointed:q.id})
  assert.ok(!m.body.pieces.includes(q))
  assert.equal(events.filter(([name])=>name==='laser').length,2)
  assert.equal(m.rocks.length,1)
})
test('ordinary laser fire damages the approaching mass before the ship comes to rest',()=>{
  const m=new Mission()
  m.start()
  m.entered=true;m.d=m.end-20;m.speed=16
  m.update(1/90,{...neutral,fire:true})
  assert.ok(m.phase&&m.speed>0&&m.remaining<1)
  assert.ok(m.d<m.end)
  m.retry()
  assert.equal(m.phase,1)
  assert.equal(m.remaining,1)
  advance(m,2.5)
  assert.equal(m.speed,0)
  assert.equal(m.d,m.end)
})
test('fragments originate at a hit, can be dodged, or hit the hull',()=>{
  for(const dodge of [false,true]){
    const events=[],m=fight(1,events)
    advance(m,.24,{...neutral,fire:true})
    const r=m.rocks[0],p=events.filter(e=>e[0]==='chip').at(-1)[1]
    assert.equal(r.x0,p.x)
    assert.equal(r.y0,p.y)
    if(dodge)m.x=r.tx+2.05
    advance(m,3)
    assert.equal(m.rocks.length,0)
    assert.equal(m.hull===100,dodge)
    assert.equal(events.some(e=>e[0]==='skim'),dodge)
  }
})
test('last-second intercept sends shrapnel back for two pulses of extra damage',()=>{
  const m=fight()
  advance(m,.24,{...neutral,fire:true})
  const r=m.rocks[0],before=m.body.pieces.length
  advance(m,r.duration*.74)
  m.update(1/90,{...neutral,fire:true,pointed:r.id})
  assert.equal(m.shattered,1)
  assert.equal(m.body.ricochets.length,1)
  advance(m,.38)
  assert.equal(m.rocks.length,0)
  assert.equal(before-m.body.pieces.length,2*m.body.perHit)
  assert.equal(m.hull,100)
})
test('each tumour needs more direct hits and ejects faster fragments',()=>{
  let hits=0,travel=Infinity
  for(let level=1;level<=10;level++){
    const m=fight(level)
    const count=m.body.total/m.body.perHit
    advance(m,.24,{...neutral,fire:true})
    assert.ok(count>hits&&m.rocks[0].duration<travel)
    hits=count;travel=m.rocks[0].duration
  }
})
test('a fresh fragment is immediately targetable and a roll counters close debris only once',()=>{
  const events=[],m=fight(1,events)
  advance(m,.24,{...neutral,fire:true})
  const r=m.rocks[0]
  m.x=r.x;m.y=r.y
  assert.equal(acquire(m),r)
  m.x=r.tx;m.y=r.ty
  const old=m.remaining
  advance(m,r.duration*.79)
  advance(m,.06,{...neutral,boost:true})
  assert.equal(m.shattered,1)
  assert.equal(m.body.ricochets.length,1)
  assert.ok(m.boost>=65&&m.boost<66)
  advance(m,.9,{...neutral,boost:true})
  assert.equal(events.filter(e=>e[0]==='roll').length,1)
  assert.equal(m.hull,100)
  assert.ok(m.remaining<old)
  advance(m,.1)
  m.boost=10
  advance(m,.05,{...neutral,boost:true})
  assert.equal(m.body.roll,0)
})
test('ten attack scripts run even without player fire and the final boss changes pattern twice',()=>{
  const names=new Set()
  for(let level=1;level<=10;level++){
    const m=fight(level)
    names.add(m.body.profile.name)
    m.body.next=0
    m.update(1/90,{...neutral,x:1})
    assert.equal(m.body.volley,1)
    assert.ok(m.rocks.length>0&&m.rocks.length<=MAX_FRAGMENTS)
    switch(level){
      case 1:assert.ok(m.rocks[1].duration>m.rocks[0].duration);break
      case 2:assert.ok(m.rocks.every(o=>Math.abs(o.tx-m.x)<1e-6));break
      case 3:assert.ok(current(m)[0]>2&&m.rocks.some(o=>o.spin));break
      case 4:
        m.body.pieces.length=Math.floor(m.body.total*.5)
        assert.equal(motion(m).split,1)
        assert.ok(m.rocks[0].tx*m.rocks[1].tx<0)
        break
      case 5:assert.ok(m.rocks[1].tx>m.x);break
      case 6:assert.equal(m.rocks[0].kind,'pod');break
      case 7:
        m.x=3;m.battle=.49
        assert.ok(current(m)[0]<-5)
        assert.equal(m.rocks.length,6)
        break
      case 8:assert.ok(m.rocks.every(o=>o.hold>0));break
      case 9:
        m.battle=2
        assert.ok(motion(m).orbit>1&&motion(m).split===1)
        break
      case 10:
        assert.ok(m.rocks.some(o=>o.spin))
        for(const stage of [2,3]){
          m.body.pieces.length=Math.floor(m.body.total*(stage===2?.60:.25))
          m.body.next=0;m.rocks.length=0
          m.update(1/90,neutral)
          assert.equal(m.body.stage,stage)
          assert.equal(m.rocks.filter(o=>o.kind==='pod').length,stage===2?2:0)
          if(stage===3)assert.ok(m.rocks.some(o=>o.spin===4))
        }
    }
  }
  assert.equal(names.size,10)
})
test('pods can be shot before splitting into three, mines only track at launch',()=>{
  for(const shoot of [false,true]){
    const m=fight(6)
    advance(m,1.45)
    const pod=m.rocks[0]
    advance(m,.25,{...neutral,fire:shoot,pointed:pod.id})
    advance(m,.87)
    assert.equal(m.shattered,Number(shoot))
    assert.equal(m.rocks.length,shoot?0:3)
    assert.ok(m.rocks.every(o=>o.kind==='chip'))
  }
  const m=fight(8)
  advance(m,2.34)
  const mine=m.rocks[0],z=mine.z
  m.x=2
  advance(m,.2)
  assert.equal(mine.z,z)
  advance(m,.5)
  assert.equal(mine.kind,'chip')
  assert.equal(mine.tx,2)
  m.x=-2
  advance(m,.15)
  assert.equal(mine.tx,2)
})
test('the final four fights punish stationary fire',()=>{
  for(let level=7;level<=10;level++){
    const m=fight(level)
    advance(m,30,{...neutral,fire:true})
    assert.equal(m.state,'lost','level '+level)
  }
})
test('old launch, bonus, deep sweep and boss saves migrate to the longer route',()=>{
  for(const [d,detour,expected] of [[0,0,0],[200,1,260],[342,2,540],[540,2,838],[839,2,1233]]){
    const m=new Mission()
    m.start()
    const saved={...m.save,d,detour,entered:d>=200,returned:d>=342,score:2300}
    delete saved.version
    m.retry(saved)
    assert.equal(m.d,expected)
    assert.equal(m.score,2300)
    assert.equal(m.phase,d===839?1:0)
    assert.equal(m.offRoute,d===200||d===342)
  }
})
test('seven complete side waves, pickups, expiry and rewards work with checkpoint reloads',()=>{
  const m=new Mission()
  m.start()
  m.d=m.trip.at;m.flyThrough(m.bonusFork,m.trip.dir)
  const at=m.trip.at
  assert.equal(m.contacts.filter(o=>o.bonus).length,16)
  const rapid=m.items.find(o=>o.type==='rapid')
  m.d=rapid.d-.03;m.x=rapid.x;m.y=rapid.y;m.speed=16
  advance(m,.03)
  assert.ok(m.rapid>7.9)
  const wave=m.contacts.filter(o=>o.wave===0)
  m.boost=40
  for(const o of wave){
    m.update(1/90,{...neutral,fire:true,pointed:o.id})
    assert.equal(m.cooldown,SHOT_INTERVAL/2)
    advance(m,.12)
  }
  assert.equal(m.clears,1)
  assert.ok(m.boost>40&&m.boost<50)
  assert.equal(m.shield,false)
  m.autosave(m.d)
  const saved=JSON.parse(JSON.stringify(m.save))
  m.retry(saved)
  assert.equal(m.rapid,saved.rapid)
  assert.equal(m.waves[0],4)
  advance(m,8,{...neutral,brake:true})
  assert.equal(m.rapid,0)
  m.d=m.returnFork.at;m.flyThrough(m.returnFork,m.trip.dir)
  const mobs=m.contacts.filter(o=>o.bonus)
  assert.equal(mobs.length,28)
  assert.ok(mobs.every(o=>o.type==='virus'&&o.d>at&&o.d<at+TRIP+EXTENSION))
  assert.equal(m.items.filter(o=>o.type==='shield').length,2)
})
test('retry after debris loss restores the boss, full hull and checkpoint score',()=>{
  const m=fight()
  m.hull=51
  m.autosave(m.d)
  m.hull=1
  advance(m,.24,{...neutral,fire:true})
  advance(m,3)
  assert.equal(m.state,'lost')
  m.retry()
  assert.equal(m.phase,1)
  assert.equal(m.remaining,1)
  assert.equal(m.hull,100)
  assert.equal(m.score,m.save.score)
})
test('returning after a loss and restarting a lost level both give a fresh hull',()=>{
  const m=new Mission()
  m.hull=27
  m.start()
  m.score=1200;m.hull=8
  m.autosave(155)
  m.score+=500
  m.damage(10,'wall')
  assert.equal(m.hull,0)
  const reload=new Mission()
  reload.restore(JSON.parse(JSON.stringify(m.save)))
  reload.start()
  assert.equal(reload.d,155)
  assert.equal(reload.score,1200)
  assert.equal(reload.hull,100)
  m.restartLevel()
  assert.equal(m.hull,100)
  assert.equal(m.d,0)
  assert.equal(m.score,0)
})
test('small stick inputs, braking and quick reversals preserve precision at combat speed',()=>{
  assert.equal(stickResponse(1,40),0)
  assert.ok(stickResponse(10,40)>.09&&stickResponse(10,40)<.16)
  assert.equal(stickResponse(45,40),1)
  const m=fight(2)
  advance(m,.36,{...neutral,x:1})
  const x=m.x
  assert.ok(m.vx>9)
  advance(m,.25)
  assert.ok(m.x-x<.4&&m.vx<.025)
  advance(m,.25,{...neutral,x:-1})
  advance(m,.065,{...neutral,x:1})
  assert.ok(m.vx>0)
  advance(m,.3,{...neutral,x:1,brake:true})
  assert.ok(m.fine&&Math.abs(m.vx-3.8)<.03)
})
test('Shear locks before firing and leaves time to clear the entire volley',()=>{
  const m=fight(2)
  advance(m,2.16)
  assert.equal(m.rocks.length,0)
  assert.equal(m.body.shear.x,0)
  assert.ok(m.body.next-m.battle>.7)
  advance(m,.35,{...neutral,x:1})
  advance(m,.5)
  assert.ok(m.x>2.5)
  assert.equal(m.rocks.length,3)
  assert.ok(m.rocks.every(r=>r.tx===0&&r.duration>2.2&&r.hp===1))
  assert.equal(m.body.shear,null)
  advance(m,2.74)
  assert.equal(m.hull,100)
})
test('the inner Shear pair is staggered and can be intercepted with normal pulses',()=>{
  const m=fight(2)
  advance(m,3)
  const pair=m.rocks.filter(o=>Math.abs(o.ty)<2).sort((a,b)=>a.duration-b.duration)
  assert.equal(pair.length,2)
  assert.ok(pair[1].duration-pair[0].duration>SHOT_INTERVAL)
  advance(m,1.2)
  assert.ok(m.danger.duration-m.danger.age>.95)
  for(const o of pair)advance(m,.23,{...neutral,fire:true,pointed:o.id})
  assert.equal(m.shattered,2)
  advance(m,1.1)
  assert.equal(m.hull,100)
})
test('bonus run, deep sweep, shield, and rerouted distance survive reload',()=>{
  const m=new Mission()
  m.start()
  const end=m.end
  for(let k=0;k<5400&&!m.returned;k++)m.update(1/90,pilot(m,false,2))
  assert.equal(m.detour,2)
  assert.equal(m.route.at(-1).id,'liver')
  assert.equal(m.end,end+TRIP+EXTENSION)
  assert.ok(m.bonusKills>=3)
  assert.ok(m.shield)
  const resumed=new Mission()
  resumed.retry(JSON.parse(JSON.stringify(m.save)))
  assert.equal(resumed.d,m.save.d)
  assert.deepEqual(resumed.route,m.route)
  assert.equal(resumed.end,m.end)
  assert.equal(resumed.bonusKills,m.bonusKills)
  assert.deepEqual(resumed.contacts.map(c=>c.hp),m.contacts.map(c=>c.hp))
  resumed.invulnerable=0
  resumed.damage(5,'test')
  assert.equal(resumed.hull,m.save.hull)
  assert.equal(resumed.shield,false)
  for(let k=0;k<6000&&!resumed.phase;k++)resumed.update(1/90,pilot(resumed))
  assert.equal(resumed.offRoute,false)
  assert.equal(resumed.phase,1)
})
test('traffic ramps up and there are no mandatory gates',()=>{
  const first=new Mission(),last=new Mission(()=>{},10,'hip')
  assert.ok(first.items.length/first.end<last.items.length/last.end*.65)
  for(const m of [first,last]){
    assert.equal(m.items.filter(o=>o.type==='repair').length,2)
    assert.ok(m.items.every(o=>['repair','white','red'].includes(o.type)))
  }
})
for(const detour of [0,1,2])for(const path of [0,1]){
  test('ten continuous levels, branch '+path+', detour '+detour+', safe extraction',()=>{
    const m=new Mission()
    let forks=0,lastLevel=1
    m.start()
    for(let k=0;k<140000&&!m.escape;k++){
      const choosing=m.selecting,old=m.level,oldSite=m.site.id,hull=m.hull
      m.update(1/90,pilot(m,!!path,detour,path))
      if(choosing&&!m.selecting){
        forks++
        assert.equal(m.site.index,path)
      }
      if(m.level!==old||m.escape){
        assert.equal(m.history.at(-1),oldSite)
        assert.ok(m.speed>0)
        assert.equal(m.hull,hull)
        assert.equal(m.previous,oldSite)
        lastLevel=m.level
      }
      if(m.state!=='run')assert.fail(m.state+' at level '+m.level+' distance '+m.d+' remaining '+m.remaining)
    }
    assert.equal(forks,5)
    assert.equal(lastLevel,10)
    assert.equal(m.trips,detour?10:0)
    assert.ok(m.escape)
    assert.equal(m.phase,0)
    assert.equal(new Set(m.history).size,10)
    assert.equal(m.items.length+m.contacts.length,0)
    assert.deepEqual(m.route.slice(-4).map(s=>s.name),['Right ureter','Bladder','Urethra','Outside the body'])
    const hull=m.hull
    m.damage(100,'test')
    advance(m,45,{...neutral,x:1})
    assert.equal(m.state,'won')
    assert.equal(m.hull,hull)
  })
}
test('a virus breaks in one shot, a bacterium takes three, and the score only counts kills',()=>{
  const m=new Mission()
  const fire={...neutral,fire:true}
  m.start()
  m.items=[] // Only measure laser points, independent of nearby repairs.
  const [v,b]=m.contacts
  advance(m,.01,fire)
  assert.equal(v.hp,0)
  assert.equal(m.viruses,1)
  assert.equal(m.score,100)
  assert.ok(m.shot)
  m.d=b.d-30;m.x=b.x;m.y=b.y;m.cooldown=0
  advance(m,.1,fire)
  assert.equal(b.hp,2)
  assert.equal(m.score,100)
  advance(m,.14,fire)
  assert.equal(b.hp,1)
  advance(m,.24,fire)
  assert.equal(b.hp,0)
  assert.equal(m.bacteria,1)
  assert.equal(m.score,300)
  m.autosave(m.d)
  m.retry()
  assert.equal(m.contacts[b.id].hp,0)
  assert.equal(m.bacteria,1)
  assert.equal(m.score,300)
})
test('unlocked shots miss, direct targeting works, and blood cells remain obstacles',()=>{
  for(const type of ['red','white']){
    const m=new Mission()
    m.start()
    const v=m.contacts[0]
    v.x=6
    m.items=[{type,d:3,x:0,y:0,phase:0,r:1.3}]
    advance(m,.1,{...neutral,fire:true})
    assert.equal(v.hp,1)
    assert.ok(m.shot)
    advance(m,.4,{...neutral,fire:true,pointed:v.id})
    assert.equal(v.hp,0)
    assert.ok(m.hull<100)
    assert.equal(m.hits,1)
  }
})
test('unshot microbes cause collision damage once, without awarding points',()=>{
  const m=new Mission()
  m.start()
  m.items=[]
  const c=m.contacts[0]
  c.d=3;c.x=c.y=0
  advance(m,.6)
  assert.equal(m.hull,86)
  assert.equal(m.viruses,0)
  assert.equal(m.score,0)
})
test('only a direct pass collects a repair, rapid fire or shield',()=>{
  for(const type of ['repair','rapid','shield'])for(const collect of [false,true]){
    const m=new Mission()
    m.start()
    m.contacts=[]
    m.items=[{type,d:2,x:2.15,y:0,r:1,used:false}]
    m.hull=61
    m.x=collect?2:0
    advance(m,.5)
    assert.equal(m.hull,collect&&type==='repair'?87:61)
    assert.equal(m.rapid>0,collect&&type==='rapid')
    assert.equal(m.shield,collect&&type==='shield')
    assert.equal(m.score,collect?200:0)
    assert.equal(m.items[0].used,true)
  }
})
test('no free healing on approach, boss kill, reload, rerouting or restart',()=>{
  const m=new Mission()
  m.start()
  m.hull=39;m.entered=true;m.d=m.end-20
  advance(m,.01)
  assert.equal(m.phase,1)
  assert.equal(m.hull,39)
  m.body.pieces.length=m.body.perHit
  m.update(1/90,{...neutral,fire:true,pointed:m.body.pieces[0].id})
  assert.equal(m.level,2)
  assert.equal(m.hull,39)
  const reloaded=new Mission()
  reloaded.retry(JSON.parse(JSON.stringify(m.save)))
  assert.equal(reloaded.hull,39)
  reloaded.d=reloaded.decision.at
  reloaded.flyThrough(reloaded.decision,1)
  assert.equal(reloaded.hull,39)
  reloaded.hull=1
  reloaded.restartLevel()
  assert.equal(reloaded.hull,39)
})
test('cell and microbe impacts have distinct penalties that climb with level',()=>{
  for(const level of [1,10])for(const [type,base] of Object.entries({red:12,white:18,virus:14,bacterium:18})){
    const m=new Mission(()=>{},level,level===1?'chest':'hip')
    m.start()
    const o={type,x:0,y:0,d:2,hp:1,r:1,id:0,phase:0}
    const cell=type==='red'||type==='white'
    m.items=cell?[o]:[]
    m.contacts=cell?[]:[o]
    advance(m,.5)
    assert.equal(m.hull,100-base-(level===10?4:0))
  }
})
