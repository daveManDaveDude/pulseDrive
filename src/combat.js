// Simulation and renderer share one surface. The projected front layer is
// shootable everywhere. A shot removes the struck tissue and its neighbours.
import {attack,bosses,motion} from './bosses.js'
export const DEPTH=15
export const MAX_FRAGMENTS=18
export const RETURN_WINDOW=.68
export const ROLL_TIME=.42
export const CRAFT_SCALE=.88
export const HULL_RADIUS=.76*CRAFT_SCALE
export function tumour(level,rnd){
  const profile=bosses[level-1]
  const hits=34+3*(level-1)
  const perHit=Math.ceil(250/hits)
  const pieces=[]
  for(let i=0;i<hits*perHit;i++){
    const a=i*2.399963+level, v=rnd()*2-1
    const reach=(i<hits*perHit*.6?.87+.13*rnd():.8*Math.cbrt(rnd()))
    const r=reach*Math.sqrt(1-v*v)*(1+(level===1?.08:.165)*Math.cos(profile.shape*a+level))
    pieces.push({id:i,u:4.5*r*Math.cos(a),v:4.3*r*Math.sin(a),w:3.5*v*reach,
      size:.78+.52*rnd(),x:0,y:0,z:0,r:0})
  }
  return {pieces,perHit,profile,total:pieces.length,shots:0,flash:0,chain:0,fragments:0,ricochets:[],impact:null,
    next:level===1?3.35:level===2?2.95:1.42,shear:null,stage:1,changed:0,volley:0,roll:0,direction:1,boostHeld:false}
}

export function positionTissue(m){
  const {pieces}=m.body
  if(!pieces.length)return
  const t=m.battle,{x,y,spin:angle,stretch,pulse,split,orbit}=motion(m)
  const c=Math.cos(angle),s=Math.sin(angle),roll=.23*t
  const yaw=Math.cos(roll),tilt=Math.sin(roll)
  // Draw remaining tissue towards its own centre as layers break off.
  const centres=Array.from({length:3},()=>({u:0,v:0,w:0,n:0}))
  for(const p of pieces){
    for(const b of [centres[0],centres[p.u<0?1:2]]){b.u+=p.u;b.v+=p.v;b.w+=p.w;b.n++}
  }
  for(const b of centres){
    if(!b.n)continue
    b.u/=b.n;b.v/=b.n;b.w/=b.n
    b.scale=pulse*Math.pow(b.n/m.body.total,.37)*(b===centres[0]?1:.81)
  }
  const centre=centres[0],ox=split*3.4*Math.cos(orbit),oy=split*3.4*Math.sin(orbit)
  for(const p of pieces){
    const lobe=centres[p.u<0?1:2],sign=p.u<0?-1:1
    const u=centre.u+(lobe.u-centre.u)*split,v=centre.v+(lobe.v-centre.v)*split,w=centre.w+(lobe.w-centre.w)*split
    const scale=centre.scale+(lobe.scale-centre.scale)*split
    const dx=(p.u-u)*yaw+(p.w-w)*tilt,dy=p.v-v
    p.x=x+sign*ox+(dx*c-dy*s)*scale*stretch
    p.y=y+sign*oy+(dx*s+dy*c)*scale/stretch
    p.z=DEPTH+((p.w-w)*yaw-(p.u-u)*tilt)*scale
    p.r=p.size*(.46+.54*scale)
  }
}

// A pointer hit identifies a piece under the cursor. For keyboard and pad,
// fire along the ship's lane with a little forgiveness at the exposed edges.
export function acquire(m,pointed){
  let best=null,cost=Infinity
  for(const o of m.rocks){
    if(o.id===pointed)return o
    const distance=Math.hypot(o.x-m.x,o.y-m.y)
    // Keep a damaged fragment in the sights through the next pulse if
    // it is still close to the lane, even when it drifts across the ship.
    const follow=o.hp<o.maxHp&&o===m.aimed
    const rank=o.duration-o.age+distance*.13-(follow?.46:0)
    const reach=follow?1.16:m.fine?HULL_RADIUS+.18:.5
    if(distance<o.r+reach&&rank<cost){cost=rank;best=o}
  }
  if(best&&pointed==null)return best
  let piece=null
  cost=Infinity
  for(const p of m.body.pieces){
    if(pointed===p.id)return p
    const gap=Math.hypot(p.x-m.x,p.y-m.y)
    if(gap>p.r+.61)continue
    const d=p.z-p.r+Math.max(0,gap-p.r)*5+gap*.52
    if(d<cost){piece=p;cost=d}
  }
  return best||piece
}

function eject(m,p,{tx,ty,a,duration,kind='chip',hp=1,arc=2.45,spin=0,hold=0}){
  if(m.rocks.length>=MAX_FRAGMENTS)return
  const id=1000+(++m.body.fragments),z=p.id>=1000?p.z:Math.max(8,p.z-p.r)
  const edge=Math.max(1,Math.hypot(tx,ty)/6.25)
  m.rocks.push({id,hp,maxHp:hp,r:hp>1?1.03:.77,x:p.x,y:p.y,z,
    x0:p.x,y0:p.y,z0:z,tx:tx/edge,ty:ty/edge,age:0,flash:0,
    a,arc,spin,duration,kind,hold,warned:false})
}

export function roll(m,boost,dt){
  const b=m.body
  b.roll=Math.max(0,b.roll-dt)
  if(boost&&!b.boostHeld&&m.boost>=35&&!b.roll){
    b.roll=ROLL_TIME
    b.direction=m.vx<0?1:-1
    m.boost-=35
    m.event('roll')
  }
  b.boostHeld=boost
}

export function hitTissue(m,target){
  const b=m.body
  if(target.id>=1000){
    target.flash=.11
    if(--target.hp>0){m.event('crack',target);return}
    m.rocks.splice(m.rocks.indexOf(target),1)
    b.chain++;m.shattered++
    const counter=target.age/target.duration>=RETURN_WINDOW
    const points=(target.maxHp===1?60:140)+Math.min(4,b.chain-1)*25+(counter?100:0)
    m.score+=points
    m.event('shatter',{...target,points,chain:b.chain,counter})
    if(counter){
      const {x,y,z}=target
      const nearest=b.pieces.reduce((a,p)=>Math.hypot(p.x-x,p.y-y)<Math.hypot(a.x-x,a.y-y)?p:a)
      b.ricochets.push({x,y,z,x0:x,y0:y,z0:z,age:0,to:nearest})
    }
    return
  }
  excavate(m,target,1)
}
function excavate(m,target,power){
  const b=m.body
  // Pop a local clump, leaving a real gap in the instanced surface.
  const dist=p=>(p.x-target.x)**2+(p.y-target.y)**2+(p.z-target.z)**2
  b.pieces.sort((a,b)=>dist(a)-dist(b))
  b.pieces.splice(0,power*b.perHit)
  b.flash=.13;b.impact=target
  m.score+=25*power
  m.event('chip',target)
  if(!b.pieces.length){
    m.complete()
    return
  }
  if(power>1){
    positionTissue(m)
    return
  }
  b.shots++
  const period=m.level<=2?5:m.level<=7?4:3
  if(b.shots===2||b.shots%period===0){
    const a=b.shots*2.4
    const heavy=m.level>=3&&(b.shots%(period*2)===0||m.level>=8&&b.shots>2)
    eject(m,target,{a,tx:m.x+.48*Math.sin(a),ty:m.y+.48*Math.cos(a),
      hp:heavy?(m.level>7?3:2):1,duration:2.18-.092*(m.level-1)+.12*Math.cos(a)})
  }
  positionTissue(m)
}

export function moveFragments(m,dt){
  attack(m,eject)
  m.body.flash=Math.max(0,m.body.flash-dt)
  const rebounds=m.body.ricochets
  for(let i=rebounds.length-1;i>=0;i--){
    const r=rebounds[i]
    r.age+=dt
    const t=Math.min(1,r.age/.26)
    r.x=r.x0+(r.to.x-r.x0)*t
    r.y=r.y0+(r.to.y-r.y0)*t
    r.z=r.z0+(r.to.z-r.z0)*t
    if(t===1){
      rebounds.splice(i,1)
      // This still strikes the surface if the original patch was just shot.
      excavate(m,r.to,2)
      if(!m.phase)return
    }
  }
  for(let i=m.rocks.length-1;i>=0;i--){
    const o=m.rocks[i]
    o.flash=Math.max(0,o.flash-dt)
    if(o.hold>0&&o.age>=o.duration*.38){
      o.hold-=dt
      if(o.hold<=0){
        o.tx=m.x;o.ty=m.y
        o.x0=o.x;o.y0=o.y;o.z0=o.z
        o.age=0;o.arc=.36;o.duration=1.07;o.kind='chip'
        m.event('warning')
      }
      continue
    }
    o.age+=dt
    const t=Math.min(1,o.age/o.duration),arc=Math.sin(Math.PI*t)
    o.x=o.x0+(o.tx-o.x0)*t+Math.cos(o.a+o.spin*t)*o.arc*arc
    o.y=o.y0+(o.ty-o.y0)*t+Math.sin(o.a+o.spin*t)*o.arc*arc
    const edge=Math.max(1,Math.hypot(o.x,o.y)/6.35)
    o.x/=edge;o.y/=edge
    o.z=o.z0*(1-t)
    if(o.kind==='pod'&&t>=.49){
      m.rocks.splice(i,1)
      for(let j=-1;j<=1;j++){
        const a=o.a+j*2.1
        eject(m,o,{tx:o.tx+j*2.54*Math.cos(o.a),ty:o.ty+j*2.54*Math.sin(o.a),a,arc:.94,duration:1.18+.14*j})
      }
      m.event('split',o)
      continue
    }
    const distance=Math.hypot(o.tx-m.x,o.ty-m.y)
    if(m.body.roll>0&&t>=.81&&distance<o.r+1.34){
      o.hp=1
      hitTissue(m,o)
      continue
    }
    if(t>.51&&!o.warned&&distance<o.r+1){
      o.warned=true;m.event('warning')
    }
    if(t<1)continue
    m.rocks.splice(i,1)
    if(distance<o.r+HULL_RADIUS){
      m.body.chain=0
      m.damage(16+Math.floor(m.level*.95)+(o.maxHp-1)*2,'Debris impact')
      if(m.state!=='run')return
    }else if(distance<o.r+1.75){
      m.score+=80
      m.event('skim')
    }
  }
}
