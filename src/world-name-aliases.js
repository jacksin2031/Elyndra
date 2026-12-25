// World names in the player's language.
// The engine keeps canonical (source-language) names for NPCs, places, items, currencies,
// spells, factions, quests and ruin rooms. A world that has been translated stores the
// visible names per locale in state.localization.translations. This module maps between
// the two so that typed English/Japanese/Simplified names reach the engine, and engine
// sentences show the names in the player's language.

import {toSimplifiedChinese,toTraditionalChinese} from "./v0594-static-i18n.js?v=61034";

const LOCALES=["en","ja","zh-Hans"];
const LATIN=/^[\x20-\x7e]+$/;
const CACHE=new WeakMap();

const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??"").normalize("NFC").trim();
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

// Same hash as locale-runtime.js translationKey; copied so this module has no runtime imports.
function translationKey(value){let h=2166136261;for(const ch of String(value??"")){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}

export function worldCanonicalNames(state){
 const world=state?.world||{},registry=world.registry||{},names=new Set();
 const add=value=>{const name=text(value);if(name.length>=2&&name.length<=80)names.add(name)};
 // Roles, goals and story titles also show inside 「」 in engine lines ("X 在 Y 繼續自己的「雜貨商人」生活。").
 for(const npc of list(registry.npcs)){add(npc?.name);add(npc?.role);add(npc?.goal)}
 for(const loc of list(registry.locations)){add(loc?.name);for(const good of list(loc?.market?.goods))add(good?.name);for(const currency of list(loc?.trade?.currencies))add(currency?.name)}
 for(const faction of list(registry.factions)){add(faction?.name);for(const currency of list(faction?.trade?.currencies))add(currency?.name)}
 for(const quest of list(registry.sideQuests)){add(quest?.title);add(quest?.objective)}
 for(const currency of list(world.economy?.currencies))add(currency?.name);
 for(const item of list(state?.inventory))add(item?.name);
 for(const spell of list(state?.player?.magic?.knownSpells))add(spell?.name);
 for(const site of list(world.dungeons?.sites))for(const room of list(site?.rooms)){const full=text(room?.name);add(full);add(full.split(" · ").pop())}
 for(const enemy of list(state?.combat?.enemies))add(enemy?.name);
 for(const fighter of list(state?.combat?.combatants)){add(fighter?.name);add(fighter?.loot)}
 add(state?.quests?.main?.title);
 for(const entry of list(state?.knowledge))add(entry?.title);
 for(const event of [...list(world.timeline),...list(world.futures)])add(event?.title);
 for(const entry of list(world.history))add(entry?.title);
 return [...names]
}

function signature(state){
 const t=state?.localization?.translations||{};
 return [list(state?.world?.registry?.npcs).length,list(state?.world?.registry?.locations).length,list(state?.world?.registry?.sideQuests).length,list(state?.inventory).length,list(state?.player?.magic?.knownSpells).length,list(state?.combat?.enemies).length,list(state?.combat?.combatants).length,list(state?.knowledge).length,list(state?.world?.timeline).length,...LOCALES.map(id=>Object.keys(t[id]||{}).length)].join(",")
}

function tables(state){
 if(!state||typeof state!=="object")return null;
 const sig=signature(state),hit=CACHE.get(state);if(hit&&hit.sig===sig)return hit;
 const names=worldCanonicalNames(state),translations=state.localization?.translations||{},byLocale={},aliases=new Map();
 for(const id of LOCALES){
  const table=translations[id]||{},map=new Map();
  for(const name of names){const shown=text(table[translationKey(name)]);if(shown&&shown!==name&&shown.length<=200)map.set(name,shown)}
  byLocale[id]=map;
  for(const [name,shown] of map){
   const key=LATIN.test(shown)?shown.toLowerCase():shown;if(!aliases.has(key))aliases.set(key,name);
   // "Travel rations" is also typed as "a travel ration".
   if(LATIN.test(shown)&&/[a-z]{3}s$/i.test(shown)){const single=key.replace(/s$/,"");if(!aliases.has(single))aliases.set(single,name)}
  }
 }
 // A name typed in Simplified Chinese ("干粮") is the canonical Traditional name ("乾糧").
 for(const name of names){const hans=toSimplifiedChinese(name);if(hans!==name&&!aliases.has(hans))aliases.set(hans,name)}
 const pattern=rows=>rows.length?new RegExp(rows.sort((a,b)=>b.length-a.length).map(escape).join("|"),"gu"):null;
 const aliasKeys=[...aliases.keys()],latinKeys=aliasKeys.filter(x=>LATIN.test(x)),otherKeys=aliasKeys.filter(x=>!LATIN.test(x));
 const row={sig,byLocale,aliases,
  latinAlias:latinKeys.length?new RegExp(`(?<![A-Za-z])(?:${latinKeys.sort((a,b)=>b.length-a.length).map(escape).join("|")})(?:e?s)?(?![A-Za-z])`,"giu"):null,
  otherAlias:pattern(otherKeys),
  canonical:pattern([...names]),
  shown:Object.fromEntries(LOCALES.map(id=>[id,byLocale[id].size?pattern([...new Set(byLocale[id].values())]):null])),
  names:Object.fromEntries(LOCALES.map(id=>[id,byLocale[id].size?pattern([...names]):null]))};
 CACHE.set(state,row);return row
}

// Typed text → canonical names, so "buy a healing potion" reaches the engine as "buy a 治療藥水".
export function canonicalizeWorldNames(state,value){
 const source=String(value??"");if(!source.trim())return source;const t=tables(state);
 let out=source;
 if(t?.latinAlias)out=out.replace(t.latinAlias,match=>{const lower=match.toLowerCase();return t.aliases.get(lower)||t.aliases.get(lower.replace(/e?s$/,""))||t.aliases.get(lower.replace(/s$/,""))||match});
 if(t?.otherAlias)out=out.replace(t.otherAlias,match=>t.aliases.get(match)||match);
 // The engine's rules read Traditional Chinese, so Simplified typing is converted around the names.
 if(globalThis.ELYNDRA_LOCALE==="zh-Hans")out=traditionalAroundNames(out,t?.canonical);
 return out
}

function traditionalAroundNames(value,names){
 if(!names)return toTraditionalChinese(value);
 let out="",last=0;names.lastIndex=0;
 for(const m of value.matchAll(names)){out+=toTraditionalChinese(value.slice(last,m.index))+m[0];last=m.index+m[0].length}
 return out+toTraditionalChinese(value.slice(last))
}

// Canonical names inside engine text → the names shown in the player's language.
export function localizeWorldNames(state,value,locale){
 const source=String(value??""),id=String(locale||"");if(!source||!LOCALES.includes(id))return source;const t=tables(state),re=t?.names?.[id];if(!re)return source;
 const map=t.byLocale[id],quotes=[...source.matchAll(/「[^「」\n]*」|"[^"\n]*"/gu)].map(m=>[m.index,m.index+m[0].length]);
 // Names already shown in this locale stay as they are: "潮銀商会" must not become "しお銀商会" on a second pass.
 const done=t.shown[id]?[...source.matchAll(t.shown[id])].map(m=>[m.index,m.index+m[0].length]):[];
 // Text the player typed comes back quoted. Leave a name inside such a quote as typed, unless the whole quote is that name.
 return source.replace(re,(match,offset)=>{const end=offset+match.length;if(done.some(([a,b])=>offset<b&&end>a&&!(a===offset&&b===end&&map.get(match)===match)))return match;const inside=quotes.find(([a,b])=>offset>a&&end<b);return inside&&!(offset===inside[0]+1&&end===inside[1]-1)?match:map.get(match)||match})
}
