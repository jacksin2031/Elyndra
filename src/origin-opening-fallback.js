// Safe fallback opening text for when the Geography AI stage fails.
// The zh-Hant wording is the original v0.61 template; the other languages say the same thing,
// so an English or Japanese world never opens on a Chinese paragraph.
import {toSimplifiedChinese} from "./v0594-static-i18n.js?v=61023";

const DEFAULT_CUE={
 "zh-Hant":"空氣中的流動方向忽然變得不自然",
 en:"air drifting in a direction it should not",
 ja:"空気の流れが急に不自然な向きへ変わる"
};

const OPENINGS={
 "zh-Hant":{
  DEPENDENCY_AND_AGENDA:c=>`你腳邊殘留著尚未冷卻的環形刻痕，幾處材料像剛被抽走力量般焦黑；${c}。刻痕外側有一道半掩的出口，但附近還留著急促移動過的痕跡，顯示召喚並非無人負責。`,
  IDENTITY_ASYMMETRY:c=>`你醒來時先注意到身上的衣物、手上的舊繭與一枚隨身小物都帶著明顯使用痕跡，卻沒有任何熟悉感；遠處${c}，一道可離開此處的出口半開著。`,
  NORMALCY_DISRUPTED:c=>`原本應該平常通行的路線被臨時封住，熟悉的設施停在不正常的位置；${c}。附近的人流與聲音都朝同一個異常方向集中，顯示日常秩序剛被打斷。`,
  SELF_UNCERTAINTY:c=>`你身旁有一件明顯屬於自己的舊物，上面留下使用多年的磨痕，但你想不起它的來歷；${c}。附近出口與地面痕跡都能檢查，卻沒有任何線索能立即解答你是誰。`,
  CONTINUITY_WITH_LIMITS:c=>`你對周圍一些生活痕跡有模糊熟悉感，知道哪些地方像是日常會經過的區域，卻無法把所有細節連成完整記憶；${c}，一處平常用途明確的設施此刻停止運作。`,
  DISPLACEMENT:c=>`冰冷地面貼著背脊，周圍沒有任何能證明你屬於這裡的物件；${c}。一段老舊管路忽然震動，附近照明隨即熄滅，而你只能先從眼前出口、聲音與痕跡判斷發生了甚麼。`,
  DEFAULT:c=>`你一醒來便發現起源留下的具體痕跡與眼前環境不完全吻合；${c}。附近有可以立即檢查的出口、物件與新痕跡，但沒有任何事物直接替你解答世界真相。`
 },
 en:{
  DEPENDENCY_AND_AGENDA:c=>`A ring of still-warm carved grooves surrounds your feet, and parts of it are scorched as if their power was just drained. Something in the air is wrong: ${c}. A half-open exit lies beyond the ring, and fresh hurried footprints show that someone was responsible for the summoning.`,
  IDENTITY_ASYMMETRY:c=>`When you wake, you notice that your clothes, the old calluses on your hands, and a small keepsake all show long use, yet none of them feel familiar. Something in the air is wrong: ${c}. An exit out of this place stands half open.`,
  NORMALCY_DISRUPTED:c=>`A route that should be open for everyday travel has been sealed off, and familiar equipment has stopped in the wrong places. Something in the air is wrong: ${c}. People and noises nearby all drift toward the same strange spot, as if ordinary life was just interrupted.`,
  SELF_UNCERTAINTY:c=>`Beside you lies an old object that clearly belongs to you, worn smooth by years of use, but you cannot remember where it came from. Something in the air is wrong: ${c}. You can examine the exit and the marks on the ground, but nothing tells you right away who you are.`,
  CONTINUITY_WITH_LIMITS:c=>`Some signs of daily life around you feel vaguely familiar, and you can tell which areas you would normally pass through, but the details will not join into a full memory. Something in the air is wrong: ${c}. A facility with an obvious everyday purpose has stopped working.`,
  DISPLACEMENT:c=>`Cold ground presses against your back, and nothing around you proves that you belong here. Something in the air is wrong: ${c}. An old run of pipes suddenly shakes, the nearby lights go out, and all you can do is judge what happened from the exit, the sounds, and the marks in front of you.`,
  DEFAULT:c=>`The moment you wake, you find that the traces of your origin do not quite match the place around you. Something in the air is wrong: ${c}. There are exits, objects, and fresh marks you can examine right away, but nothing simply explains the truth of this world to you.`
 },
 ja:{
  DEPENDENCY_AND_AGENDA:c=>`足元にはまだ熱の残る円形の刻み跡があり、ところどころ力を抜き取られたように黒く焦げている。${c}。刻み跡の外には半分開いた出口があり、近くには慌ただしく動いた跡が残っていて、召喚が誰かの手によるものだと分かる。`,
  IDENTITY_ASYMMETRY:c=>`目を覚ますと、身に着けた服も、手の古いたこも、小さな持ち物も使い込まれた跡があるのに、どれにも見覚えがない。遠くでは${c}。ここから出られる出口が半分開いている。`,
  NORMALCY_DISRUPTED:c=>`普段なら通れるはずの道が急に封鎖され、見慣れた設備がおかしな位置で止まっている。${c}。周りの人の流れも物音も同じ異常な方向へ集まっていて、日常がたった今途切れたのだと分かる。`,
  SELF_UNCERTAINTY:c=>`すぐそばに明らかに自分の物らしい古い品があり、長年使った擦り跡が残っているのに、その由来を思い出せない。${c}。近くの出口や地面の跡は調べられるが、自分が誰なのかをすぐに教えてくれる手がかりはない。`,
  CONTINUITY_WITH_LIMITS:c=>`周りの生活の跡にはぼんやりと見覚えがあり、普段通りそうな場所の見当はつくが、細かな記憶をひとつにつなげられない。${c}。いつもは用途のはっきりした設備が、今は動きを止めている。`,
  DISPLACEMENT:c=>`冷たい地面が背中に触れ、自分がここに属すると示す物は何ひとつない。${c}。古い配管が急に震え、近くの明かりが消える。今は目の前の出口と音と痕跡から、何が起きたのかを判断するしかない。`,
  DEFAULT:c=>`目を覚ますとすぐ、自分の起源が残した痕跡と目の前の環境が食い違っていることに気づく。${c}。近くにはすぐに調べられる出口や物や新しい痕跡があるが、この世界の真相を直接教えてくれるものはない。`
 }
};

const LOCATION_TEXT={
 "zh-Hant":{type:"開局地點",description:(region,theme)=>`位於${region}的開局地點，其地貌與${theme}直接相關。`,story:conflict=>`這個地方留下了與${conflict}有關的痕跡。`,keyword:"舊痕跡"},
 en:{type:"Starting point",description:(region,theme)=>`A starting point in ${region}, whose landscape is shaped directly by ${theme}.`,story:conflict=>`This place still bears marks connected to ${conflict}.`,keyword:"old marks"},
 ja:{type:"始まりの地",description:(region,theme)=>`${region}にある始まりの地で、その地形は${theme}と直接結びついている。`,story:conflict=>`この場所には${conflict}に関わる痕跡が残っている。`,keyword:"古い痕跡"}
};

function fallbackLocale(locale){
 const id=String(locale||"").trim();
 if(/^zh[-_](?:hans|cn|sg)/i.test(id))return "zh-Hans";
 if(/^zh/i.test(id))return "zh-Hant";
 if(/^ja/i.test(id))return "ja";
 if(/^en/i.test(id))return "en";
 return "zh-Hant";
}
function convert(locale,text){return locale==="zh-Hans"?toSimplifiedChinese(text).replaceAll("著","着"):text}
function table(locale){return locale==="zh-Hans"?"zh-Hant":locale}
function cleanCue(value,locale){const cue=String(value||"").trim().replace(/[。．.!！]+$/u,"");return locale==="en"&&/^[A-Z][a-z]/.test(cue)?cue[0].toLowerCase()+cue.slice(1):cue}

export function originFallbackOpeningText(anchor={},originOpening={},locale="zh-Hant"){
 const id=fallbackLocale(locale),key=table(id),cue=cleanCue(anchor?.weatherPhenomena?.[0]?.observableName,key)||DEFAULT_CUE[key],tension=String(originOpening?.narrativeIdentity?.coreTension||"");
 const templates=OPENINGS[key],make=templates[tension]||templates.DEFAULT;
 return convert(id,make(cue));
}

export function originFallbackLocationText(anchor={},locale="zh-Hant"){
 const id=fallbackLocale(locale),text=LOCATION_TEXT[table(id)];
 return {
  type:convert(id,text.type),
  description:convert(id,text.description(anchor?.startingRegion||"",anchor?.worldTheme||"")),
  story:convert(id,text.story(anchor?.centralConflict||"")),
  keyword:convert(id,text.keyword)
 };
}
