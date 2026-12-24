// Live Agnes campaign playthrough: opens the real game in headless Chrome, sets Agnes as the AI
// provider, and runs the in-game Developer AutoTest ("AI 遊玩測試") on one new world until the main
// quest is completed (the campaign ending) or the turn / time budget runs out. It then reads the
// AutoTest world and debug exports through the page's AutoTest bridge and reports how far the game got.
//
// Usage:
//   AGNES_API_KEY=... node scripts/agnes-live-campaign.mjs [--turns 150] [--minutes 80] [--play-hours 2] [--locale zh-Hant]
//
// Needs Chrome or Chromium (CHROME_BIN, google-chrome, chromium). The API key is only sent to the
// page through the local DevTools connection; it is never printed or written to disk.
import {createServer} from "node:http";
import {readFile,mkdtemp,rm,writeFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {spawn} from "node:child_process";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {redact} from "./agnes-live-smoke.mjs";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".woff2":"font/woff2",".ico":"image/x-icon",".webmanifest":"application/manifest+json"};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

export function serveRepo(root=ROOT){
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,"http://local"),rel=decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname),file=path.resolve(root,"."+rel);
   if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
   const body=await readFile(file);res.writeHead(200,{"Content-Type":MIME[path.extname(file)]||"application/octet-stream","Cache-Control":"no-store"});res.end(body)
  }catch{res.writeHead(404);res.end()}
 });
 return new Promise(resolve=>server.listen(0,"127.0.0.1",()=>resolve({server,origin:`http://127.0.0.1:${server.address().port}`})))
}

export function findChrome(env=process.env){
 const list=[env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser","/opt/google/chrome/chrome"].filter(Boolean);
 return list.find(p=>existsSync(p))||""
}

async function launchChrome(bin){
 const profile=await mkdtemp(path.join(tmpdir(),"elyndra-chrome-"));
 const child=spawn(bin,["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--no-first-run","--remote-debugging-port=0",`--user-data-dir=${profile}`,"--window-size=1280,900","about:blank"],{stdio:["ignore","ignore","pipe"]});
 const ws=await new Promise((resolve,reject)=>{let buf="";const timer=setTimeout(()=>reject(new Error("CHROME_DEVTOOLS_TIMEOUT")),30000);child.stderr.on("data",d=>{buf+=d;const m=buf.match(/DevTools listening on (ws:\/\/\S+)/);if(m){clearTimeout(timer);resolve(m[1])}});child.on("exit",code=>{clearTimeout(timer);reject(new Error("CHROME_EXITED:"+code))})});
 const port=new URL(ws).port;
 return {child,port,close:async()=>{try{child.kill("SIGKILL")}catch{}await rm(profile,{recursive:true,force:true}).catch(()=>{})}}
}

class Cdp{
 constructor(url){this.url=url;this.id=0;this.pending=new Map();this.exceptions=[]}
 async open(){this.ws=new WebSocket(this.url);await new Promise((res,rej)=>{this.ws.onopen=res;this.ws.onerror=()=>rej(new Error("CDP_CONNECT_FAILED"))});this.ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&this.pending.has(m.id)){const p=this.pending.get(m.id);this.pending.delete(m.id);m.error?p.rej(new Error(m.error.message)):p.res(m.result)}else if(m.method==="Runtime.exceptionThrown")this.exceptions.push(String(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||"").slice(0,300))}}
 send(method,params={}){const id=++this.id;this.ws.send(JSON.stringify({id,method,params}));return new Promise((res,rej)=>this.pending.set(id,{res,rej}))}
 async eval(expression){const r=await this.send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(String(r.exceptionDetails.exception?.description||r.exceptionDetails.text||"EVAL_FAILED").slice(0,300));return r.result?.value}
 close(){try{this.ws.close()}catch{}}
}

async function waitFor(cdp,expression,{timeoutMs=60000,intervalMs=500}={}){const end=Date.now()+timeoutMs;while(Date.now()<end){try{if(await cdp.eval(expression))return true}catch{}await sleep(intervalMs)}return false}

// Reads the campaign result from the AutoTest world export (the exported game state).
export function summarizeCampaignWorld(text){
 let parsed;try{parsed=JSON.parse(text)}catch{return {parsed:false}}
 const isState=x=>Boolean(x&&typeof x==="object"&&x.quests&&x.world),state=[parsed,parsed?.state,parsed?.save,parsed?.save?.state,parsed?.data,parsed?.payload?.state,parsed?.game].find(isState)||parsed;
 const main=state?.quests?.main||{},crisis=state?.world?.state?.crisis||{};
 const stageEvents=(state?.events||[]).filter(e=>e?.type==="MAIN_QUEST_STAGE_CHANGED").map(e=>({to:e.toStage??e.stage,day:e.day}));
 const reg=state?.world?.registry||{},kStatus={};for(const k of state?.knowledge||[]){const st=String(k?.status||"?").toUpperCase();kStatus[st]=(kStatus[st]||0)+1}
 return {parsed:true,npcsEncountered:(reg.npcs||[]).filter(n=>n?.encountered===true).length,npcsKnown:(reg.npcs||[]).filter(n=>n?.known===true).length,npcsTotal:(reg.npcs||[]).length,locationsKnown:(reg.locations||[]).filter(l=>l?.known===true).length,locationsTotal:(reg.locations||[]).length,location:String(state?.player?.location||""),discoveries:Number(state?.discoveries)||0,knowledgeByStatus:kStatus,timelineTriggered:(state?.world?.timeline||[]).filter(x=>x?.status==="TRIGGERED").length,timelineTotal:(state?.world?.timeline||[]).length,mainStage:Number(main.stage)||0,mainStatus:String(main.status||""),mainTitle:String(main.title||""),campaign:state?.campaign?{status:state.campaign.status,title:state.campaign.title,outcome:state.campaign.outcome,endedDay:state.campaign.endedDay,epilogue:String(state.campaign.epilogue||"").slice(0,400)}:null,day:Number(state?.world?.state?.day)||0,crisis:{stage:crisis.stage||"",pressure:Number(crisis.pressure)||0},knowledge:(state?.knowledge||[]).filter(k=>["VERIFIED","CONFIRMED"].includes(String(k?.status||"").toUpperCase())).length,stageEvents,hp:Number(state?.player?.hp)||0,survival:{satiety:Math.round(Number(state?.player?.survival?.satiety)||0),fatigue:Math.round(Number(state?.player?.survival?.fatigue)||0),injury:Math.round(Number(state?.player?.survival?.injury)||0)},playerStatus:String(state?.player?.status||"")}
}


// Reads the AutoTest debug export: issue counts and the last turns the AI player took.
export function summarizeCampaignDebug(text){
 let d;try{d=JSON.parse(text)}catch{return {parsed:false}}
 const report=d?.report||d?.autotestReport||d,issues=Array.isArray(report?.issues)?report.issues:[],worlds=Array.isArray(d?.worlds)?d.worlds:Array.isArray(report?.worlds)?report.worlds:[],actions=Array.isArray(worlds[0]?.actions)?worlds[0].actions:[];
 const counts={};for(const i of issues){const t=String(i?.type||"?");counts[t]=(counts[t]||0)+1}
 const turns=actions.slice(-15).map(a=>({turn:a.turn,mode:a?.decision?.mode||"",action:String(a?.decision?.action||a?.decision?.combatAction||"").slice(0,70),progressed:Boolean((a.beforeProgressFingerprint||a.beforeFingerprint)&&(a.afterProgressFingerprint||a.afterFingerprint)&&(a.beforeProgressFingerprint||a.beforeFingerprint)!==(a.afterProgressFingerprint||a.afterFingerprint)),error:String(a?.error||"").slice(0,120)}));
 const errors=issues.filter(i=>i?.severity==="ERROR").slice(0,6).map(i=>`${i.type}${i.turn!=null?"@"+i.turn:""}: ${String(i.message||"").slice(0,140)}`);
 return {parsed:true,keys:Object.keys(d||{}).slice(0,12),summary:report?.summary||null,issueCounts:counts,errors,lastTurns:turns,actionCount:actions.length}
}

export async function runAgnesLiveCampaign({apiKey=process.env.AGNES_API_KEY,turns=150,minutes=80,playHours=2,locale="zh-Hant",log=console.log}={}){
 const key=String(apiKey||"").trim();if(!key)return {status:"SKIPPED"};
 const bin=findChrome();if(!bin)throw new Error("CHROME_NOT_FOUND");
 const {server,origin}=await serveRepo(),chrome=await launchChrome(bin);let cdp=null;
 try{
  const targets=await (await fetch(`http://127.0.0.1:${chrome.port}/json/list`)).json(),page=targets.find(t=>t.type==="page");
  cdp=new Cdp(page.webSocketDebuggerUrl);await cdp.open();await cdp.send("Runtime.enable");await cdp.send("Page.enable");
  await cdp.send("Page.navigate",{url:origin+"/index.html"});
  if(!await waitFor(cdp,"window.__ELYNDRA_BOOTED__===true&&!!document.querySelector('#developerBtn')",{timeoutMs:60000}))throw new Error("APP_NOT_BOOTED");
  await cdp.eval(`(async()=>{const s=await import("./src/ai-settings.js?v=60010");s.saveAISettings({provider:"agnes",apiKey:${JSON.stringify(key)}});const l=await import("./src/locale-runtime.js?v=60010");l.saveLocale(${JSON.stringify(locale)});return true})()`);
  await cdp.send("Page.reload",{ignoreCache:true});
  if(!await waitFor(cdp,"window.__ELYNDRA_BOOTED__===true&&!!document.querySelector('#developerBtn')",{timeoutMs:60000}))throw new Error("APP_NOT_BOOTED_AFTER_SETTINGS");
  await sleep(1500);
  const configured=await cdp.eval(`(()=>{document.querySelector('#developerBtn').click();const set=(id,v)=>{const el=document.querySelector(id);if(!el)return false;el.value=String(v);el.dispatchEvent(new Event('change',{bubbles:true}));el.dispatchEvent(new Event('input',{bubbles:true}));return true};return [set('#autotestMode','play'),set('#autotestWorldCount',1),set('#autotestDifficultyMode','normal'),set('#autotestMaxTurns',${Number(turns)||150}),set('#autotestStopCondition','MAIN_QUEST_COMPLETE')].every(Boolean)&&(set('#autotestPlayHours',${JSON.stringify(String(playHours||""))})||true)})()`);
  if(!configured)throw new Error("AUTOTEST_PANEL_NOT_FOUND");
  await cdp.eval("document.querySelector('#autotestStart').click(),true");
  log(`AutoTest started: up to ${turns} turns, ${minutes} min, play length ${playHours||"random"} h, locale ${locale}`);
  const started=Date.now(),deadline=started+Math.max(5,Number(minutes)||80)*60000;let last="",stoppedForTime=false;
  await sleep(5000);
  while(true){
   const status=await cdp.eval(`(()=>{if(!document.querySelector('#autotestProgressText'))document.querySelector('#developerBtn')?.click();const p=document.querySelector('#autotestProgressText')?.textContent||'',s=document.querySelector('#autotestLiveStatus')?.textContent||'',start=document.querySelector('#autotestStart');return {progress:p,status:s,running:start?start.disabled:true}})()`).catch(()=>null);
   if(status){const line=`${status.progress} · ${status.status}`.slice(0,240);if(line!==last){log(`[${Math.round((Date.now()-started)/60000)}m] ${line}`);last=line}if(!status.running)break}
   if(Date.now()>deadline){stoppedForTime=true;await cdp.eval("document.querySelector('#autotestStop')?.click(),true").catch(()=>{});await waitFor(cdp,"!document.querySelector('#autotestStart')?.disabled",{timeoutMs:120000,intervalMs:2000});break}
   await sleep(20000)
  }
  const ready=await waitFor(cdp,"!!window.__ELYNDRA_AUTOTEST_CODEX__",{timeoutMs:30000});
  const world=ready?await cdp.eval(`window.__ELYNDRA_AUTOTEST_CODEX__.readAll("world").then(x=>x.text).catch(e=>"ERR:"+e.message)`):"ERR:NO_BRIDGE";
  const debug=ready?await cdp.eval(`window.__ELYNDRA_AUTOTEST_CODEX__.readAll("debug").then(x=>x.text).catch(e=>"ERR:"+e.message)`):"ERR:NO_BRIDGE";
  const telemetry=await cdp.eval(`(()=>{try{return localStorage.getItem("elyndra:debug-telemetry:v1")||""}catch(e){return "ERR:"+e.message}})()`).catch(e=>"ERR:"+e.message);
  const summary=String(world).startsWith("ERR:")?{parsed:false,error:String(world).slice(0,200)}:summarizeCampaignWorld(world);
  const debugSummary=String(debug).startsWith("ERR:")?{parsed:false,error:String(debug).slice(0,200)}:summarizeCampaignDebug(debug),report=debugSummary.summary||null;
  return {status:summary.campaign?.status==="ENDED"?"ENDED":"NOT_ENDED",stoppedForTime,minutes:Math.round((Date.now()-started)/60000),summary,report,debugSummary,exceptions:cdp.exceptions.slice(-10),world:String(world).startsWith("ERR:")?"":world,telemetry:String(telemetry).startsWith("ERR:")?"":telemetry,debug:String(debug).startsWith("ERR:")?"":debug}
 }finally{cdp?.close();await chrome.close();server.close()}
}

export function telemetryDigest(text){
 let entries=[];try{entries=JSON.parse(text||"{}").entries||[]}catch{return []}
 const counts={};for(const e of entries)counts[e.type]=(counts[e.type]||0)+1;
 const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,25).map(([k,v])=>`${k}:${v}`).join(" ");
 const rejected=entries.filter(e=>e.type==="SCENE_PROVENANCE_REJECTED").slice(0,6).map(e=>`[${JSON.stringify(e.data?.issues||[]).slice(0,300)}] at ${e.data?.currentLocation} · ${String(e.data?.action||"").slice(0,80)}`);
 return [`TELEMETRY ${entries.length} entries · ${top}`,...rejected.map(x=>"SCENE REJECTED "+x)]
}
function annotate(kind,message){if(process.env.GITHUB_ACTIONS==="true")console.log(`::${kind} title=Agnes live campaign::${String(message).replace(/\r?\n/g," ")}`);else console.log(`[${kind}] ${message}`)}

if(import.meta.url===pathToFileURL(process.argv[1]||"").href){
 const arg=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:""};
 const key=process.env.AGNES_API_KEY;
 try{
  const result=await runAgnesLiveCampaign({turns:Number(arg("--turns"))||150,minutes:Number(arg("--minutes"))||80,playHours:arg("--play-hours")===""?2:Number(arg("--play-hours"))||0,locale:arg("--locale")||"zh-Hant"});
  if(result.status==="SKIPPED"){annotate("warning","AGNES_API_KEY is not set; campaign playthrough skipped.");process.exit(0)}
  const s=result.summary||{},r=result.report||{};
  annotate(result.status==="ENDED"?"notice":"warning",`${result.status}: main quest stage ${s.mainStage}/5 (${s.mainStatus}) · day ${s.day} · crisis ${s.crisis?.stage} ${s.crisis?.pressure} · verified knowledge ${s.knowledge} · HP ${s.hp} satiety ${s.survival?.satiety??"?"} fatigue ${s.survival?.fatigue??"?"} · turns ${r.totalTurns??"?"} · ${result.minutes} min${result.stoppedForTime?" (time budget)":""}`);
  if(s.campaign)annotate("notice",redact(`ENDING «${s.campaign.title}» ${s.campaign.outcome} day ${s.campaign.endedDay}: ${s.campaign.epilogue}`,key));
  annotate("notice",`STAGES ${JSON.stringify(s.stageEvents||[])} · HP ${s.hp} ${s.playerStatus} · issues ${r.issues??"?"} · AI requests ${r.aiRequests??"?"}`);
  for(const e of result.exceptions||[])annotate("warning",`PAGE_EXCEPTION ${redact(e,key)}`);
  annotate("notice",`WORLD npcs met ${s.npcsEncountered}/${s.npcsKnown} known/${s.npcsTotal} · places ${s.locationsKnown}/${s.locationsTotal} · at ${s.location} · discoveries ${s.discoveries} · knowledge ${JSON.stringify(s.knowledgeByStatus||{})} · timeline ${s.timelineTriggered}/${s.timelineTotal}`);
  const ds=result.debugSummary||{};
  annotate("notice",`ISSUES ${JSON.stringify(ds.issueCounts||{})} · debug keys ${JSON.stringify(ds.keys||[])} · actions ${ds.actionCount??"?"}`);
  for(const e of ds.errors||[])annotate("warning",redact(e,key));
  annotate("notice",redact(`LAST TURNS ${(ds.lastTurns||[]).map(t=>`#${t.turn} ${t.progressed?"+":"="} ${t.mode}:${t.action}${t.error?" !"+t.error:""}`).join(" | ")}`,key).slice(0,3800));
  if(arg("--out")){await writeFile(arg("--out")+"-world.json",result.world||"");await writeFile(arg("--out")+"-debug.json",redact(result.debug||"",key));await writeFile(arg("--out")+"-telemetry.json",redact(result.telemetry||"",key))}
  for(const line of telemetryDigest(result.telemetry))annotate("notice",redact(line,key).slice(0,3800));
  process.exit(0)
 }catch(error){annotate("error",`CRASHED: ${redact(error?.message||String(error),key)}`);process.exit(1)}
}
