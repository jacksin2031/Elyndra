import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PROVIDERS,providerOptimization} from "../src/ai-settings.js";

test("Agnes runs on agnes-3.1-flash",()=>{
 assert.equal(PROVIDERS.agnes.model,"agnes-3.1-flash");
 assert.equal(PROVIDERS.agnes.mode,"Agnes 3.1 Flash");
 assert.match(readFileSync(new URL("../app.js",import.meta.url),"utf8"),/<option value="agnes">Agnes 3\.1 Flash<\/option>/);
});

test("saved settings from 3.0 pick up the new model, because the model is never read from storage",()=>{
 const src=readFileSync(new URL("../src/ai-settings.js",import.meta.url),"utf8");
 assert.match(src,/function normalizeProfile\(provider,saved=\{\}\)\{const preset=profile\(provider\)[^}]*model:preset\.model/);
});

test("Agnes never gets the undocumented 'medium' effort; other providers keep it",()=>{
 assert.deepEqual(providerOptimization("agnes","adaptive","turn_state"),{reasoning_effort:"low"});
 assert.deepEqual(providerOptimization("openai","adaptive","core_anchor"),{reasoning_effort:"medium"});
});

test("the quota probe lists the key's models and probes 3.1 by default",()=>{
 const src=readFileSync(new URL("../scripts/agnes-quota-probe.mjs",import.meta.url),"utf8");
 assert.match(src,/AGNES_MODEL\|\|"agnes-3\.1-flash"/);
 assert.match(src,/\/v1\/models/);
});
