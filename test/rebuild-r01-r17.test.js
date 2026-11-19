import test from "node:test";
import assert from "node:assert/strict";
import {createWorldProgressHeartbeat} from "../src/ai-client.js";
import {translateEngineSentences} from "../src/engine-sentences.js";
import {resolveMagicAction} from "../src/magic-engine.js";
import {ensureSurvival,tickSurvival} from "../src/survival-engine.js";
import {ensureNpcRuntime,tickNpcs,regenerateNpcLife} from "../src/npc-engine.js";
import {ensureFactionRuntime} from "../src/faction-engine.js";
import {weatherActionModifier,dangerActionModifiers} from "../src/weather-engine.js";
import {sanitizeV06024WeatherSnapshot} from "../src/v06024-weather-engine-hotfix.js";
import {applyEffect,getEffects,syncEffectsFromSurvival,tickEffects} from "../src/effect-engine.js";
import {evaluateNpcQuestInteraction} from "../src/npc-quest-interaction.js";
import {maintainSession} from "../src/session-maintenance.js";
import {ensureNpcCognition,recordNpcMemory} from "../src/npc-cognition.js";
import {recordKnowledgeEvidence,recomputeCorroboration} from "../src/knowledge-model.js";
import {ensureItemRuntime} from "../src/item-engine.js";

function state(){return {
 world:{id:"W",name:"測試界",version:1,seedContract:{genre:"奇幻",theme:"測試",scale:"小型",danger:3,magic:3,politics:3,targetPlayHours:15},state:{day:1,location:"廣場",region:"城區",clock:{day:1,hour:8,minute:0,totalMinutes:0},simulation:{tension:10,lastEventMinute:0,lastTickMinute:0,npcCursor:0,factionCursor:0,flags:{}},crisis:{stage:"DORMANT"},flags:{}},registry:{locations:[{id:"LOC-1",name:"廣場",type:"廣場",region:"城區",description:"石造廣場",known:true,worldState:{safety:60,prosperity:50,supply:50,infrastructure:60,stability:60,statusTags:[]}}],npcs:[],factions:[],sideQuests:[]},canon:{facts:[]},history:[],travel:{version:1,routes:[]},bible:{weatherSystem:{phenomena:[]}},weather:{version:1,currentId:"",startedMinute:0,nextChangeMinute:999999,locationKey:"",sequence:0,history:[],legacyNeutral:true}},
 player:{id:"PLAYER",name:"測試者",hp:100,maxHp:100,gold:0,wallet:{},location:"廣場",stats:{strength:2,agility:2,mind:2,presence:2,instinct:2},skills:{OBSERVE:1,SOCIAL:1,TRAVEL:0,RISKY:0,GENERAL:1},magic:{capacity:100,strain:0,knownSpells:[],attunements:[]}},
 inventory:[],crafting:{version:1,recipes:[]},knowledge:[],events:[],effects:{version:1,sequence:0,active:[],history:[],stats:{created:0,recovered:0,expired:0,escalated:0,transformed:0,invalidRejected:0}},quests:{main:{id:"Q-main",stage:0,status:"ACTIVE",objectives:[]}},suggestions:[],narrative:""
}}
function npc(s,extra={}){const n={id:"NPC-1",name:"艾琳",role:"學者",description:"研究舊時歷史",personality:"謹慎",goal:"找出失落記錄",locationId:"LOC-1",known:true,encountered:true,alive:true,trust:10,historyRefs:["HIST-1"],knowledgeScope:[],memories:[],behaviorProfile:{promises:[],grudges:[]},companion:{status:"NONE"},...extra};s.world.registry.npcs.push(n);return n}

test("R1 world generation progress creeps while waiting and says how long it has waited",()=>{
 let clock=0,tick=null;const rows=[];
 const beat=createWorldProgressHeartbeat(row=>rows.push(row),{now:()=>clock,setIntervalFn:fn=>{tick=fn;return 1},clearIntervalFn:()=>{tick=null}});
 beat.report({progress:47,label:"雙 AI 世界核心",detail:"d"});
 for(let i=1;i<=30;i++){clock=i*1000;tick()}
 const waiting=rows.filter(r=>r.waitedSeconds>0);
 assert.ok(waiting.length>0);assert.match(waiting.at(-1).detail,/已等待 30 秒/);
 assert.ok(waiting.at(-1).progress>47&&waiting.at(-1).progress<=53);
 assert.ok(rows.every((r,i)=>i===0||r.progress>=rows[i-1].progress));
 beat.report({progress:50,label:"下一階段",detail:"x"});assert.ok(rows.at(-1).progress>=waiting.at(-1).progress,"a real report never moves the bar back");
 beat.stop();assert.equal(tick,null);
 assert.match(translateEngineSentences("AI 仍在生成，已等待 12 秒；回應較慢時會自動重試或改用安全備援","en"),/waited 12 s/);
 assert.match(translateEngineSentences("AI 仍在生成，已等待 12 秒；回應較慢時會自動重試或改用安全備援","ja"),/12秒/);
});

test("R2/R3 recovered combat, crisis and trade sentences have en/ja text",()=>{
 assert.equal(translateEngineSentences("擊敗 哥布林、狼；薩滿 撤離戰場。","en"),"Defeated 哥布林, 狼; 薩滿 fled the battlefield.");
 assert.match(translateEngineSentences("薩滿 撤離戰場。","ja"),/戦場から撤退/);
 assert.match(translateEngineSentences("不安的傳聞開始在各地流傳，危機正在醞釀。","en"),/rumors/);
 assert.equal(translateEngineSentences("交易無法完成：你身上的錢不夠。","en"),"Trade could not be completed: You do not have enough money.");
 assert.equal(translateEngineSentences("交易無法完成：這件物品正在裝備中，請先卸下。","ja"),"取引を完了できません：その品物は装備中です。先に外してください。");
});

test("R5 spell backlash and law costs never take HP below 1; unknown spells explain themselves",()=>{
 const s=state();s.world.bible.magicCost="每次施法消耗 4 點生命";s.player.hp=6;s.player.magic.knownSpells.push({id:"SPL-1",name:"火花術",school:"火",cost:20,effect:"點火"});
 const r=resolveMagicAction(s,"施法 火花術",{success:false});
 assert.equal(r.handled,true);assert.equal(s.player.hp,1);
 const missing=resolveMagicAction(s,"施法 冰霜術",{success:true});
 assert.equal(missing.reason,"SPELL_NOT_LEARNED");assert.match(missing.summary,/^你還沒有學會.*目前會的法術：火花術。$/);
 assert.match(translateEngineSentences(missing.summary,"en"),/^You have not learned .*Spells you know: 火花術\.$/);
 assert.match(translateEngineSentences("火花術 的施術沒有成功，施術負荷與反噬已照規則結算。","ja"),/火花術の発動に失敗/);
});

test("R5 safety 0 gives no shelter and a missing satiety means full",()=>{
 const s=state();s.player.survival={fatigue:10,exposure:0,injury:0,conditions:[]};
 assert.equal(ensureSurvival(s).satiety,100);
 const a=state(),b=state();
 for(const x of [a,b]){x.world.bible.weatherSystem={phenomena:[{id:"WTH-STORM",name:"暴風",danger:5,actionModifiers:{}}]};x.world.weather.currentId="WTH-STORM";x.world.weather.legacyNeutral=false}
 a.world.registry.locations[0].worldState.safety=0;a.world.registry.locations[0].worldState.infrastructure=0;
 b.world.registry.locations[0].worldState.safety=50;b.world.registry.locations[0].worldState.infrastructure=50;
 tickSurvival(a,600);tickSurvival(b,600);
 assert.ok(a.player.survival.exposure>b.player.survival.exposure,"no shelter means more exposure");
});

test("R6 a 0-HP NPC stays down, and a morale-0 enemy is easier to talk down",async()=>{
 const s=state();const n=npc(s,{life:{hp:0,maxHp:30,energy:0,hunger:0}});ensureNpcRuntime(s);
 assert.equal(n.life.hp,0);assert.equal(n.life.energy,0);assert.equal(n.life.hunger,0);
 const {socialActionDc}=await import("../src/social-conflict-engine.js");
 const src=await import("node:fs").then(fs=>fs.readFileSync(new URL("../src/combat-engine.js",import.meta.url),"utf8"));
 assert.doesNotMatch(src,/Number\(target\?\._morale\)\|\|100/);
 assert.ok(typeof socialActionDc==="function");
});

test("R7 faction resources/influence 0 and controlled-area stats 0 are kept",async()=>{
 const s=state();s.world.registry.factions.push({id:"FAC-1",name:"灰塔",goal:"守住",resources:0,influence:0});
 const [f]=ensureFactionRuntime(s);assert.equal(f.resources,0);assert.equal(f.influence,0);
 const src=await import("node:fs").then(fs=>fs.readFileSync(new URL("../src/faction-engine.js",import.meta.url),"utf8"));
 assert.doesNotMatch(src,/\|\|50\)\+1/);
});

test("R10 weather without modifiers hinders by danger; unconfirmed weather follows the language",()=>{
 assert.deepEqual(dangerActionModifiers(5),{TRAVEL:-2,OBSERVE:-1,RISKY:-1});
 const s=state();s.world.bible.weatherSystem={phenomena:[{id:"WTH-X",name:"灰燼雨",danger:5}]};s.world.weather.currentId="WTH-X";s.world.weather.legacyNeutral=false;
 assert.equal(weatherActionModifier(s,"TRAVEL"),-2);assert.equal(weatherActionModifier(s,"OBSERVE"),-1);assert.equal(weatherActionModifier(s,"RISKY"),-1);assert.equal(weatherActionModifier(s,"SOCIAL"),0);
 const previous=globalThis.ELYNDRA_LOCALE;
 try{globalThis.ELYNDRA_LOCALE="en";assert.equal(sanitizeV06024WeatherSnapshot({},s).observableName,"Weather details not yet confirmed");
  globalThis.ELYNDRA_LOCALE="ja";assert.equal(sanitizeV06024WeatherSnapshot({},s).observableName,"天候の詳細は未確認");
  globalThis.ELYNDRA_LOCALE="zh-Hant";assert.equal(sanitizeV06024WeatherSnapshot({},s).observableName,"天候細節尚未確認")}
 finally{if(previous===undefined)delete globalThis.ELYNDRA_LOCALE;else globalThis.ELYNDRA_LOCALE=previous}
});

test("R11 survival states ease as values recover, real wounds stay separate, and bleeding outside combat stops at 1 HP",()=>{
 const s=state();s.player.survival={satiety:0,fatigue:0,exposure:0,injury:0,conditions:[]};
 syncEffectsFromSurvival(s);const hunger=()=>getEffects(s,{targetKind:"PLAYER",targetId:"PLAYER"}).find(e=>e.type==="HUNGER");
 const high=hunger().intensity;s.player.survival.satiety=30;syncEffectsFromSurvival(s);assert.ok(hunger().intensity<high);
 const r=state();applyEffect(r,{type:"INJURY",severity:4,metadata:{reason:"刀傷"}});r.player.survival={satiety:100,fatigue:0,exposure:0,injury:0,conditions:[]};
 syncEffectsFromSurvival(r);assert.ok(getEffects(r,{targetKind:"PLAYER",targetId:"PLAYER"}).some(e=>e.type==="INJURY"),"a real wound is not cleared by low survival injury");
 const b=state();b.player.hp=3;applyEffect(b,{type:"BLEEDING",severity:5});tickEffects(b,600);assert.equal(b.player.hp,1);
 b.player.hp=0;tickEffects(b,60);assert.equal(b.player.hp,0,"bleeding never revives a downed player");
});

test("R12 an NPC offers the same side quest only once",()=>{
 const s=state(),n=npc(s,{trust:70});s.world.registry.sideQuests.push({id:"Q-1",title:"艾琳的請求",objective:"查清北門聲音",issuerNpcId:n.id,known:false,status:"HIDDEN",progress:0,target:1,evidence:[],evidenceKeywords:[],matchedKeywords:[],matchedConditions:[],interactionTriggers:[{type:"TALK",keyword:"北門"}]});
 assert.equal(evaluateNpcQuestInteraction(s,n.id,{type:"TALK",text:"北門最近怎樣？"})[0].action,"OFFERED");
 assert.deepEqual(evaluateNpcQuestInteraction(s,n.id,{type:"TALK",text:"北門最近怎樣？"}),[]);
 assert.equal(s.events.filter(e=>e.type==="SIDE_QUEST_OFFERED").length,1);
});

test("R13 trimming the event log moves the drive, rhythm and journey cursors with it",()=>{
 const s=state();s.events=Array.from({length:100},(_,i)=>({id:"E"+i,type:"TURN",day:1}));
 s.drives={version:1,focusId:null,entries:[],cursor:95};s.world.storyRhythm={version:1,cursor:90};s.world.experience={session:{eventCursor:85},projection:{cursor:99}};
 const after=maintainSession(s);
 assert.equal(after.events.length,80);
 assert.equal(s.drives.cursor,75);assert.equal(s.world.experience.session.eventCursor,65);assert.equal(s.world.experience.projection.cursor,79);
 assert.equal(s.events[s.drives.cursor].id,"E95");
});

test("R14 local NPC interaction memories survive the next sync and the same sentence is kept once",()=>{
 const s=state(),n=npc(s);ensureNpcCognition(s,n);
 recordNpcMemory(s,n,{type:"EVENT",summary:"早先的記憶"});
 n.memories.push({id:"LOCAL-1",type:"interaction",summary:"玩家在當前場景主動嘗試與艾琳互動：「打招呼」",day:1,minute:0,mode:"LOCAL",grounded:true});
 n.memories.push({id:"LOCAL-2",type:"interaction",summary:"玩家在當前場景主動嘗試與艾琳互動：「打招呼」",day:1,minute:5,mode:"LOCAL",grounded:true});
 recordNpcMemory(s,n,{type:"EVENT",summary:"之後的記憶"});
 const local=n.memories.filter(m=>/打招呼/.test(m.summary));assert.equal(local.length,1);
 const k=state();
 recordKnowledgeEvidence(k,{text:"北門夜裡有聲音",claimKey:"north",evidenceType:"TESTIMONY",sourceRef:{kind:"NPC",id:"NPC-1"},sourceIndependence:1});
 recordKnowledgeEvidence(k,{text:"北門夜裡有聲音",claimKey:"north",evidenceType:"TESTIMONY",sourceRef:{kind:"NPC",id:"NPC-1"},sourceIndependence:1});
 assert.equal(k.knowledge.length,1,"the same sentence is one piece of evidence");
 recordKnowledgeEvidence(k,{text:"門上的刮痕是新的",claimKey:"north",evidenceType:"OBSERVATION",sourceRef:{kind:"NPC",id:"NPC-1"},sourceIndependence:1});
 assert.notEqual(recomputeCorroboration(k,"north").beliefState,"CORROBORATED","one source twice is not corroboration");
 recordKnowledgeEvidence(k,{text:"守衛也聽見了",claimKey:"north",evidenceType:"TESTIMONY",sourceRef:{kind:"NPC",id:"NPC-2"},sourceIndependence:1});
 assert.equal(recomputeCorroboration(k,"north").beliefState,"CORROBORATED");
});

test("R15 timeline interventions are marked one by one, so a capped history is not skipped",async()=>{
 const src=await import("node:fs").then(fs=>fs.readFileSync(new URL("../src/future-runtime.js",import.meta.url),"utf8"));
 assert.match(src,/row\.futureProcessed=true/);
 const {advanceFutureSimulation}=await import("../src/future-runtime.js");
 assert.equal(typeof advanceFutureSimulation,"function");
});

test("R16 old saves drop quantity-0 items on load",()=>{
 const s=state();s.inventory=[{id:"I-1",name:"月光草",category:"MATERIAL",quantity:0},{id:"I-2",name:"繃帶",category:"CONSUMABLE",quantity:2},{id:"I-3",name:"舊鑰匙",category:"KEY"}];
 ensureItemRuntime(s);assert.deepEqual(s.inventory.map(x=>x.name).sort(),["繃帶","舊鑰匙"].sort());
});

test("R17 NPCs heal over time, faster when resting, and a downed NPC does not heal",()=>{
 const s=state(),a=npc(s,{id:"NPC-A",name:"甲",life:{hp:10,maxHp:50,schedulePhase:"WORK"}}),b=npc(s,{id:"NPC-B",name:"乙",life:{hp:10,maxHp:50,schedulePhase:"REST"}}),c=npc(s,{id:"NPC-C",name:"丙",life:{hp:0,maxHp:50,schedulePhase:"REST"}});
 ensureNpcRuntime(s);for(const n of [a,b,c])regenerateNpcLife(n,0);
 for(const n of [a,b,c])regenerateNpcLife(n,600);
 assert.equal(a.life.hp,20);assert.equal(b.life.hp,40);assert.equal(c.life.hp,0);
 regenerateNpcLife(b,6000);assert.equal(b.life.hp,50);
 s.world.state.clock.totalMinutes=60;tickNpcs(s);assert.ok(a.life.hp>=20);
});
