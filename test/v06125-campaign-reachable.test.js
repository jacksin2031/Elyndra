import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/world-engine.js";
import {performAction} from "../src/game-engine.js";
import {applyTurnCandidate,matchPublicCanonFact} from "../src/adventure-engine.js";
import {createTimelinePacing,validateWorldTimeline} from "../src/world-timeline.js";
import {endgameReadiness} from "../src/crisis-engine.js";
import {endingJudgeEligible} from "../src/campaign-ending.js";
import {recordKnowledgeEvidence,recomputeCorroboration} from "../src/knowledge-model.js";
import {readFile} from "node:fs/promises";

const seed={genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:"",playHours:2};
const FACTS=["港口已被封鎖，所有船隻都不得出港。","城中的水井在三天前開始變苦。","北門守衛只在黃昏換班一次。","鐘樓的大鐘已經停擺七年。","市集的鹽價在一週內漲了三倍。","舊礦坑的入口被石塊從內側封死。"];

function world(){
 const s=newGame(seed),p=createTimelinePacing(2);
 const timeline=Array.from({length:p.majorEventCount},(_,i)=>({title:`事件${i+1}`,category:"WORLD_EVENT",earliestDay:Math.min(p.horizonDays,2+i%2),latestDay:p.horizonDays,directorTruth:`第${i+1}項大事件的隱藏因果。`,observableEffect:`第${i+1}項事件的可見變化。`,pressure:8}));
 const rep=validateWorldTimeline(timeline,p);s.world.timelinePacing=rep.pacing;s.world.timeline=rep.timeline;
 s.world.canon??={};s.world.canon.facts=FACTS.map((text,i)=>({id:`F-${i+1}`,type:"WORLD",visibility:"public",text}));
 s.world.registry.locations=[{id:"L-START",name:"陌生石室",type:"石室",description:"潮濕的石室，有兩條通道",known:false,region:"港城"},{id:"L-PORT",name:"港口廣場",type:"廣場",description:"封鎖中的港口",known:false,region:"港城"},{id:"L-WELL",name:"井邊小巷",type:"巷道",description:"水井旁的窄巷",known:false,region:"港城"}];
 s.world.registry.npcs=[{id:"N-1",name:"碼頭工人格倫",role:"碼頭工人",locationId:"L-PORT",alive:true,known:false}];
 s.world.travel={version:1,routes:[{id:"R1",fromId:"L-START",toId:"L-PORT",open:true,distanceKm:1,minutes:20},{id:"R2",fromId:"L-START",toId:"L-WELL",open:true,distanceKm:1,minutes:20}]};
 s.player.location="陌生石室";s.world.state.location="陌生石室";s.player.locationId="L-START";s.world.state.locationId="L-START";
 return s
}
function withRolls(seq,fn){const r=Math.random;let i=0;Math.random=()=>{const v=seq[i%seq.length];i++;return v};try{return fn()}finally{Math.random=r}}

test("a grounded observation that says what a public fact says verifies that fact; an unrelated one does not",()=>{
 const s=world();
 assert.equal(matchPublicCanonFact(s,"碼頭告示 碼頭告示寫著：港口封鎖，所有船隻禁止出港。")?.id,"F-1");
 assert.equal(matchPublicCanonFact(s,"鍋爐側壁有非標準刻痕，光芒隨齒輪轉動明滅。"),null);
});

test("two independent sources of different kinds that agree on a canon claim verify it",()=>{
 const s=world();
 recordKnowledgeEvidence(s,{title:"告示",text:"港口封鎖的告示",factId:"F-1",claimKey:"port",evidenceType:"DOCUMENT",sourceRef:{kind:"DOCUMENT",id:"D-1"},sourceIndependence:1});
 recordKnowledgeEvidence(s,{title:"工人",text:"工人說港口封鎖了",factId:"F-1",claimKey:"port",evidenceType:"TESTIMONY",sourceRef:{kind:"NPC",id:"N-1"},sourceIndependence:1});
 const r=recomputeCorroboration(s,"port");
 assert.equal(r.beliefState,"VERIFIED");
 assert.ok(s.knowledge.some(k=>k.factId==="F-1"&&k.status==="VERIFIED"));
});

test("a whole short game reaches the final stage without the AI naming canon ids, so the ending can be judged",()=>{
 const s=world(),success=[.99],rolls=[.99,.5,.2,.7,.1,.4,.85,.3];
 // Leave the unknown starting room along a passage, then talk to the one person at the harbor.
 withRolls(success,()=>performAction(s,"free","沿陌生石室可見的通道移動一小段，尋找出口"));
 assert.equal(s.player.locationId,"L-PORT");
 withRolls(success,()=>performAction(s,"free","向碼頭上的工人詢問港口為何封鎖"));
 assert.equal(s.world.registry.npcs[0].encountered,true);
 // Observations the AI reports from real sources, each echoing a public fact without naming its id.
 const observed=[["港口封鎖","碼頭告示寫著：港口已封鎖，所有船隻都不得出港。","LOCATION","L-PORT","READ"],["井水變苦","格倫說城中水井三天前開始變苦。","NPC","N-1","HEARD"],["守衛換班","格倫說北門守衛只在黃昏換班一次。","NPC","N-1","HEARD"],["鐘樓停擺","從廣場望去，鐘樓的大鐘停擺了，格倫說已經七年。","LOCATION","L-PORT","OBSERVED"],["鹽價上漲","格倫抱怨市集鹽價一週內漲了三倍。","NPC","N-1","HEARD"]];
 for(const [title,text,sourceKind,sourceId,evidenceType] of observed)applyTurnCandidate(s,{narrative:text,sceneTitle:"港口廣場",discoveries:[{title,text,sourceKind,sourceId,evidenceType}],suggestions:["觀察周圍"]},{action:"觀察周圍",roll:{success:true}});
 assert.equal(endgameReadiness(s).knowledgeReady,true);
 let stage=0;
 for(let turn=0;turn<400&&s.quests.main.stage<5;turn++){withRolls(rolls,()=>performAction(s,"free","觀察周圍"));stage=s.quests.main.stage}
 assert.equal(s.world.state.crisis.stage,"ENDGAME");
 assert.equal(stage,5);
 assert.equal(endingJudgeEligible(s,{success:true}),true);
});

test("the ending is judged on every way a turn can settle, not only when the foreground scene applies",async()=>{
 const app=await readFile(new URL("../app.js",import.meta.url),"utf8");
 const narration=app.slice(app.indexOf("function startNonblockingPlayerNarration"),app.indexOf("function removePersistedDeferredTurn"));
 assert.match(narration,/resolveCampaignEndingAfterTurn\(/);
 assert.ok((app.match(/resolveCampaignEndingAfterTurn\(/g)||[]).length>=6);
 assert.match(app,/createEndingJudgeQueue\(/); // verdicts run one at a time through a queue (v0.61.34)
});
