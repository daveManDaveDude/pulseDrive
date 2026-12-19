// Test-only pilot, shared by the fixed-step and accelerated browser tests.
// It uses steering, speed control and fire. No damage or scoring overrides.
import {contactPose,pose} from '../src/mission.js'
export function pilot(m,boost=false,detour=0,path=0){
  // Allow for the shorter stopping distance when the controls are released.
  const axis=(target,x,v)=>Math.max(-1,Math.min(1,(target-x-v/(m.phase?26:21))*2))
  let x=0,y=0,brake=false
  if(m.phase){
    const tissue=m.body.pieces
    // Track an actual lobe when the centre opens up.
    const nearby=tissue.filter(p=>Math.hypot(p.x-m.x,p.y-m.y)<3.6)
    const group=nearby.length?nearby:tissue
    for(const p of group){x+=p.x/group.length;y+=p.y/group.length}
    const aim=tissue.reduce((a,b)=>Math.hypot(x-b.x,y-b.y)<Math.hypot(x-a.x,y-a.y)?b:a)
    x=aim.x;y=aim.y
    const danger=m.danger
    boost=!!danger&&danger.duration-danger.age<.41&&m.boost>=36
    if(danger&&!boost&&!m.body.roll){
      const sign=m.danger.ty>0?-1:1
      y=m.danger.ty+sign*3.3
    }
  }else if(m.sign&&m.sign.at-m.d<38){
    const f=m.sign
    const direction=f.kind==='destination'?path?1:-1:detour>=(f.kind==='bonus'?1:2)?f.dir:-f.dir
    x=direction*3.6
  }else{
    const target=m.items.find(o=>!o.used&&['repair','rapid','shield'].includes(o.type)&&o.d>m.d&&o.d<m.d+24)
    if(target){x=target.x;y=target.y}
    if(m.offRoute){
      const enemy=m.contacts.find(o=>o.bonus&&o.hp&&o.d>m.d&&o.d-m.d<33)
      if(enemy&&(!target||target.d>m.d+8))({x,y}=contactPose(enemy,m.d,m.time))
    }else{
      const cells=m.items.filter(o=>!o.used&&o.d-m.d<Math.max(14,m.speed*.68)&&o.d>m.d&&['red','white'].includes(o.type))
      for(const o of cells.reverse()){
        const eta=(o.d-m.d)/Math.max(10,m.speed)
        const p=pose(o,m.d,m.time+eta),gap=Math.hypot(x-p.x,y-p.y)
        // Brake if boost would leave too little time to clear a cell.
        if(eta<.4&&Math.hypot(m.x-p.x,m.y-p.y)<o.r+.95)brake=true
        if(gap<o.r+.95){
          const a=Math.atan2(y-p.y,x-p.x)
          x=p.x+(o.r+1.37)*Math.cos(a)
          y=p.y+(o.r+1.37)*Math.sin(a)
        }
      }
    }
  }
  return {x:axis(x,m.x,m.vx),y:axis(y,m.y,m.vy),boost,fire:true,brake}
}
