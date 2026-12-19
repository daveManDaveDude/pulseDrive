import * as T from 'three'
import {contactPose, LASER_RANGE, microbes, cx, cy} from './mission.js'
import {glow} from './craft.js'

function scatter(group,count,geo,mat,place){
  const mesh=new T.InstancedMesh(geo,mat,count)
  const obj=new T.Object3D()
  for(let i=0;i<count;i++){
    place(obj,i)
    obj.updateMatrix()
    mesh.setMatrixAt(i,obj.matrix)
  }
  group.add(mesh)
}
function virus(root,surface){
  const core=new T.IcosahedronGeometry(.85,5)
  const p=core.attributes.position
  for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i)
    v.multiplyScalar(1+.055*Math.sin(v.x*18)*Math.cos(v.y*14+v.z*10))
    p.setXYZ(i,v.x,v.y,v.z)
  }
  root.add(new T.Mesh(core,surface))
  const stem=new T.MeshStandardMaterial({color:0xa453ff,emissive:0x380561})
  const head=new T.MeshStandardMaterial({color:0xffaded,emissive:0x982cd6})
  const axis=new T.Vector3(0,1,0),n=42
  function spike(obj,i,r){
    const a=i*2.39996,y=(i+.5)/n*2-1,k=Math.sqrt(1-y*y)
    obj.position.set(k*Math.cos(a),y,k*Math.sin(a))
    obj.quaternion.setFromUnitVectors(axis,obj.position)
    obj.position.multiplyScalar(r)
  }
  scatter(root,n,new T.CylinderGeometry(.066,.11,.44,7),stem,(o,i)=>spike(o,i,1.01))
  scatter(root,n,new T.SphereGeometry(.141,8,6).scale(1,.78,1),head,(o,i)=>spike(o,i,1.24))
}
function bacterium(root,surface){
  const body=new T.Mesh(new T.CapsuleGeometry(.71,1.7,10,26),surface)
  root.add(body)
  const flecks=new T.MeshStandardMaterial({color:0xd2ff68,emissive:0x548c13})
  scatter(root,66,new T.SphereGeometry(.072,7,5),flecks,(o,i)=>{
    const a=i*2.4,y=Math.sin(i*1.07)*1.4
    const radius=Math.sqrt(.71**2-Math.max(0,Math.abs(y)-.85)**2)
    o.position.set(radius*Math.sin(a),y,radius*Math.cos(a))
    o.scale.set(.85,1.8,.85)
  })
  const tail=new T.Group()
  for(let i=0;i<3;i++){
    const pts=[]
    for(let j=0;j<28;j++){
      const a=i*2.09+j*.35
      pts.push(new T.Vector3(.23*Math.sin(a),-1.34-j*.058,.27*Math.cos(a)))
    }
    tail.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,.031,5,false),flecks))
  }
  root.add(tail)
  return tail
}

// Reserve enough models for two consecutive virus formations.
export function makeContacts(scene){
  const pools={}
  for(const type of Object.keys(microbes)){
    const rod=type==='bacterium'
    pools[type]=Array.from({length:rod?4:8},()=>{
      const root=new T.Group()
      const skin=new T.MeshStandardMaterial({color:rod?0x78e522:0x9336ed,roughness:.35,
        emissive:rod?0x519728:0x6a20de})
      const tail=rod?bacterium(root,skin):virus(root,skin)
      const aura=glow(microbes[type].color,4.55,.38)
      root.add(aura)
      scene.add(root)
      return {root,skin,tail,aura}
    })
  }
  return (m,t)=>{
    const shown=[]
    const index={virus:0,bacterium:0}
    for(const pool of Object.values(pools))for(const obj of pool)obj.root.visible=false
    if(m.phase)return shown
    for(const c of m.contacts){
      if(!c.hp||c.d<=m.d||!m.inView(c.d))continue
      const {x,y,z}=contactPose(c,m.d,m.time,m.flowTurn)
      if(z>58)break
      const obj=pools[c.type][index[c.type]++]
      if(!obj)continue
      const {root,skin,tail,aura}=obj
      root.visible=true
      root.position.set(cx(m.d+m.offset+z)+x+m.laneShift(z),cy(m.d+m.offset+z)+y+m.laneRise(z),-z)
      root.scale.setScalar(Math.min(1,(58-z)/13))
      const a=c.phase+t*.79
      if(tail){
        root.rotation.set(Math.sin(a)*.38,Math.cos(a)*.41,.92+Math.sin(a*.8)*.48)
        tail.rotation.y=t*5
      }else root.rotation.set(a,a*.42,a*.67)
      skin.emissiveIntensity=c.flash>m.time?3.4:.53
      aura.material.opacity=c===m.quarry?.57:.27
      if(z<=LASER_RANGE)shown.push({object:c,position:root.position,z})
    }
    return shown
  }
}
