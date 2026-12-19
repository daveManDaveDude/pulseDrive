import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
await mkdir('.playtest',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:+process.argv[2]||1440,height:+process.argv[3]||900}})
page.on('console', msg=>console.log(msg.type(),msg.text()))
page.on('pageerror',e=>console.error(e))
await page.goto(pathToFileURL(resolve('Pulse Drive.html')).href)
await page.waitForTimeout(750)
await page.screenshot({path:'.playtest/'+(process.argv[4]||'view')+'.png'})
await browser.close()
