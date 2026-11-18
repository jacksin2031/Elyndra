// Combat HUD: turns combatSnapshot(state) into a three-zone battle board (pure render, no state writes).
// app.js: renderCombatHud(combatHudModel(snap,{player,targetId,locale}),{esc,translate}); clicks use data-combat-target / data-combat-env.
const LABELS={
 "zh-Hant":{title:"戰況",round:"回合",you:"你",youToken:"你",zones:{FAR:"遠距",NEAR:"中距",ENGAGED:"近身"},hp:"生命",morale:"士氣",sideMorale:"我方士氣",threat:"威脅",target:"目標",lastAction:"上一手",environment:"可利用環境",objectives:"戰鬥目標",used:"已用",hazard:"危害",cover:"掩護",setTarget:"設為攻擊目標",useEnv:"利用",order:"行動順序",
  states:{DEFEATED:"已擊倒",SURRENDERED:"已投降",BROKEN:"潰散",RETREATED:"已撤離"},
  statuses:{OFF_BALANCE:"失衡",DISARMED:"繳械",SLOWED:"遲緩",IMPAIRED:"視線受阻",PRESSURED:"受壓制",BLEEDING:"流血",POISONED:"中毒",BURNING:"燃燒",STUNNED:"暈眩",FRIGHTENED:"恐懼",WEAKENED:"虛弱",ROOTED:"定身",PRONE:"倒地",GUARDED:"防禦姿態",FOCUSED:"專注",MARKED:"被標記"},
  outcomes:{CRITICAL_SUCCESS:"大成功",STRONG_SUCCESS:"成功",SUCCESS_WITH_COST:"成功但有代價",MIXED_SUCCESS:"部分成功",FAILURE_WITH_OPPORTUNITY:"失敗但有轉機",FAILURE:"失敗",CRITICAL_FAILURE:"大失敗"},
  actions:{ATTACK:"攻擊",TECHNIQUE:"戰技",MOVE:"移動",DEFEND:"防禦",INTERACT:"利用環境",ENVIRONMENT:"利用環境",USE_ITEM:"使用道具",CAST:"施法",ASSIST:"協助",SOCIAL:"交涉",RETREAT:"撤退"}},
 "zh-Hans":{title:"战况",round:"回合",you:"你",youToken:"你",zones:{FAR:"远距",NEAR:"中距",ENGAGED:"近身"},hp:"生命",morale:"士气",sideMorale:"我方士气",threat:"威胁",target:"目标",lastAction:"上一手",environment:"可利用环境",objectives:"战斗目标",used:"已用",hazard:"危害",cover:"掩护",setTarget:"设为攻击目标",useEnv:"利用",order:"行动顺序",
  states:{DEFEATED:"已击倒",SURRENDERED:"已投降",BROKEN:"溃散",RETREATED:"已撤离"},
  statuses:{OFF_BALANCE:"失衡",DISARMED:"缴械",SLOWED:"迟缓",IMPAIRED:"视线受阻",PRESSURED:"受压制",BLEEDING:"流血",POISONED:"中毒",BURNING:"燃烧",STUNNED:"晕眩",FRIGHTENED:"恐惧",WEAKENED:"虚弱",ROOTED:"定身",PRONE:"倒地",GUARDED:"防御姿态",FOCUSED:"专注",MARKED:"被标记"},
  outcomes:{CRITICAL_SUCCESS:"大成功",STRONG_SUCCESS:"成功",SUCCESS_WITH_COST:"成功但有代价",MIXED_SUCCESS:"部分成功",FAILURE_WITH_OPPORTUNITY:"失败但有转机",FAILURE:"失败",CRITICAL_FAILURE:"大失败"},
  actions:{ATTACK:"攻击",TECHNIQUE:"战技",MOVE:"移动",DEFEND:"防御",INTERACT:"利用环境",ENVIRONMENT:"利用环境",USE_ITEM:"使用道具",CAST:"施法",ASSIST:"协助",SOCIAL:"交涉",RETREAT:"撤退"}},
 en:{title:"Battle",round:"Round",you:"You",youToken:"You",zones:{FAR:"Far",NEAR:"Mid",ENGAGED:"Melee"},hp:"HP",morale:"Morale",sideMorale:"Party morale",threat:"Threat",target:"Target",lastAction:"Last move",environment:"Environment",objectives:"Objectives",used:"used",hazard:"hazard",cover:"cover",setTarget:"Set as attack target",useEnv:"Use",order:"Turn order",
  states:{DEFEATED:"Down",SURRENDERED:"Surrendered",BROKEN:"Broken",RETREATED:"Fled"},
  statuses:{OFF_BALANCE:"Off balance",DISARMED:"Disarmed",SLOWED:"Slowed",IMPAIRED:"Blinded",PRESSURED:"Pinned",BLEEDING:"Bleeding",POISONED:"Poisoned",BURNING:"Burning",STUNNED:"Stunned",FRIGHTENED:"Frightened",WEAKENED:"Weakened",ROOTED:"Rooted",PRONE:"Prone",GUARDED:"Guarding",FOCUSED:"Focused",MARKED:"Marked"},
  outcomes:{CRITICAL_SUCCESS:"Critical success",STRONG_SUCCESS:"Success",SUCCESS_WITH_COST:"Success at a cost",MIXED_SUCCESS:"Partial success",FAILURE_WITH_OPPORTUNITY:"Failed, with an opening",FAILURE:"Failed",CRITICAL_FAILURE:"Critical failure"},
  actions:{ATTACK:"Attack",TECHNIQUE:"Technique",MOVE:"Move",DEFEND:"Defend",INTERACT:"Use terrain",ENVIRONMENT:"Use terrain",USE_ITEM:"Use item",CAST:"Cast",ASSIST:"Assist",SOCIAL:"Parley",RETREAT:"Retreat"}},
 ja:{title:"戦況",round:"ラウンド",you:"あなた",youToken:"自",zones:{FAR:"遠距離",NEAR:"中距離",ENGAGED:"近接"},hp:"HP",morale:"士気",sideMorale:"味方の士気",threat:"脅威",target:"標的",lastAction:"直前の行動",environment:"利用できる地形",objectives:"戦闘目標",used:"使用済み",hazard:"危険",cover:"遮蔽",setTarget:"攻撃目標にする",useEnv:"利用する",order:"行動順",
  states:{DEFEATED:"撃破",SURRENDERED:"降伏",BROKEN:"総崩れ",RETREATED:"離脱"},
  statuses:{OFF_BALANCE:"体勢崩し",DISARMED:"武装解除",SLOWED:"鈍足",IMPAIRED:"視界不良",PRESSURED:"牽制",BLEEDING:"出血",POISONED:"毒",BURNING:"炎上",STUNNED:"気絶",FRIGHTENED:"恐怖",WEAKENED:"衰弱",ROOTED:"拘束",PRONE:"転倒",GUARDED:"防御態勢",FOCUSED:"集中",MARKED:"マーク"},
  outcomes:{CRITICAL_SUCCESS:"大成功",STRONG_SUCCESS:"成功",SUCCESS_WITH_COST:"代償つきの成功",MIXED_SUCCESS:"部分的成功",FAILURE_WITH_OPPORTUNITY:"失敗（好機あり）",FAILURE:"失敗",CRITICAL_FAILURE:"大失敗"},
  actions:{ATTACK:"攻撃",TECHNIQUE:"戦技",MOVE:"移動",DEFEND:"防御",INTERACT:"地形を利用",ENVIRONMENT:"地形を利用",USE_ITEM:"アイテム使用",CAST:"魔法",ASSIST:"援護",SOCIAL:"交渉",RETREAT:"撤退"}}
};
export const COMBAT_HUD_ZONES=Object.freeze(["FAR","NEAR","ENGAGED"]);
const defaultEsc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const pct=(a,b)=>b>0?Math.max(0,Math.min(100,Math.round(a/b*100))):0;
const zoneOf=v=>{const z=String(v||"").toUpperCase();return COMBAT_HUD_ZONES.includes(z)?z:"NEAR"};
export function combatHudLabels(locale="zh-Hant"){return LABELS[locale]||LABELS["zh-Hant"]}
// healthy > 66% > wounded > 33% > critical > 0 = down
export function woundLevel(hp,maxHp){const h=num(hp),m=num(maxHp);if(h<=0)return "down";const p=m>0?h/m:1;return p>.66?"healthy":p>.33?"wounded":"critical"}
export function statusLabel(code,locale="zh-Hant"){const key=String(code||"").toUpperCase();return combatHudLabels(locale).statuses[key]||String(code||"")}
export function outcomeLabel(tier,locale="zh-Hant"){const key=String(tier||"").toUpperCase();return combatHudLabels(locale).outcomes[key]||""}
// Same-name enemies get a number ("哥布林 1", "哥布林 2") so the player can tell which one is targeted.
export function numberedNames(rows){const total=new Map(),seen=new Map();for(const r of rows){const n=String(r?.name||"");total.set(n,(total.get(n)||0)+1)}return rows.map(r=>{const n=String(r?.name||"");if(total.get(n)<2)return {base:n,index:0};const i=(seen.get(n)||0)+1;seen.set(n,i);return {base:n,index:i}})}
// Board tokens: first glyph of the shown name; tokens that collide get numbered (哥1 哥2).
export function tokenLabels(names){const glyph=n=>{const s=String(n||"").trim(),c=[...s][0]||"?";return /[a-z]/i.test(c)?c.toUpperCase():c};const base=names.map(glyph),total=new Map(),seen=new Map();for(const b of base)total.set(b,(total.get(b)||0)+1);return base.map(b=>{if(total.get(b)<2)return b;const i=(seen.get(b)||0)+1;seen.set(b,i);return b+i})}

export function combatHudModel(snap,{player=null,targetId=null,locale="zh-Hant"}={}){
 if(!snap||!Array.isArray(snap.combatants)||!snap.combatants.length)return null;
 const L=combatHudLabels(locale),threats=snap.threat?.byCombatant||{},numbering=numberedNames(snap.combatants);
 const enemies=snap.combatants.map((c,i)=>{const hp=Math.max(0,num(c.hp)),maxHp=Math.max(1,num(c.maxHp,hp||1)),state=String(c.combatState||"ACTIVE").toUpperCase(),down=hp<=0||["DEFEATED","SURRENDERED","RETREATED"].includes(state);
  return {id:String(c.id),name:String(c.name||""),index:numbering[i].index,hp,maxHp,hpPct:pct(hp,maxHp),wound:down?"down":woundLevel(hp,maxHp),morale:Math.round(Math.max(0,Math.min(100,num(c.morale,100)))),threat:Math.round(num(threats[c.id])),zone:zoneOf(c.zone),state,stateLabel:down&&state==="ACTIVE"?L.states.DEFEATED:(L.states[state]||""),down,statuses:(c.statuses||[]).map(s=>({code:String(s),label:statusLabel(s,locale)}))}});
 const alive=enemies.filter(e=>!e.down),target=alive.find(e=>e.id===String(targetId??""))||alive[0]||null;
 for(const e of enemies)e.target=Boolean(target&&e.id===target.id);
 const php=Math.max(0,num(player?.hp)),pmax=Math.max(1,num(player?.maxHp,php||1)),playerZone=zoneOf(snap.playerZone);
 const you={hp:php,maxHp:pmax,hpPct:pct(php,pmax),wound:woundLevel(php,pmax),morale:Math.round(Math.max(0,Math.min(100,num(snap.morale?.party,100)))),zone:playerZone,statuses:(player?.combatStatuses||[]).map(s=>({code:String(s),label:statusLabel(s,locale)}))};
 const byId=new Map(enemies.map(e=>[e.id,e])),initiative=(Array.isArray(snap.initiative)&&snap.initiative.length?snap.initiative:["PLAYER",...enemies.map(e=>e.id)]).map(String).filter(id=>id==="PLAYER"||(byId.has(id)&&!byId.get(id).down)).map(id=>id==="PLAYER"?{id,player:true}:{id,player:false,enemy:byId.get(id)});
 const zones=COMBAT_HUD_ZONES.map(z=>({id:z,label:L.zones[z],player:playerZone===z,enemies:alive.filter(e=>e.zone===z)}));
 const environment=(snap.environment||[]).filter(x=>x&&x.interactable!==false).map(x=>({id:String(x.id),name:String(x.name||""),used:Boolean(x.used),hazard:Math.round(num(x.hazardPower)),cover:Math.round(num(x.cover))}));
 const objectives=(snap.objectives||[]).filter(Boolean).map(x=>({id:String(x.id||""),description:String(x.description||""),status:String(x.status||"ACTIVE").toUpperCase()}));
 let last=null;const la=snap.lastAction;
 if(la&&la.type){const type=String(la.type).toUpperCase(),env=type==="ENVIRONMENT"?environment.find(x=>x.id===String(la.environmentId)):null,tgt=la.targetId?byId.get(String(la.targetId)):null;last={type,action:L.actions[type]||"",outcome:outcomeLabel(la.resolutionTier,locale),tier:String(la.resolutionTier||"").toUpperCase(),subject:env?.name||tgt?.name||"",subjectIndex:tgt?.index||0}}
 return {locale,labels:L,round:Math.max(1,num(snap.round,1)),enemies,target,player:you,zones,initiative,environment,objectives,lastAction:last};
}

export function renderCombatHud(model,{esc=defaultEsc,translate=x=>x}={}){
 if(!model)return "";
 const L=model.labels,shown=e=>translate(e.name)+(e.index?" "+e.index:"");
 const tokens=new Map(),names=model.enemies.filter(e=>!e.down);tokenLabels(names.map(shown)).forEach((t,i)=>tokens.set(names[i].id,t));
 const bar=(kind,p,wound="")=>`<span class="chud-bar chud-bar-${kind}"${wound?` data-wound="${wound}"`:""}><span style="width:${p}%"></span></span>`;
 const row=(label,barHtml,value)=>`<span class="chud-row"><small>${esc(label)}</small>${barHtml}<b>${esc(value)}</b></span>`;
 const chips=list=>list.length?`<span class="chud-statuses">${list.map(s=>`<i class="chud-status" data-status="${esc(s.code)}">${esc(s.label===s.code?translate(s.code):s.label)}</i>`).join("")}</span>`:"";
 const head=()=>{const order=model.initiative.map((x,i)=>`<span class="chud-init${x.player?" is-player":""}">${i?"<em>›</em> ":""}${esc(x.player?L.you:shown(x.enemy))}</span>`).join("");
  const la=model.lastAction,last=la?`<span class="chud-last" data-tier="${esc(la.tier)}">${esc(L.lastAction)}：${esc([la.action,la.subject?translate(la.subject)+(la.subjectIndex?" "+la.subjectIndex:""):"",la.outcome].filter(Boolean).join(" · "))}</span>`:"";
  return `<header class="chud-head"><strong class="chud-round">${esc(L.round)} ${model.round}</strong><span class="chud-order" aria-label="${esc(L.order)}">${order}</span>${last}</header>`};
 const lane=z=>`<div class="chud-lane${z.player?" has-player":""}" data-zone="${z.id}"><small class="chud-lane-label">${esc(z.label)}</small><div class="chud-tokens">${z.player?`<span class="chud-token chud-token-player" title="${esc(L.you)}">${esc(L.youToken)}</span>`:""}${z.enemies.map(e=>`<span class="chud-token chud-token-enemy${e.target?" is-target":""}" data-wound="${e.wound}" title="${esc(shown(e))}">${esc(tokens.get(e.id)||"?")}</span>`).join("")}</div></div>`;
 const p=model.player;
 const playerCard=`<div class="chud-player" data-wound="${p.wound}"><div class="chud-card-head"><strong>${esc(L.you)}</strong><span class="chud-tag">${esc(L.zones[p.zone])}</span></div>${row(L.hp,bar("hp",p.hpPct,p.wound),`${p.hp}/${p.maxHp}`)}${row(L.sideMorale,bar("morale",p.morale),String(p.morale))}${chips(p.statuses)}</div>`;
 const enemyCard=e=>{const tag=e.down?`<span class="chud-tag is-down">${esc(e.stateLabel)}</span>`:e.target?`<span class="chud-tag is-target">${esc(L.target)}</span>`:e.stateLabel?`<span class="chud-tag">${esc(e.stateLabel)}</span>`:"";
  const cls=["chud-enemy",e.target?"is-target":"",e.down?"is-down":""].filter(Boolean).join(" ");
  const attrs=e.down?` disabled aria-disabled="true"`:` aria-pressed="${e.target}" title="${esc(L.setTarget)}"`;
  return `<button type="button" class="${cls}" data-combat-target="${esc(e.id)}" data-wound="${e.wound}"${attrs}><span class="chud-card-head"><strong>${esc(shown(e))}</strong>${tag}</span>${row(L.hp,bar("hp",e.hpPct,e.wound),`${e.hp}/${e.maxHp}`)}${row(L.morale,bar("morale",e.morale),String(e.morale))}<span class="chud-meta">${esc(L.zones[e.zone])} · ${esc(L.threat)} ${e.threat}</span>${chips(e.statuses)}</button>`};
 const env=model.environment.length?`<div class="chud-env"><small class="chud-section">${esc(L.environment)}</small><div class="chud-env-list">${model.environment.map(x=>{const meta=[x.hazard?`${L.hazard} ${x.hazard}`:"",x.cover?`${L.cover} ${x.cover}`:""].filter(Boolean).join(" · ");return x.used?`<button type="button" class="chud-env-btn is-used" disabled aria-disabled="true"><s>${esc(translate(x.name))}</s><small>${esc(L.used)}</small></button>`:`<button type="button" class="chud-env-btn" data-combat-env="${esc(x.id)}" title="${esc(L.useEnv)}：${esc(translate(x.name))}">${esc(translate(x.name))}${meta?`<small>${esc(meta)}</small>`:""}</button>`}).join("")}</div></div>`:"";
 const objectives=model.objectives.length?`<ul class="chud-objectives" aria-label="${esc(L.objectives)}">${model.objectives.map(o=>`<li data-status="${esc(o.status)}">${esc(translate(o.description))}</li>`).join("")}</ul>`:"";
 return `<section class="combat-hud" aria-label="${esc(L.title)}">${head()}<div class="chud-board">${model.zones.map(lane).join("")}</div><div class="chud-cards">${playerCard}${model.enemies.map(enemyCard).join("")}</div>${env}${objectives}</section>`;
}
