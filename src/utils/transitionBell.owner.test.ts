import assert from "node:assert/strict";
import test from "node:test";
import {fadeOutTransitionBell, MEDITATION_BELL_CONFIG, playTransitionBell, primeTransitionBell} from "./transitionBell";

class Param {
  value=0;
  calls: Array<[string,number,number]>=[];
  setValueAtTime(v:number,t:number){this.value=v;this.calls.push(["set",v,t]);}
  linearRampToValueAtTime(v:number,t:number){this.calls.push(["linear",v,t]);}
  exponentialRampToValueAtTime(v:number,t:number){this.calls.push(["exp",v,t]);}
  cancelScheduledValues(t:number){this.calls.push(["cancel",0,t]);}
}
class Node {
  gain=new Param();frequency=new Param();Q=new Param();stops:number[]=[];
  connect(){return this}
  start(){}
  stop(t:number){this.stops.push(t)}
}
class Context {
  static instance: Context;
  state="suspended";currentTime=1;destination={};
  gains:Node[]=[];oscillators:Node[]=[];
  resolve!:()=>void;
  resuming=new Promise<void>(res=>{this.resolve=()=>{this.state="running";res()}});
  constructor(){Context.instance=this}
  resume(){return this.resuming}
  createBiquadFilter(){return new Node()}
  createGain(){const n=new Node();this.gains.push(n);return n}
  createOscillator(){const n=new Node();this.oscillators.push(n);return n}
}

test("shared WebAudio owner cleanup cancels pending resume, preserves a natural attack, scales gain and cannot stop another player",async()=>{
  const prior=(globalThis as any).window;
  (globalThis as any).window={AudioContext:Context,setTimeout:()=>1,clearTimeout:()=>{}};
  try{
    const owner=Symbol("original");
    primeTransitionBell();
    assert.ok(playTransitionBell({owner,volume:.4}));
    const ctx=Context.instance;
    fadeOutTransitionBell(.2,owner);
    ctx.resolve();await Promise.resolve();await Promise.resolve();
    assert.equal(ctx.oscillators.length,0,"paused before unlock: no delayed bell");
    assert.ok(playTransitionBell({owner,volume:.4}));
    const firstMaster=ctx.gains[0];
    const peak=MEDITATION_BELL_CONFIG.masterGain*.4;
    assert.ok(firstMaster.gain.calls.some(([kind,value])=>kind==="linear"&&value===peak));
    fadeOutTransitionBell(MEDITATION_BELL_CONFIG.blendOutSeconds,owner);
    assert.ok(firstMaster.gain.calls.some(([kind,value,time])=>kind==="set"&&value===peak&&time===ctx.currentTime+MEDITATION_BELL_CONFIG.attackSeconds));
    const stops=ctx.oscillators[0].stops.length;
    fadeOutTransitionBell(.2,owner);
    assert.equal(ctx.oscillators[0].stops.length,stops+1,"cleanup shortens ongoing blend");
    const dock=Symbol("dock");
    assert.ok(playTransitionBell({owner:dock}));
    const dockOsc=ctx.oscillators[MEDITATION_BELL_CONFIG.partials.length];
    const dockStops=dockOsc.stops.length;
    fadeOutTransitionBell(.2,owner);
    assert.equal(dockOsc.stops.length,dockStops,"old native player cannot stop Dock bell");
    fadeOutTransitionBell(.2,dock);
    assert.equal(dockOsc.stops.length,dockStops+1);
  }finally{(globalThis as any).window=prior}
});
