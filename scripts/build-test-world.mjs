// Builds hand-authored .elyndra test worlds that load through the in-game importer without any AI call.
// Usage: node scripts/build-test-world.mjs            -> writes test/fixtures/test-worlds/*.elyndra
//        import {buildTestWorld} from "./build-test-world.mjs" in tests to get a fresh state in memory.
import {writeFileSync,mkdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {newGame,applyWorldCandidate} from "../src/world-engine.js";
import {createWorldCreationDraft,compileWorldCreation,applyWorldCreationState,validateWorldCreationCandidate,buildWorldContract} from "../src/world-creation.js";
import {localSeedCompliance} from "../src/seed-contract.js";
import {createTimelinePacing} from "../src/world-timeline.js";
import {canonizeGeneration,repairPlayerLocation,ensureWorldRegistry} from "../src/world-registry.js";
import {applyOriginRuntime,originOpeningContract} from "../src/origin-runtime.js";
import {ensureWorldLocale,applyTranslationBundle,missingVisibleTranslations} from "../src/locale-runtime.js";
import {TEST_WORLD_TRANSLATIONS,TEST_WORLD_LOCALES,OPENING_NARRATIVE} from "./test-world-translations.mjs";
import {migrateSave} from "../src/storage.js";
import {assertSaveState} from "../src/state-validator.js";
import {discover} from "../src/world-engine.js";
import {startEncounter} from "../src/combat-engine.js";
import {ensureEncounterFrame} from "../src/encounter-engine.js";
import {ensureDungeonSites} from "../src/dungeon-engine.js";
import {ensureLocalMarket} from "../src/economy-engine.js";
import {ensureMagicRuntime,learnSpell} from "../src/magic-engine.js";
import {addInventoryItem} from "../src/item-engine.js";
import {ensureTravelNetwork} from "../src/travel-engine.js";
import {ensureFactionRuntime} from "../src/faction-engine.js";
import {ensureSurvival} from "../src/survival-engine.js";
import {progressSideQuest} from "../src/quest-engine.js";
import {ensureNpcQuestLifecycle,offerNpcSideQuest} from "../src/npc-quest-interaction.js";
import {ensureStateSyncRuntime} from "../src/state-sync.js";
import {ensureClock} from "../src/world-clock.js";
import {ensureWorldSimulation} from "../src/world-simulation.js";
import {reconcileLazyGenerationLifecycle} from "../src/lazy-generation.js";
import {ensureNpcRuntime} from "../src/npc-engine.js";
import {bootstrapKnowledgeGraph} from "../src/knowledge-graph.js";
import {ensureCharacter} from "../src/combat-engine.js";
import {ensureTalents} from "../src/talent-engine.js";
import {ensureQuestProgress,ensureMainQuest} from "../src/quest-engine.js";
import {ensureCrisis} from "../src/crisis-engine.js";
import {ensureWorldImpact} from "../src/world-impact.js";
import {ensureRecognition} from "../src/recognition-engine.js";
import {ensureCheckProfile} from "../src/check-engine.js";
import {ensurePlayerOrigin} from "../src/player-origin.js";
import {ensureHistoryDepth} from "../src/history-depth.js";
import {ensureWorldEnrichment} from "../src/world-enrichment.js";
import {ensureItemRuntime} from "../src/item-engine.js";
import {ensureNotes} from "../src/notes-engine.js";
import {repairRuntimeState} from "../src/runtime-self-repair.js";
import {initializeWeather} from "../src/weather-engine.js";
import {ensurePlayerExperience} from "../src/player-experience.js";
import {deriveSceneTitle} from "../src/runtime-guard.js";

export const TEST_WORLD_NAME="試煉之境";
export const TEST_WORLD_FORMAT_VERSION=12;
export const TIDE_SILVER="CUR-TIDE-SILVER";
export const SALT_SCRIP="CUR-SALT-SCRIP";
const SEED_RAW={masterSeed:"elyndra-feature-test-world-v1",worldStyle:"王道奇幻",worldScale:"中型",targetPlayHours:15,playerName:"測試者"};

function weatherSystem(){return {identity:"試煉之境的天氣由海風與魔力潮共同推動",source:"海風與魔力潮",cycle:"晴、霧、雷雨在數個時段間輪替",forecastability:"MEDIUM",phenomena:[
 {id:"WTH-CLEAR",name:"晴空",observableName:"天空晴朗",description:"海風平穩",sensoryCue:"陽光照在石板路上。",rarity:"COMMON",weight:45,durationMin:120,durationMax:300,danger:0,actionModifiers:{}},
 {id:"WTH-FOG",name:"濃霧",observableName:"白霧吞沒遠處",description:"海霧倒灌進林道",sensoryCue:"十步外的樹影已經看不清。",rarity:"UNCOMMON",weight:25,durationMin:60,durationMax:180,danger:1,actionModifiers:{OBSERVE:-2,TRAVEL:-1}},
 {id:"WTH-STORM",name:"雷雨",observableName:"雷聲與暴雨",description:"魔力潮引來帶電的暴雨",sensoryCue:"雨點砸在屋簷上，遠方雷光一閃。",rarity:"UNCOMMON",weight:20,durationMin:60,durationMax:150,danger:2,actionModifiers:{TRAVEL:-2,RISKY:-1}},
 {id:"WTH-MANA",name:"魔力潮",observableName:"空氣裡浮著藍色光點",description:"魔力潮湧上地表",sensoryCue:"指尖碰到的光點帶著微微刺痛。",rarity:"RARE",weight:10,durationMin:45,durationMax:120,danger:1,actionModifiers:{OBSERVE:1}}]}}

const HISTORY=[
 ["古王國統一","王國以魔力燈塔統一沿海諸城","燈塔網路仍是現在道路與市集的骨架"],
 ["燈塔熄滅之夜","一夜之間七座燈塔同時熄滅","沿海城邦失去聯繫，各自武裝"],
 ["迴響遺跡封印","法師團把失控的迴響封進地下神殿","遺跡至今禁止平民進入"],
 ["灰燼守望成立","倖存的衛兵組成灰燼守望維持治安","守望成為試煉鎮實際的管理者"],
 ["鹽路復通","商隊重新打通沿海鹽路","鹽與魔晶成為最主要的交易品"]
].map(([title,summary,legacy],i)=>({id:`HIST-${i+1}`,order:i+1,era:`燈塔紀${i+1}`,title,category:"歷史",summary,causes:["燈塔網路的興衰"],legacies:[legacy],regions:["潮聲海岸"],factions:i>=3?["灰燼守望"]:[],discoverKeywords:[title.slice(0,4)]}));

function timeline(playHours){
 const p=createTimelinePacing(playHours),out=[];
 const titles=["哥布林劫掠商隊","遺跡封印鬆動","鹽價暴漲","守望內部分裂","魔力潮大爆發","燈塔重新點亮"];
 for(let i=0;i<p.majorEventCount;i++){const t=p.majorEventCount===1?0:i/(p.majorEventCount-1),earliest=Math.max(2,Math.round(2+t*(p.horizonDays-2))),latest=Math.min(p.horizonDays,earliest+2);out.push({title:titles[i]||`世界事件${i+1}`,category:"WORLD_EVENT",earliestDay:earliest,latestDay:latest,directorTruth:`「${titles[i]||"事件"}」背後由遺跡迴響的擴散推動。`,observableEffect:`鎮上的人開始談論「${titles[i]||"異變"}」的徵兆。`,pressure:Math.min(15,2+i)})}
 return out
}

function bible(blueprintProfile){return {
 era:"燈塔紀",centralConflict:"燈塔熄滅後，灰燼守望與商會爭奪沿海秩序",magicCost:"施法會消耗體內魔力，強力法術需要魔晶粉或月光草等施法材料",
 startingRegion:"潮聲海岸",startingSettlement:"試煉鎮",startingLocation:"試煉鎮廣場",ancientTruth:"燈塔其實是封住迴響的封印網",currentCrisis:"迴響遺跡的封印正在鬆動，哥布林被迴響驅趕到地表",tone:"冒險而明亮，但危險真實存在",
 civilization:{level:5,stage:"城邦文明",infrastructure:"石板道路、燈塔殘骸與港口",literacy:"商人與書記識字",mobility:"商隊沿鹽路往來"},
 communication:{name:"潮聲貝",medium:"成對的海螺貝",description:"對著潮聲貝說話，配對的另一枚會傳出聲音",latency:"NEAR_INSTANT",range:"REGIONAL",accessRule:"ENCOUNTERED",constraints:"需先與對方交換潮聲貝"},
 weatherSystem:weatherSystem(),blueprintProfile:structuredClone(blueprintProfile)
}}

function generation(){return {
 locations:[
  {name:"試煉鎮廣場",type:"城鎮",region:"潮聲海岸",description:"石板廣場四周有商店、酒館與灰燼守望的哨站，是測試交易、交涉與任務的起點。",known:true,trade:{mode:"mixed",currencies:[{id:TIDE_SILVER,name:"潮銀",symbol:"銀",issuer:"灰燼守望",description:"刻著燈塔紋的銀幣"}],commonBarter:["鹽","魔晶粉","月光草","治療藥水","短劍","乾糧"],priceCulture:"明碼標價，熟客可以殺價",questReward:8,combatReward:4},culture:{customs:["見面時輕觸胸口致意"],taboos:["在廣場拔劍"],food:["烤魚","海藻湯"]}},
  {name:"迴響遺跡",type:"遺跡",region:"潮聲海岸",description:"崩塌的地下神殿，牆上刻著燈塔符文，深處傳出奇異回音。用來測試地城探索。",known:true}
 ],
 factions:[{name:"灰燼守望",goal:"維持試煉鎮秩序並重新封印迴響遺跡",description:"由倖存衛兵組成的自治武裝，掌管鎮上治安。",known:true}],
 npcs:[
  {name:"瑪爾塔",role:"雜貨商人",description:"精明的雜貨店老闆，什麼都賣，也什麼都想買。",personality:"精打細算但守信",goal:"在鹽價暴漲前囤貨",locationName:"試煉鎮廣場",known:true},
  {name:"歐倫",role:"灰燼守望隊長",description:"臉上有燒傷疤痕的隊長，正為遺跡的異狀煩惱。",personality:"嚴肅、重承諾",goal:"查清遺跡封印鬆動的原因",locationName:"試煉鎮廣場",factionName:"灰燼守望",known:true}
 ],
 sideQuests:[{title:"遺跡的回音",objective:"替歐倫隊長調查迴響遺跡，找到封印鬆動的證據並回報",npcName:"歐倫",locationName:"迴響遺跡",factionName:"灰燼守望",evidenceKeywords:["符文","回音","封印"],known:true,target:3}]
}}

function candidate(seed){
 const compliance=localSeedCompliance(seed),theme="燈塔熄滅後的沿海冒險";compliance.theme={value:theme,evidence:"世界核心主題由測試資料固定為「燈塔熄滅後的沿海冒險」。"};
 return {
  seedCompliance:compliance,worldName:TEST_WORLD_NAME,worldTheme:theme,playerName:"測試者",
  summary:"手工建立的功能測試世界：沿海小鎮、遺跡地城、哥布林威脅、商店、魔法與勢力都已就緒，不需要 AI 生成。",
  publicFacts:["試煉鎮由灰燼守望管理","迴響遺跡禁止平民進入","潮銀是沿海通用貨幣"],hiddenFacts:["燈塔其實是封住迴響的封印網"],
  openingHook:OPENING_NARRATIVE,
  suggestions:["觀察廣場四周","詢問路人這是哪裡","查看自己的身上"],
  worldBible:bible(seed.creationV2?.blueprintProfile),worldHistory:HISTORY,worldTimeline:timeline(seed.playHours),
  worldCalendar:{name:"潮汐曆",epochName:"燈塔紀",dayTerm:"日",cycleTerm:"潮",longCycleTerm:"紀",daysPerCycle:10,cyclesPerLongCycle:12,cycles:["初潮","滿潮","退潮"],periods:[{name:"夜潮",fromMinute:0,toMinute:359},{name:"晨潮",fromMinute:360,toMinute:719},{name:"午潮",fromMinute:720,toMinute:1079},{name:"暮潮",fromMinute:1080,toMinute:1439}]},
  originOpeningCompliance:{coreTension:{type:"DISPLACEMENT",status:"PASS",evidence:"開場由現代街頭斷裂到陌生石板廣場。"},requiredSignals:[{signal:"OUTSIDER_COGNITIVE_DISCONTINUITY",status:"PASS",evidence:"摸向手機卻只摸到粗布、聽不懂叫賣聲。"}],forbiddenSignals:[{signal:"UNEARNED_LOCAL_KNOWLEDGE",status:"ABSENT",evidence:""},{signal:"INSTANT_BELONGING",status:"ABSENT",evidence:""}],semanticSource:"TEST_FIXTURE"},
  generationDiagnostics:{summary:{stageCount:0,aiSucceeded:0,fallbackCount:0,failedCount:0},quality:"TEST_FIXTURE"},
  generation:generation()
 }
}

export function buildBaseWorld(){
 const seed=compileWorldCreation(createWorldCreationDraft(SEED_RAW)),c=candidate(seed);
 const s=newGame(seed);applyWorldCreationState(s,seed);ensureWorldLocale(s,"zh-Hant");s.localization.sourceLocale="zh-Hant";s.localization.displayLocale="zh-Hant";s.world.language="zh-Hant";
 const v=validateWorldCreationCandidate(seed,c);if(!v.valid)throw new Error("WORLD_CREATION_CONSTITUTION_FAILED:"+v.errors.join(","));
 applyWorldCandidate(s,c);
 if(s.world.originOpeningCompliance?.status!=="PASS")throw new Error("ORIGIN_OPENING_NOT_VERIFIED:"+s.world.originOpeningCompliance?.status+" "+JSON.stringify(s.world.originOpeningCompliance?.errors));
 canonizeGeneration(s,c.generation);repairPlayerLocation(s);applyOriginRuntime(s,{phase:"POST_CANON"});
 s.world.creation.contract=structuredClone(buildWorldContract(s));
 return s
}

const byName=(rows,name)=>(rows||[]).find(x=>x.name===name||x.title===name);
const SPELL_FACT_ID="F-TEST-SPELLBOOK";

// Each canonizeGeneration call only accepts 2 locations / 2 NPCs / 1 faction / 1 side quest, so later content arrives in batches like lazy generation does.
function addSecondRegion(s){
 canonizeGeneration(s,{
  locations:[
   {name:"霧林道",type:"森林",region:"潮聲海岸",description:"連接試煉鎮與港口的林間小路，常有哥布林出沒。用來測試旅行、天氣與遭遇戰。",known:true},
   {name:"潮銀港",type:"港口",region:"潮聲海岸",description:"潮銀商會控制的港口，只收鹽券，也能用潮銀兌換。用來測試換匯與第二個市場。",known:true,trade:{mode:"mixed",currencies:[{id:SALT_SCRIP,name:"鹽券",symbol:"券",issuer:"潮銀商會",description:"蓋著商會印的紙券"}],commonBarter:["魚乾","繩索","提燈"],foreignAcceptance:["潮銀"],priceCulture:"一切照商會牌價"}}
  ],
  factions:[{name:"潮銀商會",goal:"壟斷鹽路貿易",description:"掌控港口與鹽價的商人聯盟，和灰燼守望關係緊張。",known:true}],
  npcs:[
   {name:"莉瑟",role:"魔法學者",description:"研究燈塔符文的年輕學者，願意教外地人基礎法術。",personality:"好奇、話多",goal:"解讀迴響遺跡的符文",locationName:"試煉鎮廣場",known:true},
   {name:"拉斯",role:"商會掮客",description:"潮銀商會的掮客，笑容可掬但從不吃虧。",personality:"圓滑、愛討價還價",goal:"替商會拉攏外地人",locationName:"潮銀港",factionName:"潮銀商會",known:true}
  ],
  sideQuests:[{title:"初次跑腿",objective:"幫瑪爾塔把一袋鹽送到廣場哨站",npcName:"瑪爾塔",locationName:"試煉鎮廣場",evidenceKeywords:["鹽"],known:true,target:1}]
 });
 const errand=byName(s.world.registry.sideQuests,"初次跑腿");progressSideQuest(s,errand.id,"已把鹽送到哨站");
 canonizeGeneration(s,{sideQuests:[{title:"鹽路護衛",objective:"護送瑪爾塔的商隊穿過霧林道，擊退沿途的哥布林",npcName:"瑪爾塔",locationName:"霧林道",evidenceKeywords:["哥布林","商隊","霧林道"],target:3,known:false,continuityMode:"FOLLOW_UP",predecessorQuestIds:[errand.id],motivation:"上次跑腿讓瑪爾塔開始信任你"}]});
 const r=s.world.registry;byName(r.locations,"霧林道").worldState.safety=25;
 // The crossing origin hides place names until the player has evidence; this test world assumes the player already learned them.
 for(const l of r.locations)l.nameKnown=true;
 for(const x of [...r.locations,...r.npcs,...r.factions])x.encountered=x.encountered||r.npcs.includes(x)&&x.locationId===byName(r.locations,"試煉鎮廣場").id;
}

function addPlayerKit(s){
 const p=s.player;p.hp=p.maxHp=100;p.level=2;p.xp=40;p.wallet={[TIDE_SILVER]:150,[SALT_SCRIP]:5};p.knowledgeScore=Math.max(5,Number(p.knowledgeScore)||0);
 const items=[
  {name:"治療藥水",category:"CONSUMABLE",quantity:3,description:"紅色藥水，喝下可回復生命。",useEffects:[{type:"RESTORE_HP",amount:25}]},
  {name:"乾糧",category:"CONSUMABLE",quantity:4,description:"硬麵包與魚乾。",useEffects:[{type:"RESTORE_SATIETY",amount:30}]},
  {name:"提神草茶",category:"CONSUMABLE",quantity:2,description:"喝了能消除疲勞與魔力負擔。",useEffects:[{type:"REDUCE_FATIGUE",amount:20},{type:"REDUCE_MAGIC_STRAIN",amount:15}]},
  {name:"短劍",category:"EQUIPMENT",description:"守望配發的制式短劍。",checkBonuses:{RISKY:1},equipped:true},
  {name:"提燈",category:"TOOL",description:"在遺跡與濃霧中照明。",checkBonuses:{OBSERVE:1}},
  {name:"魔晶粉",category:"MATERIAL",quantity:5,description:"施展強力法術的施法材料。",craftingTags:["魔晶","施法材料"]},
  {name:"月光草",category:"MATERIAL",quantity:3,description:"夜裡會發光的藥草，可入藥也可施法。",craftingTags:["藥草","施法材料"]},
  {name:"燈塔符文拓片",category:"QUEST",description:"從遺跡入口拓下的符文，莉瑟會有興趣。"}
 ];
 for(const it of items)addInventoryItem(s,it,{source:"TEST_FIXTURE"});
}

function addMagic(s){
 s.world.canon.facts.push({id:SPELL_FACT_ID,type:"magic",visibility:"public",text:"莉瑟的入門法術書記載了「火花術」「治癒微光」與「燈塔結界」；燈塔結界需要消耗魔晶粉。",canonical:true});
 discover(s,{id:"K-TEST-SPELLBOOK",title:"入門法術書",text:"莉瑟教你的三種入門法術。",status:"VERIFIED",factId:SPELL_FACT_ID});
 ensureMagicRuntime(s);
 learnSpell(s,{id:"SPL-SPARK",name:"火花術",school:"燈塔術",cost:8,effect:"在指尖點燃火花，可以點火或驚嚇敵人。",sourceFactId:SPELL_FACT_ID});
 learnSpell(s,{id:"SPL-MEND",name:"治癒微光",school:"燈塔術",cost:12,effect:"以微光止血並回復少量生命。",sourceFactId:SPELL_FACT_ID});
 learnSpell(s,{id:"SPL-WARD",name:"燈塔結界",school:"燈塔術",cost:25,effect:"消耗魔晶粉展開短暫的防護結界。",sourceFactId:SPELL_FACT_ID});
}

function finishRuntime(s){
 ensureTravelNetwork(s);ensureDungeonSites(s);ensureFactionRuntime(s);ensureSurvival(s);
 const [watch,guild]=["灰燼守望","潮銀商會"].map(n=>byName(s.world.registry.factions,n));watch.relations[guild.id]=-30;guild.relations[watch.id]=-30;watch.playerReputation=10;
 const marta=byName(s.world.registry.npcs,"瑪爾塔"),escort=byName(s.world.registry.sideQuests,"鹽路護衛");marta.trust=20;
 ensureNpcQuestLifecycle(s);offerNpcSideQuest(s,escort.id,marta.id,{reason:"測試世界預設：瑪爾塔已提出護衛委託",trigger:"TEST_FIXTURE"});
 s.suggestions=["和瑪爾塔交易","向莉瑟請教法術","前往迴響遺跡","前往霧林道"];
}

function moveTo(s,name){const l=byName(s.world.registry.locations,name);s.player.location=name;s.player.locationId=l.id;s.world.state.location=name;s.world.state.locationId=l.id;repairPlayerLocation(s);ensureLocalMarket(s)}

export function buildTestWorld(scenario="town"){
 const s=buildBaseWorld();addSecondRegion(s);addPlayerKit(s);addMagic(s);finishRuntime(s);
 moveTo(s,"試煉鎮廣場");s.narrative=OPENING_NARRATIVE;
 if(scenario==="dungeon"){moveTo(s,"迴響遺跡");s.narrative="你推開遺跡入口的石門，冷風夾著回音撲面而來。提燈的光只照得到前方幾步。";s.suggestions=["往遺跡深處探索","檢查牆上的符文","點亮提燈"]}
 if(scenario==="combat"){
  moveTo(s,"霧林道");
  const foes=[
   {id:"FOE-GOBLIN-1",name:"哥布林",hp:14,damage:5,defense:10,zone:"NEAR",morale:80,loot:"生鏽小刀",description:"拿著生鏽小刀的哥布林。"},
   {id:"FOE-GOBLIN-2",name:"哥布林",hp:14,damage:5,defense:10,zone:"ENGAGED",morale:70,loot:"生鏽小刀",description:"已經貼到你身邊的哥布林。"},
   {id:"FOE-GOBLIN-3",name:"哥布林",hp:12,damage:4,defense:9,zone:"FAR",morale:60,description:"躲在遠處丟石頭的哥布林。"},
   {id:"FOE-SHAMAN",name:"哥布林薩滿",hp:18,damage:7,defense:11,element:"FIRE",weaknesses:["WATER"],zone:"FAR",morale:90,loot:"骨製法杖",description:"揮舞骨杖、口中唸著咒語的薩滿。"}
  ];
  startEncounter(s,foes,{force:true,environment:[
   {id:"ENV-LOG",name:"倒下的樹幹",tags:["COVER"],cover:2},
   {id:"ENV-OIL",name:"商隊的油桶",tags:["FLAMMABLE"],hazardPower:8},
   {id:"ENV-ROCK",name:"鬆動的落石",tags:["HAZARD"],hazardPower:6},
   {id:"ENV-CART",name:"翻倒的貨車",tags:["COVER"],cover:3}
  ],objectives:[{type:"DEFEAT_OR_ESCAPE",description:"擊退哥布林或帶著貨物脫離"},{type:"PROTECT",description:"保護商隊的貨車不被搶走"}]});
  // normalizeEnemy drops zone and morale, so place each foe in the encounter frame directly.
  const frame=s.combat.encounter;for(const f of foes){frame.positions[f.id]=f.zone;frame.morale.byCombatant[f.id]=f.morale}ensureEncounterFrame(s.combat);
  s.narrative="霧中傳來尖笑聲，四隻哥布林從樹後竄出，把翻倒的貨車團團圍住。";
 }
 withLocale("zh-Hant",()=>appMigrate(s,"zh-Hant"));
 localizeTestWorld(s);
 const clean=migrateSave(s);assertSaveState(clean);return clean
}

// Mirrors migrate() in app.js, which runs on every import/refresh, so the stored file already matches what the game will show.
export function appMigrate(s,locale="zh-Hant"){
 ensureWorldLocale(s,locale);ensureStateSyncRuntime(s);ensureClock(s);ensureWorldSimulation(s);ensureWorldRegistry(s);reconcileLazyGenerationLifecycle(s);ensureNpcRuntime(s);ensureFactionRuntime(s);bootstrapKnowledgeGraph(s);ensureCharacter(s);ensureTalents(s);ensureQuestProgress(s);ensureMainQuest(s);ensureCrisis(s);ensureWorldImpact(s);ensureRecognition(s);ensureCheckProfile(s);ensurePlayerOrigin(s.player);ensureHistoryDepth(s);ensureWorldEnrichment(s);ensureItemRuntime(s);ensureNotes(s);repairPlayerLocation(s);repairRuntimeState(s,{phase:"MIGRATE"});initializeWeather(s);ensureSurvival(s);ensureMagicRuntime(s);ensureTravelNetwork(s);ensureDungeonSites(s);ensurePlayerExperience(s);
 s.player.wallet??={};s.world.deferredTurns??=[];if(!s.sceneTitle||s.sceneTitle==="陌生世界的第一天")s.sceneTitle=deriveSceneTitle(s);return s
}
export function withLocale(locale,fn){const prev=globalThis.ELYNDRA_LOCALE;globalThis.ELYNDRA_LOCALE=locale;try{return fn()}finally{if(prev===undefined)delete globalThis.ELYNDRA_LOCALE;else globalThis.ELYNDRA_LOCALE=prev}}
// What the game would still need an AI to translate after importing this state while the UI is in `locale`.
export function untranslatedAfterImport(state,locale){return withLocale(locale,()=>{const copy=appMigrate(migrateSave(state),locale);return missingVisibleTranslations(copy,locale).strings})}

function localizeTestWorld(s){
 TEST_WORLD_LOCALES.forEach((locale,i)=>applyTranslationBundle(s,locale,{translations:TEST_WORLD_TRANSLATIONS.map(row=>({source:row[0],translated:row[i+1]}))}));
 s.localization.displayLocale="zh-Hant";
 const missing=TEST_WORLD_LOCALES.map(locale=>[locale,untranslatedAfterImport(s,locale)]).filter(([,left])=>left.length);
 if(missing.length)throw new Error("TEST_WORLD_TRANSLATION_MISSING "+JSON.stringify(Object.fromEntries(missing),null,1))
}

export const TEST_WORLD_SCENARIOS={town:"feature-test-town.elyndra",combat:"feature-test-combat.elyndra",dungeon:"feature-test-dungeon.elyndra"};
export function testWorldPayload(scenario="town"){return {format:"elyndra-save",formatVersion:TEST_WORLD_FORMAT_VERSION,exportedAt:"2026-10-16T00:00:00.000Z",state:buildTestWorld(scenario)}}

const isMain=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain){
 const outDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../test/fixtures/test-worlds");mkdirSync(outDir,{recursive:true});
 for(const [scenario,file] of Object.entries(TEST_WORLD_SCENARIOS)){const payload=testWorldPayload(scenario),body=JSON.stringify(payload,null,1);if(/sk-[A-Za-z0-9]{8,}|apiKey"\s*:\s*"[^"]+/.test(body))throw new Error("API key leaked into "+file);writeFileSync(path.join(outDir,file),body);const st=payload.state;console.log(`${file}: ${st.world.name} @ ${st.player.location} · ${(body.length/1024).toFixed(0)} KB · combat=${Boolean(st.combat?.active)}`)}
}
