import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createEndingJudgeQueue,ENDING_JUDGE_ATTEMPTS} from "../src/campaign-ending.js";

const finalState=()=>({quests:{main:{stage:5}},campaign:{status:"ACTIVE"},player:{status:"ALIVE"}});
const win={resolved:true,confidence:0.9,outcome:"VICTORY",title:"終局",epilogue:"管線的共振在證物投入節點的瞬間停止，灰階區第一次在夜裡安靜下來，下層的居民走出屋外，看著不再發燙的管壁，久久沒有人說話。",reason:"決定性行動"};
const no={resolved:false,confidence:0.95,reason:"仍在調查"};
const ok={success:true};

test("a turn that settles while another verdict is pending is still judged",async()=>{
 const judged=[];let release;
 const first=new Promise(r=>{release=r});
 const q=createEndingJudgeQueue({judge:async job=>{judged.push(job.action);if(job.action==="觀察")await first;return job.action==="投入證物"?win:no},onAccepted:async()=>true,wait:async()=>{}});
 const state=finalState();
 const a=q.enqueue({state,action:"觀察",roll:ok});
 const b=q.enqueue({state,action:"投入證物",roll:ok});
 release();
 assert.equal(await a,true);
 assert.equal(await b,false);
 assert.deepEqual(judged,["觀察","投入證物"]);
});

test("a failed verdict call is tried again before it is dropped",async()=>{
 let calls=0;const records=[];
 const q=createEndingJudgeQueue({judge:async()=>{calls+=1;if(calls===1)throw new Error("timeout");return win},onAccepted:async()=>true,record:(t,d)=>records.push([t,d]),wait:async()=>{}});
 assert.equal(await q.enqueue({state:finalState(),action:"投入證物",roll:ok}),true);
 assert.equal(calls,2);
 assert.equal(records[0][0],"CAMPAIGN_ENDING_JUDGE_FAILED");
 assert.equal(records[0][1].willRetry,true);
 assert.equal(records[1][0],"CAMPAIGN_ENDING_JUDGED");
});

test("a verdict that keeps failing is dropped after the retry",async()=>{
 let calls=0;
 const q=createEndingJudgeQueue({judge:async()=>{calls+=1;throw new Error("down")},onAccepted:async()=>true,wait:async()=>{}});
 assert.equal(await q.enqueue({state:finalState(),action:"投入證物",roll:ok}),false);
 assert.equal(calls,ENDING_JUDGE_ATTEMPTS);
 assert.equal(q.size(),0);
});

test("ineligible turns and ended campaigns are not judged",async()=>{
 let calls=0;
 const q=createEndingJudgeQueue({judge:async()=>{calls+=1;return no},onAccepted:async()=>true,wait:async()=>{}});
 assert.equal(await q.enqueue({state:finalState(),action:"失敗",roll:{success:false}}),false);
 const ended=finalState();ended.campaign.status="ENDED";
 assert.equal(await q.enqueue({state:ended,action:"x",roll:ok}),false);
 assert.equal(calls,0);
});

test("app routes every settled turn through the ending queue",()=>{
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/createEndingJudgeQueue\(/);
 assert.doesNotMatch(app,/campaignEndingJudgeInFlight/);
});
