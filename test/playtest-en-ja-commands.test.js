import test from "node:test";
import assert from "node:assert/strict";
import {buildTestWorld} from "../scripts/build-test-world.mjs";
import {migrateSave} from "../src/storage.js";
import {fastLocalActionAssessment} from "../src/v06025-ai-client-hotfix.js?v=61011";
import {performAction} from "../src/v06025-game-engine-hotfix.js?v=61011";
import {translatedText,hasLocaleLeak} from "../src/v06011-locale-runtime-hotfix.js?v=61011";
import {canonicalizeWorldNames,localizeWorldNames} from "../src/world-name-aliases.js?v=61011";
import {translateEngineSentences} from "../src/engine-sentences.js?v=61011";
import {parseDurationMinutes,isRestCommand,isWaitCommand,isNoteCommand,INVENTORY_COMMAND} from "../src/action-phrases.js?v=61011";

// Playtest of the 「試煉之境」 test worlds with English and Japanese typed commands, no AI connected.
const withLocale=(locale,fn)=>{const prev=globalThis.ELYNDRA_LOCALE;globalThis.ELYNDRA_LOCALE=locale;try{return fn()}finally{if(prev===undefined)delete globalThis.ELYNDRA_LOCALE;else globalThis.ELYNDRA_LOCALE=prev}};
const world=(kind="town")=>migrateSave(buildTestWorld(kind));
function play(locale,state,typed){
 return withLocale(locale,()=>{
  const assessment=fastLocalActionAssessment(state,typed);
  assert.ok(assessment,`"${typed}" should not need AI`);
  const result=performAction(state,"free",typed,assessment);
  const shown=translatedText(state,String(result?.text||""),locale);
  assert.equal(hasLocaleLeak(shown,locale),false,`"${typed}" leaked Chinese: ${shown}`);
  return {result,shown,assessment};
 });
}
const count=(state,name)=>(state.inventory||[]).filter(x=>x.name===name).reduce((n,x)=>n+(Number(x.quantity)||1),0);

test("world names typed in English, Japanese or Simplified reach the engine as canonical names",()=>{
 const s=world();
 assert.equal(canonicalizeWorldNames(s,"talk to Martha"),"talk to 瑪爾塔");
 assert.equal(canonicalizeWorldNames(s,"give a travel ration to Oren"),"give a 乾糧 to 歐倫");
 assert.equal(canonicalizeWorldNames(s,"マルタと話す"),"瑪爾塔と話す");
 assert.equal(canonicalizeWorldNames(s,"travel to Tidesilver Harbor"),"travel to 潮銀港");
});

test("engine sentences show world names in the player's language, but typed quotes stay as typed",()=>{
 const s=world();
 assert.equal(localizeWorldNames(s,"你來到潮銀港。","en"),"你來到Tidesilver Harbor。");
 // 潮銀 (currency) must not split 潮銀港 (place).
 assert.equal(localizeWorldNames(s,"潮銀港","ja").includes("しお銀港"),false);
 assert.equal(localizeWorldNames(s,"「乾糧」","en"),"「Travel rations」");
 assert.equal(localizeWorldNames(s,"你在試煉鎮廣場完成了「前往潮銀港」。","en"),"你在Trial Town Square完成了「前往潮銀港」。");
});

test("English commands settle in the engine without AI and without Chinese in the result",()=>{
 const s=world();
 assert.match(play("en",s,"check inventory").shown,/^Inventory: /);
 const before=count(s,"乾糧");
 assert.match(play("en",s,"buy two travel rations").shown,/buy "Travel rations" ×2/);
 assert.equal(count(s,"乾糧"),before+2);
 assert.match(play("en",s,"sell one travel ration").shown,/sell "Travel rations" ×1/);
 assert.equal(count(s,"乾糧"),before+1);
 assert.equal(play("en",s,"wait two hours").result.minutes,120);
 assert.match(play("en",s,"give a travel ration to Oren").shown,/^You give "Travel rations" to Oren\. Oren accepts it\.$/);
 assert.match(play("en",s,"write a note: visit the ruins tomorrow").shown,/visit the ruins tomorrow/);
 assert.match(play("en",s,"equip lantern").shown,/^You equip "Lantern"\.$/);
 assert.equal(play("en",s,"rest for a while").result.minutes,120);
});

test("Japanese commands settle in the engine without AI and without Chinese in the result",()=>{
 const s=world();
 assert.match(play("ja",s,"持ち物を見る").shown,/^持ち物：/);
 assert.match(play("ja",s,"回復薬を一本買う").shown,/「回復薬」×1を買いました/);
 assert.match(play("ja",s,"携帯食を一つ売る").shown,/「携帯食」×1を売り/);
 assert.match(play("ja",s,"携帯食を食べる").shown,/^「携帯食」を使いました。$/);
 assert.equal(play("ja",s,"二時間待つ").result.minutes,120);
 assert.match(play("ja",s,"オーレンに携帯食を渡す").shown,/オーレンに贈りました。オーレンは受け取りました。/);
 assert.match(play("ja",s,"メモ：明日遺跡へ").shown,/「明日遺跡へ」をメモに書き留めました/);
 assert.match(play("ja",s,"ランタンを装備する").shown,/^「ランタン」を装備しました。$/);
 assert.match(play("ja",s,"マルタの依頼を受ける").shown,/「塩の道の護衛」を引き受けました/);
 assert.ok(play("ja",s,"朝まで寝る").result.minutes>=480,"sleeping until morning lasts the night");
 assert.equal(play("ja",s,"休む").result.minutes,120);
});

test("a rolled travel echoes the place name the player typed",()=>{
 const s=world();
 const {shown}=play("en",s,"travel to Tidesilver Harbor");
 assert.doesNotMatch(shown,/潮銀港/);
});

test("English and Japanese command phrases",()=>{
 for(const q of ["rest for a while","take a break","rest here","have a rest"])assert.equal(isRestCommand(q),true,q);
 for(const q of ["少し休む","朝まで寝る","仮眠する"])assert.equal(isRestCommand(q),true,q);
 assert.equal(isWaitCommand("二時間待つ"),true);assert.equal(isNoteCommand("メモ：明日遺跡へ"),true);
 assert.equal(parseDurationMinutes("二時間待つ"),120);assert.equal(parseDurationMinutes("一時間半休む"),90);
 for(const q of ["持ち物を見る","check inventory","查看背包"])assert.match(q,INVENTORY_COMMAND,q);
});

test("engine sentences: item use, equipment, main quest goals, and no swallowed second sentence",()=>{
 assert.equal(translateEngineSentences("你使用了「Lantern」。","en"),'You use "Lantern".');
 assert.equal(translateEngineSentences("你卸下了「ショートソード」。","ja"),"「ショートソード」を外しました。");
 assert.equal(translateEngineSentences("尋找另一條獨立證據，確認目前理解是否能解釋已知現象。","en"),"Find another independent piece of evidence and check whether your current understanding explains what is known.");
 assert.equal(translateEngineSentences("你把「乾糧」送給了 Oren。Oren 收下了。","en"),'You give "乾糧" to Oren. Oren accepts it.');
 assert.equal(translateEngineSentences("你拿出「拓片」給 Martha 看。Martha 看了看，但認不出它的來歷。","en"),'You show "拓片" to Martha. Martha looks it over but cannot tell where it came from.');
 assert.equal(withLocale("ja",()=>translatedText(world(),"現在是第 1 天 11:07。","ja")),"現在は1日目の11:07です。");
});

test("ruin results with the relic and the side quest translate fully",()=>{
 const s=world("dungeon");
 // The relic is in the bag by the time this line is shown.
 s.inventory.push({id:"relic-test",name:"與「迴響遺跡封印」相關的殘留證據",quantity:1});
 const line="你來到「核心遺構」。你在遺構中找到一件持久存在的遺物：與「迴響遺跡封印」相關的殘留證據。委託「遺跡的回音」有了進展。";
 for(const locale of ["en","ja"])assert.equal(hasLocaleLeak(translatedText(s,line,locale),locale),false,locale);
});

test("typed English and Japanese combat lines pick the right move and read in the player's language",async()=>{
 const {combatAction}=await import("../src/combat-engine.js");
 const cases={en:[["attack the goblin","ATTACK"],["cast Spark at the Goblin Shaman","CAST"],["defend","DEFEND"],["drink a healing potion","USE_ITEM"],["surrender now","SOCIAL"]],
  ja:[["ゴブリンを攻撃する","ATTACK"],["ゴブリンシャーマンに火花の術を使う","CAST"],["防御する","DEFEND"],["回復薬を飲む","USE_ITEM"],["降伏しろ","SOCIAL"],["撤退する","RETREAT"]]};
 for(const [locale,rows] of Object.entries(cases))for(const [typed,kind] of rows)withLocale(locale,()=>{
  const s=world("combat"),r=combatAction(s,typed);
  assert.equal(r.intent?.combatAction,kind,`${locale} "${typed}"`);
  const shown=translatedText(s,String(r.summary||""),locale);
  assert.equal(hasLocaleLeak(shown,locale),false,`${locale} "${typed}" leaked: ${shown}`);
 });
});

test("combat result sentences translate, including position changes",()=>{
 assert.equal(translateEngineSentences("你成功改變站位：近距離 → 近身。","en"),"You change position: near → close quarters.");
 assert.equal(translateEngineSentences("ゴブリン 發動攻擊。","ja"),"ゴブリンが攻撃してきました。");
});

test("exploring deeper into an open ruin needs no AI",()=>{
 for(const [locale,typed] of [["zh-Hant","往遺跡深處探索"],["en","explore deeper into the ruins"],["ja","遺跡の奥へ進む"]])withLocale(locale,()=>{
  const s=world("dungeon"),as=fastLocalActionAssessment(s,typed);
  assert.equal(as?.kind,"RISKY",`${locale} "${typed}"`);
 });
 withLocale("en",()=>assert.equal(fastLocalActionAssessment(world("dungeon"),"leave the ruins"),null));
});

test("journal and world event lines translate, with world names in the player's language",()=>{
 const s=world("town");
 const rows=[
  ["本回合已確實成立的後果：疲勞 +3、耗時 10 分鐘、周遭警戒升高、開場異常持續逼近（2/4）",/Fatigue \+3, Time spent 10 min, Local alert rose/,/疲労 \+3、経過時間 10分/],
  ["拉斯 因「推進目標：「替商會拉攏外地人」」移動到 潮銀港。",/moves to Tidesilver Harbor/,/潮銀港へ移動しました/],
  ["拉斯 因「離開危險區域並確保基本安全」移動到 試煉鎮廣場。",/to get away from danger/,/危険な場所を離れて/],
  ["瑪爾塔 在 試煉鎮廣場 繼續自己的「雜貨商人」生活。",/carries on with life as "General goods merchant" in Trial Town Square/,/暮らしを続けています/],
  ["潮銀商會 維持現有勢力範圍，等待更合適的時機。",/^Tidesilver Guild holds its current ground/,/^潮銀商会は/],
  ["鎮上的人開始談論「哥布林劫掠商隊」的徵兆。",/Goblins raid the caravans/,/ゴブリンの隊商襲撃/],
  ["完成支線任務：初次跑腿，獲得 8 潮銀",/Side quest complete: First errand\. You receive 8 Tidesilver/,/サブクエスト達成：はじめてのお使い/],
  ["摸清「試煉鎮廣場」的生存規則：確認道路、生活方式與至少一項能被親自驗證的當地規則。",/: /,/：/],
  ["追查「入門法術書」背後的矛盾",/Beginner's spellbook/,/入門魔法書/],
  ["十步外的樹影已經看不清。",/ten paces away/,/十歩先/],
  ["這件物品目前沒有可以直接使用的效果。",/no effect you can use/,/直接使用できる効果/]
 ];
 for(const [line,en,ja] of rows)for(const [locale,re] of [["en",en],["ja",ja]]){
  const shown=withLocale(locale,()=>translatedText(s,line,locale));
  assert.match(shown,re,`${locale}: ${line} → ${shown}`);
  assert.equal(hasLocaleLeak(shown,locale),false,`${locale} leaked: ${shown}`);
 }
});
