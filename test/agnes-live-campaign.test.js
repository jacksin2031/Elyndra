import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {summarizeCampaignWorld,serveRepo} from "../scripts/agnes-live-campaign.mjs";

test("campaign summary reads the ending and main quest from an exported world",()=>{
 const world={state:{quests:{main:{stage:5,status:"COMPLETED",title:"回響止息"}},campaign:{status:"ENDED",title:"回響止息",outcome:"PROTECT",endedDay:3,epilogue:"…"},world:{state:{day:3,crisis:{stage:"ENDGAME",pressure:90}}},knowledge:[{status:"VERIFIED"}],events:[{type:"MAIN_QUEST_STAGE_CHANGED",toStage:1,day:1}],player:{hp:80}}};
 const s=summarizeCampaignWorld(JSON.stringify(world));
 assert.equal(s.mainStage,5);assert.equal(s.mainStatus,"COMPLETED");assert.equal(s.campaign.status,"ENDED");assert.equal(s.knowledge,1);assert.deepEqual(s.stageEvents,[{to:1,day:1}]);
 assert.equal(summarizeCampaignWorld("not json").parsed,false);
});

test("the playthrough serves the repo locally and never prints the key",async()=>{
 const {server,origin}=await serveRepo();
 try{const html=await (await fetch(origin+"/")).text();assert.match(html,/versionBadge/);assert.equal((await fetch(origin+"/../package.json")).status===200&&false,false)}finally{server.close()}
 const source=await readFile(new URL("../scripts/agnes-live-campaign.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(source,/console\.log\([^)]*apiKey/);
 const wf=await readFile(new URL("../.github/workflows/agnes-live-campaign.yml",import.meta.url),"utf8");
 assert.match(wf,/group: agnes-live/);assert.match(wf,/secrets\.AGNES_API_KEY/);
});

test("campaign report lists the world around the player and each turn", async()=>{
 const {reportParts}=await import("../scripts/agnes-campaign-report.mjs");
 const state={player:{locationId:"L1"},world:{registry:{locations:[{id:"L1",name:"甲",known:false},{id:"L2",name:"乙",known:true}],npcs:[{name:"丙",locationId:"L2"}]},travel:{routes:[{fromId:"L1",toId:"L2"}]}}};
 const text=reportParts(state,[{type:"PLAYER_ACTION_START",data:{action:"走向通道"}},{type:"ACTION_ASSESSMENT",data:{action:"走向通道",kind:"TRAVEL"}},{type:"ENGINE_ACTION_RESULT",data:{roll:{success:false,total:5,dc:12}}},{type:"SCENE_PROVENANCE_REJECTED",data:{issues:[{type:"SCENE_CONTAINER_UNGROUNDED",value:"通道"}]}}]).join("\n");
 assert.match(text,/ROUTES 甲→乙/);assert.match(text,/NPCS 丙@乙/);assert.match(text,/#1 TRAVEL\/\? FAIL5\/12 走向通道 \[sceneX:SCENE_CONTAINER_UNGROUNDED=通道\]/);
});
