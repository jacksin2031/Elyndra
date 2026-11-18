import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {combatHudModel,renderCombatHud,woundLevel,statusLabel,outcomeLabel,numberedNames,tokenLabels,combatHudLabels,COMBAT_HUD_ZONES} from "../src/combat-hud.js";

const snap=(over={})=>({version:2,round:3,playerZone:"ENGAGED",
 combatants:[
  {id:"E1",name:"哥布林斥候",hp:4,maxHp:20,statuses:["OFF_BALANCE"],combatState:"ACTIVE",zone:"ENGAGED",morale:40},
  {id:"E2",name:"哥布林弓手",hp:12,maxHp:18,statuses:[],combatState:"ACTIVE",zone:"FAR",morale:90},
  {id:"E3",name:"哥布林獵犬",hp:0,maxHp:12,statuses:[],combatState:"DEFEATED",zone:"NEAR",morale:0}],
 environment:[{id:"ENV-1",name:"搖晃的吊燈",hazardPower:6,cover:0,interactable:true,used:false},{id:"ENV-2",name:"翻倒的桌子",hazardPower:0,cover:2,interactable:true,used:false},{id:"ENV-3",name:"油桶",hazardPower:4,cover:0,interactable:true,used:true}],
 objectives:[{id:"O1",description:"擊退哥布林，保護商人",status:"ACTIVE"},{id:"O2",description:"守住貨車",status:"COMPLETED"}],
 morale:{party:80,enemies:60},threat:{total:26,byCombatant:{E1:12,E2:14,E3:0}},initiative:["PLAYER","E1","E2","E3"],
 lastAction:{type:"ATTACK",resolutionTier:"STRONG_SUCCESS",targetId:"E1",round:2},...over});
const player={hp:28,maxHp:40,combatStatuses:["DISARMED"]};

test("combat HUD model: three zones, target, wounds, initiative and last action",()=>{
 assert.equal(combatHudModel(null),null);assert.equal(combatHudModel({combatants:[]}),null);
 const m=combatHudModel(snap(),{player,targetId:"E2"});
 assert.deepEqual(COMBAT_HUD_ZONES,["FAR","NEAR","ENGAGED"]);
 assert.deepEqual(m.zones.map(z=>[z.id,z.label,z.player,z.enemies.map(e=>e.id)]),[["FAR","遠距",false,["E2"]],["NEAR","中距",false,[]],["ENGAGED","近身",true,["E1"]]],"downed enemies leave the board");
 assert.equal(m.target.id,"E2");assert.deepEqual(m.enemies.map(e=>e.target),[false,true,false]);
 assert.deepEqual(m.enemies.map(e=>e.wound),["critical","healthy","down"]);
 assert.equal(m.enemies[2].down,true);assert.equal(m.enemies[2].stateLabel,"已擊倒");
 assert.equal(m.enemies[0].threat,12);assert.equal(m.enemies[0].statuses[0].label,"失衡");
 assert.equal(m.player.morale,80);assert.equal(m.player.hp,28);assert.equal(m.player.zone,"ENGAGED");assert.equal(m.player.statuses[0].label,"繳械");
 assert.deepEqual(m.initiative.map(x=>x.id),["PLAYER","E1","E2"]);
 assert.equal(m.round,3);assert.equal(m.lastAction.action,"攻擊");assert.equal(m.lastAction.outcome,"成功");assert.equal(m.lastAction.subject,"哥布林斥候");
 assert.equal(combatHudModel(snap(),{player,targetId:"E3"}).target.id,"E1","a downed target falls back to the first standing enemy");
});

test("same-name enemies are numbered on cards and tokens",()=>{
 const rows=[{id:"A",name:"哥布林",hp:5,maxHp:5,zone:"NEAR"},{id:"B",name:"哥布林",hp:5,maxHp:5,zone:"NEAR"},{id:"C",name:"狼",hp:5,maxHp:5,zone:"FAR"}];
 assert.deepEqual(numberedNames(rows).map(x=>x.index),[1,2,0]);
 assert.deepEqual(tokenLabels(["哥布林斥候","哥布林弓手","狼"]),["哥1","哥2","狼"]);
 assert.deepEqual(tokenLabels(["Goblin","goblin archer","Wolf"]),["G1","G2","W"]);
 const html=renderCombatHud(combatHudModel(snap({combatants:rows,initiative:["PLAYER","A","B","C"],lastAction:null}),{player}));
 assert.match(html,/<strong>哥布林 1<\/strong>/);assert.match(html,/<strong>哥布林 2<\/strong>/);assert.match(html,/<strong>狼<\/strong>/);
 assert.match(html,/>哥1<\/span>/);assert.match(html,/>哥2<\/span>/);
});

test("combat HUD render: target buttons, downed cards, environment buttons and objectives",()=>{
 const html=renderCombatHud(combatHudModel(snap(),{player,targetId:"E2"}));
 assert.match(html,/^<section class="combat-hud"/);
 assert.match(html,/<button type="button" class="chud-enemy is-target" data-combat-target="E2" data-wound="healthy"/);
 assert.match(html,/class="chud-enemy" data-combat-target="E1" data-wound="critical"/);
 assert.match(html,/class="chud-enemy is-down" data-combat-target="E3" data-wound="down" disabled/);
 assert.match(html,/<span class="chud-bar chud-bar-hp" data-wound="critical"><span style="width:20%"><\/span><\/span><b>4\/20<\/b>/);
 assert.match(html,/class="chud-player" data-wound="healthy"/);assert.match(html,/<b>28\/40<\/b>/);assert.match(html,/我方士氣/);
 assert.match(html,/data-combat-env="ENV-1"[^>]*>搖晃的吊燈<small>危害 6<\/small>/);assert.match(html,/data-combat-env="ENV-2"[^>]*>翻倒的桌子<small>掩護 2<\/small>/);
 assert.doesNotMatch(html,/data-combat-env="ENV-3"/);assert.match(html,/class="chud-env-btn is-used" disabled aria-disabled="true"><s>油桶<\/s>/);
 assert.match(html,/<li data-status="ACTIVE">擊退哥布林，保護商人<\/li>/);assert.match(html,/<li data-status="COMPLETED">/);
 assert.match(html,/回合 3/);assert.match(html,/上一手：攻擊 · 哥布林斥候 · 成功/);
 assert.match(html,/class="chud-lane has-player" data-zone="ENGAGED"/);assert.match(html,/chud-token chud-token-player/);assert.match(html,/chud-token chud-token-enemy is-target"[^>]*>哥2</);
 assert.equal(renderCombatHud(null),"");
});

test("combat HUD escapes and translates world text",()=>{
 const evil=snap({combatants:[{id:"X\"1",name:"<img src=x>",hp:3,maxHp:3,zone:"NEAR",statuses:["咒縛"]}],initiative:["PLAYER","X\"1"],environment:[{id:"E",name:"<b>",interactable:true}],objectives:[],lastAction:null});
 const html=renderCombatHud(combatHudModel(evil,{player}));
 assert.doesNotMatch(html,/<img|<b>&lt;|<b>"/);assert.match(html,/&lt;img src=x&gt;/);assert.match(html,/data-combat-target="X&quot;1"/);
 const en=renderCombatHud(combatHudModel(snap(),{player,locale:"en"}),{translate:v=>({"哥布林斥候":"Goblin Scout","哥布林弓手":"Goblin Archer","搖晃的吊燈":"Swinging chandelier","擊退哥布林，保護商人":"Drive off the goblins"})[v]||v});
 assert.match(en,/Goblin Scout/);assert.match(en,/Swinging chandelier<small>hazard 6/);assert.match(en,/Drive off the goblins/);assert.match(en,/Round 3/);assert.match(en,/Off balance/);assert.match(en,/Last move：Attack · Goblin Scout · Success/);
 assert.match(en,/>G1<\/span>/);assert.match(en,/>G2<\/span>/);
});

test("combat HUD fixed strings exist in all four locales",()=>{
 const keys=["title","round","you","youToken","hp","morale","sideMorale","threat","target","lastAction","environment","objectives","used","hazard","cover"];
 const statuses=["OFF_BALANCE","DISARMED","SLOWED","IMPAIRED","PRESSURED","BLEEDING"],tiers=["CRITICAL_SUCCESS","STRONG_SUCCESS","SUCCESS_WITH_COST","MIXED_SUCCESS","FAILURE_WITH_OPPORTUNITY","FAILURE","CRITICAL_FAILURE"];
 for(const locale of ["zh-Hant","zh-Hans","en","ja"]){const L=combatHudLabels(locale);
  for(const k of keys)assert.ok(L[k],locale+" "+k);for(const z of COMBAT_HUD_ZONES)assert.ok(L.zones[z],locale+z);
  for(const s of statuses)assert.notEqual(statusLabel(s,locale),s,locale+s);for(const t of tiers)assert.ok(outcomeLabel(t,locale),locale+t);
  for(const s of ["DEFEATED","SURRENDERED","BROKEN","RETREATED"])assert.ok(L.states[s]);
  if(locale!=="zh-Hant")assert.notEqual(L.sideMorale,combatHudLabels("zh-Hant").sideMorale)}
 assert.equal(statusLabel("OFF_BALANCE"),"失衡");assert.equal(statusLabel("DISARMED"),"繳械");assert.equal(statusLabel("DISARMED","zh-Hans"),"缴械");
 assert.equal(outcomeLabel("CRITICAL_FAILURE","ja"),"大失敗");assert.equal(outcomeLabel("SUCCESS_WITH_COST","en"),"Success at a cost");
 assert.equal(statusLabel("UNKNOWN_X"),"UNKNOWN_X");assert.equal(woundLevel(9,18),"wounded");assert.equal(woundLevel(5,18),"critical");assert.equal(woundLevel(0,10),"down");assert.equal(woundLevel(10,10),"healthy");
 const ja=renderCombatHud(combatHudModel(snap(),{player,locale:"ja"}));assert.match(ja,/近接/);assert.match(ja,/味方の士気/);assert.match(ja,/撃破/);
});

test("combat HUD is wired into the combat action panel and styles",async()=>{
 const [app,html,css,motion]=await Promise.all(["../app.js","../index.html","../combat-hud.css","../src/ui-motion.js"].map(p=>readFile(new URL(p,import.meta.url),"utf8")));
 assert.match(app,/import \{combatHudModel,renderCombatHud\} from "\.\/src\/combat-hud\.js\?v=\d+"/);
 assert.match(app,/renderCombatHud\(combatHudModel\(snap,\{player:gameState\.player,targetId:gameState\.combat\.enemy\?\.id,locale:activeLocale\}\),\{esc,translate:lt\}\)/);
 assert.match(app,/\[data-combat-target\]/);assert.match(app,/\[data-combat-env\]/);
 assert.match(html,/<link rel="stylesheet" href="combat-hud\.css\?v=\d+">/);assert.match(html,/<link rel="stylesheet" href="dungeon-map\.css\?v=\d+">/);
 assert.match(motion,/NOT_ACTIONS="[^"]*\.combat-hud[^"]*\.dungeon-map/,"number hotkeys skip HUD and map buttons");
 for(const sel of [".chud-lane",".chud-enemy",".chud-player",".chud-bar-hp",".chud-env-btn",".is-used",".is-down"])assert.ok(css.includes(sel),sel);
 const dmap=await readFile(new URL("../dungeon-map.css",import.meta.url),"utf8");
 for(const sel of [".dungeon-map",".dmap-node",".is-fog",".is-current",".dmap-hazard",".dmap-actions",".dmap-title::before"])assert.ok(dmap.includes(sel),sel);
});
