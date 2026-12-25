import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/world-engine.js";
import {needsOwnedItem} from "../src/item-engine.js";
import {FOOD_SEARCH,resolveForageAction,survivalActionGate,ensureSurvival} from "../src/survival-engine.js";
import {buildContextualActionSet,playerNeedsFood} from "../src/contextual-actions.js";
import {deterministicAutotestDecision} from "../src/ai-autotest.js";

// Live Agnes run on v0.61.33 reached the final stage, then the starving player could neither search for food
// ("可食用" read as eating an owned item) nor take the final risky action (blocked by hunger).
test("searching for food is not eating an item the player must already own",()=>{
 for(const q of ["先就地搜尋觀測井周圍是否有可食用補給、配給品","在觀測井邊緣找尋可食用的晶果、舊糧包或維修艙剩餘糧食","在附近搜尋能吃的食物","forage for edible berries"]){assert.equal(FOOD_SEARCH.test(q),true,q);assert.equal(needsOwnedItem(q),false,q)}
 for(const q of ["吃掉乾糧","使用斷裂導引片","喝下治療藥水"])assert.equal(needsOwnedItem(q),true,q);
});

function starving(){const s=newGame({genre:"蒸汽龐克",theme:"失落文明",scale:"中型",danger:3,magic:3,politics:3,prompt:""});const sv=ensureSurvival(s);sv.satiety=3;s.inventory=[];s.world.registry.locations=[{id:"L1",name:"觀測井",known:true,worldState:{supply:20}}];s.player.location="觀測井";return s}

test("a starving player who finds food can act again",()=>{
 const s=starving();
 assert.equal(survivalActionGate(s,"RISKY").reason,"TOO_HUNGRY");
 assert.equal(survivalActionGate(s,"OBSERVE").ok,true,"looking around is never refused for hunger");
 assert.equal(resolveForageAction(s,"在附近搜尋能吃的食物",{success:false}).ok,false);
 const r=resolveForageAction(s,"在附近搜尋能吃的食物",{success:true});
 assert.equal(r.ok,true);assert.ok(r.satietyAfter>=23,JSON.stringify(r));
 assert.equal(survivalActionGate(s,"RISKY").ok,true);
 assert.equal(resolveForageAction(s,"檢查閘門",{success:true}),null,"other actions are not foraging");
});

test("a starving player with nothing to eat is offered a food search first, and the autotest takes it",()=>{
 const s=starving();s.player.survival.satiety=8;
 assert.equal(playerNeedsFood(s),true);
 const set=buildContextualActionSet(s);
 const all=set.all||[];
 assert.ok(all.some(x=>/能吃/.test(x.action||x.label||"")),JSON.stringify(all.map(x=>x.action)));
 const d=deterministicAutotestDecision({player:{hp:60,maxHp:100,survival:{satiety:8,fatigue:10,injury:0}},suggestions:[]},[]);
 assert.equal(d.action,"在附近搜尋能吃的食物");
 s.inventory=[{name:"乾糧",consumable:true}];assert.equal(playerNeedsFood(s),false,"a player with food is told nothing new");
});

// Live Agnes run on v0.61.33: "在附近搜尋能吃的食物" was answered "you have no such item" before any roll,
// and rests worded with a place or a purpose went to a skill check, or were refused for fatigue.
test("a typed food search rolls and can feed the player, and a worded rest is a rest",async()=>{
 const {performAction}=await import("../src/game-engine.js");
 const {isRestCommand}=await import("../src/action-phrases.js");
 const s=starving();s.player.survival.fatigue=20;let fed=false;
 for(let i=0;i<30&&!fed;i++){const r=performAction(s,"free","在附近搜尋能吃的食物");assert.notEqual(r.deterministic,true,"a food search is not an item action");assert.notEqual(r.blocked,true);fed=s.player.survival.satiety>=20}
 assert.ok(fed,"a food search eventually finds something");
 for(const q of ["找個安全的角落坐下休息","在符文陣旁找個角落休息恢復體力","先找地方休息，恢復體力與飢餓狀態","靠牆休息一下"])assert.equal(isRestCommand(q),true,q);
 for(const q of ["詢問守衛休息的時間","在門邊找個角落觀察守衛","在營火旁坐下休息並和老人聊天"])assert.equal(isRestCommand(q),false,q);
 const t=starving();t.player.survival.fatigue=97;const r=performAction(t,"free","在符文陣旁找個角落休息恢復體力");
 assert.equal(r.deterministic,true);assert.ok(t.player.survival.fatigue<97);
});
