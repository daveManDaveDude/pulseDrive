import * as T from 'three'
import {cx,cy,pose,seeded,clamp,FLOW} from './mission.js'
import {DEPTH,MAX_FRAGMENTS,RETURN_WINDOW,ROLL_TIME,CRAFT_SCALE} from './combat.js'
import {makeContacts} from './pathogens.js'
import {makeWall,makeCells} from './tissue.js'
import {makeCraft,glow} from './craft.js'
import {Explosions} from './explosions.js'

const tau=Math.PI*2
function flat(color,opacity=1){
  return new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
}
function capsule(type){
  const group=new T.Group()
  const tint={repair:0x28ffee,rapid:0xffbd39,shield:0x699cff}[type]
  const alloy=new T.MeshStandardMaterial({color:0x14394d,metalness:.62,roughness:.27})
  const box=new T.Mesh(new T.DodecahedronGeometry(1.14),alloy)
  const frame=new T.LineSegments(new T.EdgesGeometry(box.geometry),new T.LineBasicMaterial({color:tint}))
  box.add(frame)
  group.add(box)
  const face=new T.Group()
  const paint=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
  if(type==='repair'){
    face.add(new T.Mesh(new T.BoxGeometry(1.15,.39,.12),paint),new T.Mesh(new T.BoxGeometry(.39,1.15,.13),paint))
  }else{
    const points=type==='rapid'?
      [[.1,.76],[-.48,-.08],[-.08,-.08],[-.28,-.75],[.53,.18],[.08,.18],[.35,.76]]:
      [[0,.64],[-.56,.42],[-.49,-.28],[0,-.72],[.49,-.28],[.56,.42]]
    face.add(new T.Mesh(new T.ShapeGeometry(new T.Shape(points.map(p=>new T.Vector2(...p)))),paint))
  }
  face.position.z=1.18
  const aura=glow(tint,5.4,.79)
  aura.position.z=1.21
  group.add(face,aura)
  return group
}

function makeTumour(tissue){
  const group=new T.Group()
  const mass=new T.Group()
  const geo=new T.IcosahedronGeometry(1,5)
  const material=new T.ShaderMaterial({
    uniforms:{tissue,heat:{value:0},hue:{value:0},charge:{value:0},hit:{value:new T.Vector3()}},
    vertexShader:`
      varying vec3 p,v,n;
      void main(){
        vec3 w=position;
        w*=1.+.092*sin(7.*w.x+3.*w.z)*cos(10.*w.y)+.06*sin(6.*w.z+7.*w.y);
        p=(instanceMatrix*vec4(w,1.)).xyz;
        vec4 world=modelMatrix*vec4(p,1.);
        n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        v=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform sampler2D tissue;
      uniform float heat,hue,charge;
      uniform vec3 hit;
      varying vec3 p,v,n;
      void main(){
        vec2 uv=p.xy+.47*p.z;
        vec4 f=texture2D(tissue,uv*.25);
        vec4 g=texture2D(tissue,uv*.071);
        vec3 N=normalize(n+vec3(f.rg+g.rg-1.,g.b-.5)*.60);
        vec3 V=normalize(v);
        vec3 light=normalize(vec3(-1.,1.6,.5));
        float a=.5+.5*dot(light,N);
        float edge=1.-abs(dot(V,N));
        float sheen=pow(max(0.,dot(normalize(V+light),N)),17.);
        float pigment=.51*g.b+.49*f.b;
        vec3 col=mix(vec3(.11,.01,.068),vec3(.66,.095,.26),a*.55+pigment*.80);
        col+=vec3(.47,.26,.34)*sheen*f.a;
        col+=vec3(.5,.07,.32)*edge*edge*(.36+g.b);
        col+=vec3(.08,.23,.32)*pow(max(0.,dot(normalize(vec3(1.,.37,-.5)),N)),3.);
        float vein=abs(sin(2.4*p.y+2.*g.x+sin(2.*p.x+f.z)+.7*p.z));
        float capillary=(1.-smoothstep(.02,.08,vein))*(.6+.4*g.z);
        col*=vec3(1.-.5*capillary,1.-.91*capillary,1.-.74*capillary);
        col*=.56+.58*smoothstep(-2.,4.,p.z);
        col+=vec3(.07,-.012,.15)*hue;
        col+=vec3(.83,.36,.08)*charge*(.38*edge+.91*capillary+.14*vein);
        float scorch=exp(-length(p-hit)*.62);
        col+=vec3(1.,.48,.26)*heat*scorch*2.3;
        col+=vec3(.78,.55,.39)*pow(max(0.,dot(N,normalize(V+light))),48.)*f.a;
        gl_FragColor=vec4(col,1.);
      }`
  })
  const lobules=new T.InstancedMesh(geo,material,330)
  lobules.frustumCulled=false
  const o=new T.Object3D()
  mass.add(lobules);group.add(mass)
  function erode(game){
    material.uniforms.heat.value=game.body.flash*8
    const hit=game.body.impact
    if(hit)material.uniforms.hit.value.set(hit.x,hit.y,DEPTH-hit.z)
    material.uniforms.hue.value=Math.sin(game.level*2.5)
    material.uniforms.charge.value=clamp(1-(game.body.next-game.battle)/.54,0,1)
    let i=0
    for(const p of game.body.pieces){
      o.position.set(p.x,p.y,DEPTH-p.z)
      o.rotation.set(p.id*2.7,p.id+.27*game.battle,p.id*1.3)
      o.scale.set(p.r,p.r*(.9+.18*Math.cos(p.id)),p.r*.91)
      o.updateMatrix()
      lobules.setMatrixAt(i++,o.matrix)
    }
    lobules.count=i
    lobules.instanceMatrix.needsUpdate=true
  }
  return {group,erode,lobules}
}

function makeFragment(scene,i){
  const root=new T.Group(),chunk=new T.Group()
  const mat=new T.MeshStandardMaterial({color:0x982c42,emissive:0xb52808,roughness:.34,flatShading:true})
  const skin=new T.IcosahedronGeometry(.83,1)
  const core=new T.Mesh(skin,mat)
  chunk.add(core)
  for(let j=0;j<8;j++){
    const a=j*2.4
    const p=new T.Mesh(skin,mat)
    p.position.set(.59*Math.cos(a),.59*Math.sin(a),.48*Math.sin(i+4*j))
    p.scale.setScalar(.3+.26*(.5+.5*Math.cos(a+i)))
    chunk.add(p)
  }
  const heavy=new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(1.17,0)),
    new T.LineBasicMaterial({color:0xffbd62,transparent:true,opacity:.82}))
  const flare=glow(0xff6b19,4,.71)
  flare.position.z=.32
  root.add(chunk,flare,heavy)
  for(let k=0;k<4;k++){
    const spark=glow(0xff9951,.78-.12*k,.88)
    spark.position.set(.45*Math.sin(k*2+i),.5*Math.cos(k+i),-.7-k*.53)
    root.add(spark)
  }
  scene.add(root)
  return root
}

// Small bright inclusions give the clear fluid depth as the ship passes the outlet.
function spray(scene){
  const random=seeded(407),count=180
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 N,V;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        N=normalize(mat3(instanceMatrix)*normal);
        V=cameraPosition-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N,V;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        float edge=pow(1.-max(0.,dot(n,v)),2.);
        vec3 reflection=reflect(-v,n);
        float shine=pow(max(0.,dot(reflection,normalize(vec3(-1.,1.,.68)))),10.);
        vec3 c=mix(vec3(.95,.60,.13),vec3(.83,.99,1.),.5+.5*reflection.y);
        gl_FragColor=vec4(c+shine+edge*.7,min(1.,.10+.95*edge+shine));
      }`
  })
  const droplets=new T.InstancedMesh(new T.SphereGeometry(1,12,9),mat,count)
  const helper=new T.Object3D()
  droplets.frustumCulled=false
  scene.add(droplets)
  const list=Array.from({length:count},()=>({
    a:random()*tau,r:2+6*random(),z:random()*54,size:.04+.38*Math.pow(random(),3)
  }))
  return (path,d,t)=>{
    droplets.visible=d>348
    if(!droplets.visible)return
    let i=0
    for(const o of list){
      const z=((o.z-d*.63-t*1.8)%54+54)%54-8,a=o.a+.08*Math.sin(o.z+.62*t)
      const r=o.size*clamp((d+z-356)/46,0,1)
      const centre=path+z
      helper.position.set(cx(centre)+o.r*Math.cos(a),cy(centre)+o.r*Math.sin(a),-z)
      helper.scale.set(r,r,r*1.45)
      helper.updateMatrix()
      droplets.setMatrixAt(i++,helper.matrix)
    }
    droplets.instanceMatrix.needsUpdate=true
  }
}

function particles(){
  const n=1150,rnd=seeded(7382),geo=new T.BufferGeometry()
  const attr=Float32Array.from({length:n*3},()=>rnd())
  geo.setAttribute('position',new T.BufferAttribute(attr,3))
  const uniforms={flight:{value:0},clock:{value:0},pixelSize:{value:1}}
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform float flight,clock,pixelSize;
      varying float a,light;
      void main(){
        float d=mod(position.z*64.-flight*.81+clock*.56,64.)-9.;
        float z=flight+d;
        float x=5.5*sin(z*.032)+2.*sin(z*.056+1.35)+7.*cos(z*.018+.2);
        float y=3.6*sin(z*.034+.9)+1.8*sin(z*.051-1.2);
        vec3 p=vec3(x+(position.x-.5)*17.+.4*sin(clock+position.z*83.),
                    y+(position.y-.5)*17.+.4*cos(clock+position.x*67.),-d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        light=fract(position.x*482.);
        float size=.35+2.1*pow(light,5.);
        gl_PointSize=clamp((pixelSize*size*54.)/(9.+d),1.2,36.);
        a=(.2+light*.65)*smoothstep(-9.,-3.,d)*(1.-smoothstep(25.,53.,d));
      }`,
    fragmentShader:`varying float a,light;void main(){
      float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(1.,.66+.26*light,.54+.21*light,a*(.63*exp(-4.*r*r)+.37*exp(-22.*r*r)));
    }`})
  const p=new T.Points(geo,mat);p.frustumCulled=false;p.renderOrder=3
  return p
}

export class World{
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    this.scene=new T.Scene()
    const scene=this.scene
    scene.background=new T.Color(0xff7942)
    this.camera=new T.PerspectiveCamera(59,1,.12,140)
    this.wall=makeWall()
    scene.add(this.wall.mesh)
    this.craft=makeCraft()
    this.cellFrustum=new T.Frustum()
    this.cellView=new T.Matrix4()
    this.cellBounds=new T.Sphere()
    this.marks=Array.from({length:6},()=>new T.Vector3())
    this.red=makeCells(this.wall.uniforms.tissue,false,this.marks,this.craft.root.position)
    this.white=makeCells(this.wall.uniforms.tissue,true,this.marks,this.craft.root.position)
    scene.add(this.red,this.white)
    this.spray=spray(scene)
    this.dust=particles();scene.add(this.dust)
    scene.add(this.craft.root)
    scene.add(new T.HemisphereLight(0xf6f9ff,0xb83331,.85))
    const sun=new T.DirectionalLight(0xfff6ee,1.82)
    sun.position.set(-4,7,3)
    scene.add(sun)
    const rim=new T.DirectionalLight(0x69dcff,2.05)
    rim.position.set(3,2,-5);scene.add(rim)
    const red=new T.DirectionalLight(0xff431b,1.86)
    red.position.set(-6,1,-7);scene.add(red)
    this.helper=new T.Object3D()
    this.kits=Object.fromEntries(['repair','rapid','shield'].map(type=>[type,capsule(type)]))
    scene.add(...Object.values(this.kits))
    this.outlet=glow(0xfff6b8,18,1)
    scene.add(this.outlet)
    this.drawContacts=makeContacts(scene)
    this.contacts=[]
    this.muzzles=[-1,1].map(()=>{
      const flash=glow(0x60fdff,1.83)
      scene.add(flash);return flash
    })
    this.boss=makeTumour(this.wall.uniforms.tissue);scene.add(this.boss.group)
    this.debris=Array.from({length:MAX_FRAGMENTS},(_,i)=>makeFragment(scene,i))
    this.returns=Array.from({length:8},()=>{
      const o=new T.Mesh(new T.IcosahedronGeometry(.56,1),flat(0xffefae))
      o.add(glow(0xffbb37,4.6),glow(0x66ffff,1.7))
      scene.add(o)
      return o
    })
    this.beams=[-.84,.84].map(()=>{
      const beam=new T.Mesh(new T.CylinderGeometry(.07,.04,1,8).rotateX(Math.PI/2),flat(0xe4ffff))
      const halo=new T.Mesh(new T.CylinderGeometry(.21,.17,1,8).rotateX(Math.PI/2),flat(0x19faff,.4))
      beam.add(halo);scene.add(beam);return beam
    })
    this.time=0;this.shake=0;this.quality=1
    this.effects=[]
    this.explosions=new Explosions(scene)
    this.resize()
  }
  resize(){
    this.width=innerWidth;this.height=innerHeight
    this.camera.aspect=this.width/this.height
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2350000/(innerWidth*innerHeight)))*this.quality)
    this.renderer.setSize(this.width,this.height,false)
    this.dust.material.uniforms.pixelSize.value=this.renderer.domElement.height/850
  }
  project(p){
    const v=p.clone().project(this.camera)
    return {x:(v.x+1)*.5*this.width,y:(1-v.y)*.5*this.height}
  }
  pickCombat(m,x,y){
    if(!this.combatPoint)return
    let best=Infinity,picked
    for(const fragment of [true,false]){
      for(const p of fragment?m.rocks:m.body.pieces){
        const pos=this.combatPoint(p,fragment)
        const q=this.project(pos),edge=this.project(pos.setX(pos.x+p.r))
        const gap=Math.hypot(q.x-x,q.y-y),r=Math.abs(q.x-edge.x)
        const cost=Math.max(0,gap-r)+.9*p.z+.17*gap
        if(gap<r+(fragment?18:10)&&cost<best){best=cost;picked=p}
      }
      if(picked)return picked
    }
  }
  burst(pos,color,count=16){
    for(let i=0;i<count;i++){
      const o=glow(color,Math.random()*.65+.2)
      o.position.copy(pos);this.scene.add(o)
      const v=new T.Vector3().randomDirection().multiplyScalar(Math.random()*8+3)
      this.effects.push({o,v,age:0})
    }
  }
  draw(m,dt,steady){
    const t=this.time+=dt,d=m.d,cam=this.camera,ship=this.craft.root
    const idle=m.state==='ready',pace=m.speed/31,portrait=cam.aspect<.9
    const END=m.end
    const path=d+m.offset
    const centerX=cx(path),centerY=cy(path)
    const slopeX=(cx(path+27)-cx(path-4))/31, slopeY=(cy(path+26)-cy(path-4))/30
    const hover=steady?0:Math.sin(t*1.85)*.067
    const x=m.x,y=m.y
    const kick=steady?0:this.shake
    this.shake=Math.max(0,this.shake-dt*1.63)
    const scan=m.launchTime>0?clamp((m.launchTime-1.2)/.9,0,1):m.escape?0:clamp((d-END+21)/21,0,1)
    const follow=.68-.43*scan
    // Keep the wingtips in view when strafing on a tall phone screen.
    const lateral=follow+scan*.18*clamp((.8-cam.aspect)/.35,0,1)
    cam.position.set(centerX-slopeX*10+x*lateral+kick*Math.sin(t*62),
      centerY-slopeY*10+(4.03-1.05*scan)+y*follow*.88+kick*Math.cos(t*83),10)
    // Keep the chase camera in the lumen even at the top of a bend.
    const dx=cam.position.x-cx(path-10),dy=cam.position.y-cy(path-10)
    const routeTurn=m.lastFork?.kind==='destination'
    const inTurn=m.lastFork&&!routeTurn&&d-m.lastFork.at<36
    const safety=Math.min(1,(inTurn?4.45:6.98-1.14*d/END)/Math.hypot(dx,dy))
    cam.position.x-=(1-safety)*dx
    cam.position.y-=(1-safety)*dy
    cam.rotation.order='YXZ'
    cam.rotation.set(Math.atan(slopeY)-(.216-.05*scan),-Math.atan(slopeX),steady?0:-m.vx*.0032,'YXZ')
    if(routeTurn&&!steady)cam.rotation.z-=m.lastFork.side*.09*Math.sin(Math.PI*clamp((d-m.lastFork.at)/33,0,1))
    cam.fov=(portrait?Math.min(90,59+(.9-cam.aspect)*64):59)+(steady?0:pace*6)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    ship.position.set(centerX+x*(1-.2*scan),centerY+y*(1-.52*scan)-scan*2.26+hover,0)
    if(m.state!=='won')this.departure=0
    else this.departure=Math.min(1,(this.departure||0)+dt/2.3)
    const leaving=m.escape?.44*clamp((d-588)/20,0,1)+.56*this.departure:0
    const tiny=m.escape?1-.25*clamp((d-46)/38,0,1):1
    ship.scale.setScalar((portrait?.63:.735)*CRAFT_SCALE*(1-.28*scan)*tiny*(1-.94*leaving))
    if(leaving>0){
      ship.position.lerp(new T.Vector3(centerX+19*slopeX,centerY+19*slopeY,-19),leaving)
    }
    ship.rotation.set(Math.atan(slopeY)+m.vy*.019+(idle?.026:0),-Math.atan(slopeX)-m.vx*.022,
      -m.vx*.05+(steady?0:Math.sin(t*.85)*.025),'YXZ')
    if(m.body.roll&&!steady){
      const f=1-m.body.roll/ROLL_TIME
      ship.rotation.z+=m.body.direction*tau*f*f*(3-2*f)
    }
    this.craft.animate(t,m.speed,m.boosting)
    const uniforms=this.wall.uniforms
    const passing=m.lastFork&&!routeTurn&&d-m.lastFork.at<42
    const fork=passing?m.lastFork:m.junction
    if(fork&&fork.kind!=='destination')uniforms.branch.value.set(m.offset+fork.at,passing?fork.side:0,fork.dir)
    else uniforms.branch.value.set(1e6,0,1)
    this.portals=[]
    if(m.sign&&m.sign.kind!=='destination'){
      const ahead=m.sign.at-d+14
      for(const side of [-1,1]){
        const offset=(side+.54*m.sign.dir)*9
        const marker=new T.Vector3(cx(path+ahead)+offset,cy(path+ahead)+.22*m.sign.dir*offset,-ahead)
        this.portals.push(this.project(marker))
      }
    }
    uniforms.flight.value=path;uniforms.clock.value=t
    uniforms.beat.value=idle?t*1.2:m.flow
    uniforms.stage.value=(m.offRoute?-.48:m.site.tone)+.32*clamp((d-END+130)/130,0,1)
    uniforms.urine.value=m.escape?d:-200
    this.scene.background.setHex(!m.escape||d<=56?0xff7942:d>509?0xd3fdff:0xffe99b)
    this.spray(path,m.escape?d:0,t)
    this.outlet.visible=m.escape&&d>370
    if(this.outlet.visible){
      const ahead=Math.min(38,Math.max(15,END-d))
      this.outlet.position.set(cx(path+ahead),cy(path+ahead),-ahead)
      this.outlet.material.opacity=.4+.18*leaving
      this.outlet.scale.setScalar(12+leaving*15)
    }
    this.dust.material.uniforms.flight.value=path
    this.dust.material.uniforms.clock.value=t
    const helper=this.helper
    this.cellFrustum.setFromProjectionMatrix(this.cellView.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    this.red.count=this.white.count=0
    this.pickup=null
    for(const kit of Object.values(this.kits))kit.visible=false
    for(const o of m.items){
      // The camera trails the ship. Passing the collision plane does not
      // remove a cell from the picture, even on the final approach.
      if(o.d<d-32)continue
      if(o.d>d+106)break
      const cell=o.type==='red'||o.type==='white'
      if(o.used&&!cell||!m.inView(o.d))continue
      const {x,y,z}=pose(o,d,idle?Math.sin(t*.4)*.32:m.time,m.flowTurn)
      const wx=cx(path+z)+x+m.laneShift(z),wy=cy(path+z)+y+m.laneRise(z)
      if(cell){
        if(z>80)continue
        const arr=o.type==='red'?this.red:this.white
        const a=o.phase
        helper.position.set(wx,wy,-z)
        this.cellBounds.set(helper.position,o.r*arr.geometry.boundingSphere.radius)
        if(!this.cellFrustum.intersectsSphere(this.cellBounds))continue
        helper.scale.setScalar(o.r)
        const clock=idle?Math.sin(t*.55)*.32:m.time*.68
        helper.rotation.set(.73+Math.sin(a*23)*.62+clock*.44,a+clock*.34,a*2+clock*.39)
        if(o.d===-1.3*1.36/FLOW)helper.rotation.set(.93+.08*Math.sin(t),-.48,.16)
        if(o.d===1.3*1.36/FLOW)helper.rotation.set(.72+.08*Math.sin(t),.45,-.22)
        helper.updateMatrix()
        arr.setMatrixAt(arr.count++,helper.matrix)
      } else {
        const kit=this.kits[o.type]
        if(z>57||kit.visible)continue
        kit.visible=true
        kit.position.set(wx,wy+.08*Math.sin(t*3),-z)
        kit.quaternion.copy(cam.quaternion)
        kit.children[0].rotation.set(t*.47,t*1.15,t*.31)
        kit.scale.setScalar(clamp((57-z)/9,0,1))
        if(!this.pickup&&z<40)this.pickup={type:o.type,dx:x-m.x,dy:y-m.y,z}
      }
    }
    this.red.instanceMatrix.needsUpdate=this.white.instanceMatrix.needsUpdate=true
    for(const mark of this.marks)mark.set(0,0,100)
    this.contacts=this.drawContacts(m,t).map(({object,position,z},i)=>{
      this.marks[i]?.copy(position)
      const p=this.project(position)
      const edge=this.project(position.clone().add(new T.Vector3(1.5,0,0)))
      return {...p,object,z,r:Math.max(14,Math.abs(p.x-edge.x))}
    })
    const boss=this.boss,dist=END-d
    boss.group.visible=!m.escape&&dist<52&&m.remaining>0
    boss.group.position.set(cx(END+m.offset)+slopeX*DEPTH,cy(END+m.offset)+slopeY*DEPTH,-dist-DEPTH)
    if(boss.group.visible)boss.erode(m)
    boss.group.scale.setScalar(clamp((52-dist)/21,0,1))
    this.combatPoint=(p,fragment=false)=>{
      const a=fragment?clamp(p.z/11,0,1):1
      return new T.Vector3(
        centerX+(boss.group.position.x-centerX)*a+p.x*(.8+.2*a),
        centerY+(boss.group.position.y-centerY)*a+p.y*(.48+.52*a)-2.26*(1-a),
        -p.z-dist*a)
    }
    this.aim=this.combatPoint({x,y,z:DEPTH})
    this.targets=[]
    this.debris.forEach((o,i)=>{
      const r=m.rocks[i]
      o.visible=!!r
      if(!r)return
      o.position.copy(this.combatPoint(r,true))
      o.scale.setScalar(r.r)
      const late=r.age>=r.duration*RETURN_WINDOW
      const color=late?0xffdf38:r.kind==='pod'?0xe75aff:r.kind==='mine'?0x70adff:0xff6c19
      const pos=this.project(o.position),edge=this.project(o.position.clone().add(new T.Vector3(r.r,0,0)))
      this.targets.push({...pos,r:Math.abs(pos.x-edge.x),object:r,late,color})
      const chunk=o.children[0]
      chunk.rotation.set(t*2+i,t*3,t*1.6+i)
      chunk.children[0].material.emissive.setHex(color)
      chunk.children[0].material.emissiveIntensity=r.flash?3.6:late?.94:r.hp>1?.34:.62
      o.children[1].material.opacity=r.flash?1:.63+.24*Math.sin(t*11+i)
      o.children[1].material.color.setHex(color)
      o.children[2].material.color.setHex(color)
      o.children[2].visible=r.hp>1
      o.children[2].rotation.copy(chunk.rotation)
    })
    this.returns.forEach((o,i)=>{
      const r=m.body.ricochets[i]
      o.visible=!!r
      if(!r)return
      o.position.copy(this.combatPoint(r,true))
      o.rotation.set(t*4,t*3,0)
    })
    let aim=null
    if(m.shot){
      const {at,x,y,z,combat,fragment}=m.shot
      aim=combat?this.combatPoint(m.shot,fragment):new T.Vector3(cx(at+m.offset+z)+x+m.laneShift(z),cy(at+m.offset+z)+y+m.laneRise(z),d-at-z)
    }
    this.beams.forEach((beam,i)=>{
      const flash=this.muzzles[i]
      beam.visible=flash.visible=!!aim
      if(!aim)return
      const power=m.shot?Math.min(m.shot.life*24,1):1
      const from=new T.Vector3(i?1.59:-1.59,.22,-1.77)
        .multiply(ship.scale).applyQuaternion(ship.quaternion).add(ship.position)
      flash.position.copy(from)
      flash.material.opacity=power
      beam.position.copy(from).lerp(aim,.5)
      beam.scale.set(power,power,aim.distanceTo(from))
      beam.lookAt(aim)
    })
    this.effects=this.effects.filter(e=>{
      e.age+=dt;e.o.position.addScaledVector(e.v,dt)
      e.o.material.opacity=1-e.age/.85
      if(e.age<.85)return true
      this.scene.remove(e.o);e.o.material.dispose()
      return false
    })
    this.explosions.update(dt,path,cam,steady)
    this.renderer.render(this.scene,this.camera)
  }
}
