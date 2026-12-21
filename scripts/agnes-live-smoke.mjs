// Live Agnes provider smoke test: exercises the real Direct AI transport (src/ai-settings.js)
// and one real structured gameplay call (src/ai-client.js assessPlayerAction) against Agnes.
//
// Usage:
//   AGNES_API_KEY=... node scripts/agnes-live-smoke.mjs            # skips cleanly when the key is missing
//   AGNES_API_KEY=... node scripts/agnes-live-smoke.mjs --require  # fails when the key is missing
//
// Optional:
//   AGNES_API_URL   override the Chat Completions endpoint (used by the offline regression test with a mock server)
//
// The API key is never printed, written to disk, or included in thrown errors.
// Only 2 provider requests are made, well inside the 15 RPM Agnes free-tier pacing policy.
import {pathToFileURL} from "node:url";
import {appImport} from "./browser-import-map.mjs";

const ACTION_PROBE="試著攀上廣場鐘樓的屋頂，看看鎮外的道路";

function memoryStorage(){
 const data=new Map();
 return {
  get length(){return data.size},
  key:index=>[...data.keys()][index]??null,
  getItem:key=>data.has(key)?data.get(key):null,
  setItem:(key,value)=>data.set(key,String(value)),
  removeItem:key=>data.delete(key),
  clear:()=>data.clear()
 }
}

export function redact(text,secret){
 const value=String(text??"");
 const key=String(secret||"");
 return key.length>=4?value.split(key).join("[REDACTED]"):value
}

function annotate(kind,message){
 if(process.env.GITHUB_ACTIONS==="true")console.log(`::${kind} title=Agnes live smoke::${message}`);
 else console.log(`[${kind}] ${message}`)
}

export async function runAgnesLiveSmoke({apiKey=process.env.AGNES_API_KEY,endpoint=process.env.AGNES_API_URL,require=false,log=console.log}={}){
 const key=String(apiKey||"").trim();
 if(!key){
  const message="AGNES_API_KEY is not set; live Agnes smoke skipped.";
  if(require)throw new Error("AGNES_API_KEY_MISSING");
  return {status:"SKIPPED",reason:message,checks:[]}
 }
 const hadStorage=Object.prototype.hasOwnProperty.call(globalThis,"localStorage"),priorStorage=globalThis.localStorage;
 globalThis.localStorage=memoryStorage();
 const checks=[];
 try{
  // Load the same module graph the browser runs (import map → current hotfix wrappers).
  const settings=await appImport("ai-settings");
  const client=await appImport("ai-client");
  const {buildTestWorld}=await import("./build-test-world.mjs");
  const telemetry=await appImport("debug-telemetry");
  // Honor the browser's Agnes free-tier pacing for real provider calls (Node skips pacing by default).
  if(!endpoint)globalThis.__ELYNDRA_FORCE_PROVIDER_PACING__=true;
  settings.saveAISettings({provider:"agnes",apiKey:key,...(endpoint?{endpoint:String(endpoint)}:{})});
  const active=settings.loadAISettings();
  if(active.provider!=="agnes")throw new Error("AGNES_PROFILE_NOT_SELECTED");

  const t0=Date.now();
  await settings.testDirectAI();
  checks.push({name:"direct_connection",ok:true,latencyMs:Date.now()-t0});
  log(`✓ Agnes connection (${active.model}) ${checks[0].latencyMs}ms`);

  const state=buildTestWorld("town");
  const t1=Date.now();
  const assessment=await client.assessPlayerAction(state,ACTION_PROBE);
  const latency=Date.now()-t1;
  const okSource=assessment?.source==="AI"||assessment?.source==="AI_RETRY";
  const okVerdict=["ALLOW","ADJUST","BLOCK"].includes(String(assessment?.verdict||"").toUpperCase());
  checks.push({name:"action_assessment",ok:okSource&&okVerdict,latencyMs:latency,source:assessment?.source,verdict:assessment?.verdict,kind:assessment?.kind,aiError:assessment?.aiError?redact(assessment.aiError,key).slice(0,240):undefined});
  if(!okSource)throw new Error(`ACTION_ASSESSMENT_NOT_AI: source=${assessment?.source} ${redact(assessment?.aiError||"",key).slice(0,240)}`);
  if(!okVerdict)throw new Error(`ACTION_ASSESSMENT_BAD_VERDICT: ${assessment?.verdict}`);
  log(`✓ Agnes action assessment verdict=${assessment.verdict} kind=${assessment.kind} ${latency}ms`);

  const summary=telemetry.telemetrySummary?.();
  return {status:"PASSED",model:active.model,checks,telemetry:summary?{aiRequests:summary.aiRequests,aiSuccess:summary.aiSuccess,errorCount:summary.errorCount,tokenTotals:summary.tokenTotals,aiLatencyMsAverage:summary.aiLatencyMsAverage}:undefined}
 }catch(error){
  const safe=new Error(redact(error?.message||String(error),key));
  safe.checks=checks;
  throw safe
 }finally{
  delete globalThis.__ELYNDRA_FORCE_PROVIDER_PACING__;
  if(hadStorage)globalThis.localStorage=priorStorage;else delete globalThis.localStorage
 }
}

if(import.meta.url===pathToFileURL(process.argv[1]||"").href){
 const require=process.argv.includes("--require");
 try{
  const result=await runAgnesLiveSmoke({require});
  if(result.status==="SKIPPED"){annotate("warning",result.reason);process.exit(0)}
  annotate("notice",`PASSED ${result.checks.length}/${result.checks.length} checks on ${result.model} (${result.checks.map(c=>`${c.name} ${c.latencyMs}ms`).join(", ")})`);
  console.log(JSON.stringify(result,null,1));
 }catch(error){
  annotate("error",`FAILED: ${error.message}`);
  if(error.checks)console.log(JSON.stringify(error.checks,null,1));
  process.exit(1)
 }
}
