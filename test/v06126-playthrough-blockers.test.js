import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {migrateSave} from "../src/storage.js";
import {performAction} from "../src/game-engine.js";
import {applyTurnCandidate} from "../src/adventure-engine.js";
import {endgameReadiness,endgameKnowledgeRequirement} from "../src/crisis-engine.js";
import {isNpcPresent} from "../src/world-registry.js";
import {applyCampaignEnding,campaignEnded,endingJudgeEligible} from "../src/campaign-ending.js";
import {validateSaveState} from "../src/state-validator.js";

const load=name=>{const raw=JSON.parse(readFileSync(new URL(`./fixtures/test-worlds/feature-test-${name}.elyndra`,import.meta.url),"utf8"));return migrateSave(raw.state||raw)};
const publicFacts=s=>(s.world.canon?.facts||[]).filter(f=>String(f.visibility).toLowerCase()==="public");
const here=s=>s.world.registry.locations.find(l=>l.name===s.player.location);
function observe(s,text,title){applyTurnCandidate(s,{narrative:text,sceneTitle:s.player.location,discoveries:[{title,text,sourceKind:"LOCATION",sourceId:here(s).id,evidenceType:"OBSERVED"}],suggestions:["觀察周圍"]},{action:"觀察周圍",roll:{success:true}})}

test("an observation grounded to the current place by its real id is kept, not stripped as a system label (LOC-uuid)",()=>{
 const s=load("town"),fact=publicFacts(s).find(f=>!s.knowledge.some(k=>k.factId===f.id&&k.status==="VERIFIED"));
 assert.match(here(s).id,/^LOC-[0-9a-f-]{36}$/);
 observe(s,"這裡可見："+fact.text,"告示");
 const row=s.knowledge.at(-1);
 assert.equal(row.status,"VERIFIED");assert.equal(row.factId,fact.id);assert.equal(row.sourceRef?.id,here(s).id);
});

test("the endgame bar follows what the world can confirm: a world with four public facts asks for less than 10 points",()=>{
 const s=load("town"),need=endgameKnowledgeRequirement(s,s.knowledge.filter(k=>k.status==="VERIFIED"));
 assert.ok(need.score<10&&need.score>=2,`score ${need.score}`);assert.equal(need.knowledge,3);
 const rich={world:{canon:{facts:Array.from({length:8},(_,i)=>({id:"F"+i,visibility:"public",text:"事實"+i}))}}};
 assert.deepEqual(endgameKnowledgeRequirement(rich,[]),{score:10,knowledge:3});
});

test("the fixture town plays from the first stage to the AI-judged ending, then saves, loads and plays on",()=>{
 const s=load("town"),facts=publicFacts(s);let next=0;
 for(let t=0;t<600&&s.quests.main.stage<5;t++){
  const npc=s.world.registry.npcs.find(n=>isNpcPresent(s,n)&&n.companion?.status!=="ACTIVE");
  performAction(s,"free",t%5===0&&npc?`向${npc.name}詢問最近的傳聞`:"觀察周圍");
  if(t%7===3&&next<facts.length){const f=facts[next++];observe(s,"這裡可見："+f.text,"觀察"+next)}
 }
 assert.equal(s.quests.main.stage,5);assert.equal(s.world.state.crisis.stage,"ENDGAME");assert.equal(endgameReadiness(s).ready,true);
 assert.equal(endingJudgeEligible(s,{success:true}),true);
 assert.equal(applyCampaignEnding(s,{resolved:true,confidence:.9,outcome:"VICTORY",title:"灰燼散去",epilogue:"你在遺跡深處找到了真相，灰燼守望終於放下武器，試煉鎮的居民第一次在晴朗的早晨走上街頭，迎接新的一天。",reason:"r"},{action:"揭露真相"}),true);
 assert.equal(validateSaveState(s).valid,true);
 const loaded=migrateSave(JSON.parse(JSON.stringify(s)));
 assert.equal(campaignEnded(loaded),true);assert.equal(loaded.quests.main.status,"COMPLETED");
 for(let t=0;t<20;t++)performAction(loaded,"free","觀察周圍");
 assert.equal(loaded.quests.main.status,"COMPLETED");assert.equal(campaignEnded(loaded),true);
});
