import * as T from 'three'
import {seeded} from './mission.js'

// Tileable, multi-scale height and pigment map. It is baked once so the tunnel
// only needs a few texture samples, even on integrated graphics.
function tissueMap(){
  const size=512, n=size*size, rnd=seeded(521)
  const src=Float32Array.from({length:n},()=>rnd())
  const smooth=a=>a*a*(3-2*a)
  function noise(u,v,s,t=s){
    const x=u*s,y=v*t,a=Math.floor(x),b=Math.floor(y),fx=smooth(x-a),fy=smooth(y-b)
    const i=a&(s-1), j=(a+1)&(s-1), k=(b&(t-1))*size,l=((b+1)&(t-1))*size
    return (src[k+i]*(1-fx)+src[k+j]*fx)*(1-fy)+(src[l+i]*(1-fx)+src[l+j]*fx)*fy
  }
  const data=new Uint8ClampedArray(n*4),height=new Float32Array(n)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x, u=x/size,v=y/size
    const a=noise(u,v,8), b=noise(u,v,16), c=noise(u,v,32)
    const p=u+.048*a+.023*b+.008*c, q=v+.076*noise(v,u,4)+.02*a
    const f=noise(p,q,32,16),g=noise(p,q,64,32),h=noise(p,q,128,64),j=noise(p,q,256,128)
    const grain=(src[i]-.5)*.048
    const fibres=noise(p,q,128,16)*.5+noise(p,q,256,32)*.25+noise(p,q,64,8)*.25
    const vein=Math.exp(-Math.abs((f*.68+g*.23+h*.09)-.51)*54)
    const pigment=noise(p,q,8)*.38+f*.32+g*.18+h*.12
    height[i]=f*.43+g*.29+h*.14+j*.054+fibres*.16+grain-vein*.013
    data[4*i+2]=pigment*265-7-vein*15+grain*480
    data[4*i+3]=fibres*215+grain*1000+vein*60
  }
  for(let i=0;i<n;i++){
    const x=i%size,y=i-x
    data[i*4]=128+(height[y+((x+1)&511)]-height[y+((x-1)&511)])*261
    data[i*4+1]=128+(height[(i+size)%n]-height[(i+n-size)%n])*325
  }
  const tex=new T.DataTexture(new Uint8Array(data.buffer),size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

const atmosphere=`
  vec3 mist(vec3 color, float d){
    float amount=smoothstep(10.,84.,d);
    vec3 scarlet=mix(vec3(.78,.045,.046),vec3(1.0,.24,.12),smoothstep(26.,75.,d));
    scarlet+=vec3(.11,.21,.13)*smoothstep(52.,86.,d);
    return mix(color,scarlet,pow(amount,.84));
  }
`
const wallVertex=`
uniform float flight,clock,beat,urine;
uniform vec3 branch;
attribute float wing;
varying float joinBlend;
varying vec3 world;
varying vec2 st;
varying float depth,shade;
varying vec3 smoothN;
vec3 sampleWall(float a,float d){
  float z=d+flight;
  float x=5.5*sin(z*.032)+2.*sin(z*.056+1.35)+7.*cos(z*.018+.2);
  float y=3.6*sin(z*.034+.9)+1.8*sin(z*.051-1.2);
  float r=8.9+.37*sin(z*.12)+.3*sin(z*.28+.9)-1.05*clamp((z-800.)/900.,0.,1.);
  // Each half of the wall spans the exposed arc of one of two overlapping
  // circles. The arcs close into two separate lumens past their tangent.
  float alongFork=z-branch.x;
  float split=smoothstep(-13.,32.,alongFork);
  float centre=split*13.5;
  if(abs(alongFork-9.278)<.002)centre=6.65;
  float narrow=min(1.,split*2.5)*(1.-smoothstep(24.,53.,alongFork));
  // Unequal radii share a chord. Ease the difference in after the two
  // centre lines move apart, so the mouth grows smoothly out of one wall.
  float meanR=mix(r,6.65,narrow);
  float taper=.93*smoothstep(.06,.44,split)*narrow*branch.z;
  r=meanR-wing*taper;
  float chord=meanR*taper/max(.001,centre);
  float opening=acos(clamp((wing*chord-centre)/r,-1.,1.));
  a=(wing<0.?3.14159265:0.)+wing*a*opening;
  float ridge=sin(a*4.+.25*z+sin(a*3.+z*.17))* .21
             +sin(a*8.-z*.31+sin(z*.28+a*3.))*.15
             +sin(a*13.+z*.49+1.4*sin(a*4.-z*.22))*.086
             +sin(a*23.+.63*z+1.8*sin(a*5.+z*.22))*.041;
  float fold=sin(z*.82+sin(a*3.-z*.33)*.68+sin(z*.57+a*5.)*.45+1.12*sin(a*2.+z*.12));
  float pulse=pow(.5+.5*cos(beat*6.2831853-d*.13),6.);
  float seal=1.-smoothstep(.35,1.,abs(uv.x*2.-1.));
  float ripple=mix(1.,seal,smoothstep(.0,.06,split)*(1.-smoothstep(.56,.74,split)));
  r+=(ridge+fold*.16+sin(a*2.+z*.15+sin(z*.19))*.32+.17*pulse)*ripple;
  if(urine>=0.){
    float along=urine+d;
    float chamber=smoothstep(380.,405.,along)*(1.-smoothstep(470.,513.,along));
    r+=chamber*(15.+1.15*sin(a*5.+z*.18)+.6*sin(z*.47+sin(a*6.)));
    // The walls give way to the rippling surface of the stream at the exit.
    float jet=smoothstep(589.,614.,along);
    r+=jet*(2.+1.1*sin(6.*a+clock*2.+z*.25)+.7*sin(a*3.-z*.42));
  }
  shade=ridge+.17*fold;
  // The main vessel stays close to its course. An eccentric opening in
  // one wall curves away into a side vessel. No division at route labels.
  float bias=.54*branch.z;
  float commit=(branch.y+bias)*smoothstep(0.,12.,flight-branch.x);
  float lateral=wing*centre+r*cos(a);
  joinBlend=(1.-smoothstep(.0,2.9,abs(lateral-chord)))*smoothstep(-9.,7.,alongFork);
  st=vec2(a/6.2831853,z*.016+sin(a*3.+z*.25)*.004);
  float offset=lateral+(bias-commit)*centre;
  return vec3(x+offset,y+r*sin(a)+.22*branch.z*offset*narrow,-d);
}
void main(){
  float a=uv.x*2.-1.;
  float d=uv.y*124.-16.;
  // Include the exact tangent in each strip so there is no triangular
  // hole where the two open arcs meet the two closed circles.
  float pinch=branch.x-flight+9.278;
  if(abs(d-pinch)<62.1/354.)d=pinch;
  float z=d+flight;
  vec3 around=sampleWall(a+.016,d)-sampleWall(a-.016,d);
  vec3 down=sampleWall(a,d+.154)-sampleWall(a,d-.154);
  smoothN=normalize(cross(around,down));
  world=sampleWall(a,d);
  depth=d;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const wallFragment=`
uniform sampler2D tissue;
varying vec3 smoothN;
uniform float flight,clock,beat,stage,urine;
varying float joinBlend;
varying vec3 world;
varying vec2 st;
varying float depth,shade;
`+atmosphere+`
void main(){
  vec3 v=normalize(cameraPosition-world);
  vec3 n=normalize(smoothN);
  if(dot(n,v)<0.) n=-n;
  n=normalize(mix(n,normalize(vec3(.04,.02,1.)),joinBlend*.91));
  vec3 t=normalize(cross(n,vec3(0.,0.,1.)));
  vec3 b=cross(t,n);
  vec4 m=texture2D(tissue,st*2.);
  vec4 f=texture2D(tissue,st*vec2(6.,5.)+m.xy*.009);
  vec4 broad=texture2D(tissue,st);
  // Both vessel mouths share pigment and reflected light at their join.
  vec2 plane=world.xy*.067+vec2(.0,(depth+flight)*.028);
  if(joinBlend>0.){
    m=mix(m,texture2D(tissue,plane),joinBlend);
    f=mix(f,texture2D(tissue,plane*2.9),joinBlend);
    broad=mix(broad,texture2D(tissue,plane*.57),joinBlend);
  }
  vec2 bump=(m.xy-.5)*.96+(f.xy-.5)*.60+(broad.xy-.5)*.63;
  n=normalize(n+bump.x*t+bump.y*b);
  float pigment=m.z*.44+f.z*.19+broad.z*.37;
  float s=sin(st.x*6.2831853+.52);
  float p=.53+.28*sin(depth*.29+1.5*s+clock*.16)+.16*sin(depth*.67+st.x*12.5664);
  float hot=pow(.5+.5*cos(depth*.169-1.7*s-beat*6.2831853),4.);
  float fres=pow(clamp(1.-dot(n,v),0.,1.),2.);
  p=mix(p,.53+.21*sin(depth*.29+world.y*.36),joinBlend);
  float intensity=.17+.73*p+.1*hot+1.24*(pigment-.5)-shade*.71*(1.-joinBlend);
  vec3 col=mix(vec3(.041,.002,.028),vec3(.63,.038,.063),clamp(intensity,0.,1.));
  col+=vec3(.47,.147,.091)*max(0.,intensity-.66);
  col*=.44+.69*smoothstep(-3.,18.,depth);
  col+=vec3(.25,.042,.021)*fres*(.27+.73*p);
  col+=vec3(.12,.015,.03)*((m.w-.42)+(f.w-.45)*.6);
  vec3 l=normalize(cameraPosition-world+vec3(2.8,4.,-15.));
  vec3 h=normalize(v+l);
  float gloss=pow(max(0.,dot(h,n)),19.);
  float sheen=pow(max(0.,dot(h,n)),95.);
  vec3 back=normalize(cameraPosition-world+vec3(-2.4,-4.,-32.));
  float shine=pow(max(0.,dot(normalize(back+v),n)),48.);
  col+=vec3(1.,.64,.64)*(.16*gloss+.63*sheen+.51*shine)*(.20+1.15*m.w);
  col+=vec3(.12,.032,.034)*pow(max(0.,dot(normalize(back+v),n)),6.);
  col*=.64+.48*smoothstep(-2.,14.,depth);
  col=mix(col,col*vec3(.85,.92,1.52)+vec3(0.,.01,.09),max(0.,-stage)*1.75);
  col=mix(col,col*vec3(1.05,1.7,.9)+vec3(.03,.012,0.),max(0.,stage)*1.35);
  vec3 finalColour=mist(col,depth+9.);
  if(urine>=0.){
    float along=urine+depth;
    float light=dot(col,vec3(.68,.24,.17));
    vec3 tubule=vec3(.08,.25,.33)+light*vec3(.59,.86,.83);
    vec3 amber=vec3(.22,.09,.024)+light*vec3(1.16,.84,.47);
    vec3 fluid=mix(tubule,amber,smoothstep(135.,253.,along));
    float chamber=smoothstep(380.,414.,along)*(1.-smoothstep(468.,510.,along));
    float ripple=sin(12.566*st.x+clock*1.4+depth*.34+4.*broad.g)+
                 cos(31.416*st.x-clock*1.3-depth*.14+3.*m.r);
    float glint=pow(clamp(1.-abs(ripple)*.74,0.,1.),7.);
    fluid+=vec3(.12,.07,.025)*chamber;
    fluid+=vec3(.96,.75,.29)*glint*.22*smoothstep(195.,280.,along);
    fluid+=vec3(1.,.76,.29)*pow(max(0.,dot(normalize(back+v),n)),21.)*.26;
    fluid=mix(fluid,vec3(1.,.85,.49),smoothstep(12.,85.,depth)*.92);
    finalColour=mix(finalColour,fluid,smoothstep(36.,92.,along));
    if(along>587.){
      float liquid=smoothstep(587.,613.,along);
      float wave=sin(st.x*18.849+st.y*5.+clock+3.*broad.x);
      float lightBand=clamp(.49+.24*wave+.11*ripple+.34*n.y,.0,1.);
      vec3 stream=mix(vec3(.05,.31,.47),vec3(.66,.91,.95),lightBand);
      stream=mix(stream,vec3(1.,.81,.36),clamp(.37-.45*n.y+.22*wave,0.,.93));
      stream+=vec3(1.,.93,.72)*(glint*.68+pow(lightBand,7.)*.51+fres*.26);
      stream=mix(stream,vec3(.83,.99,1.),smoothstep(15.,84.,depth));
      finalColour=mix(finalColour,stream,liquid);
    }
  }
  gl_FragColor=vec4(finalColour,1.);
}`

export function makeWall(){
  const uniforms={urine:{value:-1},branch:{value:new T.Vector3(0,0,-100)},tissue:{value:tissueMap()},flight:{value:0},clock:{value:0},beat:{value:0},stage:{value:0}}
  const material=new T.ShaderMaterial({vertexShader:wallVertex,fragmentShader:wallFragment,side:T.DoubleSide,uniforms})
  const mesh=new T.Group()
  for(const side of [-1,1]){
    const half=new T.PlaneGeometry(1,1,98,354)
    half.setAttribute('wing',new T.BufferAttribute(new Float32Array(half.attributes.position.count).fill(side),1))
    const wall=new T.Mesh(half,material)
    wall.frustumCulled=false
    mesh.add(wall)
  }
  return {mesh,uniforms}
}

function disc(){
  const profile=[]
  for(let j=0;j<=32;j++){
    const theta=Math.PI*j/32, r=Math.sin(theta)
    // Biconcave surface of revolution with rounded edges.
    const height=Math.cos(theta)*(.108+1.07*r*r-.60*r**4)
    profile.push(new T.Vector2(r,-height))
  }
  return new T.LatheGeometry(profile,44)
}
const cellVertex=`
varying vec3 world,norm,pos;
varying float tint;
void main(){
  pos=position;
  tint=fract(instanceMatrix[3].x*.003+instanceMatrix[0].x*.031+.48);
  norm=normalize(mat3(instanceMatrix)*normal);
  world=(instanceMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const cellFragment=`
uniform sampler2D tissue;
uniform vec3 marks[6];
uniform vec3 ship;
varying vec3 world,norm,pos;
varying float tint;
`+atmosphere+`
void main(){
  vec3 n=normalize(norm), v=normalize(cameraPosition-world);
  vec3 lt=normalize(vec3(-.36,.81,-.4));
  vec3 side=normalize(vec3(.7,.19,.3));
  vec2 uv=(pos.xy+pos.z*.43)*.24;
  vec4 f=texture2D(tissue,uv);
  vec4 g=texture2D(tissue,uv*2.6);
  float noise=(f.z-.5)*.6+(g.z-.5)*.4;
  n=normalize(n+vec3(f.rg-.5,noise)*.21);
  float fres=1.-clamp(dot(v,n),0.,1.);
  float lighting=dot(n,lt)*.45+.55;
  float shine=pow(max(0.,dot(n,normalize(lt+v))),36.);
  float shine2=pow(max(0.,dot(n,normalize(side+v))),54.);
  float d=-world.z;
  #ifdef WHITE_CELL
    vec3 col=mix(vec3(.32,.11,.19),vec3(1.,.89,.77),lighting+noise*1.27);
    col+=.27*fres+shine*.36+shine2*.28;
  #else
    float dent=smoothstep(.0,.88,length(pos.xz));
    float a=clamp(lighting*.78+.29*dent+noise*.29,0.,1.);
    vec3 col=mix(vec3(.14,.001,.021),vec3(.91,.042,.049),a);
    col+=vec3(.36,.17,.09)*pow(a,4.);
    col*=.56+.44*dent;
    col+=vec3(.22,.017,.011)*max(0.,dot(side,n));
    col+=vec3(.55,.11,.08)*pow(fres,1.3);
    col+=vec3(.4,.135,.095)*pow(fres,4.);
    col+=vec3(.94,.63,.57)*(.57*shine+.36*shine2)*(.64+f.w);
    col+=vec3(.16,.054,.039)*(g.w-.5);
    col*=.71+.39*tint;
    col+=vec3(.025,.004,.01);
  #endif
  // The scanner makes a foreground cell translucent only along the line of
  // sight to a marked microbe. It still occupies its lane and can hit the hull.
  // Keep passing cells visible to the edges of the frame. Only soften
  // pixels actually covering the ship, or within a cell of the lens.
  float alpha=mix(.18,1.,smoothstep(.3,2.5,length(cameraPosition-world)));
  if(world.z>ship.z){
    float gap=length(cross(v,ship-cameraPosition));
    alpha*=mix(1.,mix(.29,1.,smoothstep(.7,2.2,gap)),smoothstep(0.,1.6,world.z-ship.z));
  }
  for(int i=0;i<6;i++){
    if(marks[i].z<world.z){
      float gap=length(cross(v,marks[i]-cameraPosition));
      alpha*=mix(.12,1.,smoothstep(1.1,2.75,gap));
    }
  }
  gl_FragColor=vec4(mist(col,d+9.),alpha);
}`

export function makeCells(tissue,isWhite,marks,ship){
  const geo=isWhite?new T.SphereGeometry(1,65,46):disc()
  if(isWhite){
    const p=geo.attributes.position,v=new T.Vector3()
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i)
      const {x,y,z}=v
      v.multiplyScalar(1+.064*Math.cos(8*x+4*z)*Math.sin(11*y+5*x)+.049*Math.sin(17*z+12*y)*Math.cos(16*x-7*z)+.022*Math.sin(27*x+5*z)*Math.cos(25*y+12*z))
      p.setXYZ(i,v.x,v.y,v.z)
    }
    geo.computeVertexNormals()
  }
  geo.computeBoundingSphere()
  const m=new T.ShaderMaterial({vertexShader:cellVertex,fragmentShader:cellFragment,uniforms:{tissue,marks:{value:marks},ship:{value:ship}},defines:isWhite?{WHITE_CELL:1}:{},transparent:true})
  const cells=new T.InstancedMesh(geo,m,80)
  cells.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cells.frustumCulled=false
  cells.renderOrder=1
  return cells
}
