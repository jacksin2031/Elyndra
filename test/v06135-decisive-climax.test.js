import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {deterministicAutotestDecision,autotestDecisiveSuggestion} from "../src/ai-autotest.js";
import {decisiveStrikeScene,DECISIVE_STRIKE_SCENE_RULE} from "../src/ai-client.js";

const climax={label:"對危機核心做出最後行動",action:"運用目前掌握的線索、能力與夥伴，直接對危機的核心出手，阻止或終結它",kind:"RISKY",progression:true};
const look={label:"查看痕跡",action:"檢查監測站的痕跡",kind:"OBSERVE",progression:true};
const snap=(stage)=>({quest:{stage},world:{location:"監測站"},player:{hp:100,maxHp:100,survival:{satiety:50,fatigue:10}},suggestions:[look,climax]});
const stalled=n=>Array.from({length:n},(_,i)=>({action:`移動 ${i}`,kind:"TRAVEL",progressed:false}));

test("final stage: the stall fallback takes the decisive action instead of wandering off",()=>{
 const d=deterministicAutotestDecision(snap(5),stalled(6),"Anti-stall override");
 assert.equal(d.mode,"suggestion");
 assert.equal(d.suggestionIndex,1);
 assert.match(d.reason,/decisive/);
});

test("final stage: the decisive action is not repeated twice in a row by the fallback",()=>{
 const d=deterministicAutotestDecision(snap(5),[...stalled(5),{action:climax.action,kind:"RISKY",progressed:false}],"x");
 assert.notEqual(d.suggestionIndex,1);
});

test("before the final stage the decisive pick is off",()=>{
 assert.equal(autotestDecisiveSuggestion(snap(4)),-1);
 assert.equal(autotestDecisiveSuggestion(snap(5)),1);
});

test("hunger and exhaustion still come first in the final stage",()=>{
 const s=snap(5);s.player.survival.satiety=5;
 assert.equal(deterministicAutotestDecision(s,stalled(6),"x").action,"在附近搜尋能吃的食物");
});

test("a successful decisive action in the final stage is narrated as landing on the core",()=>{
 assert.equal(decisiveStrikeScene(climax.action,{success:true},{quest:{stage:5}}),true);
 assert.equal(decisiveStrikeScene(climax.action,{success:false},{quest:{stage:5}}),false);
 assert.equal(decisiveStrikeScene(climax.action,{success:true},{quest:{stage:4}}),false);
 assert.equal(decisiveStrikeScene("檢查監測站的痕跡",{success:true},{quest:{stage:5}}),false);
 assert.match(DECISIVE_STRIKE_SCENE_RULE,/不要把結果寫成又一輪調查/);
 const src=readFileSync(new URL("../src/ai-client.js",import.meta.url),"utf8");
 assert.match(src,/decisiveStrikeScene\(action,roll,snapshot\)\?\{decisiveStrike:DECISIVE_STRIKE_SCENE_RULE\}/);
});

test("the stall override leaves a decisive final-stage choice alone",()=>{
 const src=readFileSync(new URL("../src/ai-autotest.js",import.meta.url),"utf8");
 assert.match(src,/forceRecoveryForDecision\(decision,recentActions,snapshot\)/);
 assert.match(src,/autotestFinalStage\(snapshot\)&&AUTOTEST_DECISIVE_ACTION\.test/);
});

test("a landed decisive strike may not be narrated as temporary or end on a new threat",()=>{
 assert.match(DECISIVE_STRIKE_SCENE_RULE,/源頭必須確實停止運作/);
 assert.match(DECISIVE_STRIKE_SCENE_RULE,/不要寫成暫時的、局部的/);
 assert.match(DECISIVE_STRIKE_SCENE_RULE,/不要在結尾加上新的警報、新的威脅/);
 assert.match(DECISIVE_STRIKE_SCENE_RULE,/payload\.snapshot\.quest/);
});
