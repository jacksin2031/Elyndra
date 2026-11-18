import {ensureSurvival,survivalRules} from "./survival-engine.js?v=57025";
import {advanceTime} from "./world-clock.js?v=57025";

// Turns the semantic costs/complications from resolution-engine into committed state changes,
// so "success with cost" and failures are felt mechanically instead of only in prose.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const COST_EFFECTS={
 STRAIN_OR_EXPOSURE:{fatigue:8,injury:3},
 POSITION:{fatigue:5,tension:4},
 EXPOSURE:{tension:8},
 SUSPICION:{tension:8},
 TIME_OR_LEVERAGE:{minutes:20,tension:3},
 RELATIONSHIP_RISK:{tension:6},
 TIME:{minutes:30},
 UNCERTAINTY:{fatigue:4,minutes:10},
 MAGIC_STRAIN:{strain:10,fatigue:3},
 RESOURCE_OR_POSITION:{fatigue:6,tension:3}
};
const COMPLICATION_EFFECTS={
 ESCALATION:{injury:12,tension:12},
 BAD_POSITION:{injury:8,fatigue:8},
 DETECTED:{tension:18},
 SUSPICION_SPIKE:{tension:15},
 SOCIAL_RESISTANCE:{tension:10,minutes:20},
 GRUDGE_RISK:{tension:12},
 MISLEADING_SURFACE:{minutes:30,tension:6},
 UNCERTAINTY_SPIKE:{fatigue:6,tension:8},
 MAGIC_BACKLASH:{strain:20,injury:8},
 COLLATERAL_CHANGE:{tension:10,fatigue:5}
};
const FAILURE_EFFECT={fatigue:3,minutes:10};
const LABELS={fatigue:"疲勞",injury:"傷勢",strain:"魔法負荷",minutes:"耗時",tension:"周遭警戒"};
const NEWBIE_INJURY_CEILING=50;
export const QUIET_TURN_LIMIT=3;

function addEffect(total,effect,scale=1){for(const [k,v] of Object.entries(effect||{}))total[k]=(total[k]||0)+Math.round(v*scale);return total}
export function consequenceEffectsFor(resolution={},kind=""){
 const total={};
 for(const cost of resolution?.costs||[]){if(cost?.committed)continue;addEffect(total,COST_EFFECTS[cost?.type],cost?.severity==="MODERATE"?1.75:1)}
 for(const c of resolution?.complications||[]){if(c?.committed)continue;addEffect(total,COMPLICATION_EFFECTS[c?.type]||COMPLICATION_EFFECTS.ESCALATION)}
 if(resolution?.tier==="FAILURE_WITH_OPPORTUNITY"){addEffect(total,FAILURE_EFFECT);if(String(kind).toUpperCase()==="RISKY")addEffect(total,{tension:3})}
 return total
}
const LOCALE_TEXT={
 en:{fatigue:"Fatigue",injury:"Injury",strain:"Magic strain",minutes:m=>`Time spent ${m} min`,tension:"Local alert rose",erupted:"The opening anomaly has erupted",defused:"The opening anomaly was contained in time",closing:(f,n)=>`The opening anomaly keeps closing in (${f}/${n})`,lead:"Consequences locked in this turn: ",join:", "},
 ja:{fatigue:"疲労",injury:"負傷",strain:"魔力負荷",minutes:m=>`経過時間 ${m}分`,tension:"周囲の警戒が上昇",erupted:"冒頭の異変が悪化して噴出した",defused:"冒頭の異変を間に合ううちに抑え込んだ",closing:(f,n)=>`冒頭の異変が迫り続けている（${f}/${n}）`,lead:"このターンで確定した結果：",join:"、"},
 "zh-Hans":{fatigue:"疲劳",injury:"伤势",strain:"魔法负荷",minutes:m=>`耗时 ${m} 分钟`,tension:"周遭警戒升高",erupted:"开场异常已经恶化爆发",defused:"开场异常被及时压制",closing:(f,n)=>`开场异常持续逼近（${f}/${n}）`,lead:"本回合已确实成立的后果：",join:"、"}
};
function consequenceLocale(state){const id=String(state?.localization?.displayLocale||globalThis.ELYNDRA_LOCALE||"zh-Hant");return LOCALE_TEXT[id]?id:"zh-Hant"}
function describeChange(c,locale="zh-Hant"){
 const L=LOCALE_TEXT[locale];
 if(L){if(c.stat==="minutes")return L.minutes(c.delta);if(c.stat==="tension")return L.tension;if(c.stat==="openingClock")return c.status==="ERUPTED"?L.erupted:c.status==="DEFUSED"?L.defused:L.closing(c.filled,c.segments);return `${L[c.stat]} +${c.delta}`}
 if(c.stat==="minutes")return `${LABELS.minutes} ${c.delta} 分鐘`;
 if(c.stat==="tension")return `${LABELS.tension}升高`;
 if(c.stat==="openingClock")return c.status==="ERUPTED"?"開場異常已經惡化爆發":c.status==="DEFUSED"?"開場異常被及時壓制":`開場異常持續逼近（${c.filled}/${c.segments}）`;
 return `${LABELS[c.stat]} +${c.delta}`
}
// Canonical zh-Hant summary feeds the GM prompt; localized summary is what the player sees.
export function summarizeConsequences(changes=[],locale="zh-Hant"){
 if(!changes.length)return "";
 const L=LOCALE_TEXT[locale];
 return L?L.lead+changes.map(c=>describeChange(c,locale)).join(L.join):"本回合已確實成立的後果："+changes.map(c=>describeChange(c)).join("、")
}
export function commitResolutionConsequences(state,resolution,{kind=""}={}){
 if(!state?.player||!resolution)return {changes:[],summary:"",promptSummary:""};
 const effects=consequenceEffectsFor(resolution,kind),changes=[],day=Number(state.world?.state?.day)||1,survival=ensureSurvival(state),rules=survivalRules(state);
 if(survival&&effects.fatigue&&rules.fatigue){const before=survival.fatigue;survival.fatigue=clamp(before+effects.fatigue,0,100);if(survival.fatigue!==before)changes.push({stat:"fatigue",delta:Math.round(survival.fatigue-before)})}
 if(survival&&effects.injury){const before=survival.injury,ceiling=day<=1?Math.max(before,NEWBIE_INJURY_CEILING):100;survival.injury=clamp(before+effects.injury,0,ceiling);if(survival.injury!==before)changes.push({stat:"injury",delta:Math.round(survival.injury-before)})}
 if(effects.strain&&state.player.magic){const m=state.player.magic,before=Number(m.strain)||0,cap=Number(m.capacity)||100;m.strain=clamp(before+effects.strain,0,cap);if(m.strain!==before)changes.push({stat:"strain",delta:Math.round(m.strain-before)})}
 if(effects.minutes&&state.world?.state?.clock){advanceTime(state,effects.minutes);changes.push({stat:"minutes",delta:effects.minutes})}
 const sim=state.world?.state?.simulation;
 if(effects.tension&&sim){const before=Number(sim.tension)||0;sim.tension=clamp(before+effects.tension,0,100);if(sim.tension!==before)changes.push({stat:"tension",delta:Math.round(sim.tension-before)})}
 for(const row of [...(resolution.costs||[]),...(resolution.complications||[])])row.committed=true;
 const opening=resolution.openingClockApplied?null:advanceOpeningClock(state,resolution);resolution.openingClockApplied=true;
 if(opening)changes.push({stat:"openingClock",filled:opening.filled,segments:opening.segments,status:opening.status});
 resolution.stateChanges=[...(resolution.stateChanges||[]),...changes];
 return {changes,summary:summarizeConsequences(changes,consequenceLocale(state)),promptSummary:summarizeConsequences(changes),opening}
}
// Opening pressure clock: the first-act anomaly worsens every turn the player leaves it unresolved.
export const OPENING_CLOCK_SEGMENTS=4;
const OPENING_ERUPTION="你還沒解決的開場異常明顯惡化了，局勢不再給你慢慢觀察的餘地。";
const OPENING_ERUPTION_TEXT={en:"The opening anomaly you left unresolved has clearly worsened; the situation no longer gives you time to just watch.",ja:"放置していた冒頭の異変がはっきりと悪化し、もう様子見を続ける余裕はありません。","zh-Hans":"你还没解决的开场异常明显恶化了，局势不再给你慢慢观察的余地。"};
export function advanceOpeningClock(state,resolution={}){
 const ws=state?.world?.state;if(!ws)return null;
 if(!ws.openingClock){if((Number(ws.day)||1)>1)return null;ws.openingClock={segments:OPENING_CLOCK_SEGMENTS,filled:0,status:"ACTIVE"}}
 const c=ws.openingClock;if(c.status!=="ACTIVE")return null;
 if(resolution.tier==="CRITICAL_SUCCESS"){c.status="DEFUSED";return {...c}}
 c.filled=Math.min(c.segments,c.filled+(resolution.tier==="CRITICAL_FAILURE"?2:1));
 if(c.filled>=c.segments){
  c.status="ERUPTED";
  const sim=ws.simulation;if(sim)sim.tension=clamp((Number(sim.tension)||0)+15,0,100);
  state.events??=[];state.events.push({id:crypto.randomUUID?.()||Math.random().toString(36).slice(2),type:"WORLD_EVENT",visibility:"OBSERVABLE",subtype:"OPENING_CLOCK_ERUPTED",summary:OPENING_ERUPTION_TEXT[consequenceLocale(state)]||OPENING_ERUPTION,day:Number(ws.day)||1,at:Date.now()});
 }
 return {...c}
}
// The world does not wait: after several turns where nothing changed, force the next world tick to produce an event.
export function noteTurnQuietness(state,{changed=false}={}){
 const sim=state?.world?.state?.simulation;if(!sim)return 0;
 sim.flags??={};sim.flags.quietTurns=changed?0:(Number(sim.flags.quietTurns)||0)+1;return sim.flags.quietTurns
}
export function primeStallBreaker(state){
 const sim=state?.world?.state?.simulation,clock=state?.world?.state?.clock;if(!sim||!clock)return false;
 sim.flags??={};if((Number(sim.flags.quietTurns)||0)<QUIET_TURN_LIMIT)return false;
 sim.tension=Math.max(Number(sim.tension)||0,30);sim.lastEventMinute=Math.min(Number(sim.lastEventMinute)||0,(Number(clock.totalMinutes)||0)-180);sim.flags.forceEvent=true;sim.flags.quietTurns=0;return true
}
