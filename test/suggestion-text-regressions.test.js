import test from "node:test";
import assert from "node:assert/strict";
import { localizePlayerFacingActionKinds } from "../src/player-entity-visibility.js";
import { localizeEngineActionLabel } from "../src/action-label-templates.js";

test("already-translated English labels are not turned back into Chinese kind names", () => {
  assert.equal(localizePlayerFacingActionKinds("Social · Low risk"), "Social · Low risk");
  assert.equal(localizePlayerFacingActionKinds("Risky"), "Risky");
  assert.equal(localizePlayerFacingActionKinds("RISKY · SOCIAL"), "冒險 · 交流");
});

test("full engine action sentences have English and Japanese text, so suggestions stay distinct", () => {
  const sentences = [
    "在迴響遺跡尋找一項可以直接驗證、並能指出下一步去向的具體線索",
    "保持可撤退距離，觀察迴響遺跡的出入口、人流與最新痕跡，先確認哪個方向最值得行動",
    "直接靠近迴響遺跡目前最明顯的危險或阻礙，嘗試在被迫撤退前確認它後面是否有可利用的通路或線索"
  ];
  for (const locale of ["en", "ja"]) {
    const out = sentences.map(x => localizeEngineActionLabel(x, locale));
    assert.ok(out.every(Boolean));
    assert.equal(new Set(out).size, 3);
  }
});
