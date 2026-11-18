import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {dungeonMapModel,renderDungeonMap,dungeonRoomAction,dungeonStepTarget,shortRoomName} from "../src/dungeon-map.js";

const rooms=["外圍入口","殘存通道","封閉內層","核心遺構","深層斷面"].map((n,i)=>({id:"R"+i,name:"迴響遺跡 · "+n,depth:i,hazard:i+1,visited:false,cleared:false,lootTaken:false,connections:[]}));
for(let i=0;i<4;i++){rooms[i].connections.push(rooms[i+1].id);rooms[i+1].connections.push(rooms[i].id)}
rooms[1].connections.push("R3");rooms[3].connections.push("R1");
const site=(over={})=>({id:"S",name:"迴響遺跡探索區",status:"ACTIVE",currentRoomId:"R1",rooms:rooms.map((r,i)=>({...r,visited:i<=1,cleared:i===0,historyId:"SECRET-HISTORY"})),...over});

test("dungeon map hides rooms beyond the frontier and never leaks unexplored names",()=>{
 const m=dungeonMapModel(site());
 assert.deepEqual(m.nodes.map(n=>[n.id,n.known,n.adjacent]),[["R0",true,true],["R1",true,false],["R2",false,true],["R3",false,true]]);
 assert.equal(m.current.id,"R1");assert.equal(m.explored,2);assert.equal(m.total,5);
 assert.ok(m.deeperOpen&&m.backOpen);
 const deep=dungeonMapModel(site({currentRoomId:"R3",rooms:rooms.map(r=>({...r,visited:r.id==="R3"}))}));
 assert.ok(deep.nodes.find(n=>n.id==="R0")?.known,"the entrance stays on the map as the way out");
 const html=renderDungeonMap(m);
 assert.doesNotMatch(html,/封閉內層|核心遺構|深層斷面|SECRET-HISTORY/);
 assert.match(html,/data-dungeon-room="R2"/);assert.match(html,/data-dungeon-room="R0"/);assert.doesNotMatch(html,/data-dungeon-room="R1"/);
 assert.match(html,/data-dungeon-action="deeper"/);assert.match(html,/data-dungeon-action="back"/);
 assert.equal(dungeonMapModel(null),null);
});

test("dungeon map marks entrance, core and danger, and localizes",()=>{
 const all=site({currentRoomId:"R4",rooms:rooms.map(r=>({...r,visited:true,cleared:true}))});
 const m=dungeonMapModel(all);assert.equal(m.nodes.find(n=>n.id==="R0").entrance,true);assert.equal(m.nodes.find(n=>n.id==="R4").core,true);assert.equal(m.deeperOpen,false);
 assert.match(renderDungeonMap(m),/危險 ▲▲▲▲▲/);
 const en=renderDungeonMap(dungeonMapModel(site(),{locale:"en"}));assert.match(en,/Go deeper/);assert.match(en,/Explored 2\/5/);
 assert.match(renderDungeonMap(dungeonMapModel(site(),{locale:"ja"})),/奥へ進む/);
 const enHtml=renderDungeonMap(dungeonMapModel(site(),{locale:"en"}),{translate:v=>({"迴響遺跡":"Echo Ruins","迴響遺跡 · 殘存通道":"Echo Ruins · Remnant Passage"})[v]||v});
 assert.doesNotMatch(enHtml,/探索區/);assert.match(enHtml,/<strong>Echo Ruins<\/strong><span class="dmap-title">Dungeon map/);assert.match(enHtml,/>Remnant Passage</);
 assert.equal(shortRoomName("迴響遺跡 · 殘存通道"),"殘存通道");
});

test("map actions use room source names so the dungeon engine can match them in every language",()=>{
 const s=site();
 assert.equal(dungeonStepTarget(s,"deeper").id,"R2","unvisited, shallowest deeper room first");
 assert.equal(dungeonStepTarget(s,"back").id,"R0");
 assert.equal(dungeonRoomAction(rooms[2],"explore"),"探索封閉內層");
 assert.equal(dungeonRoomAction(rooms[2],"explore","en"),"Explore 封閉內層");
 assert.match(dungeonRoomAction(rooms[1],"search","zh-Hans"),/^搜索/);
 assert.equal(dungeonRoomAction(rooms[2],"explore","ja"),"封閉內層へ進んで探索する");
 for(const locale of ["zh-Hant","zh-Hans","en","ja"])for(const kind of ["explore","search"])assert.doesNotMatch(dungeonRoomAction(rooms[2],kind,locale),/[「」]| · /,locale+kind);
 assert.match(dungeonRoomAction(rooms[1],"search","ja"),/を調べて探索する$/);
 for(const locale of ["zh-Hant","zh-Hans","en","ja"])assert.match(dungeonRoomAction(rooms[2],"explore",locale),/探索|搜索|explore|search/i);
});

test("dungeon map is wired into the action panel",async()=>{
 const [app,html]=await Promise.all([readFile(new URL("../app.js",import.meta.url),"utf8"),readFile(new URL("../index.html",import.meta.url),"utf8")]);
 assert.match(app,/renderDungeonMap\(dungeonMapModel\(/);
 assert.match(app,/\[data-dungeon-room\]/);assert.match(app,/\[data-dungeon-action\]/);
 assert.match(html,/<link rel="stylesheet" href="dungeon-map\.css\?v=\d+">/);
});
