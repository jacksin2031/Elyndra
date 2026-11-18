import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {uiText} from "../src/locale-runtime.js";

test("inventory marks equipped items with a localized label instead of English EQUIPPED",async()=>{
 const source=await readFile(new URL("../src/progression-ui.js",import.meta.url),"utf8");
 assert.doesNotMatch(source,/EQUIPPED/);
 assert.match(source,/<span class="item-equipped">已裝備<\/span>/);
 assert.equal(uiText("已裝備","zh-Hant"),"已裝備");
 assert.equal(uiText("已裝備","zh-Hans"),"已装备");
 assert.equal(uiText("已裝備","en"),"Equipped");
 assert.equal(uiText("已裝備","ja"),"装備中");
});
