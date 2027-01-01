#!/usr/bin/env node
// Sends a few tiny, spaced-out requests to Agnes and prints each status, the rate-limit headers and
// the response body, so a per-minute rate limit can be told apart from a daily quota.
// Uses AGNES_API_KEY; the key is never printed.
const key=process.env.AGNES_API_KEY||"",endpoint="https://apihub.agnes-ai.com/v1/chat/completions",model=String(process.env.AGNES_MODEL||"agnes-3.1-flash").trim();
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback};
const count=Math.max(1,Math.min(6,Number(arg("--count",3))||3)),gapSeconds=Math.max(0,Math.min(400,Number(arg("--gap",75))||75));
const redact=text=>key?String(text).split(key).join("[REDACTED]"):String(text);
const note=(kind,msg)=>console.log(process.env.GITHUB_ACTIONS==="true"?`::${kind} title=Agnes quota probe::${redact(msg).replace(/\r?\n/g," ").slice(0,3800)}`:`[${kind}] ${redact(msg)}`);
if(!key){note("warning","AGNES_API_KEY is not set; probe skipped.");process.exit(0)}
// List the models this key can use (no chat request), so a model the key cannot reach shows up as such.
try{const res=await fetch("https://apihub.agnes-ai.com/v1/models",{headers:{authorization:`Bearer ${key}`}}),text=await res.text();let ids=[];try{ids=(JSON.parse(text)?.data||[]).map(x=>String(x?.id||"")).filter(Boolean)}catch{}note(ids.includes(model)||res.status!==200?"notice":"warning",`models · HTTP ${res.status} · ${ids.length?`${ids.length} models, ${model} ${ids.includes(model)?"listed":"NOT listed"}: ${ids.join(", ").slice(0,1500)}`:`body ${text.slice(0,600)}`}`)}catch(error){note("warning","models · FETCH_ERROR "+(error?.message||error))}
note("notice",`probing model ${model}`);
for(let i=1;i<=count;i++){
 const started=Date.now();let status=0,headers={},body="";
 try{
  const res=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${key}`},body:JSON.stringify({model,messages:[{role:"user",content:"Reply with the single word: ok"}],max_tokens:8})});
  status=res.status;for(const [k,v] of res.headers)if(/rate|limit|retry|quota|reset|remaining|x-request|date/i.test(k))headers[k]=v;body=(await res.text()).slice(0,1200)
 }catch(error){body="FETCH_ERROR "+(error?.message||error)}
 note(status===200?"notice":"warning",`#${i} at ${new Date(started).toISOString()} · HTTP ${status} · ${Date.now()-started} ms · headers ${JSON.stringify(headers)} · body ${body}`);
 if(i<count)await new Promise(r=>setTimeout(r,gapSeconds*1000))
}
