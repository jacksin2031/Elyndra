import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {endingJudgeContext} from "../src/campaign-ending.js";

const state=(bible)=>({world:{bible,state:{crisis:{stage:"ENDGAME"},day:9}},quests:{main:{stage:5,title:"地脈的裂口",objectives:["阻止晶枝節點的失控"]}},knowledge:[],events:[]});

test("the ending judge aims at the current crisis, with the long-running conflict as background",()=>{
 const ctx=endingJudgeContext(state({centralConflict:"地脈契約造成的資源、制度與生存方式衝突",currentCrisis:"晶枝節點失控，地脈正在崩裂"}),{action:"封印晶枝節點",roll:{success:true}});
 assert.equal(ctx.crisis.current,"晶枝節點失控，地脈正在崩裂");
 assert.equal(ctx.crisis.background,"地脈契約造成的資源、制度與生存方式衝突");
 assert.equal("central" in ctx.crisis,false);
});

test("a world without a current crisis falls back to its central conflict",()=>{
 const ctx=endingJudgeContext(state({centralConflict:"灰晶配給的失衡"}),{action:"x",roll:{success:true}});
 assert.equal(ctx.crisis.current,"灰晶配給的失衡");
});

test("the judge may end the campaign while the background conflict remains",()=>{
 const src=readFileSync(new URL("../src/ai-client.js",import.meta.url),"utf8");
 assert.match(src,/payload\.crisis\.background 是世界長期的社會矛盾與背景，一次行動不必、也不可能把它根除/);
 assert.match(src,/只處理了危機的一個局部症狀而源頭仍在運作，都是 false/);
});
