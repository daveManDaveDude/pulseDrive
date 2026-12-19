import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

let halo
function glowMap(){
  if(halo)return halo
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.12,.8],[.35,.32],[.68,.075],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  halo=new T.CanvasTexture(canvas)
  return halo
}
export function glow(color,size,opacity=1){
  const m=new T.SpriteMaterial({color,map:glowMap(),blending:T.AdditiveBlending,transparent:true,opacity,depthWrite:false})
  const s=new T.Sprite(m)
  s.scale.setScalar(size)
  s.renderOrder=5
  return s
}

// Loft a shell along its local Z axis. Sections give z, width, height, centre y and x.
function shell(sections,power=.69,count=20){
  const p=[],indices=[]
  const round=x=>Math.sign(x)*Math.pow(Math.abs(x),power)
  for(let j=0;j<sections.length;j++){
    const [z,w,h,y=0,x=0]=sections[j]
    for(let i=0;i<count;i++){
      const a=(i+.5)*2*Math.PI/count
      p.push(x+w*round(Math.cos(a)),y+h*round(Math.sin(a)),z)
      const k=j*count+i,l=j*count+(i+1)%count
      if(j)indices.push(k-count,l-count,k,k,l-count,l)
    }
  }
  const off=(sections.length-1)*count
  for(let i=1;i<count-1;i++)indices.push(0,i+1,i,off,off+i,off+i+1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function jets(){
  const geometry=new T.CylinderGeometry(.07,.37,1,32,1,true)
  geometry.rotateX(Math.PI/2)
  geometry.translate(0,0,.5)
  const mat=new T.ShaderMaterial({
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;void main(){
      gl_FragColor=vec4(mix(vec3(.1,.52,1.),vec3(.56,1.,1.),pow(1.-st.y,3.)),.53*pow(1.-st.y,1.9));}`,
    transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false
  })
  return new T.Mesh(geometry,mat)
}

export function makeCraft(){
  const root=new T.Group(),exhaust=[],flares=[]
  function paint(color,metalness=.2,roughness=.36){return new T.MeshStandardMaterial({color,metalness,roughness})}
  const white=paint(0xe3e9e9,.24,.32), ice=paint(0x93aab8,.48), edge=paint(0x415265,.49),
    charcoal=paint(0x182031,.48),black=paint(0x070d18,.21),orange=paint(0xff5419,.22),
    canopy=paint(0x063b51,.53,.13)
  const cyan=new T.MeshBasicMaterial({color:0x32efff}),hot=new T.MeshBasicMaterial({color:0xe7ffff}),
    marker=new T.MeshBasicMaterial({color:0xff652a})
  function add(obj,x,y,z,group=root){obj.position.set(x,y,z);group.add(obj);return obj}
  function mesh(geo,mat,x=0,y=0,z=0,parent=root){return add(new T.Mesh(geo,mat),x,y,z,parent)}
  function box(w,h,l,mat,x,y,z,parent=root){return mesh(new RoundedBoxGeometry(w,h,l,2,Math.min(w,h,l)*.16),mat,x,y,z,parent)}
  function band(r,t,mat,x,y,z,parent=root){return mesh(new T.TorusGeometry(r,t,8,40),mat,x,y,z,parent)}
  function drum(ra,rb,l,mat,z,parent){
    const g=new T.CylinderGeometry(rb,ra,l,32)
    g.rotateX(Math.PI/2)
    return mesh(g,mat,0,0,z,parent)
  }
  // Pressure hull with an armoured keel and a glazed observation dome.
  mesh(shell([[-2.68,.1,.12],[-2.38,.5,.31],[-1.64,.77,.48],[-.3,.94,.58],[.95,.89,.59],[1.67,.61,.42],[1.86,.5,.34]]),charcoal)
  mesh(shell([[-2.65,.13,.15],[-2.32,.56,.22,.17],[-1.49,.82,.36,.23],[.45,.98,.43,.21],[1.32,.8,.38,.18],[1.66,.57,.23,.15]]),white)
  mesh(shell([[-2.17,.09,.12,.34],[-1.4,.58,.4,.42],[-.5,.70,.59,.48],[.27,.63,.54,.51],[.85,.40,.32,.49],[1.15,.15,.12,.49]],.91),black)
  mesh(shell([[-2.12,.07,.12,.35],[-1.4,.56,.4,.46],[-.5,.66,.60,.5],[.27,.58,.56,.52],[.74,.38,.31,.54]],.94),canopy)
  mesh(shell([[.08,.61,.56,.52],[.21,.62,.57,.51],[.65,.52,.47,.5],[1.21,.41,.28,.47],[1.6,.31,.16,.35]],.9),white)
  mesh(shell([[.10,.64,.57,.51],[.18,.64,.57,.51]],.88),edge)
  mesh(shell([[.21,.60,.575,.52],[.275,.60,.575,.52]],.90),orange)
  box(.22,.065,.70,charcoal,0,.91,.64).rotation.x=.38
  box(.07,.069,.52,cyan,0,.915,.62).rotation.x=.38
  box(.85,.46,.33,black,0,.02,1.81)
  for(let k=0;k<4;k++){
    box(.62-.051*k,.037,.06,k===0?hot:cyan,0,.173-.093*k,1.996)
  }
  add(glow(0x00baff,.98,.65),0,0,2.05)
  for(const s of [-1,1]){
    // Split swept planes and inset dark flaps.
    const fin=add(new T.Group(),s*.52,-.09,0)
    fin.rotation.z=s*.16
    const wing=(z1,z2,mat,y=0)=>mesh(shell([
      [z1,.07,.045,y,s*.07],[z1+.85,.54,.13,y,s*.48],
      [z2-.67,1.11,.16,y,s*1.06],[z2-.24,1.06,.11,y,s*1.16],
      [z2,.22,.07,y,s*1.94]
    ],.48,12),mat,0,0,0,fin)
    wing(-1.81,1.42,edge,-.11)
    wing(-1.87,1.27,white)
    box(1.65,.18,.64,charcoal,s*.57,0,.78,fin)
    for(let k=0;k<4;k++)box(.39,.045,.083,ice,s*.56,.125,.47+k*.123,fin)
    box(.48,.06,.085,cyan,s*.53,.01,1.15,fin)
    const vane=add(new T.Group(),s*2.49,.27,.2)
    vane.rotation.z=-s*.53
    mesh(shell([[-.65,.022,.06,0],[.22,.065,.22,.04],[1.12,.065,.55,.33],[1.46,.043,.28,.64]],.44,12),white,0,0,0,vane)
    mesh(shell([[.86,.071,.09,.53],[1.14,.072,.125,.78],[1.47,.05,.09,.87]],.45,12),orange,0,0,0,vane)
    box(.105,.11,.21,marker,0,.9,1.40,vane)
    add(glow(0xff4411,.63),0,.86,1.56,vane)
    // Port and starboard engine nacelles.
    const motor=add(new T.Group(),s*1.59,.085,.22)
    mesh(shell([[-2.06,.06,.07],[-1.67,.32,.28],[-.70,.48,.42],[.46,.53,.5],[1.1,.51,.49],[1.42,.47,.46]],.9),charcoal,0,0,0,motor)
    mesh(shell([[-2.1,.04,.05],[-1.74,.30,.23,.06],[-.84,.47,.39,.11],[.53,.57,.5,.10],[.79,.56,.47,.11]],.82),white,0,0,0,motor)
    mesh(shell([[.14,.557,.499,.10],[.35,.571,.506,.10]],.82),orange,0,0,0,motor)
    box(.21,.094,.95,edge,0,.51,-.36,motor).rotation.x=-.112
    box(.06,.10,.62,cyan,0,.53,-.27,motor).rotation.x=-.112
    drum(.50,.54,.18,edge,.87,motor)
    band(.51,.035,cyan,0,0,.95,motor)
    drum(.565,.505,.38,white,1.17,motor)
    band(.49,.046,black,0,0,1.37,motor)
    drum(.48,.45,.31,black,1.49,motor)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      const rad=box(.092,.082,.26,j%4===0?ice:edge,.457*Math.sin(a),.457*Math.cos(a),1.52,motor)
      rad.rotation.z=-a
    }
    band(.43,.038,ice,0,0,1.655,motor)
    band(.365,.034,cyan,0,0,1.677,motor)
    drum(.34,.34,.027,canopy,1.67,motor)
    band(.263,.022,hot,0,0,1.698,motor)
    drum(.235,.235,.015,hot,1.706,motor)
    flares.push(add(glow(0x08dcff,2.17,.94),0,0,1.8,motor))
    flares.push(add(glow(0x009aff,1.26,.78),0,0,1.99,motor))
    exhaust.push(add(jets(),0,0,1.74,motor))
    const strake=box(.115,.18,1.46,edge,s*.79,.35,.34)
    strake.rotation.y=s*.04
    box(.075,.067,.69,marker,s*.815,.442,.59)
    box(.17,.25,.41,ice,s*.52,-.125,1.68)
    box(.125,.095,.065,marker,s*.53,-.095,1.914)
  }
  return {root,animate(t,speed,boost){
    const power=speed/31
    exhaust.forEach((e,i)=>{e.scale.z=(.86+power*2.1+(boost?.84:0))*(.93+.13*Math.sin(49*t+i))})
    flares.forEach((e,i)=>{e.material.opacity=.8+power*.33+.07*Math.cos(i+t*46)})
  }}
}
