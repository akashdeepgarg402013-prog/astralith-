// Lightweight procedural audio. In vacuum engine/steps are transmitted cabin
// or suit vibration; there is no external wind. No media downloads required.
export function createSoundscape(){
 let ctx,master,engine,engineGain,wind,windGain,filter,enabled=false,alarmTime=0,stepDistance=0;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function init(){
  if(ctx)return;
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Context)return;
  ctx=new Context();master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination);
  engine=ctx.createOscillator();engine.type='sawtooth';engine.frequency.value=38;
  filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;
  engineGain=ctx.createGain();engineGain.gain.value=0;engine.connect(filter).connect(engineGain).connect(master);engine.start();
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);let brown=0;
  for(let i=0;i<data.length;i++){brown=(brown+(Math.random()*2-1)*.025)/1.025;data[i]=brown*4;}
  wind=ctx.createBufferSource();wind.buffer=buffer;wind.loop=true;const wf=ctx.createBiquadFilter();wf.type='lowpass';wf.frequency.value=650;
  windGain=ctx.createGain();windGain.gain.value=0;wind.connect(wf).connect(windGain).connect(master);wind.start();
 }
 function tone(hz,duration=.15,volume=.08,type='sine'){
  if(!enabled||!ctx||ctx.state!=='running')return;
  const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;
  o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(volume,now+.01);g.gain.exponentialRampToValueAtTime(.0001,now+duration);
  o.connect(g).connect(master);o.start();o.stop(now+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};
 }
 return {
  setEnabled(value){enabled=!!value;try{if(enabled){init();ctx?.resume();}else if(ctx){engineGain.gain.setTargetAtTime(0,ctx.currentTime,.03);windGain.gain.setTargetAtTime(0,ctx.currentTime,.03);ctx.suspend();}}catch{enabled=false;}return enabled&&!!ctx;},
  cue: tone,
  update(dt,s){
   if(!enabled||!ctx)return;
   const active=!s.paused,now=ctx.currentTime,ship=s.mode==='space'||s.transit;
   const throttle=clamp(s.throttle||0,0,1);
   engineGain.gain.setTargetAtTime((active&&ship)?(.025+throttle*.09):0,now,.12);
   engine.frequency.setTargetAtTime(34+throttle*42,now,.1);filter.frequency.setTargetAtTime(100+throttle*200,now,.12);
   windGain.gain.setTargetAtTime(active&&s.atmosphere?clamp((s.wind||0)/160,.015,.11):0,now,.4);
   if(!active)return;
   const danger=Math.max(s.heat/100,1-s.oxygen/100,1-s.integrity/100);
   alarmTime+=dt;
   if(danger>.72&&alarmTime>1.8-(danger-.72)*4){alarmTime=0;tone(s.oxygen<20?620:880,.14,.06,'triangle');}
   if(s.grounded&&s.walkSpeed>.15){stepDistance+=s.walkSpeed*dt;if(stepDistance>.75){stepDistance=0;tone(65,.07,.09,'triangle');}}else stepDistance=0;
  }
 };
}
