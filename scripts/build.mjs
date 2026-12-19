import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'

async function bundle() {
  const [html, js, css] = await Promise.all([
    readFile('src/shell.html', 'utf8'),
    build({entryPoints:['src/main.js'], bundle:true, format:'iife', target:'es2020', minify:true, write:false, legalComments:'inline'}),
    build({entryPoints:['src/game.css'], bundle:true, minify:true, loader:{'.woff2':'dataurl'}, write:false})
  ])
  const game = html.replace('/* STYLES */', () => css.outputFiles[0].text)
    .replace('/* GAME */', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  const licences=await Promise.all(['three','@fontsource/orbitron','@fontsource/ibm-plex-mono','@fontsource-variable/space-grotesk']
    .map(async name=>name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))
  return game.replace('</body>',()=>'<script type="text/plain" id="third-party-licences">'+licences.join('\n\n')+'</script>\n</body>')
}

const page = await bundle()
await writeFile('Pulse Drive.html',page)
console.log('Built Pulse Drive.html (' + Math.ceil(Buffer.byteLength(page)/1024) + ' KiB)')
if(process.argv.includes('--serve')){
  const server = createServer(async (req,res) => {
    if(!['/', '/index.html', '/Pulse%20Drive.html'].includes(req.url.split('?')[0])) {
      res.writeHead(404).end()
      return
    }
    try {
      const html = await bundle()
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html)
    } catch(e) { res.writeHead(500,{'Content-Type':'text/plain'}).end(String(e)) }
  })
  server.listen(Number(process.env.PORT)||5173,'127.0.0.1', () => console.log('Play at http://127.0.0.1:' + server.address().port))
}
