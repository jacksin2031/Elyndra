import test from "node:test";
import assert from "node:assert/strict";
import {evaluateWorldStoryArchitecture} from "../src/world-story-architecture.js";

const check=(candidate,code)=>evaluateWorldStoryArchitecture(candidate).checks.find(x=>x.code===code)?.status;
const world=chains=>({worldBible:{designLogic:{architectureVersion:2,consequenceChains:chains}}});

test("short but complete Chinese causal chains pass WG-004 (live Agnes zh-Hant world failed creation)",()=>{
 const zh=world([
  {cause:"靈潮枯竭",consequences:["糧價上漲","黑市","遷徙"],institution:"巡守隊",conflict:"配給爭奪"},
  {cause:"古神沉睡",consequences:["祭祀衰退","異端","神殿分裂"],institution:"神殿",conflict:"教權之爭"}
 ]);
 assert.equal(check(zh,"WG-004_LORE_WITHOUT_CAUSALITY"),"PASS");
});

test("one-character or filler answers still fail WG-004 in any language",()=>{
 assert.equal(check(world([{cause:"x",consequences:["a","b","c"],institution:"y",conflict:"z"},{cause:"x",consequences:["a","b","c"],institution:"y",conflict:"z"}]),"WG-004_LORE_WITHOUT_CAUSALITY"),"FAIL");
 assert.equal(check(world([{cause:"火",consequences:["亂","荒","逃"],institution:"兵",conflict:"爭"},{cause:"水",consequences:["淹","病","散"],institution:"官",conflict:"怨"}]),"WG-004_LORE_WITHOUT_CAUSALITY"),"FAIL");
 assert.equal(check(world([{cause:"Mana tides dry up",consequences:["Grain prices rise","Black markets grow","Villages migrate"],institution:"Warden corps",conflict:"Ration disputes"},{cause:"The old god sleeps",consequences:["Rites decline","Heresies spread","Temples split"],institution:"High temple",conflict:"Clerical power struggle"}]),"WG-004_LORE_WITHOUT_CAUSALITY"),"PASS");
});
