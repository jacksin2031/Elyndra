import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/world-engine.js";
import {buildResolutionOutcome} from "../src/resolution-engine.js";
import {commitResolutionConsequences,consequenceEffectsFor,noteTurnQuietness,primeStallBreaker,QUIET_TURN_LIMIT,advanceOpeningClock,OPENING_CLOCK_SEGMENTS} from "../src/consequence-engine.js";
import {ensureSurvival} from "../src/survival-engine.js";
import {ensureWorldSimulation,tickWorld} from "../src/world-simulation.js";
import {buildTurnOutcomeKernel} from "../src/turn-outcome.js";
import {sceneNarratorSystem} from "../src/ai-runtime-contracts.js";

const seed={genre:"黑暗奇幻",theme:"世界輪迴",scale:"中型",danger:4,magic:4,politics:3,prompt:"測試世界",playHours:15};
const roll=(over={})=>({success:true,grade:"SUCCESS",natural:12,total:13,dc:12,profile:{kind:"RISKY"},...over});
function game(){const s=newGame(seed);ensureSurvival(s);ensureWorldSimulation(s);return s}

test("success with cost commits real fatigue and injury for forceful approaches",()=>{
 const s=game(),r=buildResolutionOutcome({roll:roll(),intent:{approach:"FORCE",risk:"HIGH"}});
 assert.equal(r.tier,"SUCCESS_WITH_COST");
 const before={...s.player.survival},out=commitResolutionConsequences(s,r,{kind:"RISKY"});
 assert.ok(s.player.survival.fatigue>before.fatigue);
 assert.ok(s.player.survival.injury>before.injury);
 assert.ok(r.costs.every(c=>c.committed===true));
 assert.match(out.summary,/^本回合已確實成立的後果：.*疲勞/);
});

test("committing twice does not double charge the same resolution",()=>{
 const s=game(),r=buildResolutionOutcome({roll:roll(),intent:{approach:"FORCE"}});
 commitResolutionConsequences(s,r);const after=s.player.survival.fatigue;
 commitResolutionConsequences(s,r);
 assert.equal(s.player.survival.fatigue,after);
});

test("critical failure raises world tension and plain failure still costs time",()=>{
 const s=game(),crit=buildResolutionOutcome({roll:roll({success:false,grade:"CRITICAL_FAILURE",natural:1,total:2}),intent:{approach:"STEALTH"}});
 const tension=s.world.state.simulation.tension;commitResolutionConsequences(s,crit);
 assert.ok(s.world.state.simulation.tension>tension);
 const fail=buildResolutionOutcome({roll:roll({success:false,grade:"FAILURE",total:8}),intent:{}});
 assert.equal(fail.tier,"FAILURE_WITH_OPPORTUNITY");
 assert.ok(consequenceEffectsFor(fail).minutes>0);
});

test("first day injury from consequences never exceeds the newbie ceiling",()=>{
 const s=game();s.world.state.day=1;
 for(let i=0;i<10;i++)commitResolutionConsequences(s,buildResolutionOutcome({roll:roll({success:false,grade:"CRITICAL_FAILURE",natural:1,total:2}),intent:{approach:"FORCE"}}));
 assert.ok(s.player.survival.injury<=50);
});

test("strong success commits nothing",()=>{
 const s=game(),r=buildResolutionOutcome({roll:roll({total:20}),intent:{approach:"FORCE"}});
 assert.equal(r.tier,"STRONG_SUCCESS");
 assert.deepEqual(commitResolutionConsequences(s,r).changes.filter(c=>c.stat!=="openingClock"),[]);
});

test("opening clock fills every turn on day one and erupts into a visible world event",()=>{
 const s=game();s.world.state.day=1;delete s.world.state.openingClock;
 let last;for(let i=0;i<OPENING_CLOCK_SEGMENTS;i++)last=commitResolutionConsequences(s,buildResolutionOutcome({roll:roll(),intent:{approach:"FINESSE"}}));
 assert.equal(last.opening.status,"ERUPTED");
 assert.match(last.summary,/開場異常已經惡化爆發/);
 assert.ok(s.events.some(e=>e.subtype==="OPENING_CLOCK_ERUPTED"&&e.visibility==="OBSERVABLE"));
 assert.equal(advanceOpeningClock(s,{tier:"SUCCESS_WITH_COST"}),null);
});

test("a critical success defuses the opening clock and later days never start one",()=>{
 const s=game();s.world.state.day=1;delete s.world.state.openingClock;
 assert.equal(advanceOpeningClock(s,{tier:"CRITICAL_SUCCESS"}).status,"DEFUSED");
 const later=game();later.world.state.day=3;delete later.world.state.openingClock;
 assert.equal(advanceOpeningClock(later,{tier:"SUCCESS_WITH_COST"}),null);
});

test("after several quiet turns the next world tick is forced to produce an event",()=>{
 const s=game();
 for(let i=0;i<QUIET_TURN_LIMIT;i++)noteTurnQuietness(s,{changed:false});
 assert.equal(primeStallBreaker(s),true);
 const event=tickWorld(s);
 assert.ok(event,"forced tick should emit an event");
 assert.equal(s.world.state.simulation.flags.forceEvent,false);
});

test("turn kernel carries committed consequences to the scene narrator",()=>{
 const summary="本回合已確實成立的後果：疲勞 +8";
 const k=buildTurnOutcomeKernel({action:"撞開木門",roll:roll(),snapshot:{recentEvents:[{type:"PLAYER_ACTION",action:"撞開木門",summary}]}});
 assert.equal(k.committedConsequences,summary);
 assert.match(k.confirmedOutcome,/疲勞 \+8/);
 assert.match(sceneNarratorSystem(),/committedConsequences/);
});

test("world generation prompts ask for time pressure, dilemmas, NPC leverage and a reversible truth",async()=>{
 const {readFileSync}=await import("node:fs");
 const src=readFileSync(new URL("../src/ai-client.js",import.meta.url),"utf8");
 for(const phrase of ["這個異常必須帶有時間壓力","支線必須是兩難","握有一個玩家可以交換、利用或揭穿的籌碼","與其他群體利益衝突的具體計畫","能翻轉某條 publicFact 的意義","必須同時評估趣味性"])assert.ok(src.includes(phrase),phrase);
});
