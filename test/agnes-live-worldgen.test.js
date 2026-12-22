import test from "node:test";
import assert from "node:assert/strict";
import {runAgnesLiveWorldgen,visibleWorldTexts} from "../scripts/agnes-live-worldgen.mjs";

test("live worldgen skips without a key",async()=>{
 assert.equal((await runAgnesLiveWorldgen({apiKey:""})).status,"SKIPPED")
});

test("visible world texts cover what a player reads first",()=>{
 const rows=visibleWorldTexts({world:{name:"W",summary:"S",registry:{locations:[{known:true,name:"L",description:"D"},{known:false,name:"Hidden"}]}},narrative:"N",suggestions:[{label:"A"}],quests:{main:{title:"Q"}}});
 assert.deepEqual(rows.map(r=>r.text),["W","S","N","A","L","D","Q"])
});
