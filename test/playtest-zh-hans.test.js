import test from "node:test";
import assert from "node:assert/strict";
import {buildTestWorld} from "../scripts/build-test-world.mjs";
import {migrateSave} from "../src/storage.js";
import {fastLocalActionAssessment} from "../src/v06025-ai-client-hotfix.js?v=61025";
import {performAction} from "../src/v06025-game-engine-hotfix.js?v=61025";
import {translatedText,hasLocaleLeak} from "../src/v06011-locale-runtime-hotfix.js?v=61025";
import {canonicalizeWorldNames} from "../src/world-name-aliases.js?v=61025";
import {toTraditionalChinese,toSimplifiedChinese} from "../src/v0594-static-i18n.js?v=61025";

// Playtest of the 「試煉之境」 test worlds with Simplified Chinese typed commands, no AI connected.
const withLocale=(locale,fn)=>{const prev=globalThis.ELYNDRA_LOCALE;globalThis.ELYNDRA_LOCALE=locale;try{return fn()}finally{if(prev===undefined)delete globalThis.ELYNDRA_LOCALE;else globalThis.ELYNDRA_LOCALE=prev}};
const world=(kind="town")=>migrateSave(buildTestWorld(kind));
const TRADITIONAL_ONLY=/[這與為從對會讓還開啟關閉選擇難險餓勞態語種實預設應無說買賣鐘時兩裝備遺跡處話給請寫筆記]/u;

test("Simplified typing converts to Traditional around world names, and common shared characters stay",()=>{
 assert.equal(toTraditionalChinese("和玛尔塔交谈"),"和瑪爾塔交談");
 assert.equal(toTraditionalChinese("等两个小时"),"等兩個小時");
 assert.equal(toTraditionalChinese("战斗后离开这里"),"戰鬥後離開這裡");
 // Shared characters must not turn into rare variants (査, 喫, 衕).
 assert.equal(toTraditionalChinese("查看背包，吃东西，同行"),"查看背包，吃東西，同行");
 for(const ch of "干系台面只出")assert.equal(toTraditionalChinese(ch),ch);
 const s=world("town");
 withLocale("zh-Hans",()=>{
  assert.equal(canonicalizeWorldNames(s,"吃干粮"),"吃乾糧");
  assert.equal(canonicalizeWorldNames(s,"邀请欧伦同行"),"邀請歐倫同行");
 });
 // Other locales leave the text alone.
 withLocale("zh-Hant",()=>assert.equal(canonicalizeWorldNames(s,"邀请同行"),"邀请同行"));
 assert.equal(toSimplifiedChinese(toTraditionalChinese("往遗迹深处探索")),"往遗迹深处探索");
});

test("Simplified Chinese commands settle in the engine without AI and read in Simplified Chinese",()=>{
 const s=world("town"),before=s.time?.minute??null;
 const rows=["和玛尔塔交谈","接受玛尔塔的委托","买一瓶治疗药水","卖掉一个干粮","查看背包","吃干粮","喝提神草茶","等两个小时","休息一下","把干粮送给欧伦","邀请欧伦同行","写笔记：明天去遗迹","装备提灯"];
 const shown=withLocale("zh-Hans",()=>rows.map(typed=>{
  const assessment=fastLocalActionAssessment(s,typed);
  assert.ok(assessment,`"${typed}" should not need AI`);
  const result=performAction(s,"free",typed,assessment);
  const text=translatedText(s,String(result?.text||""),"zh-Hans");
  assert.equal(hasLocaleLeak(text,"zh-Hans"),false,`"${typed}" leaked Traditional: ${text}`);
  assert.doesNotMatch(text,TRADITIONAL_ONLY,`"${typed}" shows Traditional: ${text}`);
  return [typed,result,text];
 }));
 const by=Object.fromEntries(shown.map(([typed,result,text])=>[typed,{result,text}]));
 assert.equal(by["等两个小时"].result.minutes,120);
 assert.match(by["买一瓶治疗药水"].text,/买下「治疗药水」/u);
 assert.match(by["查看背包"].text,/背包：/u);
 assert.match(by["写笔记：明天去遗迹"].text,/「明天去遗迹」/u);
 assert.match(by["装备提灯"].text,/装备了「提灯」/u);
});

test("Simplified Chinese ruin and combat lines need no AI",async()=>{
 const d=world("dungeon");
 withLocale("zh-Hans",()=>{for(const typed of ["往遗迹深处探索","搜索房间"])assert.ok(fastLocalActionAssessment(d,typed),`"${typed}" should not need AI`)});
 const {combatAction}=await import("../src/combat-engine.js");
 const rows=[["攻击哥布林","ATTACK"],["用火花术攻击哥布林萨满","CAST"],["防御","DEFEND"],["喝治疗药水","USE_ITEM"],["投降吧","SOCIAL"],["撤离","RETREAT"]];
 for(const [typed,kind] of rows)withLocale("zh-Hans",()=>{
  const s=world("combat"),r=combatAction(s,typed);
  assert.equal(r.intent?.combatAction,kind,typed);
  const text=translatedText(s,String(r.summary||""),"zh-Hans");
  assert.doesNotMatch(text,TRADITIONAL_ONLY,`"${typed}" shows Traditional: ${text}`);
  if(kind==="CAST")assert.equal(s.combat.enemy?.name,"哥布林薩滿");
 });
 // The same retreat word typed in Traditional Chinese.
 withLocale("zh-Hant",()=>assert.equal(combatAction(world("combat"),"撤離").intent?.combatAction,"RETREAT"));
});
