import test from "node:test";
import assert from "node:assert/strict";
import {appImport} from "../scripts/browser-import-map.mjs";

const leaked=()=>({outcome:"SUCCESS",sceneTitle:"矮牆之上",narrative:"你抓住粗糙的石縫，翻越廣場邊緣的低矮牆垣。",suggestions:[{label:"凝視光點軌跡",action:"凝視光點軌跡"},{label:"Head to the harbor road",action:"Head to the harbor road"}]});

test("a scene still in Chinese after the language retry is translated for English players (live Agnes turn)",async()=>{
 const client=await appImport("ai-client");let asked=null;
 const out=await client.translateLeakedScene(leaked(),"en",{translate:async payload=>{asked=payload.strings;return {translations:payload.strings.map(source=>({source,translated:"EN "+source.length}))}}});
 assert.deepEqual(asked.length,3,"narrative, title and the one Chinese suggestion (label and action share text)");
 assert.match(out.narrative,/^EN /);assert.match(out.sceneTitle,/^EN /);assert.match(out.suggestions[0].label,/^EN /);
 assert.equal(out.suggestions[1].label,"Head to the harbor road");
 assert.equal(out.outcome,"SUCCESS");
 assert.equal(client.sceneLanguageLeak(out,"en"),false);
});

test("a failed or still-leaking translation leaves the scene unchanged; clean scenes make no call",async()=>{
 const client=await appImport("ai-client");
 const scene=leaked();
 assert.equal(await client.translateLeakedScene(scene,"en",{translate:async()=>{throw new Error("AI_TIMEOUT")}}),scene);
 assert.equal(await client.translateLeakedScene(scene,"en",{translate:async p=>({translations:p.strings.map(source=>({source,translated:source}))})}),scene);
 const clean={outcome:"SUCCESS",narrative:"You climb the wall.",suggestions:[{label:"Look around"}]};
 assert.equal(await client.translateLeakedScene(clean,"en",{translate:async()=>{throw new Error("should not call")}}),clean);
 assert.equal(await client.translateLeakedScene(scene,"zh-Hant",{translate:async()=>{throw new Error("should not call")}}),scene);
});
