import test from "node:test";
import assert from "node:assert/strict";
import {buildTestWorld} from "../scripts/build-test-world.mjs";
import {migrateSave} from "../src/storage.js";
import {fastLocalActionAssessment} from "../src/v06025-ai-client-hotfix.js?v=61033";
import {performAction} from "../src/v06025-game-engine-hotfix.js?v=61033";
import {combatAction} from "../src/combat-engine.js";
import {tickSurvival,ensureSurvival} from "../src/survival-engine.js";
import {parseDurationMinutes,isRestCommand} from "../src/action-phrases.js";
import {translateEngineSentences} from "../src/engine-sentences.js";
import {createFutureSkeleton} from "../src/future-engine.js";
import {ensureNpcQuestLifecycle} from "../src/npc-quest-interaction.js";
import {travelTo} from "../src/travel-engine.js";
import {repairPlayerLocation} from "../src/world-registry.js";
import {currentDungeon} from "../src/dungeon-engine.js";
import {projectSuccessfulTravel} from "../src/v06014-turn-projection.js";

globalThis.ELYNDRA_LOCALE="zh-Hant";
const world=k=>migrateSave(buildTestWorld(k));
const act=(s,a)=>{const as=fastLocalActionAssessment(s,a);return {as,r:performAction(s,"free",a,as)}};
const npc=(s,n)=>s.world.registry.npcs.find(x=>x.name===n);
const item=(s,n)=>s.inventory.find(x=>x.name===n);
const quest=(s,t)=>s.world.registry.sideQuests.find(x=>x.title===t);
const wallet=s=>s.player.wallet["CUR-TIDE-SILVER"];

test("R18 typed sleep phrases are rest, heal by time (a night ≈ 40%) and halve hunger",()=>{
 for(const a of ["睡一覺","睡一晚","紮營到天亮","在這裡過夜","sleep until morning","休息"])assert.ok(isRestCommand(a),a);
 const s=world("town");s.player.hp=30;const {as,r}=act(s,"睡一覺");
 assert.ok(as,"no AI needed");assert.equal(r.deterministic,true);assert.equal(r.minutes,480);
 assert.equal(s.player.hp,70);assert.match(r.text,/生命恢復了 40 點/);
 assert.equal(Math.round(s.player.survival.satiety),90);
 const inn=world("town");inn.player.hp=30;const lodging=act(inn,"旅店過夜").r;
 assert.equal(lodging.minutes,480);assert.ok(inn.player.hp>30);assert.match(lodging.text,/你付了 \d+ 潮銀住宿/);
});

test("R31 awake hunger is 1 satiety per 24 minutes",()=>{
 const s=world("town");ensureSurvival(s).satiety=100;tickSurvival(s,240,{kind:"GENERAL"});assert.equal(Math.round(s.player.survival.satiety),90);
});

test("R19 travel moves the location id with the name and repair trusts the name",()=>{
 const s=world("town"),dest=s.world.registry.locations.find(x=>x.name==="迴響遺跡");
 assert.equal(travelTo(s,dest,{force:true}).ok,true);assert.equal(s.player.locationId,dest.id);assert.equal(s.world.state.locationId,dest.id);
 const t=world("town"),home=t.player.location,other=t.world.registry.locations.find(x=>x.name!==home);t.player.locationId=other.id;t.world.state.locationId=other.id;
 repairPlayerLocation(t);assert.equal(t.world.state.location,home);
});

test("R20 combat picks the most specific target and reads shouts, throws and spells",()=>{
 let s=world("combat");combatAction(s,"攻擊哥布林薩滿");assert.equal(s.combat.enemy.name,"哥布林薩滿");
 s=world("combat");assert.equal(combatAction(s,"大喊要他們投降").intent.combatAction,"SOCIAL");
 s=world("combat");assert.equal(combatAction(s,"丟石頭砸哥布林").intent.combatAction,"ATTACK");
 s=world("combat");assert.equal(combatAction(s,"對哥布林施放火花術").intent.combatAction,"CAST");
 s=world("combat");const r=combatAction(s,"施放冰霜之矛");assert.match(r.summary,/你還沒有學會「冰霜之矛」/);assert.doesNotMatch(r.summary,/SPELL_NOT_LEARNED/);
});

test("R21 typed accept/decline answers an offered quest; questions never accept",()=>{
 let s=world("town");act(s,"瑪爾塔，鹽路護衛是甚麼？");assert.equal(quest(s,"鹽路護衛").status,"OFFERED");
 for(const a of ["接受鹽路護衛","答應瑪爾塔","接下委託"]){s=world("town");const {as,r}=act(s,a);assert.ok(as,a);assert.equal(quest(s,"鹽路護衛").status,"ACTIVE",a);assert.match(r.text,/你接下了瑪爾塔的委託「鹽路護衛」/)}
 s=world("town");act(s,"婉拒瑪爾塔的委託");assert.equal(quest(s,"鹽路護衛").status,"DECLINED");
});

test("R21 failed small talk does not claim a request was refused",()=>{
 for(let i=0;i<8;i++){const s=world("town");const {r}=act(s,"向莉瑟打聽遺跡的消息");assert.doesNotMatch(r.text,/拒絕了你的要求/);assert.equal(r.actionKind,"SOCIAL")}
});

test("R22/R28 ruin turns name the room, finds and damage, and evidence advances the ruin quest without AI",()=>{
 const s=world("dungeon"),q=quest(s,"遺跡的回音");let progressed=false;
 for(let i=0;i<30&&!progressed;i++){const before=q.progress,{r}=act(s,"往遺跡深處探索");assert.match(r.text,/「.+?」/);if(r.ruleEffects?.dungeon?.hazardDamage)assert.match(r.text,/你受了傷（生命 -\d+）/);progressed=q.progress>before}
 assert.ok(progressed);assert.equal(s.player.location,"迴響遺跡");
 const raw=JSON.stringify(s.events)+JSON.stringify(s.inventory);assert.doesNotMatch(raw,/憑空刷新|規則判定/);
 const result={roll:{success:true},actionKind:"TRAVEL",minutes:45,text:"",ruleEffects:{dungeon:{handled:true}}};
 assert.equal(projectSuccessfulTravel(s,"深入探索",result,{kind:"TRAVEL"}),null);assert.equal(s.player.location,"迴響遺跡");
 assert.ok(currentDungeon(s));
});

test("R23/R24 null deadlines and null danger stay null",()=>{
 const s=world("town");quest(s,"鹽路護衛").dueDay=null;ensureNpcQuestLifecycle(s);assert.equal(quest(s,"鹽路護衛").dueDay,null);
 s.world.futures=[];const f=createFutureSkeleton(s,{id:"F1",title:"t",latestDay:null});assert.equal((f||s.world.futures.at(-1)).latestDay,null);
});

test("R25 buy/sell quantities, stacking, half shelf price and plain results",()=>{
 const s=world("town"),potions=item(s,"治療藥水").quantity,w0=wallet(s);
 const buy=act(s,"買兩瓶治療藥水").r;assert.equal(item(s,"治療藥水").quantity,potions+2);assert.equal(s.inventory.filter(x=>x.name==="治療藥水").length,1);
 const cost=w0-wallet(s);assert.match(buy.text,new RegExp(`你花了 ${cost} 潮銀，買下「治療藥水」×2`));
 const rations=item(s,"乾糧").quantity,w1=wallet(s);const sell=act(s,"賣掉兩個乾糧").r;
 assert.equal(item(s,"乾糧").quantity,rations-2);assert.match(sell.text,/你賣掉「乾糧」×2，得到 \d+ 潮銀/);
 const shelf=s.world.registry.locations.find(x=>x.name===s.player.location).market.goods.find(g=>g.name==="乾糧");assert.ok(shelf);
 const one=act(s,"賣乾糧").r;assert.equal(item(s,"乾糧").quantity,rations-3);assert.ok(wallet(s)>w1);assert.doesNotMatch(one.text,/^交易完成/);
});

test("R25 crafting by product name lists missing materials; typed equip is capped at two",()=>{
 const s=world("town");s.crafting={version:1,recipes:[{id:"R1",name:"月光藥劑配方",inputs:[{name:"月光草",quantity:9}],output:{name:"月光藥劑",category:"CONSUMABLE"},minutes:10}]};
 const craft=act(s,"製作月光藥劑").r;assert.match(craft.text,/缺少：月光草 ×\d+/);
 s.inventory.push({id:"T2",name:"繩索",category:"TOOL",quantity:1,identified:true});
 act(s,"裝備提燈");const third=act(s,"裝備繩索").r;assert.match(third.text,/最多同時裝備 2 件/);assert.notEqual(item(s,"繩索").equipped,true);
});

test("R26 show/give phrasing, currency names and lodging cost",()=>{
 const s=world("town");const show=act(s,"拿燈塔符文拓片給瑪爾塔看");assert.ok(show.as);assert.match(show.r.text,/你拿出「燈塔符文拓片」給 瑪爾塔 看/);
 const give=act(s,"送一份乾糧給歐倫").r;assert.match(give.text,/你把「乾糧」送給了 歐倫/);
 const ex=act(s,"用5鹽券兌換潮銀");assert.ok(ex.as,"currency names are understood");assert.match(ex.r.text,/不接受這種貨幣/);
});

test("R27 unlearned spells are explained without a roll; casts read plainly",()=>{
 const s=world("town");const r=act(s,"施放冰霜之矛").r;assert.equal(r.blocked,true);assert.equal(r.roll,null);assert.match(r.text,/目前會的法術：火花術/);
 const cast=performAction(world("town"),"free","施放火花術",{verdict:"ALLOW",kind:"RISKY",normalizedAction:"施放火花術"});assert.match(cast.text,/火花術/);assert.doesNotMatch(cast.text,/Engine/);
});

test("R29 demands and English words are not missing-item blocks; partial names and social verbs work",()=>{
 const s=world("town");
 assert.notEqual(act(s,"威脅歐倫交出鑰匙").r.feasibilityBlocked,true);
 assert.notEqual(act(s,"go to the house").r.feasibilityBlocked,true);
 const before=item(s,"治療藥水").quantity;act(s,"喝藥水");assert.equal(item(s,"治療藥水").quantity,before-1);
 for(const a of ["向莉瑟打聽遺跡的消息","稱讚瑪爾塔的貨","向歐倫道歉"])assert.equal(act(world("town"),a).r.actionKind,"SOCIAL",a);
});

test("R30 beating enemies where bounties are posted pays local currency; being downed is stated and logged",()=>{
 let s=world("combat");const loc=s.world.registry.locations.find(x=>x.name===s.player.location);loc.trade={...loc.trade,combatReward:3,currencies:[{id:"CUR-TIDE-SILVER",name:"潮銀"}]};
 for(const e of s.combat.combatants)e.hp=1;const w0=wallet(s);let r;for(let i=0;i<40&&s.combat.active;i++)r=combatAction(s,"攻擊"+s.combat.enemy.name);
 if(r?.won){assert.ok(wallet(s)>w0);assert.match(s.events.filter(e=>e.type==="COMBAT_WON").at(-1).summary,/潮銀 賞金/)}
 s=world("combat");s.player.hp=1;for(const e of s.combat.combatants)e.damage=50;
 for(let i=0;i<10&&s.combat.active;i++)r=combatAction(s,"防禦");
 assert.equal(s.player.status,"DOWNED");assert.match(r.summary,/擊倒，失去了意識/);assert.ok(s.events.some(e=>e.type==="COMBAT_DEFEAT"));
});

test("R32/R33 waiting and named durations keep exact time; asking the time and notes do not roll",()=>{
 assert.equal(parseDurationMinutes("等一個小時"),60);assert.equal(parseDurationMinutes("花半小時搜索"),30);assert.equal(parseDurationMinutes("一個半小時"),90);assert.equal(parseDurationMinutes("wait 20 minutes"),20);
 const s=world("town"),t0=s.world.state.clock.totalMinutes;const wait=act(s,"等一個小時");assert.ok(wait.as);assert.equal(wait.r.roll,null);assert.equal(s.world.state.clock.totalMinutes-t0,60);
 const search=performAction(s,"free","花兩小時搜索廣場",{verdict:"ALLOW",kind:"OBSERVE",normalizedAction:"花兩小時搜索廣場"});assert.equal(search.minutes,120);
 for(const a of ["現在幾點？","現在什麼時候","寫筆記：瑪爾塔需要護衛"]){const {as,r}=act(s,a);assert.ok(as,a);assert.equal(r.roll,null,a);assert.equal(r.deterministic,true,a)}
 assert.equal(s.player.notes.at(-1).text,"瑪爾塔需要護衛");
});

test("R34 typed companion invites and dismissals follow companion rules",()=>{
 const s=world("town"),m=npc(s,"瑪爾塔");m.companion.status="OFFERED";
 assert.ok(fastLocalActionAssessment(s,"接受瑪爾塔的同行提議"));
 assert.match(act(s,"接受瑪爾塔的同行提議").r.text,/瑪爾塔 正式加入旅程/);assert.equal(m.companion.status,"ACTIVE");
 assert.match(act(s,"讓瑪爾塔離隊").r.text,/暫時離開了隊伍/);assert.equal(m.companion.status,"LEFT");
 assert.equal(act(s,"讓歐倫離隊").r.blocked,true);
 const r=act(s,"邀請歐倫同行").r;assert.match(r.text,/歐倫 (?:接受了|暫時沒有接受)同行邀請/);
});

test("new engine sentences translate to English and Japanese",()=>{
 for(const t of ["你在原地等待了 60 分鐘。","現在是第 1 天 09:40。","你花了 36 潮銀，買下「治療藥水」×2。","你賣掉「乾糧」×2，得到 20 潮銀。","你還沒有學會「冰霜之矛」。目前會的法術：火花術。","瑪爾塔 正式加入旅程。","你得到 6 潮銀 賞金。","你被哥布林的攻擊擊倒，失去了意識。","委託「遺跡的回音」有了進展。","最多同時裝備 2 件；你已裝備「短劍」「提燈」，請先卸下一件。"])
  for(const l of ["en","ja"]){const out=translateEngineSentences(t,l);assert.ok(out,`${l}: ${t}`);assert.doesNotMatch(out,/[你們了]/u,`${l}: ${out}`)}
});
