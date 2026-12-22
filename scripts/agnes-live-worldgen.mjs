// Live Agnes world generation: builds random worlds exactly like the in-game Developer AutoTest
// (createDeveloperAutotestWorld in app.js), through the browser module graph, and checks that the
// compiled world validates and that its player-visible text is in the chosen language.
//
// Usage:
//   AGNES_API_KEY=... node scripts/agnes-live-worldgen.mjs [--locales zh-Hant,en] [--seed 7] [--strict]
//
// The API key is never printed or written to disk. Issues are warnings; --strict exits 1 on any issue.
import {pathToFileURL} from "node:url";
import {appImport} from "./browser-import-map.mjs";
import {redact} from "./agnes-live-smoke.mjs";
import {languageIssue} from "./agnes-live-playtest.mjs";
import {localizedStaticText} from "../src/v0594-static-i18n.js";

function memoryStorage(){const d=new Map();return {get length(){return d.size},key:i=>[...d.keys()][i]??null,getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>d.set(k,String(v)),removeItem:k=>d.delete(k),clear:()=>d.clear()}}
function seeded(seed){let s=(Number(seed)>>>0)||1;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}

export function visibleWorldTexts(state){
 const w=state?.world||{},reg=w.registry||{},out=[];
 const push=(label,value)=>{const text=String(value||"").trim();if(text)out.push({label,text})};
 push("world.name",w.name);push("world.summary",w.summary);push("narrative",state?.narrative);
 for(const s of (state?.suggestions||[]).slice(0,4))push("suggestion",typeof s==="string"?s:s?.label);
 for(const l of (reg.locations||[]).filter(x=>x?.known).slice(0,6)){push("location.name",l.name);push("location.description",l.description)}
 push("quest.main",state?.quests?.main?.title||state?.quests?.main?.objective);
 return out
}

export async function runAgnesLiveWorldgen({apiKey=process.env.AGNES_API_KEY,endpoint=process.env.AGNES_API_URL,locales=["zh-Hant","en"],seed=Date.now(),log=console.log}={}){
 const key=String(apiKey||"").trim();
 if(!key)return {status:"SKIPPED",worlds:[],issues:[]};
 const hadStorage=Object.prototype.hasOwnProperty.call(globalThis,"localStorage"),priorStorage=globalThis.localStorage,priorLocale=globalThis.ELYNDRA_LOCALE;
 globalThis.localStorage=memoryStorage();if(!endpoint)globalThis.__ELYNDRA_FORCE_PROVIDER_PACING__=true;
 const worlds=[],issues=[],random=seeded(seed);
 try{
  const settings=await appImport("ai-settings"),client=await appImport("ai-client"),creation=await appImport("world-creation"),engine=await appImport("world-engine"),registry=await appImport("world-registry"),origin=await appImport("origin-runtime"),autotest=await appImport("ai-autotest"),locale=await appImport("locale-runtime"),storage=await appImport("storage");
  const {simplifiedChineseLeak}=await import("../src/traditional-chinese-guard.js");
  settings.saveAISettings({provider:"agnes",apiKey:key,...(endpoint?{endpoint:String(endpoint)}:{})});
  for(const [index,id] of locales.entries()){
   locale.saveLocale(id);
   const started=Date.now(),row={locale:id,ok:false};worlds.push(row);
   try{
    const raw=autotest.randomAutotestWorldRaw(random,index);row.style=raw.worldStyle;
    const draft=creation.createWorldCreationDraft(raw),compiled=creation.compileWorldCreation(draft),state=engine.newGame(compiled);creation.applyWorldCreationState(state,compiled);
    const stages=[];
    const candidate=await client.generateWorldCandidate(compiled,state.world.constitution,p=>{if(p?.label&&stages.at(-1)!==p.label)stages.push(p.label)});
    row.stages=stages.length;
    const check=creation.validateWorldCreationCandidate(compiled,candidate);if(!check.valid)issues.push({locale:id,code:"CONSTITUTION_INVALID",detail:check.errors.slice(0,6).join(",")});
    engine.applyWorldCandidate(state,candidate);
    if(state.world.originOpeningCompliance?.status!=="PASS")issues.push({locale:id,code:"ORIGIN_OPENING_NOT_VERIFIED",detail:String(state.world.originOpeningCompliance?.status||"UNKNOWN")});
    registry.canonizeGeneration(state,candidate.generation);registry.repairPlayerLocation(state);origin.applyOriginRuntime(state,{phase:"POST_CANON"});
    const migrated=storage.migrateSave(state),valid=engine.validateWorld(migrated.world);
    if(!valid.valid)issues.push({locale:id,code:"WORLD_INVALID",detail:valid.errors.slice(0,6).join(",")});
    row.name=migrated.world?.name;row.locations=(migrated.world?.registry?.locations||[]).length;row.npcs=(migrated.world?.registry?.npcs||[]).length;
    // Fixed engine strings (e.g. the starting main quest title) go through the static dictionary on screen, as the app shows them.
    for(const {label,text:raw} of visibleWorldTexts(migrated)){const text=localizedStaticText(raw,id);const lang=languageIssue(text,id,{simplifiedLeak:simplifiedChineseLeak,hasLocaleLeak:locale.hasLocaleLeak});if(lang){issues.push({locale:id,code:"TEXT_"+lang.split(":")[0],detail:label,sample:text.slice(0,140)});break}}
    row.ok=!issues.some(x=>x.locale===id)
   }catch(error){issues.push({locale:id,code:"WORLDGEN_THREW",detail:redact(error?.message||String(error),key).slice(0,300)})}
   row.ms=Date.now()-started;
   log(`${row.ok?"✓":"✗"} [${id}] ${row.style||""} «${row.name||""}» ${row.locations??"?"} locations, ${row.npcs??"?"} NPCs, ${row.stages??"?"} stages, ${Math.round(row.ms/1000)}s`)
  }
  return {status:issues.length?"FAILED":"PASSED",worlds,issues}
 }finally{
  delete globalThis.__ELYNDRA_FORCE_PROVIDER_PACING__;
  if(priorLocale===undefined)delete globalThis.ELYNDRA_LOCALE;else globalThis.ELYNDRA_LOCALE=priorLocale;
  if(hadStorage)globalThis.localStorage=priorStorage;else delete globalThis.localStorage
 }
}

function annotate(kind,message){if(process.env.GITHUB_ACTIONS==="true")console.log(`::${kind} title=Agnes live worldgen::${String(message).replace(/\r?\n/g," ")}`);else console.log(`[${kind}] ${message}`)}

if(import.meta.url===pathToFileURL(process.argv[1]||"").href){
 const arg=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:""};
 const locales=arg("--locales")?arg("--locales").split(",").map(x=>x.trim()).filter(Boolean):undefined;
 try{
  const result=await runAgnesLiveWorldgen({locales,seed:Number(arg("--seed"))||Date.now()});
  if(result.status==="SKIPPED"){annotate("warning","AGNES_API_KEY is not set; live worldgen skipped.");process.exit(0)}
  const ok=result.worlds.filter(w=>w.ok).length;
  annotate(result.issues.length?"error":"notice",`${result.status}: ${ok}/${result.worlds.length} worlds clean (${result.worlds.map(w=>`${w.locale} ${w.style||""} ${Math.round((w.ms||0)/1000)}s`).join(", ")})`);
  for(const issue of result.issues.slice(0,9))annotate("warning",`[${issue.locale}] ${issue.code} ${issue.detail||""} ${issue.sample?"« "+issue.sample+" »":""}`);
  console.log(JSON.stringify(result,null,1));
  process.exit(result.issues.length&&process.argv.includes("--strict")?1:0)
 }catch(error){annotate("error",`CRASHED: ${redact(error?.message||String(error),process.env.AGNES_API_KEY)}`);process.exit(1)}
}
