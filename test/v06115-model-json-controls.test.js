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
