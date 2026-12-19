// The soundtrack is synthesised locally. No sound starts before user input.
export class Sound {
  constructor(){this.ctx=null;this.on=true;this.last=0;this.nextNote=0;this.part=0}
  session(type){
    // iOS routes the default Web Audio session as ambient audio. Request
    // media playback while the player has opted into game audio.
    try{
      const session=navigator.audioSession
      if(session&&session.type!==type)session.type=type
    }catch{} // Older engines have no writable audio session.
  }
  unlock(){
    if(!this.on)return
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    this.session('playback')
    try{
      const init=!this.ctx||this.ctx.state==='closed'
      if(init)this.ctx=new Context()
      const c=this.ctx
      if(init||c.state!=='running'){
        // Run both operations in the gesture, before any awaited work.
        // Safari also reports 'interrupted' after a phone call or tab change.
        c.resume().catch(()=>{})
        const prime=c.createBufferSource()
        prime.buffer=c.createBuffer(1,1,c.sampleRate)
        prime.connect(c.destination)
        prime.start(0)
      }
      if(init)this.connect(c)
    }catch{
      this.ctx?.close().catch(()=>{})
      this.ctx=null
      this.session('auto')
    }
  }
  connect(c){
    this.nextNote=0
    this.master=c.createGain();this.master.gain.value=.46;this.master.connect(c.destination)
    const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
    const data=buf.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const noise=c.createBufferSource()
    noise.buffer=buf;noise.loop=true
    this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=250
    this.hum=c.createGain();this.hum.gain.value=0
    noise.connect(this.filter).connect(this.hum).connect(this.master)
    noise.start()
    this.motor=c.createOscillator()
    this.motor.type='triangle';this.motor.frequency.value=44
    this.power=c.createGain();this.power.gain.value=0
    this.motor.connect(this.power).connect(this.master)
    this.motor.start()
  }
  toggle(value){
    this.on=value
    if(value)this.unlock()
    else this.session('auto')
    if(this.ctx)this.master.gain.setTargetAtTime(value?.46:0,this.ctx.currentTime,.025)
  }
  test(){
    // Rebuild a stalled output graph on an explicit user request.
    this.ctx?.close().catch(()=>{})
    this.ctx=null
    this.session('auto')
    this.unlock()
    for(const [i,hz] of [523,659,784].entries())this.tone(hz,hz,.52,.28,i*.16,'triangle')
  }
  tone(start,end,duration,vol,delay=0,type='sine',attack=.012){
    if(!this.ctx||!this.on)return
    const c=this.ctx,t=c.currentTime+delay
    const osc=c.createOscillator(),gain=c.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(start,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    gain.gain.setValueAtTime(.00005,t)
    gain.gain.exponentialRampToValueAtTime(vol,t+attack)
    gain.gain.exponentialRampToValueAtTime(.00005,t+duration)
    osc.connect(gain).connect(this.master)
    osc.start(t);osc.stop(t+duration+.04)
  }
  event(type){
    const fx={
      laser:()=>{this.tone(1240,198,.158,.09,0,'triangle');this.tone(740,120,.134,.12,.014)},
      hit:()=>this.tone(360,128,.17,.16,.027,'triangle'),
      destroy:()=>{this.tone(180,41,.4,.29,.025,'triangle');this.tone(782,1476,.31,.12,.07)},
      start:()=>[220,329.63,440,659.25].forEach((n,i)=>this.tone(n,n,1,.19,i*.093)),
      warning:()=>{this.tone(360,280,.14,.08);this.tone(360,280,.17,.09,.16)},
      damage:()=>{this.tone(144,34,.54,.42,0,'triangle');this.tone(73,20,.45,.52)},
      cleared:()=>[392,494,587,784,988].forEach((n,i)=>this.tone(n,n,.76,.21,i*.074)),
      repair:()=>[523,785,1047].forEach((n,i)=>this.tone(n,n,.68,.17,i*.08)),
      chip:()=>this.tone(160,48,.18,.14,.012,'triangle'),
      crack:()=>this.tone(305,94,.15,.13,.01,'triangle'),
      shatter:()=>{this.tone(184,58,.24,.25);this.tone(1060,1670,.18,.09,.025)},
      skim:()=>this.tone(380,1130,.3,.15),
      reroute:()=>[440,660,880].forEach((n,i)=>this.tone(n,n,.44,.15,i*.071)),
      routed:()=>this.tone(587,880,.24,.14),
      shield:()=>this.tone(493,1480,.6,.22),
      block:()=>this.tone(612,126,.39,.27,0,'triangle'),
      sweep:()=>this.tone(880,1760,.5,.17),
      roll:()=>{this.tone(165,920,.32,.19,.01,'triangle');this.tone(732,164,.41,.14,.09)},
      rapid:()=>[440,660,880,1320].forEach((n,i)=>this.tone(n,n*1.1,.22,.14,i*.07)),
      formation:()=>[659,988,1318].forEach((n,i)=>this.tone(n,n,.37,.14,i*.085)),
      intensify:()=>{this.tone(98,49,.65,.27,0,'triangle');this.tone(147,74,.48,.2,.16,'triangle')},
      split:()=>this.tone(926,250,.21,.11,.01,'triangle'),
      battle:()=>[147,220,293].forEach((n,i)=>this.tone(n,n,1,.28,i*.19,'triangle')),
      won:()=>[294,370,440,587,740,880,1175].forEach((n,i)=>this.tone(n,n,1.58,.24,i*.13)),
      lost:()=>[220,196,147,110].forEach((n,i)=>this.tone(n,n*.8,1,.25,.18*i)),
      click:()=>this.tone(610,740,.13,.08)
    }
    fx[type]?.()
  }
  hush(){
    if(!this.ctx)return
    this.power.gain.setTargetAtTime(0,this.ctx.currentTime,.05)
    this.hum.gain.setTargetAtTime(0,this.ctx.currentTime,.05)
  }
  update(m){
    if(!this.ctx||!this.on||m.state!=='run')return
    const t=this.ctx.currentTime
    const pace=m.speed/31
    this.motor.frequency.setTargetAtTime(40+77*pace+(m.phase?36:0),t,.1)
    this.power.gain.setTargetAtTime(.024+.057*pace,t,.08)
    this.filter.frequency.setTargetAtTime(250+pace**2*1900,t,.11)
    this.hum.gain.setTargetAtTime(.18+pace*.12,t,.1)
    if(m.flow<this.last){
      this.tone(87,37,.38,.38)
      this.tone(79,40,.28,.27,.215)
    }
    this.last=m.flow
    if(t>this.nextNote){
      const bass=[73.42,65.41,55,49][Math.floor(this.part/4)%4]
      if(this.part%4===0){
        this.tone(bass,bass,4,.123,0,'sine',.34)
        this.tone(bass*3,bass*3.003,4,.049,0,'sine',.46)
      }
      const note=bass*[4,6,8,6,4,6,9,8][this.part%8]
      this.tone(note,note,1.54,.044,.01,'sine',.076)
      const beat=m.phase?.42-.009*m.level-.054*(m.body.stage-1):m.offRoute?.39:.64
      if(m.phase&&m.body.stage>1)this.tone(bass*2,bass*.7,.21,.11,0,'triangle')
      this.nextNote=t+beat;this.part++
    }
  }
}
