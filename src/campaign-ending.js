// v0.61.37: Elyndra's campaign ending.
// Once the main quest reaches its last stage (CLIMAX), every successful player action is judged by the
// AI: did this action actually resolve the world's crisis? When it did, the campaign ends with an
// epilogue, the main quest is COMPLETED, and the player may keep exploring the world afterwards.
// The judge call lives in ai-client.js; this module holds the pure rules so they can be tested.

const clean=(value,max=400)=>typeof value==="string"?value.normalize("NFC").replace(/[\u0000-\u0009\u000B-\u001f\u007f]/g,"").trim().slice(0,max):"";
const list=value=>Array.isArray(value)?value:[];
export const CAMPAIGN_ENDING_OUTCOMES=Object.freeze(["PROTECT","CHANGE","SACRIFICE","ESCAPE","OTHER"]);
export const CAMPAIGN_ENDING_MIN_CONFIDENCE=.7;
export const CAMPAIGN_FINAL_STAGE=5;

export function campaignEnded(state){return String(state?.campaign?.status||"")==="ENDED"}

export function endingJudgeEligible(state,roll){
 const main=state?.quests?.main;
 return Boolean(main&&Number(main.stage)>=CAMPAIGN_FINAL_STAGE&&!campaignEnded(state)&&roll?.success===true&&state?.player?.status!=="DOWNED")
}

export function endingJudgeContext(state,{action="",narrative="",roll=null}={}){
 const bible=state?.world?.bible||{},registry=state?.world?.registry||{};
 const knowledge=list(state?.knowledge).filter(k=>["VERIFIED","CONFIRMED"].includes(String(k?.status||"").toUpperCase())).slice(-8).map(k=>clean(k?.title||k?.text,120)).filter(Boolean);
 const people=list(registry.npcs).filter(n=>n?.known===true&&n?.encountered===true).slice(-6).map(n=>({name:clean(n.name,60),role:clean(n.role,60),trust:Number.isFinite(Number(n.trust))?Number(n.trust):null}));
 const recent=list(state?.events).filter(e=>e?.visibility!=="INTERNAL"&&clean(e?.summary,10)).slice(-6).map(e=>clean(e.summary,160));
 return {
  action:clean(action,240),
  outcome:roll?.success===true?"SUCCESS":"FAILURE",
  scene:clean(narrative,1200),
  crisis:{stage:clean(state?.world?.state?.crisis?.stage,20),current:clean(bible.currentCrisis||bible.centralConflict,240),background:clean(bible.centralConflict,240)},
  mainQuest:{title:clean(state?.quests?.main?.title,120),objective:clean(list(state?.quests?.main?.objectives)[0],200)},
  verifiedKnowledge:knowledge,
  knownPeople:people,
  recentEvents:recent,
  day:Math.max(1,Number(state?.world?.state?.day)||1)
 };
}

export function normalizeEndingVerdict(raw){
 const value=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};
 const confidence=Math.max(0,Math.min(1,Number(value.confidence)||0));
 const outcome=String(value.outcome||"").toUpperCase();
 return {
  resolved:value.resolved===true,
  confidence,
  outcome:CAMPAIGN_ENDING_OUTCOMES.includes(outcome)?outcome:"OTHER",
  title:clean(value.endingTitle||value.title,60),
  epilogue:clean(value.epilogue,1200),
  reason:clean(value.reason,240)
 };
}

export function acceptEndingVerdict(verdict){
 return Boolean(verdict&&verdict.resolved===true&&verdict.confidence>=CAMPAIGN_ENDING_MIN_CONFIDENCE&&verdict.title&&verdict.epilogue.length>=40)
}

export function applyCampaignEnding(state,verdict,{action=""}={}){
 if(!state||campaignEnded(state)||!acceptEndingVerdict(verdict))return false;
 const day=Math.max(1,Number(state.world?.state?.day)||1),minute=Math.max(0,Number(state.world?.state?.clock?.totalMinutes)||0);
 state.campaign={status:"ENDED",title:verdict.title,epilogue:verdict.epilogue,outcome:verdict.outcome,reason:verdict.reason,action:clean(action,240),endedDay:day,endedMinute:minute,endedAt:Date.now(),acknowledged:false};
 state.quests??={};state.quests.main??={id:"Q-main",stage:CAMPAIGN_FINAL_STAGE,objectives:[]};
 state.quests.main.status="COMPLETED";state.quests.main.completedDay=day;
 state.events??=[];
 state.events.push({id:"EV-"+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)),type:"CAMPAIGN_ENDED",visibility:"PLAYER_KNOWN",summary:verdict.title,outcome:verdict.outcome,action:clean(action,240),day,at:Date.now()});
 return true
}

export function campaignSummary(state){
 const registry=state?.world?.registry||{};
 return {
  days:Math.max(1,Number(state?.campaign?.endedDay||state?.world?.state?.day)||1),
  knowledge:list(state?.knowledge).filter(k=>["VERIFIED","CONFIRMED"].includes(String(k?.status||"").toUpperCase())).length,
  places:list(registry.locations).filter(x=>x?.known===true).length,
  people:list(registry.npcs).filter(x=>x?.encountered===true).length,
  quests:list(registry.sideQuests).filter(x=>String(x?.status||"").toUpperCase()==="COMPLETED").length
 };
}

// Ending verdicts are judged one at a time. A turn that settles while another verdict is pending waits its
// turn instead of being skipped, and a verdict call that fails is tried again once before it is dropped.
// A live playthrough lost its one decisive action to exactly that: the call timed out and nothing retried it.
export const ENDING_JUDGE_ATTEMPTS=2,ENDING_JUDGE_QUEUE_LIMIT=4;
export function createEndingJudgeQueue({judge,accept=acceptEndingVerdict,onAccepted,isCurrent=()=>true,record=()=>{},wait=ms=>new Promise(r=>setTimeout(r,ms)),retryDelayMs=1500}={}){
 let queue=[],running=false;
 async function drain(){
  if(running)return false;running=true;
  try{
   while(queue.length){
    const job=queue[0];
    if(!isCurrent(job)||campaignEnded(job.state)||!endingJudgeEligible(job.state,job.roll)){queue.shift();continue}
    try{
     const verdict=await judge(job),accepted=accept(verdict);
     queue.shift();
     record("CAMPAIGN_ENDING_JUDGED",{action:clean(job.action,180),resolved:verdict?.resolved===true,confidence:verdict?.confidence??null,outcome:verdict?.outcome||null,accepted,reason:verdict?.reason||"",attempt:job.attempts+1});
     if(accepted&&isCurrent(job)&&await onAccepted(job,verdict)){queue=[];return true}
    }catch(error){
     job.attempts+=1;
     record("CAMPAIGN_ENDING_JUDGE_FAILED",{status:"ERROR",action:clean(job.action,180),error:clean(String(error?.message||error),200),attempt:job.attempts,willRetry:job.attempts<ENDING_JUDGE_ATTEMPTS});
     if(job.attempts>=ENDING_JUDGE_ATTEMPTS)queue.shift();else await wait(retryDelayMs);
    }
   }
   return false
  }finally{running=false}
 }
 return {
  enqueue(job){if(!job||!endingJudgeEligible(job.state,job.roll))return Promise.resolve(false);queue.push({...job,attempts:0});if(queue.length>ENDING_JUDGE_QUEUE_LIMIT)queue=queue.slice(-ENDING_JUDGE_QUEUE_LIMIT);return drain()},
  size(){return queue.length},
  busy(){return running}
 };
}

