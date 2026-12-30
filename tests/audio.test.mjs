import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PASSED, PARK_LANE, carPoseAt } from '../src/drive-story.js';

class Recording {
  constructor(src) { this.src=src;this.paused=true;this.duration=3.7;this.events=new Map();this.plays=0; }
  addEventListener(name,fn) { const listeners=this.events.get(name)||new Set();listeners.add(fn);this.events.set(name,listeners); }
  removeEventListener(name,fn) { this.events.get(name)?.delete(fn); }
  emit(name) { [...this.events.get(name)||[]].forEach(fn=>fn()); }
  play() { this.plays++;this.paused=false;return this.reject?Promise.reject(new Error('blocked')):Promise.resolve(); }
  pause() { this.paused=true; }
}
globalThis.Audio=Recording;globalThis.document={hidden:false};globalThis.window={};
const {DriveAudio,throttleFor,airFor,passFor,AIR_MAX,PASS_MAX,MAX_GAIN,passingAir,rumbleFor,IDLE_GAIN,IDLE_RATE}=await import('../src/audio.js');
function setup(t,webAudio=true) {
  const sources=[],gain={gain:{value:0,setTargetAtTime(value){this.value=value;}},connect(){}};
  globalThis.document.hidden=false;
  globalThis.window=webAudio?{AudioContext:class {
    currentTime=0;resume(){return Promise.resolve();}suspend(){return Promise.resolve();}createGain(){return gain;}
    decodeAudioData(){return Promise.resolve({recording:true});}
    createBufferSource(){const source={playbackRate:{value:1,setTargetAtTime(value){this.value=value;}},connect(){},start(){this.started=true;},stop(){this.stopped=true;},disconnect(){}};sources.push(source);return source;}
  }}:{};
  t.mock.method(globalThis,'fetch',async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
  const engine=new DriveAudio();engine.setMuted(false);t.after(()=>engine.stop());return {engine,sources,gain};
}
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const run=(engine,speed,seconds,step=1/60)=>{for(let t=0;t<seconds;t+=step)engine.drive(speed,step);};

test('starting the drive settles into the idle hum, with no horn, ignition or rev clip',async t=>{
  const {engine,sources,gain}=setup(t);
  engine.start();await engine.playEngine();
  assert.equal(engine.hornSample.plays,0);assert.equal(sources.length,1);assert.equal(sources[0].loop,true);
  close(gain.gain.value,IDLE_GAIN);close(sources[0].playbackRate.value,IDLE_RATE);
});

test('road air is silent when stopped and grows with speed',()=>{
  assert.equal(airFor(0),0);assert.equal(airFor(NaN),0);let last=0;for(const v of [5,15,30,60,120]){assert.ok(airFor(v)>=last);last=airFor(v);}
});

test('a fast scroll never roars: wind levels off below the engine, and passing signs get quieter, not louder',()=>{
  assert.ok(airFor(1e4)<=AIR_MAX&&AIR_MAX<IDLE_GAIN);assert.ok(passFor(1,20)<=PASS_MAX&&PASS_MAX<MAX_GAIN*.4);
  assert.ok(passFor(1,200)<passFor(1,30)*.2);
});

test('the rush past a sign peaks as the camera reaches it, not before or after, and needs movement',()=>{
  const sign=PASSED.find(o=>o.strength===.55),level=d=>passingAir({listener:d,speed:30}).level;
  let best=0,at=0;for(let d=sign.d-40;d<=sign.d+40;d+=.25)if(level(d)>best){best=level(d);at=d;}
  assert.ok(Math.abs(at-sign.d)<.5,`peaks at ${at}, sign at ${sign.d}`);assert.ok(level(sign.d-35)<best*.02);
  assert.equal(passingAir({listener:sign.d,speed:0}).level,0,'a parked car hears no signs rush by');
  assert.ok(passingAir({listener:sign.d,speed:30}).pan>0,'roadside signs pass on the right');
  const truck=[{d:500,length:18,speed:27,pan:-.6}];assert.ok(passingAir({listener:500,speed:0,traffic:truck}).level>.5,'traffic is heard even when stopped');
  assert.ok(passingAir({listener:500,speed:0,traffic:truck}).pan<0,'and on the left');
  assert.ok(passingAir({listener:500,speed:27,traffic:truck}).level<.02,'a truck keeping pace alongside makes no rush');
});

test('the rumble strip sounds only while a tyre is on it and the car is moving',()=>{
  assert.equal(rumbleFor({x:0,speed:30}),0);assert.equal(rumbleFor({x:3.75,speed:30}),0);assert.equal(rumbleFor({x:PARK_LANE,speed:0}),0);
  assert.equal(rumbleFor({x:5.65,speed:20}),1);
  let crossed=0;for(let i=0;i<=200;i++){const t=i/200,x=carPoseAt(0,t).x;if(rumbleFor({x,speed:15}))crossed++;}
  assert.ok(crossed>5&&crossed<80,'heard once while merging off the shoulder');
});

test('indicator ticks follow the bulb, one per change',t=>{
  const {engine}=setup(t),ticks=[];engine.tick=on=>ticks.push(on);engine.active=true;
  for(const blink of [false,true,true,true,false,false,true,false])engine.frame({dt:1/60,speed:0,blink});
  assert.deepEqual(ticks,[true,false,true,false]);
});

test('the LiDAR sweep is heard only while the scan is spreading or retracting',t=>{
  const {engine}=setup(t);engine.frame({dt:1/60,speed:0,scan:0});assert.equal(engine.levels.sweep,0);
  engine.frame({dt:1/60,speed:0,scan:.02});assert.ok(engine.levels.sweep>.05);
  engine.frame({dt:1/60,speed:0,scan:.02});assert.equal(engine.levels.sweep,0);
});

test('scrolling revs the engine up; slowing fades it back to the idle hum, never to silence',async t=>{
  const {engine,sources,gain}=setup(t);engine.start();await engine.playEngine();
  run(engine,120,1.5);
  const revved=gain.gain.value;assert.ok(revved>.2,`revved gain ${revved}`);assert.ok(sources[0].playbackRate.value>1.05);
  // Rising is quick, falling is gradual: half a second after stopping it is still well above idle.
  run(engine,0,.5);assert.ok(gain.gain.value>IDLE_GAIN+(revved-IDLE_GAIN)*.4,'fades out gradually');
  run(engine,0,6);close(gain.gain.value,IDLE_GAIN,.003);close(sources[0].playbackRate.value,IDLE_RATE,.01);
  assert.ok(gain.gain.value>0,'the stopped car still hums');
  // Faster scrolling is louder than slower scrolling.
  run(engine,20,3);const slow=gain.gain.value;run(engine,90,3);assert.ok(gain.gain.value>slow);
  assert.equal(sources.length,1,'one continuous loop, never restarted');
});

test('throttle is monotone in speed and bounded',()=>{
  let previous=-1;for(const speed of [0,5,15,40,80,200,1000]){const v=throttleFor(speed);assert.ok(v>=previous&&v>=0&&v<=1);previous=v;}
  assert.equal(throttleFor(0),0);assert.equal(throttleFor(NaN),0);
});

test('mute silences the engine and horn; unmute restores the current level',async t=>{
  const {engine,gain}=setup(t);engine.start();await engine.playEngine();engine.horn();run(engine,60,2);const level=gain.gain.value;
  assert.equal(engine.toggleMute(),true);assert.equal(gain.gain.value,0);assert.ok(engine.clips.every(clip=>clip.muted));
  engine.horn();assert.equal(engine.hornSample.muted,true);
  engine.toggleMute();close(gain.gain.value,level,.003);
});

test('stop cancels in-flight loading and silences everything; a hidden tab pauses and resumes',async t=>{
  const {engine,sources,gain}=setup(t);engine.start();await engine.playEngine();
  engine.stop();assert.equal(gain.gain.value,0);assert.ok(sources[0].stopped);assert.ok(engine.clips.every(clip=>clip.paused));
  const delayed=new DriveAudio();let finish;delayed.prepareEngine=()=>new Promise(resolve=>{finish=resolve;});delayed.active=true;
  const pending=delayed.playEngine();delayed.stop();finish({recording:true});await pending;assert.equal(delayed.engineSource,undefined);
  engine.start();await engine.playEngine();engine.suspend();engine.wake();await engine.playEngine();assert.equal(sources.length,2);
});

test('without Web Audio the recording loops on an audio element, following the same level and pitch',async t=>{
  const {engine}=setup(t,false);engine.start();await engine.playEngine();await engine.playEngine();
  assert.equal(engine.engine.plays,1);assert.equal(engine.engine.loop,true);close(engine.engine.volume,IDLE_GAIN);
  run(engine,120,2);assert.ok(engine.engine.volume>.2);assert.ok(engine.engine.playbackRate>1.05);
});

test('the horn replays cleanly, has a duration fallback, and recovers when playback is blocked',async t=>{
  const {engine}=setup(t,false);engine.horn();const first=engine.hornSample;engine.horn();
  first.emit('ended');assert.equal(first.paused,true);assert.equal(engine.isHonking,true);
  const clip=engine.clip.bind(engine);engine.clip=src=>{const voice=clip(src);voice.reject=true;return voice;};
  engine.horn();await Promise.resolve();await Promise.resolve();assert.equal(engine.isHonking,false);
  engine.clip=clip;t.mock.timers.enable({apis:['setTimeout']});engine.horn();engine.hornSample.emit('loadedmetadata');t.mock.timers.tick(4300);assert.equal(engine.isHonking,false);
});

test('with the sound off the horn is silent, but the headlamps still flash twice, in time with the recording',t=>{
  const engine=new DriveAudio();t.after(()=>engine.stop());let now=1000;t.mock.method(performance,'now',()=>now);t.mock.timers.enable({apis:['setTimeout']});
  engine.horn();assert.equal(engine.hornSample.plays,0);const lit=[];for(const ms of [0,200,400,600,1500,1700]){now=1000+ms;lit.push(engine.flash);}
  assert.deepEqual(lit,[true,true,false,true,true,false]);t.mock.timers.tick(1900);assert.equal(engine.isHonking,false);
});

function pcmWave(file) {
  assert.equal(file.subarray(0,4).toString(),'RIFF');assert.equal(file.subarray(8,12).toString(),'WAVE');
  let format,data;
  for(let offset=12;offset+8<=file.length;) {
    const id=file.subarray(offset,offset+4).toString(),size=file.readUInt32LE(offset+4),start=offset+8;
    assert.ok(start+size<=file.length);
    if(id==='fmt ')format={encoding:file.readUInt16LE(start),channels:file.readUInt16LE(start+2),rate:file.readUInt32LE(start+4),bits:file.readUInt16LE(start+14)};
    if(id==='data')data=file.subarray(start,start+size);
    offset=start+size+(size%2);
  }
  assert.equal(format.encoding,1);assert.equal(format.bits,16);assert.ok(data);
  return {...format,samples:new Int16Array(data.buffer,data.byteOffset,data.length/2)};
}
test('the longer cruise recording has a level envelope and a continuous PCM seam',()=>{
  const {samples,channels,rate}=pcmWave(readFileSync('public/audio/engine-cruise.wav'));
  assert.ok(samples.length/channels/rate>6);assert.ok(samples.length/channels/rate<12);
  const block=Math.round(rate*.1)*channels,levels=[];
  for(let i=0;i+block<=samples.length;i+=block){let sum=0;for(let j=i;j<i+block;j++)sum+=samples[j]**2;levels.push(Math.sqrt(sum/block));}
  const mean=levels.reduce((a,b)=>a+b)/levels.length;
  const deviation=Math.sqrt(levels.reduce((sum,value)=>sum+(value-mean)**2,0)/levels.length);
  assert.ok(deviation/mean<.15);assert.ok(levels[0]>mean*.75&&levels.at(-1)>mean*.75);
  let steps=0,seam=0;for(let i=channels;i<samples.length;i++)steps+=(samples[i]-samples[i-channels])**2;
  for(let c=0;c<channels;c++)seam+=(samples[c]-samples[samples.length-channels+c])**2;
  assert.ok(Math.sqrt(seam/channels)/Math.sqrt(steps/(samples.length-channels))<3);
});
