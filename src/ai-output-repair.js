import {recordDebug} from "./debug-telemetry.js?v=59012";
import {createPipelineTrace,REPAIR_DISPOSITION,REPAIR_SEVERITY} from "./runtime-observability.js?v=59013";
import {traditionalizeChineseText} from "./traditional-chinese-guard.js?v=59014";
import {toSimplifiedChinese} from "./v0594-static-i18n.js?v=61025";

// Deterministic repair gate. It may normalize, bind to existing Engine-owned data,
// or remove unsupported claims. It MUST NOT invent Canon.
const text=(value,max=500)=>String(value??"").normalize("NFC").replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,max);
const list=value=>Array.isArray(value)?value:[];
const plain=value=>value&&typeof value==="object"&&!Array.isArray(value);
const norm=value=>text(value,180).normalize("NFKC").toLowerCase().replace(/[\s\u3000]+/g,"").replace(/[「」『』“”\"'`，,。.!！?？:：;；、()（）\[\]【】]/g,"");
const ENTITY_EDGE=/^[\s「」『』“”\"'`，,。.!！?？:：;；、()（）\[\]【】]+|[\s「」『』“”\"'`，,。.!！?？:：;；、()（）\[\]【】]+$/g;
const VALID_SCENE_OUTCOME=new Set(["SUCCESS","FAILURE"]),VALID_SUGGESTION_KIND=new Set(["OBSERVE","SOCIAL","TRAVEL","RISKY","GENERAL"]),VALID_RISK=new Set(["LOW","MEDIUM","HIGH","EXTREME","UNKNOWN"]),VALID_APPROACH=new Set(["STEADY","SOCIAL","BOLD","CREATIVE"]);
const OP_CAPABILITY=Object.freeze({DISCOVER_FACT:"DISCOVER_FACT",SET_WORLD_NAME_KNOWN:"SET_WORLD_NAME_KNOWN",SET_CALENDAR_KNOWN:"SET_CALENDAR_KNOWN",REVEAL_ENTITY:"REVEAL_ENTITY",MOVE_PLAYER:"MOVE_PLAYER",ACQUIRE_ITEM:"ACQUIRE_ITEM",START_ENCOUNTER:"START_ENCOUNTER",NPC_RELATIONSHIP_SIGNAL:"NPC_RELATIONSHIP_SIGNAL",FACTION_REPUTATION_SIGNAL:"FACTION_REPUTATION_SIGNAL",QUEST_HINT:"QUEST_HINT",COMPANION_SIGNAL:"COMPANION_SIGNAL",LEARN_RECIPE:"LEARN_RECIPE",LEARN_MAGIC:"LEARN_MAGIC",GENERATE_CONTENT:"GENERATE_CONTENT",WORLD_IMPACT_SIGNAL:"WORLD_IMPACT_SIGNAL",TIMELINE_SIGNAL:"TIMELINE_SIGNAL"});
const issue=(code,disposition=REPAIR_DISPOSITION.NORMALIZED,severity=REPAIR_SEVERITY.RECOVERABLE,details={})=>({code,disposition,severity,...details});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function sanitizeAiEntityName(value,max=120){return text(value,max).replace(ENTITY_EDGE,"").replace(/\s{2,}/g," ").trim().slice(0,max)}
export function isLocationTypeInstruction(value){
 const source=text(value,240).normalize("NFKC").toLocaleLowerCase().replace(/[「」『』“”\"'`]/g,"").replace(/\s+/g," ").trim();
 if(!source)return false;
 return /^(?:地點類型|地点类型|location\s+type|type\s+of\s+(?:the\s+)?location|place\s+type)(?:\s*[:：=].*)?$/i.test(source)
  || /^(?:具體|具体)?(?:地點|地点)?用途(?:或|\/)形態(?:\s*[；;]\s*不得輸出\s*(?:地點類型|地点类型))?$/.test(source);
}
function registryRows(snapshot={},kind=""){
 const player=snapshot?.registry||snapshot?.world?.registry||{},director=snapshot?.directorRegistry||{},key=kind==="sideQuest"?"sideQuests":kind==="npc"?"npcs":kind==="faction"?"factions":kind==="location"?"locations":"";if(!key)return [];
 const out=[],seen=new Set();for(const row of [...list(player[key]),...list(director[key])]){const seal=String(row?.id||"")+"|"+String(row?.name||row?.title||"");if(!seal||seen.has(seal))continue;seen.add(seal);out.push(row)}return out
}
function canonicalEntity(snapshot,kind,value){const raw=text(value,140);if(!raw)return null;const rows=registryRows(snapshot,kind),exact=rows.find(x=>String(x?.id||"")===raw);if(exact)return exact;const key=norm(raw);if(!key)return null;const matches=rows.filter(x=>[x?.id,x?.name,x?.title].some(v=>v&&norm(v)===key));return matches.length===1?matches[0]:null}
function canonicalFact(snapshot,value){const raw=text(value,140);if(!raw)return null;const facts=list(snapshot?.directorCanon||snapshot?.world?.canon?.facts||snapshot?.canon?.facts),exact=facts.find(x=>String(x?.id||"")===raw);if(exact)return exact;const key=norm(raw),matches=facts.filter(x=>[x?.id,x?.title,x?.text].some(v=>v&&norm(v)===key));return matches.length===1?matches[0]:null}
function capabilitySet(plan={}){return new Set(list(plan?.capabilities).map(x=>String(x||"").toUpperCase()).filter(Boolean))}
function finalize(value,raw,issues=[],dropped=[]){const reasons=[...new Set(issues.map(x=>x.code))];return {value,changed:value==null||issues.length>0||dropped.length>0||!same(value,raw),issues,reasons,dropped}}

// v0.61.25 live Agnes runs: the model often labels a plain observation as sourceKind CANON with an
// invented fact id and a place name (or the action text) as sourceId, so the whole patch was dropped.
// Treat it as what it is: something seen at the player's current place, or heard from a canonical NPC.
// The grounding step still has to find the claim in what the player actually saw or heard.
function reboundDiscoverySource(snapshot={},row={}){
 const evidence=String(row.evidenceType||"OBSERVED").toUpperCase(),npc=canonicalEntity(snapshot,"npc",row.sourceId),place=text(snapshot?.player?.location||snapshot?.playerLocation?.name||snapshot?.location?.name,140);
 if(npc?.id&&evidence==="HEARD")return {...row,sourceKind:"NPC",sourceId:String(npc.id),factId:""};
 if(place&&["OBSERVED","EXAMINED"].includes(evidence))return {...row,sourceKind:"LOCATION",sourceId:place,factId:""};
 return null
}
export function repairStatePatchCandidate(raw,{plan={},snapshot={}}={}){
 const issues=[],dropped=[];if(!plain(raw))return finalize(null,raw,[issue("PATCH_NOT_OBJECT",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT)]);
 const allowed=capabilitySet(plan),operations=[];
 for(const [index,input] of list(raw.operations).entries()){
  if(!plain(input)){dropped.push({index,reason:"OP_NOT_OBJECT"});issues.push(issue("OP_NOT_OBJECT",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index}));continue}
  const originalOp=String(input.op||"").trim(),op=originalOp.toUpperCase(),cap=OP_CAPABILITY[op];if(originalOp!==op)issues.push(issue("OP_ENUM_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE,{index,op}));
  if(!cap||!allowed.has(cap)){dropped.push({index,op,reason:"OP_NOT_AUTHORIZED"});issues.push(issue("OP_NOT_AUTHORIZED",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index,op}));continue}
  let row={...input,op};
  const bind=(kind,key,missingCode)=>{const before=String(row[key]||""),entity=canonicalEntity(snapshot,kind,before);if(!entity?.id){dropped.push({index,op,reason:missingCode});issues.push(issue(missingCode,REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index,op}));return false}row[key]=String(entity.id);if(before!==row[key])issues.push(issue("CANONICAL_ID_BOUND",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION,{index,op,kind}));return true};
  if((op==="NPC_RELATIONSHIP_SIGNAL"||op==="COMPANION_SIGNAL")&&!bind("npc","npcId","NPC_NOT_CANONICAL"))continue;
  if(op==="FACTION_REPUTATION_SIGNAL"&&!bind("faction","factionId","FACTION_NOT_CANONICAL"))continue;
  if(op==="REVEAL_ENTITY"){const kind=String(row.kind||"").trim(),before=String(row.id||""),entity=canonicalEntity(snapshot,kind,before);if(!entity?.id){dropped.push({index,op,reason:"REVEAL_ENTITY_NOT_CANONICAL"});issues.push(issue("REVEAL_ENTITY_NOT_CANONICAL",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index,op,kind}));continue}row.id=String(entity.id);if(before!==row.id)issues.push(issue("CANONICAL_ID_BOUND",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION,{index,op,kind}))}
  if(op==="DISCOVER_FACT"&&String(row.sourceKind||"").toUpperCase()==="CANON"){const before=String(row.factId||row.sourceId||""),fact=canonicalFact(snapshot,before);if(!fact?.id){const rebound=reboundDiscoverySource(snapshot,row);if(!rebound){dropped.push({index,op,reason:"FACT_NOT_CANONICAL"});issues.push(issue("FACT_NOT_CANONICAL",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index,op}));continue}row=rebound;issues.push(issue("DISCOVERY_SOURCE_REBOUND",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION,{index,op,kind:rebound.sourceKind}))}else{row.factId=String(fact.id);row.sourceId=String(fact.id);row.sourceKind="CANON";if(before!==row.factId)issues.push(issue("CANONICAL_ID_BOUND",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION,{index,op,kind:"fact"}))}}
  for(const [target,key] of [["ACQUIRE_ITEM","item"],["START_ENCOUNTER","enemy"]])if(op===target&&plain(row[key])){const before=String(row[key].name||""),name=sanitizeAiEntityName(before,100);row[key]={...row[key],name};if(name!==before)issues.push(issue("ENTITY_NAME_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE,{index,op}))}
  operations.push(row)
 }
 const baseRevision=Number(plan?.baseRevision),rawRevision=Number(raw.baseRevision),value={...raw,baseRevision:Number.isFinite(baseRevision)?baseRevision:rawRevision||0,operations};
 if(Number.isFinite(baseRevision)&&rawRevision!==baseRevision)issues.push(issue("BASE_REVISION_REBOUND",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION));else if(raw.baseRevision!==value.baseRevision)issues.push(issue("BASE_REVISION_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE));
 return finalize(value,raw,issues,dropped)
}

function repairSuggestion(input,index){
 let row=input,issues=[];if(typeof row==="string"){row={label:row,action:row};issues.push(issue("SUGGESTION_SHAPE_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE,{index}))}if(!plain(row))return {value:null,issues:[issue("SUGGESTION_NOT_OBJECT",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index})],reason:"SUGGESTION_NOT_OBJECT",index};
 const label=text(row.label||row.action,120),action=text(row.action||row.label,220);if(!label||!action)return {value:null,issues:[issue("SUGGESTION_EMPTY",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT,{index})],reason:"SUGGESTION_EMPTY",index};
 const rawKind=String(row.kind||"GENERAL"),rawRisk=String(row.risk||"UNKNOWN"),rawApproach=String(row.approach||"STEADY"),kind=rawKind.toUpperCase(),risk=rawRisk.toUpperCase(),approach=rawApproach.toUpperCase(),fixed={...row,label,action,kind:VALID_SUGGESTION_KIND.has(kind)?kind:"GENERAL",risk:VALID_RISK.has(risk)?risk:"UNKNOWN",approach:VALID_APPROACH.has(approach)?approach:"STEADY",targetId:text(row.targetId,120)||null,requiredItemIds:list(row.requiredItemIds).map(x=>text(x,120)).filter(Boolean).slice(0,8),requiredCapabilities:list(row.requiredCapabilities).map(x=>text(x,80)).filter(Boolean).slice(0,8),requirementsSatisfied:row.requirementsSatisfied===true,progression:row.progression===true};
 if(!same(fixed,row))issues.push(issue("SUGGESTION_FIELDS_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE,{index}));return {value:fixed,issues,reason:null,index}
}
function transformStringValues(value,fn){if(typeof value==="string")return fn(value);if(Array.isArray(value))return value.map(x=>transformStringValues(x,fn));if(plain(value)){const out={};for(const [k,v] of Object.entries(value))out[k]=transformStringValues(v,fn);return out}return value}
export function repairSceneCandidate(raw,{expectedOutcome="",locale=""}={}){
 const issues=[],dropped=[];if(!plain(raw))return finalize(null,raw,[issue("SCENE_NOT_OBJECT",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT)]);
 if(!String(raw.outcome||"").trim()||!/\p{L}/u.test(String(raw.narrative||""))||!Array.isArray(raw.suggestions))return finalize(null,raw,[issue("SCENE_SHAPE_INCOMPLETE",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT)]);
 const lang=String(locale||""),source=lang==="zh-Hant"?transformStringValues(raw,traditionalizeChineseText):lang==="zh-Hans"?transformStringValues(raw,toSimplifiedChinese):raw;if(!same(source,raw))issues.push(issue(lang==="zh-Hans"?"LANGUAGE_SIMPLIFIED":"LANGUAGE_TRADITIONALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE));
 const value={...source,narrative:text(source.narrative,1800)};if("sceneTitle" in source)value.sceneTitle=text(source.sceneTitle,160);const expected=String(expectedOutcome||"").toUpperCase(),actual=String(source.outcome||"").toUpperCase();
 if(VALID_SCENE_OUTCOME.has(expected)&&actual!==expected){value.outcome=expected;issues.push(issue("OUTCOME_REBOUND",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION))}else value.outcome=VALID_SCENE_OUTCOME.has(actual)?actual:expected||"FAILURE";
 const suggestions=[];for(const [index,row] of list(source.suggestions).entries()){const fixed=repairSuggestion(row,index);issues.push(...fixed.issues);if(fixed.value)suggestions.push(fixed.value);else dropped.push({index,reason:fixed.reason})}value.suggestions=suggestions.slice(0,4);if(list(source.suggestions).length>4)issues.push(issue("SUGGESTION_LIMIT_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE));if(dropped.length)issues.push(issue("INVALID_SUGGESTIONS_DROPPED",REPAIR_DISPOSITION.DROPPED,REPAIR_SEVERITY.HARD_REJECT));return finalize(value,raw,issues,dropped)
}
function cleanEntityObject(row,kind,issues){if(!plain(row))return row;const next={...row};if("name" in next){const before=String(next.name||""),after=sanitizeAiEntityName(before,120);next.name=after;if(before!==after)issues.push(issue("ENTITY_NAME_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE,{kind}))}if(kind==="sideQuest"&&"title" in next){const before=String(next.title||""),after=sanitizeAiEntityName(before,140);next.title=after;if(before!==after)issues.push(issue("ENTITY_NAME_NORMALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE,{kind}))}if(kind==="location"&&isLocationTypeInstruction(next.type)){delete next.type;issues.push(issue("LOCATION_TYPE_INSTRUCTION_REMOVED",REPAIR_DISPOSITION.DROPPED,REPAIR_SEVERITY.HARD_REJECT,{kind}))}return next}
export function repairWorldStageCandidate(stage,raw,context={}){if(!plain(raw))return finalize(raw,raw);const localized=String(context?.locale||"")==="zh-Hant"?transformStringValues(raw,traditionalizeChineseText):raw,value=structuredClone(localized),issues=[];if(!same(localized,raw))issues.push(issue("LANGUAGE_TRADITIONALIZED",REPAIR_DISPOSITION.NORMALIZED,REPAIR_SEVERITY.RECOVERABLE));const fixArray=(container,key,kind)=>{if(!plain(container)||!Array.isArray(container[key]))return;container[key]=container[key].map(row=>cleanEntityObject(row,kind,issues))};fixArray(value,"npcs","npc");fixArray(value,"locations","location");fixArray(value,"factions","faction");fixArray(value,"sideQuests","sideQuest");if(plain(value.location))value.location=cleanEntityObject(value.location,"location",issues);if(plain(value.generation)){fixArray(value.generation,"npcs","npc");fixArray(value.generation,"locations","location");fixArray(value.generation,"factions","faction");fixArray(value.generation,"sideQuests","sideQuest")}if(plain(value.faction))value.faction=cleanEntityObject(value.faction,"faction",issues);const stageId=String(stage||"").toUpperCase();if(stageId==="CAST"){
 const npcs=[...list(value.npcs),...list(value.generation?.npcs)],names=npcs.map(x=>String(x?.name||"")).filter(Boolean);for(const npc of npcs)if(npc?.known===true){npc.known=false;issues.push(issue("OPENING_NPC_VISIBILITY_DEFERRED",REPAIR_DISPOSITION.BOUND,REPAIR_SEVERITY.CONTRACT_VIOLATION))}
 if(Array.isArray(value.suggestions)){const before=value.suggestions.length,valueText=x=>String(typeof x==="string"?x:(x?.action||x?.label||"")),blocked=x=>{const s=valueText(x);return names.some(n=>n&&s.includes(n))||/(?:眼前的陌生人|陌生人|stranger|unknown person|見知らぬ人|知らない人)/i.test(s)};value.suggestions=value.suggestions.filter(x=>!blocked(x));if(value.suggestions.length!==before)issues.push(issue("OPENING_NPC_SUGGESTION_DROPPED",REPAIR_DISPOSITION.DROPPED,REPAIR_SEVERITY.CONTRACT_VIOLATION))}
 }
 const out=finalize(value,raw,issues,[]);out.stage=stageId;return out}
function repairCore(type,raw,context={}){if(type==="STATE_PATCH")return repairStatePatchCandidate(raw,context);if(type==="SCENE")return repairSceneCandidate(raw,context);if(type==="WORLD_STAGE")return repairWorldStageCandidate(context?.stage,raw,context);return finalize(raw,raw)}
function outputShape(value){if(!plain(value))return {type:Array.isArray(value)?"array":typeof value};return {keys:Object.keys(value).slice(0,24),operations:list(value.operations).length,suggestions:list(value.suggestions).length,npcs:list(value.npcs).length,locations:list(value.locations).length,factions:list(value.factions).length,sideQuests:list(value.sideQuests).length}}
function deriveTrace(type,context={}){const inherited=plain(context?.trace)?context.trace:{},baseRevision=context?.plan?.baseRevision??context?.snapshot?.stateRevision;return createPipelineTrace({...inherited,stage:inherited.stage??context?.stage??type,turnId:inherited.turnId??context?.turnId??(baseRevision==null?null:`REV-${baseRevision}`)})}
function attachTrace(value,trace){if(!plain(value))return;try{Object.defineProperty(value,"__elyndraTrace",{value:trace,enumerable:false,configurable:true})}catch{}}
export function aiOutputTrace(value){return plain(value)&&plain(value.__elyndraTrace)?value.__elyndraTrace:null}
export function verifyRepairIdempotence(kind,raw,context={}){const type=String(kind||"").toUpperCase(),first=repairCore(type,structuredClone(raw),context);if(first.value==null)return {ok:true,first,second:null};const second=repairCore(type,structuredClone(first.value),context),ok=second.value!=null&&!second.changed&&!second.dropped?.length&&same(first.value,second.value);return {ok,first,second}}
export function repairAiOutput(kind,raw,context={}){
 const type=String(kind||"").toUpperCase(),trace=deriveTrace(type,context);recordDebug("AI_OUTPUT_RECEIVED",{...trace,repairKind:type,before:outputShape(raw)});let result=repairCore(type,raw,context),idempotence={ok:true};
 if(result.value!=null){const second=repairCore(type,structuredClone(result.value),context);idempotence={ok:second.value!=null&&!second.changed&&!second.dropped?.length&&same(result.value,second.value)};if(!idempotence.ok){result=finalize(null,raw,[...list(result.issues),issue("REPAIR_NON_IDEMPOTENT",REPAIR_DISPOSITION.REJECTED,REPAIR_SEVERITY.HARD_REJECT)],list(result.dropped));recordDebug("AI_REPAIR_NON_IDEMPOTENT",{...trace,repairKind:type})}}
 const issues=list(result.issues),hardRejects=issues.filter(x=>x.severity===REPAIR_SEVERITY.HARD_REJECT).length,masking=result.value!=null&&issues.some(x=>x.severity!==REPAIR_SEVERITY.RECOVERABLE),dispositionCounts={};for(const row of issues)dispositionCounts[row.disposition]=(dispositionCounts[row.disposition]||0)+1;result={...result,hardRejects,masking,idempotent:idempotence.ok,trace,dispositionCounts};attachTrace(result.value,trace);
 if(result.changed||result.dropped?.length||result.value==null)recordDebug(result.value==null?"AI_OUTPUT_REJECTED":"AI_OUTPUT_REPAIRED",{...trace,repairKind:type,masking,hardRejects,idempotent:idempotence.ok,issues:issues.slice(0,30).map(x=>({code:x.code,disposition:x.disposition,severity:x.severity,index:x.index,op:x.op,kind:x.kind})),reasons:result.reasons,dropped:list(result.dropped).slice(0,20),before:outputShape(raw),after:outputShape(result.value)});return result
}
