import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {appImport} from "../scripts/browser-import-map.mjs";
import {buildTestWorld} from "../scripts/build-test-world.mjs";
import {migrateSave} from "../src/storage.js";
import {endingJudgeEligible,acceptEndingVerdict,applyCampaignEnding,normalizeEndingVerdict,campaignSummary} from "../src/campaign-ending.js";
import {autotestStopReason} from "../src/ai-autotest.js";

function climaxWorld(){const s=migrateSave(buildTestWorld("town"));s.quests.main.stage=5;s.quests.main.status="CLIMAX";s.world.state.crisis={stage:"ENDGAME",pressure:90,lastStageDay:1,history:[]};return s}
const verdict={resolved:true,confidence:.86,outcome:"PROTECT",endingTitle:"回響止息",epilogue:"你把共鳴石放回遺跡最深處的祭壇，持續數月的回響終於安靜下來。米拉帶著鎮民回到廣場，港口重新開放，而你知道這份平靜是用你自己的記憶換來的。",reason:"玩家直接封住了危機的源頭"};

test("the ending judge only runs at the main quest's last stage after a successful action",()=>{
 const s=climaxWorld();
 assert.equal(endingJudgeEligible(s,{success:true}),true);
 assert.equal(endingJudgeEligible(s,{success:false}),false);
 s.quests.main.stage=4;assert.equal(endingJudgeEligible(s,{success:true}),false);
});

test("an accepted AI verdict ends the campaign; main quest stays COMPLETED through later updates",async()=>{
 const client=await appImport("ai-client"),quest=await appImport("quest-engine"),crisis=await import("../src/crisis-engine.js");
 const s=climaxWorld();let calls=0;
 const out=await client.judgeCampaignEnding(s,{action:"把共鳴石放回祭壇",roll:{success:true},narrative:"祭壇亮起。",locale:"zh-Hant"},{chat:async args=>{calls++;assert.match(args.system,/結局裁判/);assert.match(args.user,/把共鳴石放回祭壇/);return JSON.stringify(verdict)}});
 assert.equal(calls,1);assert.equal(acceptEndingVerdict(out),true);
 assert.equal(applyCampaignEnding(s,out,{action:"把共鳴石放回祭壇"}),true);
 assert.equal(s.quests.main.status,"COMPLETED");assert.equal(s.campaign.status,"ENDED");
 assert.ok(s.events.some(e=>e.type==="CAMPAIGN_ENDED"&&e.visibility==="PLAYER_KNOWN"));
 quest.tickMainQuest(s);crisis.addCrisisPressure(s,20,"later");
 assert.equal(s.quests.main.status,"COMPLETED");assert.equal(s.quests.main.title,"回響止息");
 assert.equal(autotestStopReason(s,{turns:3},{maxTurns:50,stopCondition:"MAIN_QUEST_COMPLETE"}),"MAIN_QUEST_COMPLETE");
 assert.equal(applyCampaignEnding(s,out),false,"an ended campaign cannot end twice");
 assert.ok(campaignSummary(s).days>=1);
});

test("a verdict that is not resolved, not confident or has no epilogue does not end the campaign",async()=>{
 const client=await appImport("ai-client");
 for(const bad of [{...verdict,resolved:false},{...verdict,confidence:.5},{...verdict,epilogue:"短"}]){
  const s=climaxWorld(),out=await client.judgeCampaignEnding(s,{action:"調查祭壇",roll:{success:true},locale:"zh-Hant"},{chat:async()=>JSON.stringify(bad)});
  assert.equal(acceptEndingVerdict(out),false);assert.equal(applyCampaignEnding(s,out),false);assert.notEqual(s.quests.main.status,"COMPLETED");
 }
 const early=migrateSave(buildTestWorld("town"));
 assert.equal(await client.judgeCampaignEnding(early,{action:"x",roll:{success:true}},{chat:async()=>{throw new Error("should not call")}}),null);
 assert.equal(normalizeEndingVerdict(null).resolved,false);
});

test("an English ending still in Chinese is translated before it is shown",async()=>{
 const client=await appImport("ai-client");
 const out=await client.judgeCampaignEnding(climaxWorld(),{action:"Return the stone",roll:{success:true},locale:"en"},{chat:async()=>JSON.stringify(verdict),translate:async p=>({translations:p.strings.map(source=>({source,translated:source===verdict.endingTitle?"The Echo Falls Silent":"You return the resonance stone to the altar, and the echoes that haunted the town for months finally fall quiet."}))})});
 assert.equal(out.title,"The Echo Falls Silent");assert.doesNotMatch(out.epilogue,/[\u3400-\u9fff]/u);
});

test("the app judges the ending after each settled turn and shows the ending screen",async()=>{
 const app=await readFile(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/void resolveCampaignEndingAfterTurn\(actionState,actionSession,/);
 assert.match(app,/id="campaignContinue"/);
});
