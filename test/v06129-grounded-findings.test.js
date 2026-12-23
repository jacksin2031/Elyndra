import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/world-engine.js";
import {tickMainQuest} from "../src/quest-engine.js";
import {endgameReadiness,investigationKnowledge,addCrisisPressure} from "../src/crisis-engine.js";

// Live Agnes run on v0.61.28: the player confirmed 7 findings about the mine and the gate in front of them,
// but none matched the wording of the world's three public lore facts, so the quest stayed at stage 3 and
// the crisis never reached its endgame, even at full pressure.
function liveWorld(){
 const s=newGame({genre:"東方幻想",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});
 s.world.canon={facts:[{id:"F-1",visibility:"public",text:"所有聚落依熱脈節點分布，宗教『長夜教廷』把持冰晶能源配給"},{id:"F-2",visibility:"public",text:"熱脈採掘點每深進一階梯，溫度遞降但冰晶純度上升"},{id:"F-3",visibility:"public",text:"微光聖物為教廷認可的能源儲存裝置"}]};
 s.world.registry.locations=[{id:"LOC-a",name:"觀測台",known:true},{id:"LOC-b",name:"採掘點",known:true}];s.player.location="觀測台";s.world.state.location="觀測台";
 s.world.registry.npcs=[{id:"N1",name:"燼輝四代",locationId:"LOC-a",encountered:true,known:true,alive:true}];
 return s;
}
const finding=(i,extra={})=>({id:`K${i}`,title:`發現${i}`,status:"CONFIRMED",beliefState:"SOURCE_CONFIRMED",text:`在採掘巷道確認到的第${i}條實地線索`,factId:null,sourceRef:{kind:"LOCATION",id:"LOC-b"},sources:["ENGINE_GROUNDED_LOCATION"],score:1,...extra});

test("grounded findings let the player face the crisis even when none matches the public lore's wording",()=>{
 const s=liveWorld();s.knowledge=[1,2,3,4,5,6,7].map(i=>finding(i));s.discoveries=7;s.player.knowledgeScore=7;
 s.world.state.crisis={stage:"CRISIS",pressure:100,history:[]};
 for(let i=0;i<5;i++){s.world.state.clock.totalMinutes+=10;tickMainQuest(s)}
 assert.equal(s.quests.main.stage,4,"stage 4 once the crisis is out and three findings are confirmed");
 const r=endgameReadiness(s);
 assert.equal(r.knowledgeReady,true,JSON.stringify(r));
});

test("unconfirmed observations, origin knowledge and ungrounded claims do not count as findings",()=>{
 const s=liveWorld();
 s.knowledge=[finding(1,{status:"UNCONFIRMED",beliefState:"UNCONFIRMED",score:0}),finding(2,{sourceRef:{kind:"ORIGIN",id:"ORIGIN"}}),finding(3,{sourceRef:null,sources:["DIRECT_OBSERVATION"]}),finding(4,{text:"短"})];
 s.player.knowledgeScore=4;
 assert.equal(investigationKnowledge(s).length,0);
 assert.equal(endgameReadiness(s).knowledgeReady,false);
});

test("a few grounded findings are not enough on their own: the bar still follows what the world can confirm",()=>{
 const s=liveWorld();s.knowledge=[finding(1),finding(2)];s.player.knowledgeScore=2;
 const r=endgameReadiness(s);
 assert.equal(r.knowledgeReady,false,"two findings are below the three-fact bar");
 s.world.state.crisis={stage:"CRISIS",pressure:100,history:[]};
 s.world.state.clock.totalMinutes+=10;tickMainQuest(s);
 assert.notEqual(s.quests.main.stage,4);
});

test("the crisis moves to its endgame at high pressure once the player has investigated enough",()=>{
 const s=liveWorld();s.knowledge=[1,2,3,4,5,6,7].map(i=>finding(i));s.player.knowledgeScore=7;
 s.world.state.crisis={stage:"CRISIS",pressure:84,lastStageDay:1,history:[]};
 const r=endgameReadiness(s);
 addCrisisPressure(s,5,"test");
 if(r.pacingReady)assert.equal(s.world.state.crisis.stage,"ENDGAME");
 else assert.equal(s.world.state.crisis.stage,"CRISIS","the pacing window still decides when");
});
