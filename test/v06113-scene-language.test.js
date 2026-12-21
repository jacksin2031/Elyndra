import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {repairSceneCandidate} from "../src/ai-output-repair.js";
import {appImport} from "../scripts/browser-import-map.mjs";
import {buildTestWorld} from "../scripts/build-test-world.mjs";
import {migrateSave} from "../src/storage.js";

function memoryStorage(){const d=new Map();return {get length(){return d.size},key:i=>[...d.keys()][i]??null,getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>d.set(k,String(v)),removeItem:k=>d.delete(k),clear:()=>d.clear()}}

test("zh-Hans scene repair turns Traditional narration (seen from live Agnes) into Simplified",()=>{
 const out=repairSceneCandidate({outcome:"SUCCESS",narrative:"商人的話匣子打開後，你得知了關於遺跡的零星傳聞。",suggestions:[{label:"打聽商人的行蹤與意圖",kind:"SOCIAL"}]},{expectedOutcome:"SUCCESS",locale:"zh-Hans"});
 assert.equal(out.value.narrative,"商人的话匣子打开后，你得知了关于遗迹的零星传闻。");
 assert.equal(out.value.suggestions[0].label,"打听商人的行踪与意图")
});

test("zh-Hant scene repair is unchanged for Traditional narration",()=>{
 const text="你翻上矮牆，視野隨即打開。";
 assert.equal(repairSceneCandidate({outcome:"SUCCESS",narrative:text,suggestions:[{label:"順著石徑走",kind:"TRAVEL"}]},{expectedOutcome:"SUCCESS",locale:"zh-Hant"}).value.narrative,text)
});

test("en scene answered in Chinese is retried once with a language reminder",async()=>{
 const bodies=[];
 const server=createServer((req,res)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>{const body=JSON.parse(b);bodies.push(body);const sys=body.messages[0].content,isScene=/narrative/i.test(sys)&&!/operations/.test(sys.slice(0,400));const retry=/OUTPUT LANGUAGE CHECK/.test(sys);
  const scene=retry?{outcome:"SUCCESS",sceneTitle:"Fog watch",narrative:"You climb the low wall; fog swallows the harbor road.",suggestions:[{label:"Check the far side of the wall",kind:"OBSERVE"}]}:{outcome:"SUCCESS",sceneTitle:"霧中瞭望",narrative:"你攀上廣場邊緣的矮牆，遠處的海港道路已被白霧吞沒。",suggestions:[{label:"檢查矮牆另一側",kind:"OBSERVE"}]};
  res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(isScene?scene:{baseRevision:0,operations:[]})}}]}))})});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const prior=globalThis.localStorage;globalThis.localStorage=memoryStorage();
 try{
  const settings=await appImport("ai-settings"),client=await appImport("ai-client"),locale=await appImport("locale-runtime"),adventure=await appImport("adventure-engine");
  locale.saveLocale("en");
  settings.saveAISettings({provider:"agnes",apiKey:"offline-test-key",endpoint:`http://127.0.0.1:${server.address().port}/v1/chat/completions`});
  const state=migrateSave(buildTestWorld("town")),snapshot=adventure.buildSnapshot(state),roll={success:true,natural:15,total:17,dc:12,profile:{kind:"OBSERVE"}};
  const jobs=client.startTurnAIJobs("Try to climb the low wall",roll,snapshot,{stateSyncPlan:{mode:"ENGINE_ONLY",dirtyFlags:{},capabilities:[],immediateCapabilities:[]},baseRevision:0});
  const scene=await jobs.playerAction;
  assert.equal(scene.narrative,"You climb the low wall; fog swallows the harbor road.");
  const retries=bodies.filter(b=>/OUTPUT LANGUAGE CHECK/.test(b.messages[0].content));
  assert.equal(retries.length,1,"exactly one stricter retry");
  assert.equal(JSON.parse(retries[0].messages[1].content).outputLanguage,"en")
 }finally{server.close();if(prior===undefined)delete globalThis.localStorage;else globalThis.localStorage=prior;delete globalThis.ELYNDRA_LOCALE}
});

test("language leak detection only applies to en and ja scenes",async()=>{
 const client=await appImport("ai-client");
 assert.equal(client.sceneLanguageLeak({narrative:"你好"},"en"),true);
 assert.equal(client.sceneLanguageLeak({narrative:"Hello",suggestions:[{label:"檢查"}]},"en"),true);
 assert.equal(client.sceneLanguageLeak({narrative:"Hello",suggestions:[{label:"Look"}]},"en"),false);
 assert.equal(client.sceneLanguageLeak({narrative:"你好"},"zh-Hant"),false)
});

test("a scene whose narrative is not prose (Agnes once returned \"{}\") is rejected",()=>{
 const out=repairSceneCandidate({outcome:"FAILURE",sceneTitle:"広場の霧",narrative:"{}",suggestions:[]},{expectedOutcome:"FAILURE",locale:"ja"});
 assert.equal(out.value,null)
});

test("a malformed scene gets exactly one format retry and the retried scene is used",async()=>{
 const bodies=[];
 const server=createServer((req,res)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>{const body=JSON.parse(b);bodies.push(body);const sys=body.messages[0].content,isScene=/narrative/i.test(sys)&&!/operations/.test(sys.slice(0,400)),retry=/OUTPUT FORMAT CHECK/.test(sys);
  const content=!isScene?JSON.stringify({baseRevision:0,operations:[]}):retry?JSON.stringify({outcome:"SUCCESS",sceneTitle:"Square",narrative:"The merchant lowers his voice and tells you about the echoes.",suggestions:[{label:"Ask about the echoes",kind:"SOCIAL"}]}):'{"outcome":"SUCCESS","sceneTitle":"Square","narrative":"{}"},{"suggestions":[]}';
  res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({choices:[{message:{content}}]}))})});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const prior=globalThis.localStorage;globalThis.localStorage=memoryStorage();
 try{
  const settings=await appImport("ai-settings"),client=await appImport("ai-client"),locale=await appImport("locale-runtime"),adventure=await appImport("adventure-engine");
  locale.saveLocale("en");
  settings.saveAISettings({provider:"agnes",apiKey:"offline-test-key",endpoint:`http://127.0.0.1:${server.address().port}/v1/chat/completions`});
  const state=migrateSave(buildTestWorld("town")),snapshot=adventure.buildSnapshot(state),roll={success:true,natural:15,total:17,dc:12,profile:{kind:"SOCIAL"}};
  const jobs=client.startTurnAIJobs("Ask the merchant about the ruins",roll,snapshot,{stateSyncPlan:{mode:"ENGINE_ONLY",dirtyFlags:{},capabilities:[],immediateCapabilities:[]},baseRevision:0});
  const scene=await jobs.playerAction;
  assert.match(scene.narrative,/merchant lowers his voice/);
  assert.equal(bodies.filter(b=>/OUTPUT FORMAT CHECK/.test(b.messages[0].content)).length,1)
 }finally{server.close();if(prior===undefined)delete globalThis.localStorage;else globalThis.localStorage=prior;delete globalThis.ELYNDRA_LOCALE}
});
