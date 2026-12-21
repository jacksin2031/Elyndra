// Live Agnes playtest: plays real AI turns on the hand-authored test world in every
// supported locale, using the browser's module graph (index.html import map), and checks
// the contracts a player would notice: the action is understood by AI, the scene is
// accepted, the narration is in the player's language, and the next actions are offered.
//
// Usage:
//   AGNES_API_KEY=... node scripts/agnes-live-playtest.mjs [--locales zh-Hant,en] [--require] [--strict]
//
// The API key is never printed or written to disk. Issues are reported as warnings; --strict exits 1 on any issue.
import {pathToFileURL} from "node:url";
import {appImport} from "./browser-import-map.mjs";
import {redact} from "./agnes-live-smoke.mjs";

export const PLAYTEST_ACTIONS=Object.freeze({
 "zh-Hant":["向廣場上看起來最友善的商人打聽迴響遺跡最近發生的怪事","試著爬上廣場邊的矮牆，眺望通往港口的道路","用火花術點亮手中的乾樹枝，看看能否照出遺跡符文的痕跡"],
 "zh-Hans":["向广场上看起来最友善的商人打听回响遗迹最近发生的怪事","试着爬上广场边的矮墙，眺望通往港口的道路"],
 en:["Ask the friendliest-looking merchant in the square about strange events at the Echo Ruins","Try to climb the low wall at the edge of the square to look toward the harbor road"],
 ja:["広場でいちばん親切そうな商人に、残響遺跡で最近起きた怪しい出来事を尋ねる","広場の端の低い壁によじ登り、港へ続く道を見渡してみる"]
});

const CJK=/[\u3400-\u9fff]/u,KANA=/[\u3040-\u30ff]/u;
export function languageIssue(text,locale,{simplifiedLeak,hasLocaleLeak}={}){
 const value=String(text||"");
 if(!value.trim())return "EMPTY_TEXT";
 if(locale==="en"&&CJK.test(value.replace(/[「」『』]/g,"")))return "CJK_IN_ENGLISH";
 if(locale==="ja"&&!KANA.test(value))return "NO_KANA_IN_JAPANESE";
 if(locale==="zh-Hant"&&simplifiedLeak){const leak=simplifiedLeak(value);if(leak)return `SIMPLIFIED_IN_TRADITIONAL:${leak.character}:${leak.sample}`}
 if(hasLocaleLeak&&hasLocaleLeak(value,locale))return "LOCALE_LEAK";
 return ""
}

function memoryStorage(){const data=new Map();return {get length(){return data.size},key:i=>[...data.keys()][i]??null,getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),clear:()=>data.clear()}}

function captureProviderResponses(){
 const original=globalThis.fetch,rows=[];
 globalThis.fetch=async(url,init)=>{
  const response=await original(url,init);
  try{const body=JSON.parse(String(init?.body||"{}"));const copy=response.clone();copy.text().then(text=>{let content=text;try{content=JSON.parse(text)?.choices?.[0]?.message?.content??text}catch{}rows.push({at:Date.now(),task:String(body?.messages?.[0]?.content||"").slice(0,40),status:response.status,content:String(content||"").slice(0,600)})}).catch(()=>{})}catch{}
  return response
 };
 return {rows,restore:()=>{globalThis.fetch=original}}
}

export async function runAgnesLivePlaytest({apiKey=process.env.AGNES_API_KEY,endpoint=process.env.AGNES_API_URL,locales=Object.keys(PLAYTEST_ACTIONS),actions=PLAYTEST_ACTIONS,repeat=1,log=console.log}={}){
 const key=String(apiKey||"").trim();
 if(!key)return {status:"SKIPPED",turns:[],issues:[]};
 const hadStorage=Object.prototype.hasOwnProperty.call(globalThis,"localStorage"),priorStorage=globalThis.localStorage,priorLocale=globalThis.ELYNDRA_LOCALE;
 globalThis.localStorage=memoryStorage();
 if(!endpoint)globalThis.__ELYNDRA_FORCE_PROVIDER_PACING__=true;
 const turns=[],issues=[];let capture=null;
 try{
  const settings=await appImport("ai-settings"),client=await appImport("ai-client"),engine=await appImport("game-engine"),adventure=await appImport("adventure-engine"),sync=await appImport("state-sync"),locale=await appImport("locale-runtime");
  const {simplifiedChineseLeak}=await import("../src/traditional-chinese-guard.js");
  const {buildTestWorld}=await import("./build-test-world.mjs");
  const {migrateSave}=await import("../src/storage.js");
  capture=captureProviderResponses();
  settings.saveAISettings({provider:"agnes",apiKey:key,...(endpoint?{endpoint:String(endpoint)}:{})});
  for(const id of locales){
   locale.saveLocale(id);
   const state=migrateSave(buildTestWorld("town"));
   locale.ensureWorldLocale?.(state,id);
   if(state.localization)state.localization.displayLocale=id;
   for(const action of (actions[id]||[]).flatMap(a=>Array(Math.max(1,repeat)).fill(a))){
    const row={locale:id,action,ok:false};turns.push(row);
    const started=Date.now(),issuesBefore=issues.length,responsesBefore=capture.rows.length;
    try{
     const assessment=await client.assessPlayerAction(state,action);
     row.assessment={source:assessment?.source,verdict:assessment?.verdict,kind:assessment?.kind};
     if(!/^AI/.test(String(assessment?.source||""))&&assessment?.source!=="ENGINE_FASTPATH")issues.push({locale:id,action,code:"ASSESSMENT_NOT_AI",detail:redact(assessment?.aiError||assessment?.source||"",key).slice(0,200)});
     const result=engine.performAction(state,"free",action,assessment);
     row.engine={blocked:Boolean(result.blocked),deterministic:Boolean(result.deterministic),success:result.roll?.success??null};
     if(result.blocked||result.deterministic){row.ok=true;row.ms=Date.now()-started;continue}
     const snapshot=adventure.buildSnapshot(state);
     const plan={...sync.planStateSync({action,intent:assessment?.actionIntent||{},roll:result.roll,snapshot,ruleEffects:result.ruleEffects}),baseRevision:sync.currentStateRevision(state)};
     const jobs=client.startTurnAIJobs(action,result.roll,snapshot,{intent:assessment?.actionIntent,stateSyncPlan:plan,baseRevision:plan.baseRevision});
     const [sceneResult,stateResult]=await Promise.allSettled([jobs.playerAction,jobs.stateSync]);
     row.mode=plan.mode;
     if(stateResult.status!=="fulfilled")issues.push({locale:id,action,code:"STATE_SYNC_FAILED",detail:redact(stateResult.reason?.message||String(stateResult.reason),key).slice(0,240)});
     if(sceneResult.status!=="fulfilled"){issues.push({locale:id,action,code:"SCENE_FAILED",detail:redact(sceneResult.reason?.message||String(sceneResult.reason),key).slice(0,240)});row.ms=Date.now()-started;continue}
     const scene=sceneResult.value||{},narrative=String(scene.narrative||""),suggestions=Array.isArray(scene.suggestions)?scene.suggestions:[];
     row.scene={chars:narrative.length,suggestions:suggestions.length,outcome:scene.outcome};
     const lang=languageIssue(narrative,id,{simplifiedLeak:simplifiedChineseLeak,hasLocaleLeak:locale.hasLocaleLeak});
     if(lang)issues.push({locale:id,action,code:"NARRATIVE_"+lang.split(":")[0],detail:lang.slice(0,200),sample:narrative.slice(0,160)});
     if(!suggestions.length)issues.push({locale:id,action,code:"NO_SUGGESTIONS"});
     for(const s of suggestions){const label=typeof s==="string"?s:String(s?.label||s?.text||"");const issue=languageIssue(label,id,{simplifiedLeak:simplifiedChineseLeak,hasLocaleLeak:locale.hasLocaleLeak});if(issue){issues.push({locale:id,action,code:"SUGGESTION_"+issue.split(":")[0],detail:issue.slice(0,200),sample:label.slice(0,120)});break}}
     if(result.roll)state.narrative=narrative;
     row.ok=!issues.some(x=>x.locale===id&&x.action===action);
    }catch(error){issues.push({locale:id,action,code:"TURN_THREW",detail:redact(error?.message||String(error),key).slice(0,240)})}
    row.ms=Date.now()-started;
    if(issues.length>issuesBefore){await new Promise(r=>setTimeout(r,400));const raw=capture.rows.slice(responsesBefore).map(r=>`${r.status} ${redact(r.content,key).slice(0,280)}`);for(const issue of issues.slice(issuesBefore))issue.raw=raw}
    log(`${row.ok?"✓":"✗"} [${id}] ${action.slice(0,40)} … ${row.ms}ms ${row.mode||""} ${JSON.stringify(row.assessment||{})}`)
   }
  }
  return {status:issues.length?"FAILED":"PASSED",turns,issues}
 }finally{
  capture?.restore();
  delete globalThis.__ELYNDRA_FORCE_PROVIDER_PACING__;
  if(priorLocale===undefined)delete globalThis.ELYNDRA_LOCALE;else globalThis.ELYNDRA_LOCALE=priorLocale;
  if(hadStorage)globalThis.localStorage=priorStorage;else delete globalThis.localStorage
 }
}

function annotate(kind,message){if(process.env.GITHUB_ACTIONS==="true")console.log(`::${kind} title=Agnes live playtest::${String(message).replace(/\r?\n/g," ")}`);else console.log(`[${kind}] ${message}`)}

if(import.meta.url===pathToFileURL(process.argv[1]||"").href){
 const arg=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:""};
 const locales=arg("--locales")?arg("--locales").split(",").map(x=>x.trim()).filter(Boolean):undefined;
 try{
  const result=await runAgnesLivePlaytest({locales,repeat:Number(arg("--repeat"))||1});
  if(result.status==="SKIPPED"){if(process.argv.includes("--require")){annotate("error","AGNES_API_KEY_MISSING");process.exit(1)}annotate("warning","AGNES_API_KEY is not set; live playtest skipped.");process.exit(0)}
  const ok=result.turns.filter(t=>t.ok).length;
  annotate(result.issues.length?"error":"notice",`${result.status}: ${ok}/${result.turns.length} turns clean across ${[...new Set(result.turns.map(t=>t.locale))].join(", ")}`);
  for(const issue of result.issues.slice(0,9))annotate("warning",`[${issue.locale}] ${issue.code} ${issue.detail||""} ${issue.sample?"« "+issue.sample+" »":""} :: ${issue.action.slice(0,60)} :: RAW ${JSON.stringify(issue.raw||[]).slice(0,1500)}`);
  console.log(JSON.stringify(result,null,1));
  // Live AI output varies run to run: report issues as warnings, and only fail with --strict.
  process.exit(result.issues.length&&process.argv.includes("--strict")?1:0)
 }catch(error){annotate("error",`CRASHED: ${redact(error?.message||String(error),process.env.AGNES_API_KEY)}`);process.exit(1)}
}
