// Run against the distributable in a clean, offline test browser.
import {chromium,webkit} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {Mission} from '../src/mission.js'

await mkdir('.playtest',{recursive:true})
const safari=process.env.PD_BROWSER==='webkit'
const browser=safari?await webkit.launch():await chromium.launch({headless:true,channel:process.env.PD_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const source=pathToFileURL(resolve('Pulse Drive.html')).href
async function check(width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,offline:true})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  page.setDefaultTimeout(12000)
  const el=s=>page.locator(s)
  const shot=async name=>page.screenshot({path:'.playtest/'+name+'.png'})
  // Observe the real audio graph without sending anything to a microphone.
  if(touch&&!safari)await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination&&this instanceof GainNode){
        const analyser=this.context.createAnalyser()
        connect.call(this,analyser)
        window.meter=analyser
      }
      return connect.call(this,target,...args)
    }
    window.audible=()=>{
      if(!window.meter||meter.context.state!=='running')return false
      const samples=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(samples)
      return samples.some(n=>Math.abs(n)>.005)
    }
  })
  await page.goto(source)
  await el('#launch').waitFor()
  await el('#loading').waitFor({state:'detached'})
  assert.equal(await el('#vessel').innerText(),'Thoracic aorta')
  const checkMaps=async()=>{
    const overview=await el('#mini').boundingBox(),ahead=await el('#localMap').boundingBox()
    assert.ok(overview&&ahead&&ahead.y>0&&ahead.y+ahead.height<overview.y)
    assert.ok(await el('#nextName').innerText())
  }
  await checkMaps()
  await shot(touch?'phone':'desktop')
  const press=selector=>touch?el(selector).tap():el(selector).click()
  const invert=page.getByRole('button',{name:'Invert Y-axis'})
  await press('#pause')
  assert.equal(await invert.getAttribute('aria-pressed'),'false')
  assert.equal(await invert.locator('#dedication').innerText(),'Dedicated to Alister')
  if(touch)await invert.tap()
  else await invert.press('Enter')
  assert.equal(await invert.getAttribute('aria-pressed'),'true')
  await shot(touch?'phone-options':'options')
  await page.reload()
  await press('#pause')
  assert.equal(await invert.getAttribute('aria-pressed'),'true')
  await press('[data-action="resume"]')
  if(!touch){
    await el('#localMap').click()
    await el('[data-stop="4"]').click()
    assert.equal(await el('.regions .selected').getAttribute('data-region'),'4')
    assert.match(await el('#mapFact').innerText(),/gastroduodenal/)
    await shot('atlas')
    await el('.restricted button').last().click()
    assert.match(await el('#mapFact').innerText(),/pulmonary circuit/)
    assert.equal(await el('.regions .organ.selected').count(),1)
    await shot('lungs')
    await page.keyboard.press('Escape')
    await el('#how').click()
    await el('.help').waitFor()
    await page.keyboard.press('Escape')
    await el('#audio').click()
    assert.equal(await el('#audio').getAttribute('aria-label'),'Unmute sound')
    await el('#audio').click()
    await el('#launch').click()
    await el('body[data-state="run"]').waitFor()
    await el('#marks i[data-name="Virus"]').waitFor()
    const aim=await el('#marks i[data-name="Virus"]').boundingBox()
    await page.mouse.click(aim.x+aim.width/2,aim.y+aim.height/2)
    await page.waitForFunction(()=>document.querySelector('#virusCount').textContent==='1')
    await page.keyboard.down('Shift')
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(()=>parseInt(document.querySelector('#boostValue').textContent,10)<94)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.up('Shift')
    await page.keyboard.down('Space')
    await page.waitForFunction(()=>document.querySelector('.cooling'))
    await page.keyboard.up('Space')
    assert.ok(parseInt(await el('#speed').innerText())>0)
    await shot('flight')
    await page.keyboard.press('Escape')
    await el('.pause').waitFor()
    const d=await el('#distance').innerText()
    await el('[data-action="motion"]').click()
    await el('[data-action="atlas"]').click()
    await el('.back').click()
    assert.equal(d,await el('#distance').innerText())
    await el('[data-action="restart"]').click()
    await el('body[data-state="run"]').waitFor()
    await page.reload()
    assert.match(await el('#launch').innerText(),/Continue/)
    await el('#launch').click()
    await page.keyboard.press('m')
    await el('#panel.atlas').waitFor()
    await page.keyboard.press('m')
    await el('#sheet').waitFor({state:'hidden'})
  }else{
    await el('#launch').tap()
    await el('#fire').waitFor()
    await el('#fire').tap()
    await page.waitForFunction(()=>document.querySelector('#virusCount').textContent==='1')
    if(!safari){
      await page.waitForFunction(()=>window.audible())
      // Model Safari's interrupted state over a real suspended audio graph.
      await page.evaluate(async()=>{
        const ctx=window.meter.context
        await ctx.suspend()
        Object.defineProperty(ctx,'state',{configurable:true,value:'interrupted'})
        const resume=ctx.resume.bind(ctx)
        ctx.resume=()=>{
          delete ctx.state
          return resume()
        }
      })
      await el('#fire').tap()
      await page.waitForFunction(()=>window.audible())
    }
    await checkMaps()
    await shot('phone-flight')
    await el('#pause').tap()
    if(!safari){
      await el('[data-action="testSound"]').tap()
      await page.waitForFunction(()=>window.audible())
      await page.evaluate(()=>window.meter.context.suspend())
    }
    await el('[data-action="atlas"]').tap()
    await el('[data-stop="6"]').tap()
    await el('[data-region="6"].selected').waitFor()
    await shot('phone-atlas')
    await el('[data-pin="0"]').tap()
    assert.equal(await el('[data-stop="0"]').getAttribute('aria-pressed'),'true')
    await el('.back').tap()
    await el('[data-action="help"]').tap()
    await el('.back').tap()
    await el('[data-action="resume"]').tap()
    if(!safari){
      await page.waitForFunction(()=>window.audible())
      console.log('Measured launch sound, touch recovery from interruption, test chime and live audio after resume')
    }
    await page.setViewportSize({width:844,height:390})
    await checkMaps()
    await shot('phone-landscape')
  }
  // Check actual movement via the warning at the bottom (+) or top (-) wall.
  const nearWall=sign=>page.waitForFunction(s=>{
    const cue=document.querySelector('#wallCue').style
    return Number(cue.opacity)>.2&&parseFloat(cue.rotate)*s>1
  },sign)
  if(touch){
    const pad=await el('#pad').boundingBox()
    const x=pad.x+pad.width/2,y=pad.y+pad.height/2
    const session=safari?null:await page.context().newCDPSession(page)
    if(session){
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-pad.height*.4}]})
    }else{
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x,y-pad.height*.4)
    }
    await nearWall(1)
    if(session)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else await page.mouse.up()
  }else{
    await page.keyboard.down('ArrowUp')
    await nearWall(1)
    await page.keyboard.up('ArrowUp')
    await page.mouse.move(90,320)
    await page.mouse.down()
    await page.mouse.move(90,390)
    await nearWall(-1)
    await page.mouse.up()
  }
  await press('#pause')
  await shot(touch?'phone-pause':'pause')
  await press('[data-action="invertY"]')
  assert.equal(await invert.getAttribute('aria-pressed'),'false')
  await press('[data-action="resume"]')
  await page.keyboard.down(touch?'w':'s')
  await nearWall(touch?-1:1)
  await page.keyboard.up(touch?'w':'s')
  console.log('Offline browser checks including Y-axis inversion passed at',width,height)
  await page.close()
}
async function handsOff(){
  const page=await browser.newPage({viewport:{width:840,height:550},offline:true})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(source)
  await page.locator('#launch').click()
  // This run receives no game input of any kind after clicking Launch.
  await page.getByRole('heading',{name:'Hull breached'}).waitFor({timeout:65000})
  assert.equal(await page.locator('#hullValue').innerText(),'0%')
  const time=await page.locator('.numbers b').nth(1).innerText()
  assert.match(time,/^0:2[0-2]$/)
  console.log('Unattended flight ended at',time,'on level 1')
  await page.screenshot({path:'.playtest/unattended.png'})
  await page.locator('[data-action="retry"]').click()
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(()=>Number(document.querySelector('#wallCue').style.opacity)>.35)
  await page.locator('#feedback').filter({hasText:'Wall contact'}).waitFor({timeout:15000})
  await page.keyboard.up('ArrowLeft')
  assert.equal(await page.locator('#hullValue').innerText(),'94%')
  await page.close()
}
async function bossRetry(){
  // Start a fresh browser profile with a real, damaged boss checkpoint.
  const m=new Mission(()=>{},2,'liver',1)
  m.start()
  m.entered=true
  m.score=3350
  m.hull=8
  m.d=m.end-20
  m.update(1/90,{x:0,y:0})
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,offline:true})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(save=>localStorage.setItem('pd.campaign-v1',JSON.stringify(save)),m.save)
  await page.goto(source)
  const el=s=>page.locator(s)
  await el('#launch').tap()
  assert.equal(await el('#hullValue').innerText(),'8%')
  await el('#shearLane').waitFor()
  await el('#shards .incoming:not([hidden])').waitFor()
  await page.getByRole('heading',{name:'Hull breached'}).waitFor()
  await el('[data-action="retry"]').tap()
  await el('body[data-state="run"]').waitFor()
  assert.equal(await el('#hullValue').innerText(),'100%')
  assert.match(await el('#scoreLine').innerText(),/3,350/)
  await el('#brake').tap()
  await el('#brake[aria-pressed="true"]').waitFor()
  await el('#fire').tap()
  await page.waitForFunction(()=>parseFloat(document.querySelector('#mass i').style.width)<100)
  await el('#crosshair.fine').waitFor()
  await el('#brake').tap()
  await el('#brake[aria-pressed="false"]').waitFor()
  await page.keyboard.down('x')
  await el('#crosshair.fine').waitFor()
  await page.keyboard.up('x')
  await el('#crosshair:not(.fine)').waitFor()
  console.log('Level two death → full hull at boss checkpoint, touch and keyboard precision controls passed')
  await page.close()
}
try{
  await check(1280,720)
  await check(390,844,true)
  await bossRetry()
  if(!safari)await handsOff()
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.log(errors)
  await browser.close()
}
