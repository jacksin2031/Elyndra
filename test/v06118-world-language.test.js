import test from "node:test";
import assert from "node:assert/strict";
import {appImport} from "../scripts/browser-import-map.mjs";

const draft=()=>({worldName:"Leviathan Drift",summary:"「Continental plates drift on the leviathans' migrations」不只是傳說，而是會直接改變文明生活、地理環境與危機走向的世界規則。",hiddenFacts:["真正的秘密仍被掩埋。"],publicFacts:["Tides follow the herd.","邊境道路已封閉。"],worldBible:{tone:"陌生、探索、因果明確且帶有生存壓力",ancientTruth:"現代社會只掌握表層。",startingLocation:"異界醒轉地"},worldHistory:[{id:"HIST-1",title:"舊世界秩序的形成",category:"改革",summary:"Already English."}],generation:{locations:[{name:"異界醒轉地",description:"位於邊境的開局地點。"}]},suggestions:[{label:"觀察四周",action:"觀察四周"}]});

test("English world: fallback Chinese text is translated, names, ids and hidden text are left alone",async()=>{
 const client=await appImport("ai-client");let asked=null;
 const world=draft();
 const result=await client.repairWorldLanguage(world,"en",{translate:async payload=>{asked=payload.strings;return {translations:payload.strings.map(source=>({source,translated:"EN:"+source.length}))}}});
 assert.ok(asked.includes(draft().summary));
 assert.ok(!asked.includes("真正的秘密仍被掩埋。"),"hidden facts are never translated");
 assert.ok(!asked.includes("異界醒轉地"),"names stay as they are");
 assert.ok(!asked.includes("改革"),"enum-like categories stay as they are");
 assert.match(world.summary,/^EN:/);
 assert.equal(world.publicFacts[0],"Tides follow the herd.");
 assert.match(world.publicFacts[1],/^EN:/);
 assert.match(world.worldHistory[0].title,/^EN:/);
 assert.match(world.generation.locations[0].description,/^EN:/);
 assert.equal(world.generation.locations[0].name,"異界醒轉地");
 assert.match(world.suggestions[0].label,/^EN:/);
 assert.equal(world.hiddenFacts[0],"真正的秘密仍被掩埋。");
 assert.equal(result.left,0);
});

test("a translation that still leaks, or a failed translation, keeps the original text",async()=>{
 const client=await appImport("ai-client");
 const world=draft();
 const bad=await client.repairWorldLanguage(world,"en",{translate:async payload=>({translations:payload.strings.map(source=>({source,translated:source}))})});
 assert.equal(bad.repaired,0);assert.equal(world.summary,draft().summary);
 const failed=await client.repairWorldLanguage(world,"en",{translate:async()=>{throw new Error("AI_TIMEOUT")}});
 assert.equal(failed.repaired,0);assert.equal(world.summary,draft().summary);
});

test("Simplified Chinese world converts fallback text without an AI call, Traditional world is untouched",async()=>{
 const client=await appImport("ai-client");
 const hans=draft();
 await client.repairWorldLanguage(hans,"zh-Hans",{translate:async()=>{throw new Error("should not call AI")}});
 assert.match(hans.worldBible.tone,/陌生、探索、因果明确/);
 const hant=draft();
 assert.deepEqual(client.worldLanguageLeaks(hant,"zh-Hant"),[]);
});

test("an English or Japanese opening gets no Chinese sentence or Chinese suggestions appended",async()=>{
 const pe=await appImport("player-experience");
 const state=lang=>({localization:{sourceLocale:lang},world:{state:{day:1},bible:{weatherSystem:{phenomena:[{id:"W1",observableName:lang==="ja"?"灰色の雨が上へ落ちる":"ash falling upward"}]}}},events:[]});
 const en=pe.applyOpeningExperience(state("en"),"Some signs of daily life around you feel vaguely familiar, but the details will not join into a full memory.",["Look at the stalled facility"]);
 assert.doesNotMatch(en.narrative,/[\u3400-\u9fff]/u);
 for(const s of en.suggestions)assert.doesNotMatch(s,/[\u3400-\u9fff]/u,s);
 const ja=pe.applyOpeningExperience(state("ja"),"目を覚ますと、周りの生活の跡にぼんやりと見覚えがある。",[]);
 assert.equal(ja.narrative,"目を覚ますと、周りの生活の跡にぼんやりと見覚えがある。");
 for(const s of ja.suggestions)assert.match(s,/[\u3040-\u309f]/u,s);
 const hans=pe.applyOpeningExperience(state("zh-Hans"),"你醒来了。",[]);
 assert.doesNotMatch(hans.narrative+hans.suggestions.join(""),/[聲確認視線檢]/u);
 const hant=pe.applyOpeningExperience(state("zh-Hant"),"你醒來了。",[]);
 assert.match(hant.narrative,/你能確認聲音來自目前視線之外/);
});
