import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {runAgnesLiveSmoke,redact} from "../scripts/agnes-live-smoke.mjs";

const FAKE_KEY="sk-agnes-offline-test-key-0123456789";

function mockAgnes(handler){
 const requests=[];
 const server=createServer((req,res)=>{
  let body="";req.on("data",chunk=>body+=chunk);req.on("end",()=>{
   const parsed=body?JSON.parse(body):{};requests.push({url:req.url,headers:req.headers,body:parsed});
   const reply=handler(parsed,requests.length);
   res.writeHead(reply.status||200,{"Content-Type":"application/json"});res.end(JSON.stringify(reply.json))
  })
 });
 return new Promise(resolve=>server.listen(0,"127.0.0.1",()=>resolve({server,requests,url:`http://127.0.0.1:${server.address().port}/v1/chat/completions`})))
}
const completion=content=>({json:{id:"mock",object:"chat.completion",choices:[{index:0,message:{role:"assistant",content},finish_reason:"stop"}],usage:{prompt_tokens:12,completion_tokens:8,total_tokens:20}}});

test("Agnes live smoke skips cleanly without a key and fails when the key is required",async()=>{
 const skipped=await runAgnesLiveSmoke({apiKey:"",endpoint:"http://127.0.0.1:9/never"});
 assert.equal(skipped.status,"SKIPPED");
 await assert.rejects(runAgnesLiveSmoke({apiKey:"",require:true}),/AGNES_API_KEY_MISSING/)
});

test("Agnes live smoke drives the real Direct AI transport and structured action assessment",async()=>{
 const mock=await mockAgnes((body,n)=>n===1?completion("ELYNDRA_OK"):completion(JSON.stringify({verdict:"ALLOW",kind:"RISKY",normalizedAction:"攀上鐘樓屋頂",reason:"可以嘗試，但需要攀爬檢定。",requirements:[],confidence:72})));
 try{
  const result=await runAgnesLiveSmoke({apiKey:FAKE_KEY,endpoint:mock.url,log:()=>{}});
  assert.equal(result.status,"PASSED");
  assert.equal(result.model,"agnes-3.0-flash");
  assert.deepEqual(result.checks.map(c=>[c.name,c.ok]),[["direct_connection",true],["action_assessment",true]]);
  assert.equal(mock.requests.length,2);
  for(const req of mock.requests){
   assert.equal(req.headers.authorization,`Bearer ${FAKE_KEY}`);
   assert.equal(req.body.model,"agnes-3.0-flash");
   assert.ok(Array.isArray(req.body.messages)&&req.body.messages.length===2)
  }
  assert.ok(!JSON.stringify(result).includes(FAKE_KEY),"result must never contain the API key");
  assert.equal(globalThis.localStorage,undefined,"smoke run must not leak its in-memory localStorage")
 }finally{mock.server.close()}
});

test("Agnes live smoke redacts the API key from provider errors",async()=>{
 const mock=await mockAgnes(()=>({status:401,json:{error:{message:`invalid key ${FAKE_KEY}`}}}));
 try{
  await assert.rejects(runAgnesLiveSmoke({apiKey:FAKE_KEY,endpoint:mock.url,log:()=>{}}),error=>{
   assert.ok(!String(error.message).includes(FAKE_KEY),"error must not leak the API key");
   return true
  })
 }finally{mock.server.close()}
});

test("redact only scrubs non-trivial secrets",()=>{
 assert.equal(redact("abc key-123456 xyz","key-123456"),"abc [REDACTED] xyz");
 assert.equal(redact("abc","ab"),"abc")
});
