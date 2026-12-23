import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {validateSceneProvenance} from "../src/scene-provenance.js";
import {triggerDueTimelineEvents,createTimelinePacing,validateWorldTimeline} from "../src/world-timeline.js";
import {newGame} from "../src/world-engine.js";

test("a scene may name the kind of room the current place is (live Agnes run: 石室 inside a stone dwelling)",()=>{
 const scope={currentLocation:"裂石嶺·祭徒居所",locationDescription:"環形結界城內緣的狹小石室\n居所處於裂石嶺的環形結界內緣",action:"仔細檢視地面",actionKind:"OBSERVE",rollSuccess:true};
 assert.equal(validateSceneProvenance({narrative:"你蹲在石室地面邊緣，看見一道深灰的粉痕。"},scope).valid,true);
});

test("a person standing here is present though the player does not know their name yet",()=>{
 const scope={currentLocation:"裂石嶺·祭徒居所",presentNpcNames:["眼前的陌生人"],presentNpcCanonicalNames:["汲·裂石"],allNpcNames:["汲·裂石","棘·淵聲"]};
 assert.equal(validateSceneProvenance({narrative:"汲·裂石低聲回答你的問題。"},scope).valid,true);
 assert.equal(validateSceneProvenance({narrative:"棘·淵聲忽然走進來。"},scope).valid,false);
});

test("a world-scale timeline event still happens on its last day in a world whose danger is 3",()=>{
 const s=newGame({genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:"",playHours:2}),p=createTimelinePacing(2);
 const rows=Array.from({length:p.majorEventCount},(_,i)=>{const t=p.majorEventCount===1?0:i/(p.majorEventCount-1),earliest=Math.max(2,Math.round(2+t*(p.horizonDays-2)));return {title:`大事件${i+1}`,category:"WORLD_EVENT",earliestDay:earliest,latestDay:Math.min(p.horizonDays,earliest+2),directorTruth:`第${i+1}項大事件具有完整的隱藏世界因果。`,observableEffect:`時間到達後玩家會觀察到第${i+1}項事件的表面變化。`,pressure:8,impactScope:"WORLD"}});
 const rep=validateWorldTimeline(rows,p);assert.equal(rep.valid,true,String(rep.errors));
 s.world.timelinePacing=rep.pacing;s.world.timeline=rep.timeline;s.world.seedContract={...(s.world.seedContract||{}),danger:3};
 s.world.state.day=2;s.world.state.clock.day=2;
 const early=rep.timeline.filter(x=>x.latestDay>2).length===rep.timeline.length?triggerDueTimelineEvents(s):null;
 assert.equal(early,null,"held back during the early ramp");
 s.world.state.day=p.horizonDays;s.world.state.clock.day=p.horizonDays;
 assert.ok(triggerDueTimelineEvents(s),"an overdue world-scale event should trigger");
});

test("the state director is told how to confirm a public canon fact",async()=>{
 const src=await readFile(new URL("../src/ai-runtime-contracts.js",import.meta.url),"utf8");
 assert.match(src,/visibility 為 public 的某條事實，該 DISCOVER_FACT 使用 sourceKind "CANON"/);
});

test("in a world with only two public facts, both confirmed, the player can still face the crisis (live Agnes run)",async()=>{
 const {tickMainQuest}=await import("../src/quest-engine.js");
 const s=newGame({genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});
 s.world.canon={facts:[{id:"F-A",visibility:"public",text:"超自然統治階層與各聚落簽訂古老血契"},{id:"F-B",visibility:"public",text:"資源嚴重匱乏，平民必須接受分配"},{id:"F-H",visibility:"hidden",text:"隱藏真相"}]};
 s.knowledge=[{id:"K1",title:"常識",status:"VERIFIED",text:"超自然統治階層與各聚落簽訂古老血契",factId:"F-A",score:1},{id:"K2",title:"常識",status:"VERIFIED",text:"資源嚴重匱乏，平民必須接受分配",factId:"F-B",score:1}];
 s.world.registry.locations=[{id:"L1",name:"商鎮",known:true}];s.player.location="商鎮";s.world.state.location="商鎮";
 s.world.registry.npcs=[{id:"N1",name:"守望者",locationId:"L1",encountered:true,known:true,alive:true}];s.discoveries=5;
 s.world.state.crisis={stage:"CRISIS",pressure:70,history:[]};
 for(let i=0;i<5;i++){s.world.state.clock.totalMinutes+=10;tickMainQuest(s)}
 assert.equal(s.quests.main.stage,4);
});

test("resting with a length, in a safe spot or while tending wounds is a rest, not a skill check (live Agnes run: HP 1)",async()=>{
 const {isRestCommand}=await import("../src/action-phrases.js");
 for(const q of ["休息兩小時","找個安全的地方休息，處理傷口","先休息半小時","睡一覺"])assert.equal(isRestCommand(q),true,q);
 for(const q of ["休息站在哪裡","詢問守衛休息的時間"])assert.equal(isRestCommand(q),false,q);
 const {performAction}=await import("../src/game-engine.js");
 const s=newGame({genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});s.player.hp=1;s.player.maxHp=100;
 const r=performAction(s,"free","休息兩小時");assert.equal(r.deterministic,true);assert.ok(s.player.hp>1);
});

test("a badly hurt player is offered rest first, and the autotest player rests",async()=>{
 const {buildContextualActionSet}=await import("../src/contextual-actions.js");
 const {deterministicAutotestDecision}=await import("../src/ai-autotest.js");
 const s=newGame({genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});s.player.hp=1;s.player.maxHp=100;
 assert.equal(buildContextualActionSet(s,[]).primary[0]?.action,"找個地方休息");
 assert.equal(deterministicAutotestDecision({player:{hp:1,maxHp:100},suggestions:[]},[]).action,"找個地方休息");
 s.player.hp=90;assert.notEqual(buildContextualActionSet(s,[]).primary[0]?.action,"找個地方休息");
});

test("a timeline event with a free-text condition still happens, and an overdue event happens after its last day",async()=>{
 const s=newGame({genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:"",playHours:2}),p=createTimelinePacing(2);
 const rows=Array.from({length:p.majorEventCount},(_,i)=>{const t=i/(p.majorEventCount-1),earliest=Math.max(2,Math.round(2+t*(p.horizonDays-2)));return {title:`事件${i+1}`,category:"WORLD_EVENT",earliestDay:earliest,latestDay:Math.min(p.horizonDays,earliest+2),directorTruth:`第${i+1}項大事件具有完整的隱藏世界因果。`,observableEffect:`時間到達後玩家會觀察到第${i+1}項事件的表面變化。`,pressure:2,impactScope:"LOCAL",activationConditions:i===0?["玩家調查第七井"]:["EVENT:NEVER_HAPPENS"],cancelConditions:["玩家離開聚落"]}});
 const rep=validateWorldTimeline(rows,p);s.world.timelinePacing=rep.pacing;s.world.timeline=rep.timeline;
 s.world.state.day=p.horizonDays+1;s.world.state.clock.day=p.horizonDays+1;
 let n=0;while(triggerDueTimelineEvents(s))n++;
 assert.equal(n,rep.timeline.length);assert.ok(rep.timeline.every(x=>x.status==="TRIGGERED"));
});
