// Test-only controller. The real input loop, mission events, WebGL renderer
// and end menus stay in use while simulation time is accelerated between frames.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const controller=`
import {Mission as Flight} from './mission.js'
import {pilot} from '../tests/pilot.js'
class Mission extends Flight {
  update(dt,input){
    const manual=location.hash==='#manual'
    for(let i=0;i<32&&this.state==='run';i++){
      // Let the browser drive the first two forks and shoot real mouse pulses.
      if(manual&&(this.phase||this.sign||this.d>=this.trip.at&&this.d<this.trip.at+8)){
        if(!i)super.update(dt,input)
        break
      }
      const keys=pilot(this,true,this.level%3,this.level%4!==0)
      super.update(1/90,keys)
    }
  }
}
`
const original=await readFile('src/main.js','utf8')
const test=await build({stdin:{resolveDir:resolve('src'),contents:
  original.replace('import {Mission,',controller+'\nimport {')},
  bundle:true,write:false,minify:true})
const shell=await readFile('Pulse Drive.html','utf8')
const path=resolve('.playtest/run.html')
await mkdir('.playtest',{recursive:true})
await writeFile(path,shell.slice(0,shell.indexOf('<script>'))+'<script>'+test.outputFiles[0].text+'</script></body></html>')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:840,height:550},offline:true})
 page.setDefaultTimeout(20000)
 const errors=[]
 page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const url=pathToFileURL(path).href
 const snap=name=>page.screenshot({path:'.playtest/'+name+'.png'})
 await page.goto(url+'#manual')
 await page.locator('#audio').click()
 await page.locator('#launch').click()
 const panel=page.locator('#panel')
 const fork=page.locator('#turn')
 const selected=async side=>page.locator('#lane'+side+'.chosen').waitFor()
 await fork.waitFor()
 await page.keyboard.down('ArrowRight')
 await selected(1)
 await snap('bonus-fork')
 console.log('Flying into the bonus vessel')
 await fork.waitFor({state:'hidden'})
 await page.keyboard.up('ArrowRight')
 await page.locator('#direction').filter({hasText:'Rerouted'}).waitFor()
 await page.reload()
 await page.locator('#launch').click()
 await fork.waitFor()
 assert.match(await page.locator('#turn').innerText(),/Rejoin/i)
 await page.keyboard.down('ArrowLeft')
 await selected(0)
 await snap('return-fork')
 console.log('Following the replanned route')
 await fork.waitFor({state:'hidden'})
 await page.keyboard.up('ArrowLeft')
 await page.locator('body.battle').waitFor()
 await page.mouse.move(420,246)
 await page.mouse.down()
 await page.waitForFunction(()=>parseFloat(document.querySelector('#mass i').style.width)<96)
 await page.mouse.up()
 const debris=page.locator('#shards i:not([hidden])').first()
 await debris.waitFor()
 const tile=await debris.boundingBox()
 await page.mouse.click(tile.x+tile.width*.5,tile.y+tile.height*.5)
 await page.locator('#feedback').filter({hasText:/fragment|ricochet/i}).waitFor()
 console.log('Destroyed a flying fragment with the mouse')
 await snap('mouse-impact')
 await page.keyboard.down('Space')
 await page.waitForFunction(()=>parseFloat(document.querySelector('#mass i').style.width)<80)
 await page.keyboard.up('Space')
 await page.keyboard.press('Escape')
 await panel.locator('[data-action="restart"]').waitFor()
 console.log('Steered into bonus vessel, resumed, rejoined and fired with mouse and keyboard')
 await page.goto(url+'#auto')
 await panel.locator('[data-action="resume"]').click()
 await page.locator('#missionTag').filter({hasText:'02'}).waitFor()
 assert.ok(await panel.isHidden())
 await fork.waitFor()
 await snap('destination')
 await page.locator('#objective').filter({hasText:'Spleen'}).waitFor()
 assert.ok(await panel.isHidden())
 console.log('Selected spleen in flight, with no route menu')
 await page.locator('#missionTag').filter({hasText:'Extraction'}).waitFor({timeout:130000})
 await panel.getByText('Crew extracted').waitFor()
 assert.equal(await panel.locator('.numbers b').last().textContent(),'10 / 10')
 await snap('victory')
 const score=await panel.locator('.numbers b').first().textContent()
 assert.ok(Number(score)>0)
 console.log('Detour → checkpoint → ten levels → extraction, score',score)
 await panel.getByText('Review body map').click()
 await panel.getByText('Bladder',{exact:true}).first().waitFor()
 await panel.locator('.back').click()
 await panel.getByText('Return to launch').click()
 await page.locator('#launch').waitFor()
 assert.equal(await page.locator('#distance').innerText(),'136 mm')
 assert.deepEqual(errors,[])
 console.log('Debrief → route map → debrief → launch passed')
}finally{await browser.close()}
