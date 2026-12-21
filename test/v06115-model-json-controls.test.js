import test from "node:test";
import assert from "node:assert/strict";
import {parseModelJSON,escapeModelStringControls} from "../src/model-json.js";

test("raw newlines and tabs inside model JSON strings are repaired (live Agnes: Bad control character)",()=>{
 const raw='{"outcome":"SUCCESS","sceneTitle":"广场","narrative":"商人压低声音。\n他说遗迹最近不太平。\t","suggestions":[{"label":"追问","kind":"SOCIAL"}]}';
 const out=parseModelJSON(raw,{locale:"zh-Hans"});
 assert.equal(out.narrative,"商人压低声音。\n他说遗迹最近不太平。\t");
 assert.equal(out.suggestions[0].label,"追问")
});

test("control repair keeps structure, escaped quotes and already-valid JSON untouched",()=>{
 const valid='{\n  "a": "x\\"y",\n  "b": [1, 2]\n}';
 assert.equal(escapeModelStringControls(valid),valid);
 assert.equal(escapeModelStringControls('{"a":"x\\"y\n"}'),'{"a":"x\\"y\\n"}');
 assert.equal(escapeModelStringControls('{"a":"\u0001"}'),'{"a":"\\u0001"}')
});

test("scene JSON cut off by the token limit is closed instead of failing the turn (live Agnes: Unterminated string)",()=>{
 const cut='{"outcome":"SUCCESS","sceneTitle":"矮牆","narrative":"你翻上矮牆，視野打開。","suggestions":[{"label":"順著石徑走","action":"小心跳下矮牆，沿著通向港口';
 const out=parseModelJSON(cut,{locale:"zh-Hant"});
 assert.equal(out.narrative,"你翻上矮牆，視野打開。");
 assert.equal(out.suggestions[0].label,"順著石徑走");
 // A key cut in half is not salvaged; the caller retries the scene instead.
 assert.throws(()=>parseModelJSON('{"outcome":"SUCCESS","narrative":"遠方","sugg',{locale:"zh-Hant"}),/INVALID_MODEL_JSON/);
 assert.deepEqual(parseModelJSON('{"a":"x\\\\',{locale:"zh-Hans"}),{a:"x\\"})
});
