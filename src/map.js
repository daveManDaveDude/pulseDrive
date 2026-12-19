import {mapPosition,itinerary} from './campaign.js'
import {contactPose,pose,cx} from './mission.js'
import {RETURN_WINDOW} from './combat.js'

// Landmarks use the same anterior coordinates as the route. Keep the
// selected anatomy separate from the live ship and destination markers.
const regions={
  Heart:'M101 119 Q104 108 113 115 C122 121 118 136 116 139 Q105 135 98 128 Q93 116 101 119Z',
  Lungs:'M86 94 C75 91 62 114 62 133 S70 142 78 142 Q94 138 94 129 L93 110 Q92 96 86 94Z M114 94 C128 93 138 120 138 136 Q138 148 125 142 L119 140 Q123 125 108 116 L108 105 Q110 95 114 94Z',
  liver:'M61 152 Q69 142 91 145 L119 151 Q124 154 116 158 L90 164 Q78 171 65 175 Q59 167 61 152Z',
  stomach:'M111 147 Q112 162 103 165 C114 181 142 157 129 149 Q119 143 116 155 L115 147Z',
  spleen:'M134 149 Q145 150 136 169 Q127 167 134 149Z',
  pancreas:'M92 170 Q99 164 128 166 L117 171 Q106 171 99 177 Q89 179 92 170Z',
  kidney:'M87 178 C79 172 69 180 70 190 S82 202 87 196 Q90 191 85 190 Q81 184 89 184Z',
  Bladder:'M100 234 Q80 222 99 217 Q119 221 100 234Z',
  thyroid:'M100 69 Q109 60 107 74 L103 78 Q101 72 98 76 L93 78 Q88 59 100 69Z',
  arm:'M153 104 Q166 98 171 141 L157 147Z',
  forearm:'M162 163 L176 157 Q187 169 188 208 L178 213Z',
  cheek:'M107 42 L120 37 L114 51 L107 48Z',
  scalp:'M86 19 Q100 -1 115 19 L119 25 Q103 12 82 25Z',
  jejunum:'M106 181 Q135 175 129 193 L112 197Z',
  ileum:'M78 195 Q89 181 102 201 L86 212Z',
  colon:'M127 178 Q137 180 136 201 L130 212 L126 207Z',
  hip:'M59 205 Q73 200 81 223 L56 231Z',
  thigh:'M54 226 L90 229 L92 268 L56 268Z'
}
const vessels={
  arch:'M99 112 Q92 99 103 99 Q110 98 109 107',
  chest:'M109 107 Q106 127 105 143',
  abdomen:'M105 143 L104 161 L101 196',
  coeliac:'M104 161 L104 165',common:'M104 165 L92 166',
  proper:'M92 166 L83 163',hepatic:'M83 163 L76 156',
  'Right ureter':'M82 187 Q89 191 88 204 T95 223',
  Urethra:'M100 232 L100 248'
}
function mapSelections(route){
  const stops=[...route,...restrictions]
  const outlines=stops.map((o,i)=>{
    const id=o.id||o.name
    const area=regions[id]||id==='Right kidney'&&regions.kidney
    const p=o.point
    const next=route[i+1]?.point,prev=route[i-1]?.point
    const midpoint=q=>p.map((n,j)=>.5*(n+q[j])).join(' ')
    const line=!area&&(vessels[id]||'M'+midpoint(prev||p)+' L'+p.join(' ')+' L'+midpoint(next||p))
    const ring=p?`<g class="locator" transform="translate(${p.join(' ')})"><circle r="11"/><circle r="3"/></g>`:''
    return `<g data-region="${i}" class="${area?'organ':'artery'}"><path d="${area||line}"/>${ring}</g>`
  })
  // Draw hit targets independently so selection never obscures its neighbours.
  const dots=route.map((o,i)=>`<circle data-pin="${i}" cx="${o.point[0]}" cy="${o.point[1]}" r="2.4"/>`).join('')
  return `<g class="regions">${outlines.join('')}</g><g class="pins">${dots}</g>`
}

// Anterior view. Arterial landmarks on the figure also drive the live mini-map.
export function bodyMap(id,route,alternate=null){
  const junction=route.find(o=>o.exit),turn=route.find(o=>o.turnaround)
  const half=`<path d="M100 5 Q78 5 78 29 L78 35 Q74 31 75 38 L77 45 L80 46 L86 54 L86 65 Q83 71 67 75 L48 80 Q34 84 32 105 L26 145 L22 163 Q14 177 13 194 L8 224 L22 224 L37 188 Q42 176 42 166 L52 144 L56 126 Q61 145 61 155 L62 177 Q62 184 57 196 L53 224 H100" fill="url(#tissue)" stroke="none"/>
    <path d="M100 5 Q78 5 78 29 L78 35 Q74 31 75 38 L77 45 L80 46 L86 54 L86 65 Q83 71 67 75 L48 80 Q34 84 32 105 L26 145 L22 163 Q14 177 13 194 L8 224 M22 224 L37 188 Q42 176 42 166 L52 144 L56 126 Q61 145 61 155 L62 177 Q62 184 57 196 L53 224"/>
    <g opacity=".49" stroke-width=".7">
    <path d="M86 54 Q93 63 100 63 M77 34 Q83 31 93 35 L94 39 Q90 45 84 40 M96 41 L94 46 100 47 M90 52 L100 52 M81 33 Q80 10 100 10 M88 62 L95 82 M48 88 Q63 82 74 83 Q90 85 100 92 M34 114 Q42 108 51 115 L56 126 M49 92 L43 126 L33 161 M35 169 L18 221 M58 202 L71 213 Q75 216 80 224 M60 153 Q82 143 100 141"/>
    ${Array.from({length:9},(_,i)=>`<path d="M${98-i*.7} ${95+i*5.2} Q${79-i} ${83+i*5.1} ${65-i*.6} ${94+i*6.5} Q${55-i*.1} ${103+i*6.1} ${65+i*1.4} ${105+i*6.9}"/>`).join('')}
    <path d="M98 85 V150 M88 183 Q68 175 69 193 Q70 208 82 198 L83 190 Q91 192 88 183Z"/></g>
    <g stroke="#78c6d5" stroke-width=".95" opacity=".81">
      <path d="M97 104 Q94 96 87 90 L70 86 Q42 82 43 111 L38 139 L32 163 L16 224 M35 164 L22 210 M41 123 L32 145 M88 91 L90 65 L89 48 L84 33 L84 23 M89 49 L95 30 M89 54 L81 43 M90 70 L80 79 L67 81 M96 103 L86 112 Q69 112 64 125 M85 112 L79 135 M77 115 Q72 120 67 136 M80 116 L74 98 M80 182 L95 178 M100 198 L76 222 M99 196 L67 203"/>
      <path d="M83 31 L92 23 L90 17 M95 33 L98 18 M43 110 L49 135 M38 148 L44 138 M87 115 L90 137 M82 159 L72 169 M69 189 L78 186 M83 195 L74 195" stroke-width=".56"/>
    </g>`
  return `<svg viewBox="0 0 200 271" class="bodyArt" aria-label="Anterior view of the body with heart, lungs, kidneys, selected route and current location">
    <defs>
      <linearGradient id="tissue"><stop stop-color="#a1daef" stop-opacity=".29"/><stop offset=".44" stop-color="#94eaff" stop-opacity=".07"/><stop offset="1" stop-color="#b0efff" stop-opacity=".17"/></linearGradient>
      <radialGradient id="pulse"><stop stop-color="#32fff8" stop-opacity=".79"/><stop offset="1" stop-color="#22ffff" stop-opacity="0"/></radialGradient>
      <linearGradient id="liver"><stop stop-color="#ff942f" stop-opacity=".52"/><stop offset="1" stop-color="#fe7d38" stop-opacity=".08"/></linearGradient>
      <g id="side" stroke="#90c9d9" fill="none" stroke-width="1.1">${half}</g>
    </defs>
    <use href="#side"/><use href="#side" transform="translate(200 0) scale(-1 1)"/>
    <g stroke="#ff7386" fill="#eb5667" fill-opacity=".19" stroke-width="1">
      <path d="M86 94 C75 91 62 114 62 133 S70 142 78 142 Q94 138 94 129 L93 110 Q92 96 86 94Z"/>
      <path d="M114 94 C128 93 138 120 138 136 Q138 148 125 142 L119 140 Q123 125 108 116 L108 105 Q110 95 114 94Z"/>
      <path d="M101 119 Q104 108 113 115 C122 121 118 136 116 139 Q105 135 98 128 Q93 116 101 119" fill="#fc3957" fill-opacity=".74" stroke-width="1.2"/>
    </g>
    <path d="M61 152 Q69 142 91 145 L119 151 Q124 154 116 158 L90 164 Q78 171 65 175 Q59 167 61 152Z" fill="url(#liver)" stroke="#ffc466" stroke-width="1"/>
    <g stroke="#f65c61" fill="none" stroke-width="1.75" stroke-linecap="round">
      <path d="M101 121 Q94 100 103 99 Q110 98 109 110 Q104 146 104 165 L101 196 L121 224 M101 196 L80 224 M103 177 L81 183 M103 177 L119 183 M103 166 L132 165 M100 99 L94 90 92 54 M105 99 L109 91 110 55 M106 99 L127 87 Q156 84 158 110 L169 161 L184 213 M97 96 L80 88 Q44 80 42 109 L31 161 L17 213"/>
    </g>
    <g stroke="#88cadb" stroke-width="1" fill="none">
      <path d="M53 224 Q52 246 57 272 M147 224 Q148 246 143 272 M94 272 L96 244 Q100 239 104 244 L106 272" />
      <path d="M53 224 L57 272 H94 L96 244 Q100 239 104 244 L106 272 H143 L147 224Z" fill="#83d9fa" stroke="none" opacity=".10"/>
      <path d="M80 221 L74 236 L71 269 M120 221 L126 236 L129 269" stroke="#f46571" stroke-width="1.7"/>
      <path d="M112 147 Q112 163 103 165 C114 181 142 157 129 149 Q119 143 116 155" opacity=".63"/>
      <path d="M71 202V180 Q70 175 80 176 L126 176 Q133 176 133 183 V204 Q133 213 120 212 L104 221 M114 184 Q131 187 113 193 T107 202 Q119 211 123 203 M84 205 Q100 201 87 198 T93 184" stroke-width="3" opacity=".45"/>
      <path d="M82 187 Q89 191 88 204 T95 223 M118 187 Q111 191 112 204 T105 223 M100 232 L100 247" stroke="#f9c466" opacity=".85"/>
      <path d="M100 234 Q80 222 99 217 Q119 221 100 234Z" fill="#d99143" opacity=".68"/>
    </g>
    ${alternate?`<polyline points="${alternate.map(o=>o.point.join(',')).join(' ')}" stroke="#ffd16e" stroke-width="1.8" stroke-dasharray="3 2" fill="none"/><circle cx="${alternate.at(-1).point[0]}" cy="${alternate.at(-1).point[1]}" r="5" fill="#ffc365"/>`:''}
    <polyline points="${route.map(o=>o.point.join(',')).join(' ')}" stroke="#fff" stroke-width="1.9" stroke-dasharray="3 2" fill="none"/>
    ${junction&&turn?`<polyline points="${junction.point.join(',')} ${turn.point.join(',')}" stroke="#56ffff" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="${junction.point[0]}" cy="${junction.point[1]}" r="3.3" fill="#123042" stroke="#66ffff" stroke-width="1.7"/>`:''}
    <g transform="translate(${route.at(-1).point.join(' ')})">
      <circle r="12" fill="#ffc153" opacity=".21"/>
      <path d="M0 -7 L7 0 0 7 -7 0Z" stroke="#ffd16e" fill="#5d2520" stroke-width="1.7"/>
      <circle r="2.7" fill="#ffc456"/>
    </g>
    <g class="you"><circle r="17" fill="url(#pulse)"/><circle r="7.5" fill="none" stroke="#42fff6" stroke-width="1.3"/><circle r="3.7" fill="white" stroke="#4bfffa" stroke-width="1"/></g>
    ${id==='large'?mapSelections(route):''}
    </svg>`.replaceAll(/(id="|#)(side|tissue|pulse|liver)\b/g,'$1'+id+'-$2')
}

export function updateMap(el,m){
  const [x,y]=mapPosition(m.d,m.route)
  el.querySelector('.you').setAttribute('transform','translate('+x+' '+y+')')
}
export function pickRegion(svg,event,route){
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse())
  let nearest,dist=8
  for(const [i,stop] of route.entries()){
    const gap=Math.hypot(stop.point[0]-p.x,stop.point[1]-p.y)
    if(gap<dist){dist=gap;nearest=i}
  }
  const hit=event.target.closest('[data-region]')
  return hit&&dist>4?Number(hit.dataset.region):nearest
}
const restrictions=[
  {name:'Heart',fact:'Our craft can travel back to the arch under power. The pumping chambers and the aortic valve are off limits.'},
  {name:'Lungs',fact:'The gas-exchange capillaries are on the pulmonary circuit, upstream of the left heart. Red cells squeeze through these tiny vessels to pick up oxygen. Our rigid craft cannot follow.'}
]
export function atlas(m){
  const route=m.route
  return `<div class="atlas">
    <div class="bodyScan">${bodyMap('large',route,m.selecting?itinerary(m.level,m.previous,1).route:null)}
      <div class="legend"><span>Craft</span><span>Destination</span><span>Selected</span><span>Restricted</span></div>
      <div class="restricted">${restrictions.map((r,i)=>`<button data-stop="${route.length+i}">${r.name}</button>`).join('')}</div>
    </div>
    <section><h3>${m.escape?'Exit route':m.selecting?'Main route · '+m.paths[0].name+' or '+m.paths[1].name:'Level '+m.level+' · '+m.site.name}</h3>
    <div class="stops">${route.map((r,i)=>`<button data-stop="${i}" class="${i===m.segment?'here':i<m.segment?'visited':''}"><span>${r.name}</span><small>${i===m.segment?'YOU':i<m.segment?'✓':Math.ceil((r.at-m.d)/5)+' mm'}</small></button>`).join('')}</div>
    </section></div>
    <div id="mapFact" class="info" aria-live="polite"></div>
    <p class="note">Front view · Tap a route point or a name to highlight it. The close view tracks the next stretch from above. Red and white dots are blood cells. Purple and green dots are microbes. Cyan leads back from a bonus vessel. Distances are illustrative.</p>`
}
export function detail(i,route){
  const entry=route[i]||restrictions[i-route.length]
  return '<b>'+entry.name+(i>=route.length?' · Restricted':'')+'</b> '+entry.fact
}

// Close view, looking down on the flight path. Each symbol follows its actual lane.
export function drawRadar(canvas,m){
  const ctx=canvas.getContext('2d'),d=m.d,span=105,origin=d+m.offset
  ctx.lineJoin="round";ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,200,106)
  const px=z=>100+2.1*(cx(origin+z)-cx(origin)),py=z=>90-z*90/span
  function line(colour,width,coords){
    ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.beginPath()
    coords.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.stroke()
  }
  function dot(x,y,r,c){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  if(m.phase){
    // Front view of the actual remaining pieces, with incoming fragments.
    for(const p of m.body.pieces)dot(100+p.x*7,46-p.y*7,p.r*6,'#b83568')
      if(m.body.shear){
        const x=100+m.body.shear.x*7
        ctx.fillStyle='#ffb73455'
        ctx.fillRect(x-12,0,24,106)
        for(const edge of [x-12,x+12])line('#ffbf5a',1.4,[[edge,0],[edge,106]])
      }
    for(const r of m.rocks){
      const tx=100+r.tx*7,ty=46-r.ty*7
      if(r.kind!=='mine'){
        line('#ffaa7190',1.5,[[100+r.x*7,46-r.y*7],[tx,ty]])
        dot(tx,ty,2,'#ffcc9c')
      }
      dot(100+r.x*7,46-r.y*7,3+3*r.age/r.duration,r.age/r.duration>=RETURN_WINDOW?'#ffee56':
        r.kind==='mine'?'#80bfff':r.kind==='pod'?'#e48bff':'#ffac49')
    }
    dot(100+m.x*7,46-m.y*7,5,'#04121b')
    dot(100+m.x*7,46-m.y*7,3.5,'#70ffff')
    return
  }
  const current=m.escape?'#6f5129':m.offRoute?'#48204c':'#572538',edge=m.escape?'#dca25d':'#ae4c62'
  const fork=m.junction,z0=fork&&fork.kind!=='destination'?fork.at-d:Infinity
  const path=[]
  for(let z=-22;z<Math.min(z0,115);z+=2)path.push([px(z),py(z)])
  const split=z0<112
  if(split){
    const x=px(z0),y=py(z0)
    path.push([x,y])
    for(const s of [-1,1]){
      const selected=s===m.steering,bonus=s===(fork.dir||1)
      const side=[[x,y],[x+24*s,y-9],[x+56*s,y-38],[x+62*s,y-115]]
      line(bonus?'#e59c53':'#42e9fc',42,side);line(current,38,side)
      line(bonus?'#ffd68b':'#5bfffe',selected?4:1.2,side)
    }
  }
  line(edge,split?74:88,path);line(current,split?71:85,path)
  ctx.setLineDash([4,4]);line(m.offRoute||split?'#6afaff':'#fbdcd687',m.offRoute||split?2.4:1.5,path);ctx.setLineDash([])
  if(m.selecting){
    const z=fork.at-d,x=px(z),y=py(z)
    for(const s of [1,-1]){
      const color=s===1?'#ffc566':'#56fcff',w=m.steering===s?4:1.5
      line(color,w,[[x+6*s,y],[x+31*s,y]])
      line(color,w,[[x+24*s,y-6],[x+31*s,y],[x+24*s,y+6]])
    }
  }
  for(const n of m.route){
    const z=n.at-d
    if(z>1&&z<span&&z<z0&&n.at!==m.end){
      dot(px(z),py(z),4,'#1e1424');dot(px(z),py(z),2.7,'#e4e9ec')
    }
  }
  for(const o of m.items){
    if(o.used||o.d<d||o.d-d>140||o.d-d>z0)continue
    const {x,z}=pose(o,d,m.time,m.flowTurn)
    if(z>span||z>z0)continue
    const u=px(z)+4.65*x,v=py(z)
    if(o.type==='repair'){
      ctx.fillStyle='#60fff9';ctx.fillRect(u-5,v-1.5,10,3);ctx.fillRect(u-1.5,v-5,3,10)
    }else if(o.type==='rapid'||o.type==='shield'){
      line(o.type==='rapid'?'#ffd036':'#81baff',3,[[u+3,v-6],[u-3,v],[u+3,v],[u-3,v+6]])
    }else dot(u,v,1.8*o.r,o.type==='white'?'#fff5e3':'#e9585c')
  }
  for(const c of m.contacts){
    if(!c.hp||c.d<d||c.d-d>z0)continue
    const {x,z}=contactPose(c,d,m.time,m.flowTurn)
    if(z>span||z>z0)continue
    const u=px(z)+4.65*x,v=py(z)
    dot(u,v,5,'#160b24');dot(u,v,3.7,c.type==='virus'?'#e294ff':'#acff62')
  }
  const end=m.end-d
  if(end<span){
    const x=px(end),y=py(end)
    line('#ffce67',2,[[x,y-6],[x+6,y],[x,y+6],[x-6,y],[x,y-6]])
  }
  const x=100+4.65*m.x
  ctx.beginPath();ctx.moveTo(x,80);ctx.lineTo(x+7,97);ctx.lineTo(x,94);ctx.lineTo(x-7,97);ctx.closePath()
  ctx.fillStyle='#58ffff';ctx.strokeStyle='#112432';ctx.lineWidth=2;ctx.stroke();ctx.fill()
}
