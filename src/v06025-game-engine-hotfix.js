import * as base from "./v06019-game-engine-hotfix.js?v=60019&base=1";
export * from "./v06019-game-engine-hotfix.js?v=60019&base=1";
import {canonicalizeWorldNames} from "./world-name-aliases.js?v=61012";

const japanese=()=>String(globalThis.ELYNDRA_LOCALE||"")==="ja";
const clean=(value,max=220)=>String(value??"").trim().slice(0,max);
const GENERIC_OBSERVE_SUCCESS=/^(?:.+?で)?「.+?」を達成(?:しました|し、予想以上に順調な結果になりました)。?$/u;

export function v06025ObservationSuccessNarrative(action="",{critical=false}={}){
 const requested=clean(action)||"この観察";
 const lead=critical?"観察判定は大成功しました。":"観察判定は成功しました。";
 return `「${requested}」の${lead}ただし、Engineで確認できた範囲では、新しい具体的な発見内容までは確定していません。方向・人数・時刻などを推測で補わず、後続の場面描写で確認できた事実だけを扱います。`;
}

export function v06025RefineObservationEngineText(text="",action="",roll={}){
 const raw=String(text??""),lines=raw.split(/\r?\n/),first=String(lines[0]||"").trim();
 if(roll?.success!==true||!GENERIC_OBSERVE_SUCCESS.test(first))return raw;
 const replacement=v06025ObservationSuccessNarrative(action,{critical:String(roll?.grade||"")==="CRITICAL_SUCCESS"});
 return [replacement,...lines.slice(1).filter(Boolean)].join("\n");
}

// The engine echoes the action back in quotes. It saw the canonical names, but the player
// should see the words they typed, e.g. "travel to Tidesilver Harbor", not "travel to 潮銀港".
function restoreTypedEcho(state,result,pairs){
 const swaps=pairs.filter(([typed,canonical])=>typed&&canonical&&typed!==canonical);if(!swaps.length||!result)return;
 const fix=text=>typeof text!=="string"?text:swaps.reduce((out,[typed,canonical])=>out.split(`「${canonical}」`).join(`「${typed}」`).split(`"${canonical}"`).join(`"${typed}"`),text);
 const fixed=fix(result.text);if(fixed!==result.text){if(state&&state.narrative===result.text)state.narrative=fixed;result.text=fixed}
}

export function performAction(state,action="free",customText="",assessment=null){
 const typed=[customText,assessment?.normalizedAction,assessment?.playerVisibleAction].map(x=>typeof x==="string"?x:"");
 customText=canonicalizeWorldNames(state,customText);
 if(assessment&&typeof assessment==="object")assessment={...assessment,normalizedAction:canonicalizeWorldNames(state,assessment.normalizedAction),...(assessment.playerVisibleAction?{playerVisibleAction:canonicalizeWorldNames(state,assessment.playerVisibleAction)}:{})};
 const result=base.performAction(state,action,customText,assessment);
 restoreTypedEcho(state,result,[[typed[0],customText],[typed[1],assessment?.normalizedAction],[typed[2],assessment?.playerVisibleAction],[typed[0],assessment?.normalizedAction]]);
 if(!japanese()||!result||result.blocked||String(result.actionKind||"").toUpperCase()!=="OBSERVE"||result.roll?.success!==true)return result;
 const requested=clean(assessment?.playerVisibleAction||assessment?.normalizedAction||customText||action)||"この観察";
 const refined=v06025RefineObservationEngineText(result.text,requested,result.roll);
 if(refined!==result.text){result.text=refined;if(state)state.narrative=refined}
 return result;
}

export const __v06025={GENERIC_OBSERVE_SUCCESS};
