import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {originFallbackOpeningText,originFallbackLocationText} from "../src/origin-opening-fallback.js";
import {appImport} from "../scripts/browser-import-map.mjs";

const TENSIONS=["DEPENDENCY_AND_AGENDA","IDENTITY_ASYMMETRY","NORMALCY_DISRUPTED","SELF_UNCERTAINTY","CONTINUITY_WITH_LIMITS","DISPLACEMENT","SOMETHING_ELSE"];
const anchor={weatherPhenomena:[{observableName:"Warm, humming rain"}],startingRegion:"Ashen March",worldTheme:"storm magic",centralConflict:"the guild war"};

test("English fallback opening has no Chinese template text (seen in live Agnes worldgen)",()=>{
 for(const coreTension of TENSIONS){
  const text=originFallbackOpeningText(anchor,{narrativeIdentity:{coreTension}},"en");
  assert.doesNotMatch(text,/[\u3400-\u9fff\u3040-\u30ff]/u,coreTension);
  assert.match(text,/warm, humming rain/,coreTension);
  assert.ok(text.length>=80,coreTension);
 }
 const place=originFallbackLocationText(anchor,"en");
 for(const value of Object.values(place))assert.doesNotMatch(value,/[\u3400-\u9fff]/u);
});

test("Japanese fallback opening is written in Japanese",()=>{
 for(const coreTension of TENSIONS){
  const text=originFallbackOpeningText({},{narrativeIdentity:{coreTension}},"ja");
  assert.match(text,/[\u3040-\u309f]/u,coreTension);
 }
 assert.match(originFallbackLocationText(anchor,"ja").story,/[\u3040-\u309f]/u);
});

test("Chinese fallback openings keep the original Traditional wording and convert for Simplified",()=>{
 const hant=originFallbackOpeningText({},{narrativeIdentity:{coreTension:"IDENTITY_ASYMMETRY"}},"zh-Hant");
 assert.match(hant,/手上的舊繭/);
 const hans=originFallbackOpeningText({},{narrativeIdentity:{coreTension:"IDENTITY_ASYMMETRY"}},"zh-Hans");
 assert.match(hans,/手上的旧茧/);
 assert.doesNotMatch(hans,/[舊繭著]/u);
 assert.equal(originFallbackLocationText(anchor,"zh-Hant").type,"開局地點");
});

const report=(status,source="AI")=>({status,valid:status!=="FAIL",semanticSource:source,semanticError:source==="FALLBACK"?"ORIGIN_SEMANTIC_EVALUATOR_UNAVAILABLE":"",coreTension:{type:"DISPLACEMENT",status:status==="PASS"?"PASS":"PARTIAL",evidence:"只暗示陌生"},requiredSignals:{rows:[{signal:"OUTSIDER_COGNITIVE_DISCONTINUITY",status:status==="PASS"?"PASS":"PARTIAL",evidence:"沒有具體認知斷裂",violation:status!=="PASS"}]},forbiddenSignals:{rows:[]}});
const hook="你在冰冷的石板上醒來，四周是陌生的拱門與熄滅的燈火，遠處傳來低沉的鐘聲，一道出口半掩著。";
const better="你醒來時發現手上的文字與記憶中的語言完全對不上，連自己的名字都寫不出來；遠處鐘聲忽停，一道出口半掩，地上留著新鮮腳印。";

test("a PARTIAL Origin opening gets one AI rewrite and is accepted only when it reaches PASS",async()=>{
 const client=await appImport("ai-client");
 let rewriteNotes=null;
 const pass=await client.settleOriginOpening({geography:{openingHook:hook,location:{name:"A"}},originCompliance:report("PARTIAL"),evaluate:async text=>report(text===better?"PASS":"PARTIAL"),rewrite:async(_,r)=>{rewriteNotes=client.originRepairNotes(r);return {openingHook:better}}});
 assert.equal(pass.originCompliance.status,"PASS");
 assert.equal(pass.geography.openingHook,better);
 assert.equal(pass.geography.location.name,"A");
 assert.deepEqual(rewriteNotes.map(x=>x.part),["coreTension","requiredSignal"]);

 const still=await client.settleOriginOpening({geography:{openingHook:hook},originCompliance:report("PARTIAL"),evaluate:async()=>report("PARTIAL"),rewrite:async()=>({openingHook:better})});
 assert.equal(still.originCompliance.status,"PARTIAL");
 assert.equal(still.geography.openingHook,hook);

 const empty=await client.settleOriginOpening({geography:{openingHook:hook},originCompliance:report("PARTIAL"),evaluate:async()=>{throw new Error("should not evaluate")},rewrite:async()=>null});
 assert.equal(empty.geography.openingHook,hook);
});

test("an unavailable Origin evaluator is asked again before the opening is rewritten",async()=>{
 const client=await appImport("ai-client");
 const calls=[];
 const out=await client.settleOriginOpening({geography:{openingHook:hook},originCompliance:report("PARTIAL","FALLBACK"),evaluate:async text=>{calls.push(text);return report("PASS")},rewrite:async()=>{throw new Error("should not rewrite")}});
 assert.equal(out.originCompliance.status,"PASS");
 assert.deepEqual(calls,[hook]);
 const pass=report("PASS"),untouched=await client.settleOriginOpening({geography:{openingHook:hook},originCompliance:pass,evaluate:async()=>{throw new Error("no")},rewrite:async()=>{throw new Error("no")}});
 assert.equal(untouched.originCompliance,pass);
});

test("world creation still refuses any Origin opening that is not PASS",async()=>{
 const app=await readFile(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/originOpeningCompliance\?\.status!=="PASS"\)throw new Error\("ORIGIN_OPENING_NOT_VERIFIED/);
});

test("ordinary Japanese words are not mistaken for Chinese (live Agnes narration used 這う)",async()=>{
 const locale=await appImport("locale-runtime");
 const live="霧の向こうから近づく足音は方向も距離もつかめず、石畳を這う黒い筋も継ぎ目からの煙の匂いも確定できないまま、ただ空気を揺らして去っていった。";
 for(const text of [live,"商人はあなたに古い地図を与えた。","その行為は衛兵の注意を引いた。","暫く待つと、扉の向こうで足音が止んだ。","彼は無事に生還した。","目前に崩れた橋がある。","気配を感知した。","剛健な門番が道を塞いでいる。"])assert.equal(locale.hasLocaleLeak(text,"ja"),false,text);
 for(const text of ["你在廣場完成了「調查」。","這個商人說他從北方來。","他们还没有离开。","因為霧太濃，目前沒有路。"])assert.equal(locale.hasLocaleLeak(text,"ja"),true,text);
});
