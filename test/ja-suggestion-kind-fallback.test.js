import test from "node:test";
import assert from "node:assert/strict";
import {projectV06020JapaneseSuggestionIdentity} from "../src/v06020-contextual-actions-hotfix.js";

const rows=[
 {kind:"OBSERVE",label:"在試煉鎮廣場避開剛才的做法，改從另一個可直接觀察的跡象驗證下一步",action:"在試煉鎮廣場避開剛才的做法，改從另一個可直接觀察的跡象驗證下一步"},
 {kind:"SOCIAL",label:"向眼前的陌生人改問一項尚未重複、而且對方可憑親身觀察回答的具體細節",action:"向眼前的陌生人改問一項尚未重複、而且對方可憑親身觀察回答的具體細節"},
 {kind:"RISKY",label:"在試煉鎮廣場避開剛才的做法，改從另一個可直接觀察的跡象驗證下一步",action:"在試煉鎮廣場避開剛才的做法，改從另一個可直接觀察的跡象驗證下一步"}
];

test("ja suggestions that cannot be localized fall back to a sentence that depends on their kind",()=>{
 const previous=globalThis.ELYNDRA_LOCALE;globalThis.ELYNDRA_LOCALE="ja";
 try{
  const out=rows.map(projectV06020JapaneseSuggestionIdentity);
  const labels=out.map(r=>r.label);
  assert.equal(new Set(labels).size,labels.length,`fallback labels must differ: ${labels.join(" | ")}`);
  for(const r of out){assert.equal(r.action,r.label);assert.equal(r.playerVisibleAction,r.label);assert.doesNotMatch(r.label,/[這們試鎮驗證]/u)}
  assert.equal(projectV06020JapaneseSuggestionIdentity({kind:"",label:"",action:""}).label,"目の前で確認できることを一つ試す");
 }finally{globalThis.ELYNDRA_LOCALE=previous}
});

test("player name and avatar initial use the world translation of the player name",async()=>{
 const {readFileSync}=await import("node:fs");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/const visiblePlayerName=String\(lt\(gameState\.player\.name\|\|""\)/);
 assert.match(app,/\$\("#playerInitial"\)\.textContent=Array\.from\(visiblePlayerName\)\[0\]\|\|"\?"/);
 assert.doesNotMatch(app,/\$\("#playerInitial"\)\.textContent=\(gameState\.player\.name/);
});
