// Deterministic checkpoints for visual regression review with the real WebGL renderer.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

await mkdir('.playtest',{recursive:true})
const test=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {World} from './src/world.js'
  import {Mission,FLOW,pose} from './src/mission.js'
  import {createHud,hudUpdate,showSheet} from './src/hud.js'
  const w=new World(document.querySelector('#view'))
  createHud()
  document.querySelector('#loading').remove()
  let i=0
  const scenes=[
    [1,'chest',185],[1,'chest',220],[1,'chest',252],[1,'chest',676],
    [1,'chest',676,1.12],[1,'chest',676,4.1],[1,'chest',676,5.96],
    [2,'liver',47],[10,'thigh',1066,6.1],[10,'thigh',1066,10.1],
    [1,'chest',264],[1,'chest',273],[1,'chest',305],[1,'chest',526],
    [1,'chest',565],[1,'chest',585],[9,'colon',70],[2,'liver',91],
    [4,'pancreas',891,4.4],[6,'cheek',741,4],[8,'jejunum',871,4.3],
    [9,'colon',923,5.7],[7,'thyroid',923,4.25],[1,'chest',363],
    [1,'chest',100],[1,'chest',100],[1,'chest',100],[1,'chest',100],
    [2,'liver',689,2.6],[2,'liver',689,3.98],[2,'liver',689,2.85],[2,'liver',689,6.58],
    [1,'chest',99],[1,'chest',82],[1,'chest',153],[1,'chest',221]
  ]
  function render(){
    document.querySelector('#sheet').hidden=true
    const [level,previous,d,damage=0]=scenes[i]
    const m=new Mission(()=>{},level,previous,0,previous==='kidney')
    m.start()
    m.d=d
    m.x=i===1?-1.5:[2,7,10,11,17].includes(i)?3:i===13?-2:0;m.y=i===1?1:0
    if(i>=10&&i<=15||i===23){
      m.flyThrough(m.bonusFork,m.trip.dir)
      if(i===14||i===15)m.flyThrough(m.returnFork,-m.trip.dir)
    }
    if(i===17)m.flyThrough(m.decision,1)
    m.speed=12
    m.time=d/12
    if(i>=32){
      const a=[0,Math.PI,Math.PI/2,-Math.PI/2][i-32]
      m.x=(m.flightLimit-.73)*Math.cos(a)
      m.y=(m.flightLimit-.73)*Math.sin(a)
    }
    if(i>=24&&i<28){
      // Move both types behind the ship, towards the trailing camera.
      const depth=[-2,-4.7,-6.8,-17][i-24]
      m.contacts=[]
      m.items=['red','white'].map((type,j)=>{
        const o={type,d:d+depth/FLOW,x:0,y:0,r:1,phase:j}
        const drift=pose(o,d,m.time)
        o.x=(j?1:-1)*(w.camera.aspect<1?1.42:2.75)-drift.x
        o.y=2.9-drift.y
        return o
      })
    }
    m.items.forEach(o=>{o.used=o.d<m.d})
    if(d===m.end){
      m.phase=1
      m.speed=0;m.entered=true
      for(let k=0;k<damage*90;k++){
        const pieces=m.body.pieces
        const target=pieces.reduce((x,p)=>x+p.x,0)/pieces.length
        if(i>=28&&i<=30)m.update(1/90,{x:i===30&&m.battle>2.1?1:0,y:0,fire:false,brake:i===29})
        else m.update(1/90,{x:Math.max(-1,Math.min(1,(target-m.x)*.54)),y:0,fire:true})
      }
    }
    w.draw(m,.015,false)
    if(i>=24&&i<28)for(const mesh of [w.red,w.white]){
      if(mesh.count!==(i===27?0:1))throw Error('Early or late cell removal at frame '+i)
      if(mesh.count){
        const a=mesh.instanceMatrix.array
        if(Math.abs(Math.hypot(a[0],a[1],a[2])-1)>.001)throw Error('Passing cell shrank')
      }
    }
    hudUpdate(m,w)
    if(m.phase){
      const count=w.boss.group.visible?w.boss.lobules.count:0
      console.log('Lobules',count)
      if(i>=4&&i<=6&&count>=window.lastCount)throw Error('Tumour did not shrink')
      window.lastCount=count
    }
    if(i===15)showSheet('atlas',m,{})
    document.title='scene '+i++
  }
  addEventListener('keydown',render)
  render()
`},bundle:true,write:false,minify:true})
const shell=await readFile('Pulse Drive.html','utf8')
const path=resolve('.playtest/scenes.html')
await writeFile(path,shell.slice(0,shell.indexOf('<script>'))+'<script>'+test.outputFiles[0].text+'</script></body></html>')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const phone=!!process.env.PD_PHONE
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1100,height:660},hasTouch:phone})
 page.on('pageerror',console.error)
 page.on('console',msg=>console.log(msg.text()))
 await page.goto(pathToFileURL(path).href)
 for(let i=0;i<36;i++){
   if(i)await page.keyboard.press('ArrowRight')
   await page.waitForFunction(i=>document.title==='scene '+i,i,{timeout:5000})
   await page.screenshot({path:'.playtest/'+(phone?'touch-':'scene-')+i+'.png'})
 }
}finally{await browser.close()}
