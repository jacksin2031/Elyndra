#!/usr/bin/env node
// Turns the files the campaign playthrough saved (campaign-world.json, campaign-telemetry.json) into
// short GitHub annotations: how the world is laid out around the player, and what happened on
// each turn. GitHub keeps only 10 notices per step, so the report is printed in parts (--part N).
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";

const clip=(v,n=80)=>String(v??"").replace(/\s+/g," ").trim().slice(0,n);
function findState(value,depth=0){
 if(!value||typeof value!=="object"||depth>6)return null;
 if(value.world?.registry&&value.player)return value;
 for(const v of Object.values(value)){const hit=findState(v,depth+1);if(hit)return hit}
 return null
}
export function worldLines(state){
 if(!state)return ["WORLD state not found"];
 const r=state.world?.registry||{},locs=r.locations||[],npcs=r.npcs||[],routes=state.world?.travel?.routes||[],here=String(state.player?.locationId||state.world?.state?.locationId||""),cur=locs.find(l=>String(l.id)===here)||locs.find(l=>l.name===state.player?.location);
 const name=id=>locs.find(l=>String(l.id)===String(id))?.name||id;
 const out=[];
 out.push(`START ${clip(cur?.name,40)} id=${cur?.id} known=${cur?.known} type=${clip(cur?.type,20)} · origin ${state.player?.originRuntime?.knowledgePolicy}/${state.player?.originRuntime?.originId} · desc ${clip(cur?.description,240)}`);
 out.push(`LOCATIONS ${locs.map(l=>`${clip(l.name,24)}(${l.id},${l.known?"K":"-"},${clip(l.type,12)}${l.accessRequirements?.length?",locked":""})`).join(" | ")}`);
 out.push(`ROUTES ${routes.map(x=>`${clip(name(x.fromId),18)}→${clip(name(x.toId),18)}${x.open===false?"(closed)":""}`).join(" | ")||"none"}`);
 out.push(`NPCS ${npcs.map(n=>`${clip(n.name,16)}@${clip(name(n.locationId),18)}${n.known?",K":""}${n.encountered?",met":""}`).join(" | ")}`);
 const facts=state.world?.canon?.facts||[];
 out.push(`PUBLIC FACTS ${facts.filter(f=>String(f.visibility).toLowerCase()==="public").map(f=>`${clip(f.id,24)}: ${clip(f.text,90)}`).join(" | ")||"none"}`);
 out.push(`TIMELINE ${(state.world?.timeline||[]).map(x=>`${clip(x.title,20)} d${x.earliestDay}-${x.latestDay} ${x.status} ${x.impactScope||""}`).join(" | ")}`);
 out.push(`KNOWLEDGE ${(state.knowledge||[]).map(k=>`[${k.status}${k.factId?"·"+clip(k.factId,18):""}] ${clip(k.title,18)}: ${clip(k.text,60)}`).join(" | ")}`);
 return out
}
export function turnLines(entries=[]){
 const turns=[];let t=null;
 for(const e of entries){
  const d=e.data||{};
  if(e.type==="PLAYER_ACTION_START"||e.type==="AUTOTEST_TURN_STARTED"&&!t){t={action:clip(d.action||d.label,70),notes:[]};turns.push(t);continue}
  if(!t)continue;
  if(e.type==="ACTION_ASSESSMENT"){t.action=clip(d.action,70)||t.action;t.kind=d.kind;t.intent=d.intent}
  else if(e.type==="ENGINE_ACTION_RESULT"){t.roll=d.roll?`${d.roll.success?"OK":"FAIL"}${d.roll.total}/${d.roll.dc}`:d.blocked?`BLOCKED${d.blockReason?":"+d.blockReason:""}`:d.deterministic?"DET":"-"}
  else if(e.type==="SCENE_PROVENANCE_REJECTED")t.notes.push("sceneX:"+(d.issues||[]).map(i=>i.type+"="+clip(i.value,12)).join(","));
  else if(e.type==="STATE_PATCH_GROUNDING_REJECTED")t.notes.push("patchX:"+(d.rejected||[]).map(i=>`${i.op}:${i.reason}`).join(","));
  else if(e.type==="STATE_PATCH_VALIDATION"&&d.status!=="PASS")t.notes.push("patch:"+d.status);
  else if(e.type==="ENGINE_GROUNDED_TRAVEL_APPLIED")t.notes.push("travel→"+clip(d.to,20));
  else if(e.type==="TURN_COMMIT")t.notes.push("commit");
  else if(e.type==="CAMPAIGN_ENDING_JUDGED")t.notes.push(`ending:${d.accepted?"ACCEPTED":d.resolved?"resolved-low":"no"}${d.confidence!=null?"@"+d.confidence:""} ${clip(d.reason,60)}`);
  else if(/FAILED$/.test(e.type))t.notes.push(e.type);
 }
 return turns.map((x,i)=>`#${i+1} ${x.kind||"?"}/${x.intent||"?"} ${x.roll||"-"} ${x.action} [${[...new Set(x.notes)].join(" ")}]`)
}
export function reportParts(state,entries){
 const lines=[...worldLines(state),...turnLines(entries)],parts=[];let cur="";
 for(const line of lines){if(cur&&cur.length+line.length>3600){parts.push(cur);cur=""}cur+=(cur?" ‖ ":"")+line}
 if(cur)parts.push(cur);return parts
}
if(import.meta.url===pathToFileURL(process.argv[1]||"").href){
 const part=Math.max(1,Number(process.argv[process.argv.indexOf("--part")+1])||1),per=10;
 let state=null,entries=[];
 try{state=findState(JSON.parse(await readFile("campaign-world.json","utf8")))}catch{}
 try{entries=JSON.parse(await readFile("campaign-telemetry.json","utf8")).entries||[]}catch{}
 const parts=reportParts(state,entries).slice((part-1)*per,part*per);
 for(const p of parts)console.log(`::notice title=Campaign report ${part}::${p.replace(/\r?\n/g," ")}`)
}
