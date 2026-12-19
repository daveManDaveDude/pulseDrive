// A fight has two independent rhythms. Laser hits dislodge tissue, while
// these patterns run on a clock even if the pilot stops firing.
export const bosses=[
  {name:'Double beat',hint:'Dodge twice or shoot the pair',tempo:2.65,shape:3},
  {name:'Shear',hint:'Move sideways out of the amber lane',tempo:2.85,shape:2},
  {name:'Whirlpool',hint:'Countersteer the rotating current',tempo:1.95,shape:5},
  {name:'Fission',hint:'The lobes separate and crossfire',tempo:1.82,shape:2},
  {name:'Ambush',hint:'Reverse when the volley leads you',tempo:1.65,shape:3},
  {name:'Seed burst',hint:'Break the violet pods before they split',tempo:1.95,shape:6},
  {name:'Undertow',hint:'Boost out of the inward pull',tempo:2.15,shape:4},
  {name:'Minefield',hint:'Shoot floating mines before they dive',tempo:1.72,shape:7},
  {name:'Scissors',hint:'Cross the rotating volleys diagonally',tempo:1.56,shape:2},
  {name:'Cascade',hint:'Thread the spiral barrage',tempo:1.52,shape:5}
]
export const finale=['Thread the spiral barrage','Destroy splitting pods first','Fight the pull and dodge crossfire']
export function stage(m){
  return m.level===10?(m.remaining<=.33?3:m.remaining<=.67?2:1):m.remaining<=.5?2:1
}
export function current(m){
  const t=m.battle
  if(m.level===3){
    const v=m.remaining>.5?2.8:-3.9
    return [v*Math.cos(2*t),v*Math.sin(2*t)]
  }
  if(m.level===7||m.level===10&&stage(m)===3){
    const v=-Math.max(0,Math.sin(3*t))*(m.level===7?7:8.5)/Math.max(1.7,Math.hypot(m.x,m.y))
    return [v*m.x,v*m.y]
  }
  return [0,0]
}

// Tissue coordinates stay in the plane in which the ship steers. The split
// is continuous and the two lobes remain independently destructible.
export function motion(m){
  const t=m.battle,k=m.level,loss=1-m.remaining
  const wave=Math.sin, side=k%2?1:-1
  const pull=loss**1.6*(3.25+.07*k)
  const sway=(.35+.105*k)*(1-.32*m.remaining)
  let x=side*pull+sway*wave(t*.93),y=.36*pull*wave(k*2.1)+sway*.8*wave(t*1.13)
  let spin=side*(.16+.012*k)*t+.19*wave(t*1.25),split=0,orbit=0
  let pulse=1+.025*wave(t*7),stretch=1
  const travel=.6+.4*loss
  if(k===1)pulse+=.065*Math.sin(t*4)**8
  if(k===2){
    // As the mass shrinks, shorten its sweep and let the last pieces
    // settle to one side. A small correction can keep them in the sights.
    const f=Math.max(0,Math.min(1,(loss-.36)/.42))
    const settle=f*f*(3-2*f)
    x=3.55*travel*wave(t*1.22)*(1-.8*settle)-3.1*settle
    y=.87*wave(2.44*t)
    stretch=.86
  }
  if(k===3){x=2.75*travel*wave(t*1.5);y=2.75*travel*Math.cos(t*1.5);spin=t*1.55}
  if(k===4||k===9||k===10&&loss>.24){
    split=Math.min(1,Math.max(0,k===4?(loss-.14)*5:k===9?t*1.45:(loss-.24)*6))
    orbit=k===4?.38*wave(t*1.35):t*(k===9?.91:-1.1)
    x=.52*wave(t*1.3);y=.82*wave(t*1.72)
  }
  if(k===5){x=3.9*travel*Math.tanh(2*wave(1.6*t));y=-2.1*wave(t*2.42);stretch=1.2}
  if(k===6){y=3.15*travel*wave(t*1.45);x=2*wave(t*2.9);pulse+=.1*wave(t*5)}
  if(k===7){x=2.2*wave(t*1.4);y=1.8*wave(t*2.4);stretch=1+.23*wave(t*3)}
  if(k===8){x=3.45*travel*wave(t*1.22);y=2.85*travel*wave(t*2.44);spin=-.87*t}
  return {x,y,spin,stretch,pulse,split,orbit}
}

// Each projectile has a fixed impact point once launched. The sole exception
// is a mine, which hangs in place before visibly committing to its dive.
export function attack(m,emit){
  const b=m.body,phase=stage(m),k=m.level
  if(phase!==b.stage){
    b.stage=phase
    if(k!==2)b.next=Math.min(b.next,m.battle+.64)
    b.changed=m.battle
    m.event('intensify')
  }
  // Shear commits to the pilot's lane during its wind-up. Steering away
  // now is safe, even if the tumour changes phase before firing.
  if(k===2&&!b.shear&&b.next-m.battle<=.85){
    const edge=Math.max(1,Math.hypot(m.x,m.y)/6.15)
    b.shear={x:m.x/edge,y:m.y/edge,rows:phase}
    m.event('warning')
  }
  if(m.battle<b.next)return
  const n=b.volley++,side=n%2?1:-1
  b.next=m.battle+b.profile.tempo*(phase===1?1:phase===2?.83:.72)
  const x=m.x,y=m.y
  const speed=2.16-k*.069-(phase-1)*.12
  // Launch from the visible surface nearest each pattern's origin.
  const fire=(tx,ty,a=0,extra={})=>{
    const X=3*Math.cos(a),Y=3*Math.sin(a)
    let best=Infinity,source
    for(const p of b.pieces){
      const cost=(p.x-X)**2+(p.y-Y)**2+p.z*1.45
      if(cost<best){source=p;best=cost}
    }
    emit(m,source,{tx,ty,a,duration:speed,...extra})
  }
  const row=(angle,count)=>{
    for(let i=-count;i<=count;i++){
      const offset=2.55*(i+.5*side)
      fire(x+offset*Math.cos(angle),y+offset*Math.sin(angle),
        angle+Math.PI*(offset<0),{arc:1.4,duration:speed+Math.abs(i)*.08,hp:Math.abs(offset)<1.5?2:1})
    }
  }
  const spiral=count=>{
    for(let i=0;i<count;i++){
      const a=n*1.72+i*Math.PI*2/count
      const radius=k===3&&i<2?1.36:2.42
      fire(x+radius*Math.cos(a),y+radius*Math.sin(a),a,{spin:side*4.5,arc:3.2})
    }
    fire(x,y,n,{arc:1.5,hp:k===10?2:1})
  }
  const pod=(a,offset)=>fire(x+offset,y,a,{kind:'pod',hp:2,arc:2.85,duration:2.23})
  const cross=()=>{
    const angle=k===4?0:m.battle*(k===9?.91:-1.1)
    for(const s of [-1,1]){
      const a=angle+(s<0?Math.PI:0)
      fire(x-1.15*Math.cos(a),y-1.15*Math.sin(a),a,{arc:1.45,hp:phase>1?2:1})
    }
    if(phase>1||k===10)fire(x,y,angle+Math.PI/2,{duration:speed+.47})
  }
  switch(k){
    case 1:
      fire(x,y,.1)
      fire(x+.8*side,y,Math.PI,{duration:speed+.52,hp:phase})
      break
    case 2:{
      const {x:lane,y:centre,rows}=b.shear
      // Fan out from different points on the surface. The inner pair
      // straddles the locked lane. Stagger them so a pilot can shoot both.
      for(let i=-1;i<=rows;i++){
        const offset=side*(i-.5)
        const ty=centre+offset*2.55
        if(Math.hypot(lane,ty)>6.25)continue
        const angle=Math.sign(offset)*(Math.abs(offset)===.5?.85:2.2)
        fire(lane,ty,angle,{arc:1.1,duration:(rows===1?2.27:2.07)+[.48,0,.32,.48][i+1],
          hp:i===1?rows:1})
      }
      b.shear=null
      b.next=m.battle+(phase===1?b.profile.tempo:2.58)
      break
    }
    case 3:spiral(phase+1);break
    case 4:cross();break
    case 5:{
      const len=Math.max(1,Math.hypot(m.vx,m.vy)/4.4)
      fire(x,y,n)
      fire(x+m.vx/len,y+m.vy/len,n+Math.PI,{hp:2,duration:speed-.27})
      if(phase>1)fire(x+m.vx/len*.5,y+m.vy/len*.5,n+1,{duration:speed+.46})
      break
    }
    case 6:
      pod(n,1.15*side)
      if(phase>1)pod(n+Math.PI,-1.15*side)
      break
    case 7:
      for(let i=0;i<5;i++){
        const a=n*1.25+i*Math.PI/3
        fire(3.15*Math.cos(a),3.15*Math.sin(a),a,{arc:2.65})
      }
      fire(0,0,n,{hp:phase+1})
      break
    case 8:
      for(let i=0;i<phase+1;i++)fire(x,y,n+i*2.1,{kind:'mine',hp:2,hold:.78+i*.45,duration:1.64,arc:3.25})
      break
    case 9:row(n*Math.PI/4,2);if(phase>1)fire(x,y,n,{duration:speed+.56});break
    case 10:
      if(phase===1)spiral(3)
      else if(phase===2){pod(n,-1.6);pod(n+Math.PI,1.6);fire(x,y,n+1)}
      else {cross();fire(x,y,n+2,{duration:1.08,arc:3,spin:4})}
  }
}
