import test from "node:test";
import assert from "node:assert/strict";
import {saveManagerModalHtml,saveManagerCapabilities} from "../src/progression-ui.js";

test("save manager HTML never shows raw template placeholders",()=>{
 for(const state of [null,{world:{},player:{}}]){
  const html=saveManagerModalHtml({capabilities:saveManagerCapabilities(state),errorMessage:"保存失敗：QUOTA"});
  assert.ok(!html.includes("${"),"no unevaluated template expressions");
  assert.ok(!html.includes("capabilities."),"no leaked source code");
  assert.match(html,/<p role="alert">保存失敗：QUOTA<\/p>/)
 }
});

test("without a loaded world the notice shows and save/export are disabled",()=>{
 const html=saveManagerModalHtml({capabilities:saveManagerCapabilities(null)});
 assert.match(html,/目前未載入世界/);
 assert.match(html,/id="exportBtn" class="secondary" disabled aria-disabled="true"/);
 assert.equal((html.match(/data-save-slot="\d" disabled aria-disabled="true"/g)||[]).length,3);
 assert.ok(!/role="alert"/.test(html))
});

test("with a loaded world save/export are enabled and slots render saved data escaped",()=>{
 const html=saveManagerModalHtml({capabilities:saveManagerCapabilities({world:{},player:{}}),auto:{worldName:"試煉之境",day:3,location:"廣場",savedAt:"now"},slots:[{saveLabel:"<b>x</b>",worldName:"W",day:1,location:"L",savedAt:"t"},null,null]});
 assert.ok(!/目前未載入世界/.test(html));
 assert.ok(!/disabled/.test(html));
 assert.match(html,/&lt;b&gt;x&lt;\/b&gt;/);
 assert.match(html,/data-load-slot="1"/);
 assert.match(html,/<h3>試煉之境<\/h3>/)
});
