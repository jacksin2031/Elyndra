import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {newGame} from "../src/world-engine.js";
import {buildContextualActionSet,climaxSuggestion} from "../src/contextual-actions.js";

// Live Agnes run on v0.61.34: the player reached the last stage, found all 4 places and was healthy, but the
// 13 ending verdicts all said the player was still approaching: each scene put the crisis core one crevice
// deeper, and no suggestion offered the decisive act itself.
const world=()=>newGame({genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});

test("the last stage offers the decisive act on the crisis core, and earlier stages do not",()=>{
 const s=world();s.quests.main.stage=4;
 assert.equal(climaxSuggestion(s),null);
 s.quests.main.stage=5;
 const set=buildContextualActionSet(s);
 assert.equal(set.all[0]?.label,"對危機核心做出最後行動");
 assert.equal(set.all[0]?.progression,true);
 s.campaign={status:"ENDED"};assert.equal(climaxSuggestion(s),null,"nothing to resolve once the campaign has ended");
});

test("a starving player at the last stage is offered food before the decisive act",()=>{
 const s=world();s.quests.main.stage=5;s.player.survival={satiety:4,fatigue:10,injury:0,conditions:[]};s.inventory=[];
 const labels=buildContextualActionSet(s).all.map(x=>x.label);
 assert.ok(labels.indexOf("在附近找些能吃的")<labels.indexOf("對危機核心做出最後行動"),labels.join(" / "));
});

test("scenes in the last stage keep the crisis core within reach",async()=>{
 const src=await readFile(new URL("../src/ai-client.js",import.meta.url),"utf8");
 assert.match(src,/Number\(snapshot\?\.quest\?\.stage\)>=5\?\{finalStage:FINAL_STAGE_SCENE_RULE\}/);
 assert.match(src,/不要再把核心推向更深處/);
});
