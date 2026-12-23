import {endgameWindowOpen} from "./world-pacing.js?v=57025";
const id=()=>crypto.randomUUID?.()||Math.random().toString(36).slice(2);
const STAGES=["DORMANT","RUMORS","ESCALATING","CRISIS","ENDGAME"];
const CRISIS_STAGE_SUMMARY={RUMORS:"不安的傳聞開始在各地流傳，危機正在醞釀。",ESCALATING:"局勢明顯升級，危機的影響已擴散到日常生活。",CRISIS:"危機全面爆發，各方勢力都被迫做出反應。",ENDGAME:"危機走到終局，世界的命運將由接下來的選擇決定。"};
export function ensureCrisis(state){state.world.state.crisis??={stage:"DORMANT",pressure:0,lastStageDay:state.world.state.day,history:[]};return state.world.state.crisis}
function canonKnowledge(state){
 const knowledge=Array.isArray(state.knowledge)?state.knowledge:[],canonIds=new Set((state.world?.canon?.facts||[]).map(f=>f.id)),historyIds=new Set((state.world?.history||[]).map(h=>h.id));
 return knowledge.filter(k=>k?.status==="VERIFIED"&&typeof k?.text==="string"&&k.text.trim().length>=8&&((typeof k.factId==="string"&&canonIds.has(k.factId))||(typeof k.historyId==="string"&&historyIds.has(k.historyId))));
}
// What the player has actually found out: confirmed canon facts and history, plus findings the engine
// grounded at a real place or person in this world. A player who investigates the places in front of them
// can face the crisis even when no finding matches the wording of the world's public lore.
export function investigationKnowledge(state){
 const canon=canonKnowledge(state),seen=new Set(canon);
 const grounded=(Array.isArray(state.knowledge)?state.knowledge:[]).filter(k=>!seen.has(k)&&["CONFIRMED","VERIFIED"].includes(String(k?.status||"").toUpperCase())&&typeof k?.text==="string"&&k.text.trim().length>=8&&k?.sourceRef&&typeof k.sourceRef.id==="string"&&k.sourceRef.id&&String(k.sourceRef.kind||"").toUpperCase()!=="ORIGIN"&&(k.sources||[]).some(x=>String(x).startsWith("ENGINE_GROUNDED_")));
 return [...canon,...grounded];
}
export function endgameReadiness(state){
 const verified=canonKnowledge(state),findings=investigationKnowledge(state);
 const rawScore=Math.max(0,Number(state.player?.knowledgeScore)||0),score=Math.min(rawScore,findings.reduce((n,k)=>n+(verified.includes(k)?Math.max(1,Number(k.score)||4):Math.max(1,Number(k.score)||1)),0)),substantial=findings.length;
 const need=endgameKnowledgeRequirement(state,verified),pacingReady=endgameWindowOpen(state),knowledgeReady=score>=need.score&&substantial>=need.knowledge;
 return {ready:knowledgeReady&&pacingReady,knowledgeReady,pacingReady,knowledgeScore:score,rawKnowledgeScore:rawScore,substantialKnowledge:substantial,requiredScore:need.score,requiredKnowledge:need.knowledge}
}
// The endgame asks for most of what this world lets a player confirm, up to the full bar of 10 points
// and 3 facts. A world with few public facts and no ruins to search could otherwise never reach it.
export function endgameKnowledgeRequirement(state,verified=[]){
 const verifiedScore=new Map(verified.map(k=>[String(k.factId||k.historyId||""),Math.max(1,Number(k.score)||4)]));
 const publicFacts=(state.world?.canon?.facts||[]).filter(f=>String(f?.visibility||"").toLowerCase()==="public");
 const ruinHistory=new Set((state.world?.dungeons?.sites||[]).flatMap(site=>(site?.rooms||[]).map(r=>r?.historyId).filter(Boolean)).map(String));
 let attainable=0,sources=0;
 for(const f of publicFacts){attainable+=verifiedScore.get(String(f.id))??2;sources++}
 for(const h of state.world?.history||[])if(ruinHistory.has(String(h.id))||verifiedScore.has(String(h.id))){attainable+=verifiedScore.get(String(h.id))??3;sources++}
 // Hidden facts the player has already confirmed count too.
 for(const [ref,value] of verifiedScore)if(ref&&!publicFacts.some(f=>String(f.id)===ref)&&!(state.world?.history||[]).some(h=>String(h.id)===ref)){attainable+=value;sources++}
 return {score:Math.max(2,Math.min(10,Math.ceil(attainable*.75))),knowledge:Math.max(1,Math.min(3,sources))}
}
export function addCrisisPressure(state,amount,reason){
 const c=ensureCrisis(state),before=c.stage;c.pressure=Math.max(0,Math.min(100,c.pressure+Math.max(0,Number(amount)||0)));
 const readiness=endgameReadiness(state),next=c.pressure>=85?(readiness.ready?"ENDGAME":"CRISIS"):c.pressure>=65?"CRISIS":c.pressure>=40?"ESCALATING":c.pressure>=18?"RUMORS":"DORMANT";
 if(STAGES.indexOf(next)>STAGES.indexOf(c.stage)){
  c.stage=next;c.lastStageDay=state.world.state.day;
  const ev={id:id(),type:"CRISIS_STAGE_CHANGED",visibility:"PLAYER_KNOWN",stage:next,summary:CRISIS_STAGE_SUMMARY[next]||"世界的危機出現了新的變化。",day:state.world.state.day,at:Date.now()};
  c.history.push({stage:next,pressure:c.pressure,reason:String(reason||"world").slice(0,180),day:state.world.state.day});c.history=c.history.slice(-12);state.events.push(ev);
  if(next==="ENDGAME"&&state.quests?.main&&state.campaign?.status!=="ENDED"){state.quests.main.status="CLIMAX";state.quests.main.title="世界的真相與最後選擇";state.quests.main.objectives=["追查危機核心","理解世界真相","決定你要守護或改變甚麼"]}
 }
 return {changed:before!==c.stage,stage:c.stage,pressure:c.pressure,endgameReady:readiness.ready}
}
export function crisisSnapshot(state){const c=ensureCrisis(state),readiness=endgameReadiness(state);return {stage:c.stage,pressure:c.pressure,endgameReady:readiness.ready,knowledgeReady:readiness.knowledgeReady,pacingReady:readiness.pacingReady,knowledgeScore:readiness.knowledgeScore,requiredKnowledgeScore:readiness.requiredScore,history:c.history.slice(-4)}}