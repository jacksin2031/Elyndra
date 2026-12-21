import test from "node:test";
import assert from "node:assert/strict";
import {readImportMap,appSpecifier,appImport} from "../scripts/browser-import-map.mjs";

test("headless runs resolve app modules through the browser import map",async()=>{
 const map=readImportMap();
 const spec=appSpecifier("ai-settings");
 assert.match(map[spec],/v06028-ai-settings-hotfix\.js/,"app's ai-settings import is redirected to the hotfix in the browser");
 const settings=await appImport("ai-settings");
 assert.ok("V06029_AGNES_BACKGROUND_TASK_ALIAS" in settings,"Node now loads the same hotfix wrapper");
 const client=await appImport("ai-client");
 assert.equal(typeof client.startTurnAIJobs,"function")
});

test("appSpecifier fails loudly for modules app.js does not import",()=>{
 assert.throws(()=>appSpecifier("definitely-not-a-module"),/APP_IMPORT_NOT_FOUND/)
});
