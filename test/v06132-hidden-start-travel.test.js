import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/world-engine.js";
import {groundedTravelDestination} from "../src/contextual-actions.js";
import {repairPlayerLocation} from "../src/world-registry.js";

// Live Agnes run on v0.61.33: the player woke with amnesia at an unnamed place, so its shown name was
// "眼前的洞穴". Every successful "move out along the exit" found no current place by that shown name,
// and the player never left the start in 186 turns.
function amnesiaStart(){
 const s=newGame({genre:"蒸汽龐克",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});
 s.world.registry.locations=[{id:"LOC-a",name:"廢棄的三樓貨艙平台",known:false,type:"洞穴平台"},{id:"LOC-b",name:"無影會風眼暗埠",known:false,type:"SETTLEMENT"}];
 s.world.travel={...(s.world.travel||{}),routes:[{id:"R1",fromId:"LOC-a",toId:"LOC-b",open:true,minutes:30}]};
 s.player.location="";s.world.state.location="廢棄的三樓貨艙平台";
 repairPlayerLocation(s);
 return s;
}

test("an unnamed move leaves a start whose name the player does not know yet",async()=>{
 const s=amnesiaStart();
 assert.notEqual(s.player.location,"廢棄的三樓貨艙平台","the start's real name stays hidden");
 const target=groundedTravelDestination(s,"沿眼前的洞穴目前可見且可安全接近的出口或通道移動一小段",{success:true},{kind:"TRAVEL"});
 assert.equal(target?.id,"LOC-b");
 const {performAction}=await import("../src/game-engine.js");
 for(let i=0;i<20&&s.world.state.location==="廢棄的三樓貨艙平台";i++)performAction(s,"free","沿眼前的洞穴目前可見且可安全接近的出口或通道移動一小段");
 assert.equal(s.world.state.location,"無影會風眼暗埠");
});
