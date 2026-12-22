import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/world-engine.js";
import {performAction} from "../src/game-engine.js";
import {groundedTravelDestination} from "../src/contextual-actions.js";
import {validateSceneProvenance} from "../src/scene-provenance.js";

const seed={genre:"王道奇幻",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""};

function world(){
 const s=newGame(seed);
 s.world.registry.locations=[
  {id:"LOC-A",name:"第七區鍋爐間",type:"工廠",description:"巨大鍋爐與黃銅管路",known:true,region:"七區"},
  {id:"LOC-B",name:"油灰沉降槽",type:"戶外",description:"沉積的油灰",known:false,region:"七區"},
  {id:"LOC-C",name:"廢棄軌道接合樞紐",type:"工業",description:"生鏽的軌道",known:false,region:"七區"}
 ];
 s.world.registry.npcs=[{id:"NPC-1",name:"七區閥控台-114",role:"閥控員",locationId:"LOC-A",known:false,alive:true},{id:"NPC-2",name:"沉灰-104",role:"清槽工",locationId:"LOC-B",known:false,alive:true}];
 s.world.travel={version:1,routes:[{id:"R1",fromId:"LOC-A",toId:"LOC-B",open:true,distanceKm:1,minutes:20},{id:"R2",fromId:"LOC-A",toId:"LOC-C",open:true,distanceKm:1,minutes:20}]};
 s.player.location="第七區鍋爐間";s.world.state.location="第七區鍋爐間";s.player.locationId="LOC-A";s.world.state.locationId="LOC-A";
 return s
}
function withRoll(natural,fn){const r=Math.random;Math.random=()=>(natural-1)/20+0.001;try{return fn()}finally{Math.random=r}}

test("asking the worker on shift meets the one person here, though the player does not know their name (live Agnes run)",()=>{
 const s=world();
 withRoll(3,()=>performAction(s,"free","以維護工姿態接近當班人員，詢問側壁鏽斑處是否有設備報警或維修記錄"));
 const npc=s.world.registry.npcs.find(n=>n.id==="NPC-1");
 assert.equal(npc.encountered,true);
 assert.notEqual(s.world.registry.npcs.find(n=>n.id==="NPC-2").encountered,true);
});

test("with two people here and nobody named, a question reaches neither",()=>{
 const s=world();s.world.registry.npcs[1].locationId="LOC-A";
 withRoll(3,()=>performAction(s,"free","向附近的人詢問刻痕的由來"));
 assert.ok(s.world.registry.npcs.every(n=>n.encountered!==true));
});

test("taking another way out leads to a place the player has not been, even with two exits",()=>{
 const s=world(),roll={success:true,profile:{kind:"OBSERVE"}};
 const target=groundedTravelDestination(s,"從第七區鍋爐間改走另一個可安全接近的出口或通道，先移動到新的可觀察位置",roll,{kind:"OBSERVE"});
 assert.equal(target?.id,"LOC-B");
 assert.equal(groundedTravelDestination(s,"觀察第七區鍋爐間的出入口與人流",roll,{kind:"OBSERVE"}),null);
});

test("a successful unnamed move walks the route and reveals the new place; a failed one stays",()=>{
 const s=world();
 const r=withRoll(20,()=>performAction(s,"free","沿第七區鍋爐間目前可見且可安全接近的出口或通道移動一小段，尋找新的人物"));
 assert.equal(s.player.locationId,"LOC-B");
 assert.equal(s.world.registry.locations.find(l=>l.id==="LOC-B").known,true);
 assert.equal(r.ruleEffects.onwardTravel?.toId,"LOC-B");
 const t=world();
 withRoll(2,()=>performAction(t,"free","沿第七區鍋爐間目前可見且可安全接近的出口或通道移動一小段"));
 assert.equal(t.player.locationId,"LOC-A");
});

test("a scene may describe the passage the player's own action names, even when the attempt fails",()=>{
 const scope={currentLocation:"眼前的陌生地點",locationDescription:"潮濕的石壁",action:"沿眼前的陌生地點尚未嘗試的可見通道移動一小段",actionKind:"TRAVEL",rollSuccess:false};
 assert.equal(validateSceneProvenance({narrative:"你試著擠進那條通道，但腳下一滑，只能退回原處。"},scope).valid,true);
 assert.equal(validateSceneProvenance({narrative:"你推開門，走進一間石室。"},scope).valid,false);
});
