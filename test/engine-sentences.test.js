import test from "node:test";
import assert from "node:assert/strict";
import { translateEngineSentences } from "../src/engine-sentences.js";
import { safePlayerVisibleText } from "../src/v06011-locale-runtime-hotfix.js";
test("engine sentences translate to English and Japanese", () => {
  assert.equal(translateEngineSentences("你受了傷（生命 -3）。", "en"), "You are hurt (HP -3).");
  assert.equal(translateEngineSentences("你休息了 30 分鐘。", "ja"), "30分間休息しました。");
  assert.equal(translateEngineSentences("未知的句子", "en"), null);
});
test("multi-line Japanese text is translated per line", () => {
  const out = safePlayerVisibleText("你休息了 30 分鐘。\n你來到「迴響大廳」。", "ja");
  assert.equal(out, "30分間休息しました。\n「迴響大廳」に到着しました。");
});
test("English locale gets dynamic sentences", () => {
  assert.equal(safePlayerVisibleText("你在市集完成了「找人」。", "en"), 'You completed "找人" at 市集.');
  assert.equal(safePlayerVisibleText("Plain English stays", "en"), "Plain English stays");
});

test("English turns settled by the local engine need no AI translation", async () => {
  const { performAction } = await import("../src/v06011-game-engine-hotfix.js");
  const { newGame } = await import("../src/world-engine.js");
  const han = /[一-鿿]/u;
  const before = globalThis.ELYNDRA_LOCALE;
  globalThis.ELYNDRA_LOCALE = "en";
  try {
    for (const action of ["observe", "talk", "travel", "rest", "risky", "free"]) {
      const state = newGame(7);
      const result = performAction(state, action, action);
      const shown = [result?.text, state.narrative, ...(state.events || []).slice(-4).flatMap(e => [e.summary, e.text, e.playerSummary])].filter(x => typeof x === "string");
      assert.deepEqual(shown.filter(x => han.test(x)), [], action);
    }
  } finally {
    if (before === undefined) delete globalThis.ELYNDRA_LOCALE; else globalThis.ELYNDRA_LOCALE = before;
  }
});
