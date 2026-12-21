import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {traditionalizeChineseText} from "../src/traditional-chinese-guard.js";
import {repairSceneCandidate} from "../src/ai-output-repair.js";

test("issue #120: Simplified narration outside the curated table is normalized for zh-Hant",()=>{
 assert.equal(traditionalizeChineseText("你意识到此路不通"),"你意識到此路不通");
 assert.equal(traditionalizeChineseText("这里没有出口，你们几个于是动身"),"這裡沒有出口，你們幾個於是動身")
});

test("zh-Hant scene repair removes the reported Simplified narration on the new-scene path",()=>{
 const repaired=repairSceneCandidate({outcome:"FAILURE",narrative:"你推了推石门，你意识到此路不通。",suggestions:[{label:"返回广场",kind:"TRAVEL"}]},{expectedOutcome:"FAILURE",locale:"zh-Hant"});
 assert.ok(repaired.value,"scene should still be accepted");
 assert.equal(repaired.value.narrative,"你推了推石門，你意識到此路不通。");
 assert.ok(!/[识门]/.test(JSON.stringify(repaired.value)))
});

test("characters that are also standard Traditional words are preserved",()=>{
 for(const text of ["向北走三公里","北斗星下","余老闆","皇后在大廳等你","千里之外","準許通行"])assert.equal(traditionalizeChineseText(text),text)
});

test("里 becomes 裡 only in an inside-of reading",()=>{
 assert.equal(traditionalizeChineseText("口袋里的手机"),"口袋裡的手機");
 assert.equal(traditionalizeChineseText("里面很暗"),"裡面很暗");
 assert.equal(traditionalizeChineseText("皇后在城堡里等你"),"皇后在城堡裡等你");
 assert.equal(traditionalizeChineseText("鄰里之間"),"鄰里之間")
});

test("normalization leaves already-Traditional fixture world text unchanged",()=>{
 const world=JSON.parse(readFileSync(new URL("./fixtures/test-worlds/feature-test-town.elyndra",import.meta.url),"utf8"));
 const out=[];const walk=v=>{if(typeof v==="string")out.push(v);else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==="object")for(const [k,x] of Object.entries(v)){if(/^(zh-Hans|en|ja)$/.test(k))continue;walk(x)}};
 walk(world);
 const changed=out.filter(text=>traditionalizeChineseText(text)!==text);
 assert.deepEqual(changed,[])
});
