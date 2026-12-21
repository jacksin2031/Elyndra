import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {runAgnesLivePlaytest,languageIssue} from "../scripts/agnes-live-playtest.mjs";

const FAKE_KEY="sk-agnes-playtest-offline-0123456789";

test("language checks catch the player-visible mistakes the playtest looks for",()=>{
 assert.equal(languageIssue("","en"),"EMPTY_TEXT");
 assert.equal(languageIssue("You find a 鑰匙.","en"),"CJK_IN_ENGLISH");
 assert.equal(languageIssue("You hear 「Lyra」 call.","en"),"");
 assert.equal(languageIssue("廣場","ja"),"NO_KANA_IN_JAPANESE");
 assert.equal(languageIssue("広場で話す","ja"),"");
 const leak=t=>/[识这]/.test(t)?{character:"识",sample:t}:null;
 assert.match(languageIssue("你意识到","zh-Hant",{simplifiedLeak:leak}),/^SIMPLIFIED_IN_TRADITIONAL/)
});

test("live playtest drives real turns end to end against a provider and never leaks the key",async()=>{
 let requests=0;
 const server=createServer((req,res)=>{let b="";req.on("data",c=>b+=c);req.on("end",()=>{requests++;const auth=req.headers.authorization;
  const payload={verdict:"ALLOW",kind:"RISKY",normalizedAction:"climb",reason:"ok",requirements:[],confidence:70,outcome:"SUCCESS",narrative:"You climb the low wall and see the harbor road under the rain.",sceneTitle:"Wall",suggestions:[{label:"Walk toward the harbor",kind:"TRAVEL",risk:"LOW"}]};
  res.writeHead(auth===`Bearer ${FAKE_KEY}`?200:401,{"Content-Type":"application/json"});res.end(JSON.stringify({choices:[{message:{role:"assistant",content:JSON.stringify(payload)}}]}))})});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 try{
  const result=await runAgnesLivePlaytest({apiKey:FAKE_KEY,endpoint:`http://127.0.0.1:${server.address().port}/v1/chat/completions`,locales:["en"],actions:{en:["Try to climb the low wall at the edge of the square to look toward the harbor road"]},log:()=>{}});
  assert.equal(result.turns.length,1);
  assert.ok(requests>=2,"assessment and scene both reached the provider");
  assert.deepEqual(result.issues.filter(i=>/^(SCENE|NARRATIVE|SUGGESTION|TURN)/.test(i.code)),[]);
  assert.ok(!JSON.stringify(result).includes(FAKE_KEY));
  assert.equal(globalThis.localStorage,undefined)
 }finally{server.close()}
});

test("live playtest skips without a key",async()=>{
 assert.equal((await runAgnesLivePlaytest({apiKey:""})).status,"SKIPPED")
});
