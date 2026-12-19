import * as T from 'three'

// Reuse the meshes across rapid-fire kills. The flash faces the camera,
// while the pieces spin and travel through the surrounding fluid in 3D.
const styles={
  virus:[0xd65aff,1,.66],
  bacterium:[0xabff43,1.12,.72],
  fragment:[0xff7932,.73,.49],
  return:[0xffd64a,.7,.44],
  tumour:[0xff538b,1.8,.91]
}
const vertexShader=`
  varying vec2 point;
  void main(){
    point=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader=`
  uniform vec3 tint;
  uniform float age,seed,intensity;
  varying vec2 point;
  void main(){
    float d=length(point);
    float a=atan(point.y,point.x+.00001);
    float edge=1.-pow(1.-age,3.);
    float clouds=.64+.17*sin(7.*a+seed+14.*d-6.*age)
      +.12*cos(11.*a-8.*d+3.*age)+.07*cos(21.*a+seed+23.*d);
    float wave=abs(d-(.11+.84*edge)*(.97+.04*clouds));
    float shock=1.-smoothstep(0.,.018+.029*age,wave);
    float halo=exp(-wave*13.)*.5;
    float core=exp(-d*d/(.028+.108*edge))*pow(1.-age,5.);
    float plume=(1.-smoothstep(.02,.2+edge*.63,d))*clouds;
    vec3 col=vec3(1.,.94,.81)*core*2.6+tint*plume*1.65;
    col+=(tint+.16)*(shock+halo);
    gl_FragColor=vec4(col,intensity*pow(1.-age,1.65)*(1.-smoothstep(.91,1.,d)));
  }`

export class Explosions{
  constructor(scene){
    const plane=new T.PlaneGeometry(7.8,7.8)
    const geometry=new T.IcosahedronGeometry(1,0)
    this.helper=new T.Object3D()
    this.next=0
    this.pool=Array.from({length:9},()=>{
      const group=new T.Group()
      group.visible=false
      const uniforms={age:{value:0},seed:{value:0},tint:{value:new T.Color()},intensity:{value:1}}
      const flash=new T.Mesh(plane,new T.ShaderMaterial({
        uniforms,vertexShader,fragmentShader,blending:T.AdditiveBlending,transparent:true,depthWrite:false
      }))
      flash.renderOrder=6
      const pieces=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({
        transparent:true,depthWrite:false,flatShading:true,roughness:.35
      }),32)
      pieces.frustumCulled=false
      pieces.renderOrder=4
      pieces.instanceMatrix.setUsage(T.DynamicDrawUsage)
      const rays=Array.from({length:32},()=>({
        axis:new T.Vector3().randomDirection(),length:1.7+Math.random()*3.1,
        width:.06+Math.random()*.19,twist:Math.random()*6.28
      }))
      group.add(flash,pieces)
      scene.add(group)
      return {group,pieces,flash,uniforms,rays}
    })
  }
  trigger(position,kind,path){
    const e=this.pool[this.next++%this.pool.length]
    const [tint,scale,life]=styles[kind]
    e.group.visible=true
    e.group.position.copy(position)
    e.group.scale.setScalar(scale*Math.min(1,(10-position.z)/17))
    e.pieces.material.color.setHex(tint)
    e.pieces.material.emissive.setHex(tint)
    e.uniforms.tint.value.setHex(tint)
    e.uniforms.seed.value=Math.random()*6.28
    e.pieces.count=kind==='fragment'||kind==='return'?16:32
    Object.assign(e,{path,life,kind,age:0})
  }
  clear(){
    for(const e of this.pool)e.group.visible=false
  }
  update(dt,path,cam,steady){
    const helper=this.helper
    for(const e of this.pool){
      if(!e.group.visible)continue
      e.age+=dt
      const t=e.age/e.life
      e.group.position.z+=(path-e.path)*.78
      e.path=path
      if(t>=1||e.group.position.z>6){e.group.visible=false;continue}
      e.flash.quaternion.copy(cam.quaternion)
      e.uniforms.age.value=t
      e.uniforms.intensity.value=steady?.38:.93
      e.pieces.material.emissiveIntensity=1.8*(1-t)**3+.18
      e.pieces.material.opacity=Math.min(1,(1-t)*2.2)
      const spread=(1-Math.exp(-4.4*t))*(steady?.68:1)
      for(let i=0;i<e.pieces.count;i++){
        const r=e.rays[i],s=r.width*(1-t*t)
        helper.position.copy(r.axis).multiplyScalar(r.length*spread)
        helper.rotation.set(r.twist+t*7,i+t*r.twist,i-t*9)
        helper.scale.set(s,e.kind==='bacterium'?s*2.4:s,e.kind==='virus'?s*1.7:s)
        helper.updateMatrix()
        e.pieces.setMatrixAt(i,helper.matrix)
      }
      e.pieces.instanceMatrix.needsUpdate=true
    }
  }
}
