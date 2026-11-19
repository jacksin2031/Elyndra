import {compactNpcMemories,compactEvents} from "./context-manager.js?v=57025";
import {syncStoryRhythm} from "./story-rhythm-engine.js?v=60006";
export function maintainSession(state){
 syncStoryRhythm(state);
 if(state.events.length>40){const c=compactEvents(state.events,24);if(c.summary)state.runtimeSummary=c.summary.slice(-2000)}
 for(const npc of Object.values(state.npcs||{}))if(npc.memories)npc.memories=compactNpcMemories(npc.memories,12);
 const before=state.events.length;state.events=state.events.slice(-80);shiftEventCursors(state,before-state.events.length);return state
}
// Several engines remember "how far into state.events I have read" as an index. When old events are cut off
// the front, those indexes must move back by the same amount, or new events get skipped.
export function shiftEventCursors(state,removed){
 const n=Math.max(0,Math.round(Number(removed)||0));if(!n)return;
 const shift=(holder,key)=>{if(holder&&typeof holder==="object"&&Number.isFinite(Number(holder[key])))holder[key]=Math.max(0,Number(holder[key])-n)};
 shift(state.drives,"cursor");shift(state.world?.storyRhythm,"cursor");shift(state.world?.experience?.session,"eventCursor");shift(state.world?.experience?.projection,"cursor");
}