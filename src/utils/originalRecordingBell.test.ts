import assert from "node:assert/strict";
import test from "node:test";
import {createOriginalRecordingBell} from "./originalRecordingBell";
import {MEDITATION_BELL_CONFIG} from "./transitionBell";

function fixture(available=true) {
  const log: Array<{kind:string;value?:unknown;owner?:symbol}> = [];
  const frames=new Map<number,FrameRequestCallback>();
  let nonce=0;
  let now=0;
  const audio={currentTime:0,seeking:false,muted:false,volume:0.65};
  const deps={
    prime:()=>{log.push({kind:"prime"})},
    play:(opts?:{muted?:boolean;volume?:number;owner?:symbol})=>{
      log.push({kind:"play",value:opts?.volume,owner:opts?.owner});
      return available;
    },
    fade:(value?:number,owner?:symbol)=>{log.push({kind:"fade",value,owner})},
    requestFrame:(cb:FrameRequestCallback)=>{frames.set(++nonce,cb);return nonce},
    cancelFrame:(id:number)=>{frames.delete(id)},
    now:()=>now,
  };
  const step=(time:number)=>{now=time; for (const [id,cb] of [...frames]){frames.delete(id);cb(now)}};
  return {audio,controller:createOriginalRecordingBell(deps),deps,log,frames,step};
}

test("first native play rings one scaled bell and gently blends back to user's volume",()=>{
  const {audio,controller,log,step,frames}=fixture();
  controller.prime(audio,false);
  assert.equal(log[0].kind,"prime");
  controller.play(audio,false);
  assert.equal(log.filter(x=>x.kind==="play").length,1);
  assert.equal(log.find(x=>x.kind==="play")?.value,0.65);
  assert.equal(audio.volume,0.65*.08);
  controller.playing(audio);
  const fade=log.find(x=>x.kind==="fade");
  assert.equal(fade?.value,MEDITATION_BELL_CONFIG.blendOutSeconds);
  assert.equal(fade?.owner,log.find(x=>x.kind==="play")?.owner);
  step(390); assert.ok(audio.volume>0.05&&audio.volume<0.65);
  step(780); assert.equal(audio.volume,0.65); assert.equal(frames.size,0);
  controller.stop(); controller.play(audio,false); controller.playing(audio);
  assert.equal(log.filter(x=>x.kind==="play").length,1);
});

test("seek, mute, zero volume, pre-existing Dock playback, and unavailable WebAudio do not ring or alter playback",()=>{
  for(const kind of ["seek","later","mute","zero","dock","unavailable"]){
    const {audio,controller,log,frames}=fixture(kind!=="unavailable");
    if(kind==="seek") controller.seeking();
    if(kind==="later") audio.currentTime=10;
    if(kind==="mute") audio.muted=true;
    if(kind==="zero") audio.volume=0;
    const volume=audio.volume;
    controller.play(audio,kind==="dock");controller.playing(audio);
    assert.equal(audio.volume,volume,kind);
    assert.equal(frames.size,0,kind);
    assert.equal(log.filter(x=>x.kind==="play").length,kind==="unavailable"?1:0,kind);
  }
});

test("pause, seek, route/ended cleanup restore volume and stop only this recording; a new recording gets a new one",()=>{
  const {audio,controller,log,frames,step,deps}=fixture();
  controller.play(audio,false);controller.playing(audio);step(200);
  const owner=log.find(x=>x.kind==="play")?.owner;
  controller.stop();
  assert.equal(audio.volume,.65);assert.equal(frames.size,0);
  assert.equal(log.at(-1)?.owner,owner);assert.equal(log.at(-1)?.value,.2);
  controller.play(audio,false);assert.equal(log.filter(x=>x.kind==="play").length,1);
  const next=createOriginalRecordingBell(deps);next.play(audio,false);assert.notEqual(log.at(-1)?.owner,owner);
  next.seeking();assert.equal(audio.volume,.65); assert.equal(frames.size,0);
});

test("native mute and user volume changes during fade win over the animation",()=>{
  const muted=fixture();muted.controller.play(muted.audio,false);muted.controller.playing(muted.audio);
  muted.audio.muted=true;muted.controller.volumeChanged(muted.audio);
  assert.equal(muted.audio.volume,.65);assert.equal(muted.audio.muted,true);assert.equal(muted.frames.size,0);
  const changed=fixture();changed.controller.play(changed.audio,false);changed.controller.playing(changed.audio);
  changed.audio.volume=.3;changed.controller.volumeChanged(changed.audio);
  changed.step(1000);assert.equal(changed.audio.volume,.3);assert.equal(changed.frames.size,0);
});
