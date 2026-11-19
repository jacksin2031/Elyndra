import {TEST_WORLD_TRANSLATIONS} from "../scripts/test-world-translations.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {migrateSave} from "../src/storage.js";
import {assertSaveState} from "../src/state-validator.js";
import {buyGood,marketSnapshot} from "../src/economy-engine.js";
import {combatSnapshot} from "../src/combat-engine.js";
import {exploreDungeon,currentDungeon} from "../src/dungeon-engine.js";
import {TEST_WORLD_SCENARIOS,TIDE_SILVER,buildTestWorld,untranslatedAfterImport} from "../scripts/build-test-world.mjs";

const load=async scenario=>JSON.parse(await readFile(new URL(`./fixtures/test-worlds/${TEST_WORLD_SCENARIOS[scenario]}`,import.meta.url),"utf8"));
const named=(rows,name)=>rows.find(x=>x.name===name||x.title===name);

test("every test world file passes the same checks the in-game importer runs",async()=>{
 for(const scenario of Object.keys(TEST_WORLD_SCENARIOS)){
  const payload=await load(scenario),raw=JSON.stringify(payload);
  assert.equal(payload.format,"elyndra-save");assert.equal(payload.formatVersion,12);
  const state=migrateSave(payload.state);assert.doesNotThrow(()=>assertSaveState(state),scenario);
  assert.equal(state.world.name,"試煉之境");
  assert.doesNotMatch(raw,/sk-[A-Za-z0-9]{8,}|"apiKey"\s*:\s*"[^"]/i,"no API keys in "+scenario);
 }
});

test("test worlds can be entered in all four languages without an AI translation",async()=>{
 for(const scenario of Object.keys(TEST_WORLD_SCENARIOS)){const state=(await load(scenario)).state;for(const locale of ["zh-Hant","zh-Hans","en","ja"])assert.deepEqual(untranslatedAfterImport(state,locale),[],`${scenario} ${locale}`)}
});

test("town world has a working shop, quests, magic and factions",async()=>{
 const s=migrateSave((await load("town")).state),r=s.world.registry;
 assert.equal(s.player.location,"試煉鎮廣場");
 const market=marketSnapshot(s),potion=named(market.goods,"治療藥水"),before=s.player.wallet[TIDE_SILVER];
 assert.equal(market.currency.name,"潮銀");assert.equal(buyGood(s,potion.id).ok,true);assert.ok(s.player.wallet[TIDE_SILVER]<before);
 assert.deepEqual(["瑪爾塔","歐倫","莉瑟","拉斯"].map(n=>Boolean(named(r.npcs,n))),[true,true,true,true]);
 assert.deepEqual(r.factions.map(f=>f.name).sort(),["潮銀商會","灰燼守望"].sort());
 assert.deepEqual(r.sideQuests.map(q=>[q.title,q.status]),[["遺跡的回音","ACTIVE"],["初次跑腿","COMPLETED"],["鹽路護衛","OFFERED"]]);
 assert.deepEqual(s.player.magic.knownSpells.map(x=>x.name),["火花術","治癒微光","燈塔結界"]);
 assert.ok(named(s.inventory,"魔晶粉").quantity>=5);assert.ok(named(s.inventory,"短劍").equipped);
 assert.ok(s.world.bible.weatherSystem.phenomena.length>=4);assert.ok(s.world.weather.currentId);
});

test("combat world opens mid-fight with same-name enemies spread over zones and usable terrain",async()=>{
 const s=migrateSave((await load("combat")).state),snap=combatSnapshot(s);
 assert.equal(s.combat.active,true);assert.equal(s.player.location,"霧林道");
 assert.equal(snap.combatants.filter(x=>x.name==="哥布林").length,3);
 assert.deepEqual([...new Set(snap.combatants.map(x=>x.zone))].sort(),["ENGAGED","FAR","NEAR"]);
 assert.ok(snap.environment.filter(x=>x.interactable&&!x.used).length>=4);
 assert.equal(snap.objectives.length,2);
});

test("dungeon world starts at the ruins entrance and can go deeper",async()=>{
 const s=migrateSave((await load("dungeon")).state),site=currentDungeon(s),start=site.currentRoomId;
 assert.equal(s.player.location,"迴響遺跡");
 exploreDungeon(s,"往遺跡深處探索",{success:true});assert.notEqual(currentDungeon(s).currentRoomId,start);
});

test("the generator rebuilds a fresh world in memory for tests that need one",()=>{
 const s=buildTestWorld("town");assert.equal(s.world.name,"試煉之境");assert.equal(s.combat?.active===true,false);
});

test("spell names and the spell school shown on suggestions are translated in every locale",()=>{
 for(const name of ["火花術","治癒微光","燈塔結界","燈塔術"]){
  const row=TEST_WORLD_TRANSLATIONS.find(r=>r[0]===name);
  assert.ok(row,name);
  for(let i=1;i<=3;i++)assert.ok(row[i]&&row[i]!==name,`${name} locale ${i}`);
 }
});
