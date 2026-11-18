// v0.62 UI motion layer: waiting feedback, narrative reveal, action feedback,
// keyboard shortcuts, stat deltas, in-game notices and location transitions.
// Observes the DOM that app.js already renders, so game logic stays untouched.
const STRINGS={
 "zh-Hant":{localeTitle:"這個世界還沒有這種語言",localeBody:"這個世界還沒翻譯成{lang}，翻譯需要 AI。你可以先改用{back}繼續遊玩，或到 AI 設定填入 API Key 後再切換。",localeBack:"改用{back}",aiSettings:"前往 AI 設定",previewStages:["鎖定世界身份","生成法則與歷史","展開地理與勢力","安排開場人物"],loadingEyebrow:"異界編譯中",loadingElapsed:"已用時",loadingTips:["世界會先鎖定身份，再生成規則、歷史、地理與人物。","AI 回應較慢時會自動重試，必要時改用安全備援。","未探索的地區不會一次生成，旅途中才會慢慢展開。","你的起源與世界契約會成為這個世界不可違反的根。","生成完成後，你可以先檢視世界契約，再決定是否穿越。"],gmWriting:"GM 正在書寫",revealOn:"逐句",revealOff:"即時",revealTitle:"切換敘事逐句浮現／立即顯示",keyHint:"鍵盤 1–9 選擇行動 · / 輸入",noticeTitle:"發生了一點問題",ok:"知道了",retry:"重試",stageFailed:"失敗"},
 "zh-Hans":{localeTitle:"这个世界还没有这种语言",localeBody:"这个世界还没翻译成{lang}，翻译需要 AI。你可以先改用{back}继续游玩，或到 AI 设置填入 API Key 后再切换。",localeBack:"改用{back}",aiSettings:"前往 AI 设置",previewStages:["锁定世界身份","生成法则与历史","展开地理与势力","安排开场人物"],loadingEyebrow:"异界编译中",loadingElapsed:"已用时",loadingTips:["世界会先锁定身份，再生成规则、历史、地理与人物。","AI 回应较慢时会自动重试，必要时改用安全备用方案。","未探索的地区不会一次生成，旅途中才会慢慢展开。","你的起源与世界契约会成为这个世界不可违反的根。","生成完成后，你可以先查看世界契约，再决定是否穿越。"],gmWriting:"GM 正在书写",revealOn:"逐句",revealOff:"即时",revealTitle:"切换叙事逐句浮现／立即显示",keyHint:"键盘 1–9 选择行动 · / 输入",noticeTitle:"发生了一点问题",ok:"知道了",retry:"重试",stageFailed:"失败"},
 en:{localeTitle:"This world isn't in that language yet",localeBody:"This world hasn't been translated into {lang}, and translating needs AI. You can keep playing in {back}, or add an API key in AI Settings and switch again.",localeBack:"Use {back}",aiSettings:"Open AI Settings",previewStages:["Locking the world's identity","Writing laws and history","Laying out lands and factions","Placing the opening cast"],loadingEyebrow:"Compiling your world",loadingElapsed:"Elapsed",loadingTips:["The world locks its identity first, then builds rules, history, geography and people.","If the AI is slow, stages retry automatically and fall back safely when needed.","Unexplored regions are not generated up front; they unfold as you travel.","Your origin and the world contract become rules this world cannot break.","When it is ready you can review the world contract before crossing over."],gmWriting:"The GM is writing",revealOn:"Reveal",revealOff:"Instant",revealTitle:"Toggle gradual narrative reveal",keyHint:"Keys 1–9 pick an action · / to type",noticeTitle:"Something went wrong",ok:"OK",retry:"Retry",stageFailed:"failed"},
 ja:{localeTitle:"この世界はまだその言語に対応していません",localeBody:"この世界はまだ{lang}に翻訳されておらず、翻訳にはAIが必要です。{back}のまま遊ぶか、AI設定でAPIキーを入力してから切り替えてください。",localeBack:"{back}を使う",aiSettings:"AI設定を開く",previewStages:["世界の固有性を確定","法則と歴史を生成","地理と勢力を展開","最初の登場人物を配置"],loadingEyebrow:"異世界をコンパイル中",loadingElapsed:"経過",loadingTips:["世界はまず固有の姿を固め、その後に法則・歴史・地理・人物を生成します。","AI の応答が遅い場合は自動で再試行し、必要なら安全な代替を使います。","未探索の地域は一度に生成されず、旅の中で少しずつ広がります。","あなたの出自と世界契約が、この世界の破れない根になります。","完成後、世界契約を確認してから転移するか決められます。"],gmWriting:"GM が執筆中",revealOn:"逐次",revealOff:"即時",revealTitle:"物語の逐次表示を切り替え",keyHint:"1–9 キーで行動を選択 · / で入力",noticeTitle:"問題が発生しました",ok:"OK",retry:"再試行",stageFailed:"失敗"}
};
const $=s=>document.querySelector(s);
const locale=()=>String(globalThis.ELYNDRA_LOCALE||$("#languageSelect")?.value||"zh-Hant");
const t=key=>(STRINGS[locale()]||STRINGS["zh-Hant"])[key]??STRINGS["zh-Hant"][key];
/* Repaint our own labels whenever the game applies a locale (html lang) or the language picker changes. */
const localeListeners=new Set();let localeObserved=false;
function onLocaleChange(fn){
 localeListeners.add(fn);
 if(localeObserved)return;localeObserved=true;
 const run=()=>setTimeout(()=>localeListeners.forEach(f=>{try{f()}catch{}}),0);
 new MutationObserver(run).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
 $("#languageSelect")?.addEventListener("change",run);
 addEventListener("load",run,{once:true})
}
const reducedMotion=()=>globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;
const REVEAL_KEY="elyndra.ui.narrativeReveal";
function storageGet(key){try{return localStorage.getItem(key)}catch{return null}}
function storageSet(key,value){try{localStorage.setItem(key,value)}catch{}}
const revealEnabled=()=>storageGet(REVEAL_KEY)!=="off"&&!reducedMotion();

/* World generation gets its own full-screen loading view while the AI compiles. */
function createWorldLoadingScreen(box,bar,pct,label,detail){
 const el=document.createElement("div");el.className="world-loading";el.hidden=true;el.setAttribute("aria-hidden","true");
 el.innerHTML=`<div class="wl-art"></div><div class="wl-veil"></div><div class="wl-stars"></div>
<div class="wl-center"><div class="wl-sigil"><img class="wl-astrolabe" src="assets/ui/backgrounds/creator-astrolabe.svg" alt=""><span class="wl-core"></span><span class="wl-ring r1"></span><span class="wl-ring r2"></span></div>
<span class="wl-eyebrow"></span><strong class="wl-title"></strong><small class="wl-detail"></small>
<div class="wl-progress"><div class="wl-track"><div class="wl-bar"></div></div><span class="wl-pct"></span></div>
<ol class="wl-steps"></ol><p class="wl-tip"></p><small class="wl-elapsed"></small></div>`;
 document.body.append(el);
 const q=s=>el.querySelector(s),wlBar=q(".wl-bar"),wlPct=q(".wl-pct"),wlTitle=q(".wl-title"),wlDetail=q(".wl-detail"),wlSteps=q(".wl-steps"),wlTip=q(".wl-tip"),wlElapsed=q(".wl-elapsed"),art=q(".wl-art");
 let startedAt=0,tipIndex=0,clock=0,hideTimer=0;
 const copy=(from,to)=>{const v=from?.textContent||"";if(to.textContent!==v)to.textContent=v};
 const sync=()=>{wlBar.style.width=bar.style.width||"0%";copy(pct,wlPct);copy(label,wlTitle);copy(detail,wlDetail)};
 const paintTip=()=>{const tips=t("loadingTips");wlTip.classList.remove("show");void wlTip.offsetWidth;wlTip.textContent=tips[tipIndex%tips.length];wlTip.classList.add("show");tipIndex++};
 const paintClock=()=>{const s=Math.max(0,Math.floor((Date.now()-startedAt)/1000));wlElapsed.textContent=`${t("loadingElapsed")} ${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;if(s>0&&s%7===0)paintTip()};
 const active=()=>box.dataset.loading==="true"&&document.body.dataset.screen==="creator";
 function update(){
  if(active()){
   clearTimeout(hideTimer);
   if(el.hidden){
    const src=$("#creatorConsoleArtwork")?.currentSrc||$("#creatorConsoleArtwork")?.src;if(src)art.style.backgroundImage=`url("${src}")`;
    if(!startedAt||Number.parseFloat(pct.textContent)<=6)startedAt=Date.now();
    q(".wl-eyebrow").textContent=t("loadingEyebrow");paintTip();paintClock();
    el.hidden=false;el.classList.remove("leaving");document.body.classList.add("world-loading-open");
    clearInterval(clock);clock=setInterval(paintClock,1000)
   }
   sync()
  }else if(!el.hidden&&!el.classList.contains("leaving")){
   sync();el.classList.add("leaving");clearInterval(clock);
   hideTimer=setTimeout(()=>{el.hidden=true;el.classList.remove("leaving");document.body.classList.remove("world-loading-open")},reducedMotion()?0:450)
  }
 }
 const watch=(node,opts)=>node&&new MutationObserver(update).observe(node,opts);
 watch(box,{attributes:true,attributeFilter:["data-loading","class"]});
 watch(document.body,{attributes:true,attributeFilter:["data-screen"]});
 watch(bar,{attributes:true,attributeFilter:["style"]});
 for(const node of [pct,label,detail])watch(node,{childList:true,characterData:true,subtree:true});
 return {renderSteps(rows){wlSteps.replaceChildren(...rows.map(step=>{const li=document.createElement("li");li.className="wl-step "+step.state+(step.shown?"":" entering");li.textContent=step.label+(step.state==="failed"?` · ${t("stageFailed")}`:"");return li}))}}
}

/* 1. World generation: smooth the bar between ai-client.js heartbeat ticks and list the stages. */
function initWorldGenProgress(){
 const box=$("#worldGenProgress"),bar=$("#worldGenBar"),pct=$("#worldGenPct"),label=$("#worldGenText"),body=box?.querySelector(".world-gen-body");
 if(!box||!bar||!pct||!label||!body)return;
 const list=document.createElement("ol");list.className="wg-steps";list.setAttribute("aria-hidden","true");body.append(list);
 let real=0,shown=0,base=0,cap=0,since=0,timer=0,lastWritten="",lastLabel="",steps=[];
 const loading=()=>box.dataset.loading==="true";
 const screen=createWorldLoadingScreen(box,bar,pct,label,$("#worldGenDetail"));
 function renderSteps(){
  const rows=steps.slice(-6);
  screen?.renderSteps(rows);
  list.replaceChildren(...rows.map(step=>{
   const li=document.createElement("li");li.className="wg-step "+step.state+(step.shown?"":" entering");
   const secs=step.end?Math.max(0,Math.round((step.end-step.start)/1000)):0;
   li.textContent=`${step.label}${secs>=1?` · ${secs}s`:""}${step.state==="failed"?` · ${t("stageFailed")}`:""}`;
   return li
  }));
  for(const step of rows)step.shown=true
 }
 function write(value){shown=value;const text=Math.floor(value)+"%";bar.style.width=value.toFixed(2)+"%";if(pct.textContent!==text){lastWritten=text;pct.textContent=text}}
 function tick(){
  if(!loading()||real<=0||real>=100){stop();return}
  const k=1-Math.exp(-(Date.now()-since)/18000);
  write(Math.max(shown,base+(cap-base)*k))
 }
 function start(){if(!timer&&!reducedMotion())timer=setInterval(tick,250)}
 function stop(){if(timer){clearInterval(timer);timer=0}}
 function onAppUpdate(){
  const text=pct.textContent;if(text===lastWritten)return;
  const value=Number.parseFloat(text);if(!Number.isFinite(value))return;
  real=value;
  if(value===0){stop();shown=0;bar.style.width="0%";const cur=steps.at(-1);if(cur&&!cur.end&&/失敗|失败|failed|fail/i.test(label.textContent)){cur.state="failed";cur.end=Date.now()}renderSteps();return}
  if(value<=6&&shown>value)shown=0;
  base=Math.max(value,shown);cap=Math.min(97,base+Math.min(5,(97-base)*.3));since=Date.now();
  write(base);start()
 }
 function onLabel(){
  const text=label.textContent.trim();if(!text||text===lastLabel)return;lastLabel=text;
  const now0=Number.parseFloat(pct.textContent);if(now0>0&&now0<=6)steps=[];
  const now=Date.now();for(const step of steps)if(!step.end){step.end=now;step.state="done"}
  const failed=/失敗|失败|failed/i.test(text);
  steps.push({label:text,start:now,end:failed?now:0,state:failed?"failed":"active"});
  if(failed&&steps.length>1){steps.pop();const prev=steps.at(-1);prev.state="failed"}
  renderSteps()
 }
 new MutationObserver(onLabel).observe(label,{childList:true,characterData:true,subtree:true});
 new MutationObserver(onAppUpdate).observe(pct,{childList:true,characterData:true,subtree:true});
 new MutationObserver(()=>{if(loading())start();else{stop();for(const step of steps)if(!step.end&&step.state==="active"&&real>=93){step.end=Date.now();step.state="done"}renderSteps()}}).observe(box,{attributes:true,attributeFilter:["data-loading"]})
}

/* 2. AI waiting card under the narrative. */
function initThinkingCard(){
 const narrative=$("#narrative"),panel=narrative?.parentElement;if(!narrative||!panel)return;
 const card=document.createElement("div");card.className="ai-thinking-card";card.hidden=true;card.setAttribute("aria-hidden","true");
 card.innerHTML=`<div class="ai-thinking-head"><span class="ai-quill">✒</span><strong class="ai-thinking-title"></strong><span class="ai-dots"><i></i><i></i><i></i></span></div><small class="ai-thinking-detail"></small><div class="ai-skeleton"><span></span><span></span><span></span></div>`;
 narrative.after(card);
 const title=card.querySelector(".ai-thinking-title"),detail=card.querySelector(".ai-thinking-detail");
 const sync=()=>{
  const message=narrative.dataset.thinking||narrative.dataset.syncing||"";
  const on=Boolean(message);
  document.body.classList.toggle("ui-ai-waiting",on);
  if(card.hidden===on)card.hidden=!on;
  if(!on)return;
  if(title.textContent!==t("gmWriting"))title.textContent=t("gmWriting");
  if(detail.textContent!==message)detail.textContent=message
 };
 new MutationObserver(sync).observe(narrative,{attributes:true,attributeFilter:["data-thinking","data-syncing"]});sync()
}

/* 3. Narrative reveal: new sentences fade in one by one; click or Space to skip. */
function initNarrativeReveal(){
 const narrative=$("#narrative"),panel=narrative?.parentElement;if(!narrative||!panel)return;
 let last=narrative.textContent,lastAt=0,finishTimer=0;
 const toggle=document.createElement("button");toggle.type="button";toggle.className="reveal-toggle";
 const paintToggle=()=>{const on=storageGet(REVEAL_KEY)!=="off";toggle.textContent=(on?"▶ ":"⏸ ")+(on?t("revealOn"):t("revealOff"));toggle.title=t("revealTitle");toggle.setAttribute("aria-pressed",String(on))};
 toggle.onclick=()=>{storageSet(REVEAL_KEY,storageGet(REVEAL_KEY)==="off"?"on":"off");paintToggle();finish()};
 paintToggle();panel.append(toggle);
 onLocaleChange(paintToggle);
 function finish(){narrative.classList.add("reveal-done");narrative.classList.remove("revealing");if(finishTimer){clearTimeout(finishTimer);finishTimer=0}}
 function chunks(text){return text.match(/[^。！？!?\n]+[。！？!?」』）)]*\s*|\n+/g)||[text]}
 function reveal(){
  const text=narrative.textContent;if(text===last)return;
  const previous=last;last=text;
  const now=Date.now(),recent=now-lastAt<1500;lastAt=now;
  if(!text.trim()||!revealEnabled()||recent&&!text.startsWith(previous))return;
  const appended=previous&&text.startsWith(previous)&&previous.trim(),fresh=appended?text.slice(previous.length):text;
  if(!fresh.trim())return;
  const frag=document.createDocumentFragment();if(appended)frag.append(document.createTextNode(previous));
  let delay=0,first=null;
  for(const part of chunks(fresh)){
   if(!part.trim()){frag.append(document.createTextNode(part));continue}
   const span=document.createElement("span");span.className="reveal-chunk";span.textContent=part;span.style.animationDelay=delay+"ms";
   delay+=Math.min(1100,Math.max(220,part.length*24));first||=span;frag.append(span)
  }
  const total=Math.min(delay,9000),scale=delay>9000?9000/delay:1;
  if(scale<1)for(const span of frag.querySelectorAll?.(".reveal-chunk")||[])span.style.animationDelay=Math.round(parseFloat(span.style.animationDelay)*scale)+"ms";
  narrative.classList.remove("reveal-done");narrative.classList.add("revealing");
  narrative.replaceChildren(frag);
  if(first&&appended)narrative.scrollTo?.({top:Math.max(0,first.offsetTop-narrative.offsetTop-12),behavior:"smooth"});
  else narrative.scrollTop=0;
  if(finishTimer)clearTimeout(finishTimer);finishTimer=setTimeout(finish,total+700)
 }
 narrative.addEventListener("click",()=>{if(narrative.classList.contains("revealing"))finish()});
 narrative.addEventListener("keydown",e=>{if((e.key===" "||e.key==="Enter")&&narrative.classList.contains("revealing")){e.preventDefault();finish()}});
 new MutationObserver(reveal).observe(narrative,{childList:true,characterData:true,subtree:true})
}

/* 4 + 5. Action button feedback and keyboard shortcuts. */
const ACTION_BUTTONS="#choices button,.suggestion,#freeActionForm button";
const NOT_ACTIONS=".combat-hud,.dungeon-map,.settings-actions,#refreshSuggestionsBtn";
function visibleChoiceButtons(){return [...document.querySelectorAll("#choices button")].filter(b=>!b.closest(NOT_ACTIONS)&&b.getClientRects().length>0)}
function markChosen(button){
 const choices=$("#choices");if(!choices||!button||button.closest(".combat-hud,.dungeon-map"))return;
 for(const b of choices.querySelectorAll("button.is-chosen"))b.classList.remove("is-chosen");
 if(choices.contains(button)){button.classList.add("is-chosen");choices.classList.add("has-choice")}
}
function clearChosen(){const choices=$("#choices");if(!choices)return;choices.classList.remove("has-choice");for(const b of choices.querySelectorAll("button.is-chosen"))b.classList.remove("is-chosen")}
function initActionFeedback(){
 const choices=$("#choices");
 document.addEventListener("pointerdown",e=>{
  const button=e.target.closest?.(ACTION_BUTTONS);if(!button||button.disabled||reducedMotion()||button.classList.contains("progression-action"))return;
  const rect=button.getBoundingClientRect();
  button.style.setProperty("--rx",(e.clientX-rect.left)+"px");button.style.setProperty("--ry",(e.clientY-rect.top)+"px");
  button.classList.remove("rippling");void button.offsetWidth;button.classList.add("rippling");
  setTimeout(()=>button.classList.remove("rippling"),650)
 },{passive:true});
 document.addEventListener("click",e=>{const button=e.target.closest?.("#choices button");if(button&&!button.disabled&&!button.closest(NOT_ACTIONS))markChosen(button)},true);
 if(!choices)return;
 const hint=document.createElement("small");hint.className="key-hint";
 const paintHint=()=>{hint.textContent=t("keyHint")};paintHint();
 $(".action-heading")?.append(hint);
 onLocaleChange(paintHint);
 const assign=()=>{
  const buttons=visibleChoiceButtons();
  buttons.forEach((b,i)=>{const key=i<9?String(i+1):"";if(key&&b.dataset.hotkey!==key)b.dataset.hotkey=key;else if(!key&&b.dataset.hotkey)delete b.dataset.hotkey})
 };
 new MutationObserver(()=>{clearChosen();assign()}).observe(choices,{childList:true,subtree:true});assign();
 const reassign=()=>requestAnimationFrame(assign);
 new MutationObserver(reassign).observe(document.body,{attributes:true,attributeFilter:["data-screen"]});
 const game=$("#game");if(game)new MutationObserver(reassign).observe(game,{attributes:true,attributeFilter:["class"]});
 addEventListener("resize",reassign,{passive:true});
 const narrative=$("#narrative");
 if(narrative)new MutationObserver(()=>{if(!narrative.dataset.thinking&&!narrative.dataset.syncing)setTimeout(()=>{if(!narrative.dataset.thinking&&!narrative.dataset.syncing&&!choices.querySelector("button.is-chosen:disabled"))clearChosen()},700)}).observe(narrative,{attributes:true,attributeFilter:["data-thinking","data-syncing"]});
 document.addEventListener("keydown",e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
  if(document.body.dataset.screen!=="game")return;
  if(!$("#modal")?.classList.contains("hidden")||$(".ui-notice:not([hidden])"))return;
  const el=e.target;if(el&&(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))return;
  if(/^[1-9]$/.test(e.key)){
   assign();const button=visibleChoiceButtons()[Number(e.key)-1];
   if(button&&!button.disabled){e.preventDefault();button.focus({preventScroll:true});button.click()}
   else if(button){button.classList.remove("key-denied");void button.offsetWidth;button.classList.add("key-denied")}
  }else if(e.key==="/"){
   const input=$("#freeAction");if(input&&input.getClientRects().length&&!input.disabled){e.preventDefault();input.focus()}
  }
 })
}

/* 6. Stat change: number rolls to the new value with a floating delta. */
const STAT_IDS={hpStat:1,satietyStat:1,goldStat:1,levelStat:1,fatigueStat:-1,magicStat:-1};
function firstNumber(text){const m=String(text).match(/-?\d+(?:\.\d+)?/);return m?{value:Number(m[0]),index:m.index,raw:m[0]}:null}
function initStatMotion(){
 let world=$("#worldName")?.textContent||"";
 for(const [id,goodDirection] of Object.entries(STAT_IDS)){
  const el=document.getElementById(id);if(!el)continue;
  let real=el.textContent,written="",anim=0;
  const host=el.parentElement;host?.classList.add("stat-motion-host");
  new MutationObserver(()=>{
   const text=el.textContent;if(text===written||text===real)return;
   const before=real;real=text;
   const currentWorld=$("#worldName")?.textContent||"";
   if(currentWorld!==world){world=currentWorld;return}
   if(document.body.dataset.screen!=="game")return;
   const a=firstNumber(before),b=firstNumber(text);if(!a||!b||a.value===b.value)return;
   const delta=b.value-a.value,good=delta*goodDirection>0;
   el.classList.remove("stat-up","stat-down");void el.offsetWidth;el.classList.add(good?"stat-up":"stat-down");
   setTimeout(()=>el.classList.remove("stat-up","stat-down"),1300);
   if(host&&id!=="levelStat"){
    const tag=document.createElement("span");tag.className="stat-delta "+(good?"good":"bad");tag.setAttribute("aria-hidden","true");
    tag.textContent=(delta>0?"+":"")+(Number.isInteger(delta)?delta:delta.toFixed(1));host.append(tag);setTimeout(()=>tag.remove(),1500)
   }
   if(reducedMotion())return;
   cancelAnimationFrame(anim);const started=performance.now(),decimals=b.raw.includes(".")?1:0;
   const step=now=>{
    if(el.textContent!==written&&el.textContent!==text&&written)return;
    const p=Math.min(1,(now-started)/600),eased=1-Math.pow(1-p,3),value=a.value+(b.value-a.value)*eased;
    const out=p>=1?text:text.slice(0,b.index)+value.toFixed(decimals)+text.slice(b.index+b.raw.length);
    written=out;if(el.textContent!==out)el.textContent=out;
    if(p<1)anim=requestAnimationFrame(step);else written=""
   };
   anim=requestAnimationFrame(step)
  }).observe(el,{childList:true,characterData:true,subtree:true})
 }
}

/* 7. In-game notice card instead of the browser's alert(). */
let noticeEl=null,noticeRestore=null;
function closeNotice(){if(!noticeEl||noticeEl.hidden)return;noticeEl.classList.add("closing");setTimeout(()=>{noticeEl.hidden=true;noticeEl.classList.remove("closing");noticeRestore?.focus?.();noticeRestore=null},180)}
export function showNotice(message,{title=t("noticeTitle"),onRetry=null,actions=[],okLabel=null,calm=false}={}){
 if(!noticeEl){
  noticeEl=document.createElement("div");noticeEl.className="ui-notice";noticeEl.hidden=true;
  noticeEl.innerHTML=`<div class="ui-notice-card" role="alertdialog" aria-modal="true" aria-labelledby="uiNoticeTitle" aria-describedby="uiNoticeText"><span class="ui-notice-sigil" aria-hidden="true">!</span><strong id="uiNoticeTitle"></strong><p id="uiNoticeText"></p><div class="ui-notice-actions"><span class="ui-notice-extra"></span><button type="button" class="secondary ui-notice-retry"></button><button type="button" class="primary ui-notice-ok"></button></div></div>`;
  document.body.append(noticeEl);
  noticeEl.addEventListener("click",e=>{if(e.target===noticeEl)closeNotice()});
  noticeEl.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeNotice()}});
  }
 noticeEl.querySelector(".ui-notice-ok").onclick=closeNotice;
 noticeEl.querySelector("#uiNoticeTitle").textContent=title;
 noticeEl.querySelector("#uiNoticeText").textContent=String(message??"");
 const ok=noticeEl.querySelector(".ui-notice-ok"),retry=noticeEl.querySelector(".ui-notice-retry");
 ok.textContent=okLabel||t("ok");retry.textContent=t("retry");retry.hidden=!onRetry;
 noticeEl.classList.toggle("calm",calm);
 const extra=noticeEl.querySelector(".ui-notice-extra");extra.replaceChildren(...actions.map(action=>{const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=action.label;b.onclick=()=>{closeNotice();setTimeout(()=>action.onClick?.(),200)};return b}));
 retry.onclick=()=>{closeNotice();setTimeout(()=>onRetry?.(),200)};
 noticeRestore=document.activeElement;noticeEl.hidden=false;
 (onRetry?retry:actions.length?extra.firstElementChild:ok).focus()
}
const LOCALE_NAMES={"zh-Hant":"繁體中文","zh-Hans":"简体中文",en:"English",ja:"日本語"};
const LOCALE_NEEDS_AI=new Set(["需要 AI 才能把目前世界切換到所選語言。","需要 AI 才能把当前世界切换到所选语言。","AI is required to switch the current world to the selected language.","現在の世界を選択した言語へ切り替えるにはAIが必要です。"]);
let localeBefore=null,localeAsked=null;
function trackLocaleChoice(){
 const select=$("#languageSelect");if(!select)return;let current=select.value;
 for(const type of ["focus","pointerdown"])select.addEventListener(type,()=>{current=select.value});
 select.addEventListener("change",()=>{localeBefore=globalThis.ELYNDRA_LOCALE||current;localeAsked=select.value;current=select.value},true);
}
/* Switching to a language the world lacks, with no AI key: explain and offer a way back or to AI settings. */
function showLocaleNeedsAI(){
 const select=$("#languageSelect"),asked=localeAsked||select?.value||locale();
 const back=(localeBefore&&localeBefore!==asked?localeBefore:null)||(select?.value!==asked?select?.value:null)||"zh-Hant";
 const fill=s=>s.replaceAll("{lang}",LOCALE_NAMES[asked]||asked).replaceAll("{back}",LOCALE_NAMES[back]||back);
 const stillAsked=()=>select&&select.value===asked;
 const useBack=()=>{
  if(!select)return;
  const wasLanding=document.body.dataset.screen==="landing";
  if(select.value!==back){select.value=back;select.dispatchEvent(new Event("change",{bubbles:true}))}
  if(wasLanding){const go=Date.now();const wait=()=>{if(document.body.classList.contains("locale-transition")&&Date.now()-go<8000)return setTimeout(wait,120);if(document.body.dataset.screen==="landing")$("#continueBtn")?.click()};setTimeout(wait,160)}
 };
 const settings=()=>{if(stillAsked()&&select.value!==back){select.value=back;select.dispatchEvent(new Event("change",{bubbles:true}))}setTimeout(()=>$("#aiSettingsBtn")?.click(),stillAsked()?0:260)};
 const say=key=>STRINGS[asked]?.[key]??t(key);
 showNotice(fill(say("localeBody")),{title:say("localeTitle"),calm:true,okLabel:fill(say("localeBack")),actions:[{label:say("aiSettings"),onClick:settings}]});
 noticeEl.querySelector(".ui-notice-ok").onclick=()=>{closeNotice();setTimeout(useBack,200)};
}
function initNotices(){
 trackLocaleChoice();
 const nativeAlert=globalThis.alert?.bind(globalThis);
 globalThis.__elyndraNativeAlert=nativeAlert;
 globalThis.alert=message=>{
  try{
   if(LOCALE_NEEDS_AI.has(String(message??"").trim())){showLocaleNeedsAI();return}
   const generate=$("#generateBtn"),onCreator=document.body.dataset.screen==="creator"&&generate;
   showNotice(message,{onRetry:onCreator?()=>{if(!generate.disabled)generate.click()}:null})
  }catch{nativeAlert?.(message)}
 }
}

/* 8. Location change: the scene settles in and the new place name appears. */
function initLocationTransition(){
 const location=$("#location"),art=$(".scene-art");if(!location||!art)return;
 let last=location.textContent.trim(),world=$("#worldName")?.textContent||"",timer=0;
 const banner=document.createElement("div");banner.className="location-banner";banner.setAttribute("aria-hidden","true");banner.innerHTML=`<small>◇</small><strong></strong>`;document.body.append(banner);
 new MutationObserver(()=>{
  const text=location.textContent.trim(),currentWorld=$("#worldName")?.textContent||"";
  if(!text||text===last)return;const before=last;last=text;
  if(currentWorld!==world){world=currentWorld;return}
  if(!before||document.body.dataset.screen!=="game"||reducedMotion())return;
  art.classList.remove("scene-arrive");void art.offsetWidth;art.classList.add("scene-arrive");
  banner.querySelector("strong").textContent=text;banner.classList.remove("show");void banner.offsetWidth;banner.classList.add("show");
  clearTimeout(timer);timer=setTimeout(()=>{banner.classList.remove("show");art.classList.remove("scene-arrive")},2600)
 }).observe(location,{childList:true,characterData:true,subtree:true})
}

/* 3D d20: a canvas icosahedron that tumbles and lands on the rolled face. */
const PHI=(1+Math.sqrt(5))/2;
function buildD20(){
 const v=[[0,1,PHI],[0,-1,PHI],[0,1,-PHI],[0,-1,-PHI],[1,PHI,0],[-1,PHI,0],[1,-PHI,0],[-1,-PHI,0],[PHI,0,1],[-PHI,0,1],[PHI,0,-1],[-PHI,0,-1]].map(p=>{const l=Math.hypot(...p);return p.map(x=>x/l)});
 const edge=Math.hypot(...v[0].map((x,i)=>x-v[1][i]))+1e-6,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const faces=[];
 for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++)if(dist(v[i],v[j])<edge&&dist(v[j],v[k])<edge&&dist(v[i],v[k])<edge){
  const c=[0,1,2].map(a=>(v[i][a]+v[j][a]+v[k][a])/3),cl=Math.hypot(...c),n=c.map(x=>x/cl);
  const u0=v[i].map((x,a)=>x-c[a]),ul=Math.hypot(...u0),u=u0.map(x=>x/ul);
  const w=[u[1]*n[2]-u[2]*n[1],u[2]*n[0]-u[0]*n[2],u[0]*n[1]-u[1]*n[0]];
  faces.push({idx:[i,j,k],c,n,u,w,value:0})
 }
 let next=1;
 for(const f of faces){if(f.value)continue;f.value=next;const opp=faces.find(g=>!g.value&&g.n.every((x,a)=>Math.abs(x+f.n[a])<1e-6));if(opp)opp.value=21-next;next++}
 return {v,faces}
}
const mat=(rows)=>rows;
const mul=(A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j]));
const apply=(M,p)=>[M[0][0]*p[0]+M[0][1]*p[1]+M[0][2]*p[2],M[1][0]*p[0]+M[1][1]*p[1]+M[1][2]*p[2],M[2][0]*p[0]+M[2][1]*p[1]+M[2][2]*p[2]];
function axisRotation([x,y,z],a){const c=Math.cos(a),s=Math.sin(a),t=1-c;return mat([[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]])}
function initDice3D(){
 const box=$("#diceBox"),value=$("#d20"),stage=box?.querySelector(".dice-stage");if(!box||!value||!stage||!HTMLCanvasElement.prototype.getContext)return;
 const canvas=document.createElement("canvas");canvas.className="d20-3d";canvas.setAttribute("aria-hidden","true");stage.append(canvas);
 const ctx=canvas.getContext("2d");if(!ctx){canvas.remove();return}
 document.body.dataset.dice3d="on";
 const die=buildD20(),light=(()=>{const l=[-.45,.65,.62],n=Math.hypot(...l);return l.map(x=>x/n)})();
 let frame=0,current=20,lastClass="";
 const restFor=n=>{const f=die.faces.find(x=>x.value===n)||die.faces.find(x=>x.value===20);const tilt=axisRotation([1,0,0],-.32);return mul(tilt,mat([f.w,f.u,f.n]))};
 const palette=()=>{const o=box.dataset.outcome||"";return o==="critical-success"?{glow:"rgba(243,214,153,.95)",edge:"#ffe7a8"}:o==="critical-failure"?{glow:"rgba(229,90,90,.9)",edge:"#ffb3b3"}:o==="success"?{glow:"rgba(128,215,166,.75)",edge:"#e9d39a"}:o==="failure"?{glow:"rgba(217,107,107,.6)",edge:"#d9c08a"}:{glow:"rgba(153,183,215,.35)",edge:"#d9c08a"}};
 function draw(M,{lift=0,squash=1,glow=0}={}){
  const dpr=Math.min(2,globalThis.devicePixelRatio||1),size=Math.max(40,canvas.clientWidth||90);
  if(canvas.width!==Math.round(size*dpr)){canvas.width=Math.round(size*dpr);canvas.height=Math.round(size*dpr)}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,size);
  const R=size*.34,cx=size/2,cy=size/2-lift*R,focal=4.2,pal=palette();
  const proj=p=>{const k=focal/(focal-p[2]);return [cx+p[0]*R*k,cy-p[1]*R*k*squash]};
  ctx.save();ctx.fillStyle="rgba(0,0,0,.38)";ctx.beginPath();ctx.ellipse(size/2,size/2+R*1.05,R*(.85-lift*.35),R*(.18-lift*.06),0,0,Math.PI*2);ctx.filter="blur(3px)";ctx.fill();ctx.restore();
  const pts=die.v.map(p=>apply(M,p)),faces=die.faces.map(f=>({f,n:apply(M,f.n),c:apply(M,f.c),u:apply(M,f.u),w:apply(M,f.w)})).filter(x=>x.n[2]>0).sort((a,b)=>a.c[2]-b.c[2]);
  if(glow>0){ctx.save();ctx.shadowColor=pal.glow;ctx.shadowBlur=18*glow}
  for(const x of faces){
   const b=Math.max(0,x.n[0]*light[0]+x.n[1]*light[1]+x.n[2]*light[2]),[a,c2,d]=x.f.idx.map(i=>proj(pts[i]));
   const g=ctx.createLinearGradient(a[0],a[1],(c2[0]+d[0])/2,(c2[1]+d[1])/2);
   const lum=Math.pow(b,1.6)*.85+.12;g.addColorStop(0,`rgb(${Math.round(70+90*lum)},${Math.round(80+70*lum)},${Math.round(150+80*lum)})`);g.addColorStop(1,`rgb(${Math.round(60+110*lum)},${Math.round(50+70*lum)},${Math.round(120+90*lum)})`);
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...c2);ctx.lineTo(...d);ctx.closePath();ctx.fillStyle=g;ctx.fill();
   ctx.lineWidth=1.1;ctx.lineJoin="round";ctx.strokeStyle=pal.edge;ctx.globalAlpha=.55+.45*b;ctx.stroke();ctx.globalAlpha=1
  }
  if(glow>0)ctx.restore();
  for(const x of faces){
   if(x.n[2]<.3)continue;
   const c=proj(x.c),up=proj(x.c.map((v,i)=>v+x.u[i]*.22)),right=proj(x.c.map((v,i)=>v+x.w[i]*.22));
   const ux=(c[0]-up[0])/.22,uy=(c[1]-up[1])/.22,rx=(right[0]-c[0])/.22,ry=(right[1]-c[1])/.22,scale=1/R;
   ctx.save();ctx.setTransform(dpr*rx*scale,dpr*ry*scale,dpr*ux*scale,dpr*uy*scale,dpr*c[0],dpr*c[1]);
   const label=String(x.f.value)+(x.f.value===6||x.f.value===9?".":"");
   ctx.globalAlpha=Math.min(1,(x.n[2]-.3)*2.2);ctx.fillStyle="#fff1d2";ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=3;
   ctx.font=`600 ${R*(x.f.value>9?.34:.4)}px Georgia,serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(label,0,R*.05);ctx.restore()
  }
 }
 const target=()=>{const n=Number.parseInt(value.textContent,10);return n>=1&&n<=20?n:20};
 function settle(){cancelAnimationFrame(frame);current=target();draw(restFor(current),{glow:box.dataset.outcome?1:0})}
 function roll(){
  cancelAnimationFrame(frame);current=target();
  const end=restFor(current),a1=(()=>{const a=[Math.random()-.5,Math.random()-.5,Math.random()-.5],l=Math.hypot(...a)||1;return a.map(x=>x/l)})(),turns=Math.PI*2*(2.2+Math.random()*.8),started=performance.now(),dur=1100;
  const step=now=>{
   const t=Math.min(1,(now-started)/dur),e=1-Math.pow(1-t,3);
   const spin=axisRotation(a1,turns*(1-e)),M=mul(end,spin);
   const lift=Math.abs(Math.sin(t*Math.PI*2.6))*(1-t)*.55,squash=t>.82?1-Math.sin((t-.82)/.18*Math.PI)*.06:1;
   draw(M,{lift,squash,glow:t>.85?(t-.85)/.15:0});
   if(t<1)frame=requestAnimationFrame(step)
  };
  frame=requestAnimationFrame(step)
 }
 new MutationObserver(()=>{
  const cls=box.className,rolling=box.classList.contains("rolling");
  if(cls===lastClass&&!rolling)return;
  const wasRolling=/\brolling\b/.test(lastClass);lastClass=cls;
  if(rolling&&!wasRolling&&!reducedMotion())roll();else if(!rolling)settle()
 }).observe(box,{attributes:true,attributeFilter:["class","data-outcome"]});
 new MutationObserver(()=>{if(!box.classList.contains("rolling"))settle()}).observe(value,{childList:true,characterData:true,subtree:true});
 const ro=globalThis.ResizeObserver?new ResizeObserver(()=>{if(!box.classList.contains("rolling"))settle()}):null;ro?.observe(canvas);
 settle()
}

/* Otherworld ambience: drifting motes and runes, magic circles, portal transitions, arcane sparks. */
const RUNES="ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ";
const moteHosts=new Set();let moteLoop=0,moteLast=0;
function attachMotes(host,{count=36,className="arcane-motes"}={}){
 if(!host||reducedMotion())return null;
 if(getComputedStyle(host).position==="static")host.style.position="relative";
 const canvas=document.createElement("canvas");canvas.className=className;canvas.setAttribute("aria-hidden","true");host.prepend(canvas);
 const ctx=canvas.getContext("2d");if(!ctx){canvas.remove();return null}
 const coarse=globalThis.matchMedia?.("(pointer: coarse)")?.matches,n=Math.round(count*(coarse?.55:1));
 const spawn=(fresh)=>({x:Math.random(),y:fresh?1.05:Math.random(),r:.6+Math.random()*1.8,vy:.012+Math.random()*.03,sway:Math.random()*Math.PI*2,swaySpeed:.4+Math.random()*.8,tw:Math.random()*Math.PI*2,hue:Math.random()<.72?"243,214,153":"153,215,230",rune:Math.random()<.14?RUNES[Math.floor(Math.random()*RUNES.length)]:""});
 const entry={host,canvas,ctx,motes:Array.from({length:n},()=>spawn(false)),spawn};
 moteHosts.add(entry);if(!moteLoop)moteLoop=requestAnimationFrame(tickMotes);return entry
}
function tickMotes(now){
 moteLoop=requestAnimationFrame(tickMotes);
 if(document.hidden||now-moteLast<33)return;const dt=Math.min(.1,(now-(moteLast||now))/1000);moteLast=now;
 for(const e of moteHosts){
  const {canvas,ctx}=e;if(!canvas.isConnected){moteHosts.delete(e);continue}
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)continue;
  const dpr=Math.min(2,globalThis.devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  for(let i=0;i<e.motes.length;i++){
   const m=e.motes[i];m.y-=m.vy*dt;m.sway+=m.swaySpeed*dt;m.tw+=dt*2.2;
   if(m.y<-.05){e.motes[i]=e.spawn(true);continue}
   const x=(m.x+Math.sin(m.sway)*.012)*w,y=m.y*h,edge=Math.min(1,m.y*4,(1.05-m.y)*4),alpha=Math.max(0,(.35+.45*Math.sin(m.tw))*edge);
   if(m.rune){ctx.font=`${9+m.r*4}px serif`;ctx.fillStyle=`rgba(${m.hue},${alpha*.55})`;ctx.shadowColor=`rgba(${m.hue},${alpha})`;ctx.shadowBlur=8;ctx.fillText(m.rune,x,y)}
   else{const g=ctx.createRadialGradient(x,y,0,x,y,m.r*4);g.addColorStop(0,`rgba(${m.hue},${alpha})`);g.addColorStop(1,`rgba(${m.hue},0)`);ctx.shadowBlur=0;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,m.r*4,0,Math.PI*2);ctx.fill()}
  }
  ctx.shadowBlur=0
 }
 if(!moteHosts.size){cancelAnimationFrame(moteLoop);moteLoop=0}
}
function magicCircleSvg(id){
 const star=Array.from({length:6},(_,i)=>{const a=-Math.PI/2+i*Math.PI/3;return `${(50+30*Math.cos(a)).toFixed(2)},${(50+30*Math.sin(a)).toFixed(2)}`});
 return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><path id="${id}" d="M50,50 m-41,0 a41,41 0 1,1 82,0 a41,41 0 1,1 -82,0"/></defs><circle cx="50" cy="50" r="47" class="mc-ring"/><circle cx="50" cy="50" r="36" class="mc-ring dashed"/><polygon points="${star.filter((_,i)=>i%2===0).join(" ")}" class="mc-star"/><polygon points="${star.filter((_,i)=>i%2===1).join(" ")}" class="mc-star"/><text class="mc-runes"><textPath href="#${id}" textLength="252">${RUNES}${RUNES.slice(0,6)}</textPath></text></svg>`
}
function initOtherworldAmbience(){
 attachMotes($(".scene-art"),{count:34});
 attachMotes($("#landing"),{count:46});
 attachMotes(document.querySelector(".world-loading"),{count:40});
 const stage=$("#diceBox .dice-stage");
 if(stage){const circle=document.createElement("div");circle.className="dice-circle";circle.innerHTML=magicCircleSvg("diceCirclePath");stage.prepend(circle)}
 // Portal flash when switching screens.
 let first=true;
 const screens=[...document.querySelectorAll(".screen")];
 const portal=document.createElement("div");portal.className="portal-flash";portal.setAttribute("aria-hidden","true");portal.innerHTML=`<div class="portal-ring">${magicCircleSvg("portalCirclePath")}</div>`;document.body.append(portal);
 for(const screen of screens)new MutationObserver(()=>{
  if(!screen.classList.contains("active"))return;
  if(first){first=false;return}
  if(reducedMotion())return;
  portal.classList.remove("show");void portal.offsetWidth;portal.classList.add("show");setTimeout(()=>portal.classList.remove("show"),950)
 }).observe(screen,{attributes:true,attributeFilter:["class"]});
 setTimeout(()=>{first=false},800);
 // Arcane edge when a panel opens.
 const modal=$("#modal"),card=modal?.querySelector(".modal-card");
 if(modal&&card){
  const edge=document.createElement("span");edge.className="arcane-edge";edge.setAttribute("aria-hidden","true");card.append(edge);
  let wasHidden=modal.classList.contains("hidden");
  new MutationObserver(()=>{const hidden=modal.classList.contains("hidden");if(wasHidden&&!hidden&&!reducedMotion()){card.classList.remove("arcane-open");void card.offsetWidth;card.classList.add("arcane-open");setTimeout(()=>card.classList.remove("arcane-open"),1200)}wasHidden=hidden}).observe(modal,{attributes:true,attributeFilter:["class"]})
 }
 // Sparks from buttons.
 const layer=document.createElement("div");layer.className="spark-layer";layer.setAttribute("aria-hidden","true");document.body.append(layer);
 document.addEventListener("pointerdown",e=>{
  const b=e.target.closest?.("button.primary,button.secondary,#choices button,.suggestion,.navbtn,.mobile-bottom-nav button");
  if(!b||b.disabled||reducedMotion())return;
  const burst=document.createElement("div");burst.className="spark-burst";burst.style.left=e.clientX+"px";burst.style.top=e.clientY+"px";
  for(let i=0;i<9;i++){const s=document.createElement("i");const a=(i/9)*Math.PI*2+Math.random()*.5,d=18+Math.random()*22;s.style.setProperty("--dx",(Math.cos(a)*d).toFixed(1)+"px");s.style.setProperty("--dy",(Math.sin(a)*d).toFixed(1)+"px");s.style.animationDelay=(Math.random()*60)+"ms";burst.append(s)}
  const ring=document.createElement("b");burst.append(ring);
  layer.append(burst);setTimeout(()=>burst.remove(),700)
 },{passive:true})
}

/* Combat HUD (src/combat-hud.js): HP bars slide from the old value, hits flash and float damage numbers. */
function initCombatHudMotion(){
 const choices=$("#choices");if(!choices)return;
 let last=new Map(),hadHud=false;
 const read=card=>{const b=card.querySelector(".chud-row b"),m=String(b?.textContent||"").match(/(-?\d+)\s*\/\s*(\d+)/);return m?{hp:Number(m[1]),max:Number(m[2])}:null};
 const keyOf=card=>card.classList.contains("chud-player")?"PLAYER":card.dataset.combatTarget;
 new MutationObserver(()=>{
  const hud=choices.querySelector(".combat-hud");
  if(!hud){last=new Map();hadHud=false;return}
  if(hud.dataset.motionSeen)return;hud.dataset.motionSeen="1";
  const motion=!reducedMotion();
  if(!hadHud&&motion){hud.classList.add("chud-enter");setTimeout(()=>hud.classList.remove("chud-enter"),1300)}
  hadHud=true;
  const next=new Map();
  for(const card of hud.querySelectorAll(".chud-player,.chud-enemy[data-combat-target]")){
   const key=keyOf(card),now=read(card);if(!key||!now)continue;next.set(key,{...now,down:card.classList.contains("is-down")});
   const before=last.get(key);if(!before||before.hp===now.hp||!motion)continue;
   const span=card.querySelector(".chud-bar-hp>span");
   if(span&&before.max>0){const to=span.style.width;span.style.transition="none";span.style.width=Math.max(0,Math.min(100,Math.round(before.hp/before.max*100)))+"%";void span.offsetWidth;span.style.transition="";requestAnimationFrame(()=>{span.style.width=to})}
   const delta=now.hp-before.hp;
   card.classList.add(delta<0?"chud-hit":"chud-heal");setTimeout(()=>card.classList.remove("chud-hit","chud-heal"),900);
   const tag=document.createElement("span");tag.className="chud-float "+(delta<0?"dmg":"heal");tag.setAttribute("aria-hidden","true");tag.textContent=(delta>0?"+":"")+delta;card.append(tag);setTimeout(()=>tag.remove(),1300);
   if(card.classList.contains("is-down")&&!before.down){card.classList.add("chud-fall");setTimeout(()=>card.classList.remove("chud-fall"),1200)}
  }
  last=next
 }).observe(choices,{childList:true,subtree:true})
}

/* ?uiPreview=world-loading shows the full-screen loading view without AI (add &uiPreviewPct=60 to freeze). */
function initUiPreview(){
 let params;try{params=new URLSearchParams(location.search)}catch{return}
 if(params.get("uiPreview")!=="world-loading")return;
 const freeze=params.has("uiPreviewPct")?Math.max(0,Math.min(100,Number(params.get("uiPreviewPct"))||0)):null;
 const start=()=>{
  const creator=$("#creator"),box=$("#worldGenProgress"),bar=$("#worldGenBar"),pct=$("#worldGenPct"),text=$("#worldGenText"),sub=$("#worldGenDetail");
  if(!creator||!box||!bar||!pct||!text)return;
  document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s===creator));document.body.dataset.screen="creator";
  const stages=t("previewStages");
  const paint=value=>{const stage=stages[Math.min(stages.length-1,Math.floor(value/(100/stages.length)))];box.classList.remove("hidden");box.dataset.loading="true";bar.style.width=value+"%";pct.textContent=value+"%";if(text.textContent!==stage)text.textContent=stage;if(sub)sub.textContent=""};
  if(freeze!==null){paint(freeze);return}
  let value=3;paint(value);setInterval(()=>{value=value>=96?3:value+3;paint(value)},900)
 };
 if(document.readyState==="complete")setTimeout(start,600);else addEventListener("load",()=>setTimeout(start,600),{once:true})
}

/* Layout helpers: keep the version badge off mobile combat cards and hint when the sidebar scrolls. */
function initLayoutHelpers(){
 const badge=$("#versionBadge"),art=$(".scene-art"),sidebar=$("#game .sidebar");
 if(badge&&art){
  const home=badge.parentElement,mq=globalThis.matchMedia?.("(max-width:900px)");
  const place=()=>{const inScene=!!mq?.matches&&document.body.dataset.screen==="game";if(inScene&&badge.parentElement!==art)art.append(badge);else if(!inScene&&badge.parentElement!==home)home.append(badge)};
  place();mq?.addEventListener?.("change",place);new MutationObserver(place).observe(document.body,{attributes:true,attributeFilter:["data-screen"]})
 }
 if(sidebar){
  const mark=()=>sidebar.classList.toggle("ui-sidebar-more",sidebar.scrollHeight-sidebar.clientHeight-sidebar.scrollTop>4);
  sidebar.addEventListener("scroll",mark,{passive:true});addEventListener("resize",mark,{passive:true});
  new MutationObserver(()=>requestAnimationFrame(mark)).observe(sidebar,{childList:true,subtree:true,characterData:true});
  new MutationObserver(()=>requestAnimationFrame(mark)).observe(document.body,{attributes:true,attributeFilter:["data-screen"]});mark()
 }
}

function init(){
 if(document.body.dataset.uiMotion)return;document.body.dataset.uiMotion="v1";
 for(const fn of [initNotices,initWorldGenProgress,initThinkingCard,initNarrativeReveal,initActionFeedback,initStatMotion,initLocationTransition,initDice3D,initOtherworldAmbience,initCombatHudMotion,initUiPreview,initLayoutHelpers]){
  try{fn()}catch(e){console.warn("[ui-motion]",fn.name,e)}
 }
}
if(typeof document!=="undefined"){if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init()}
