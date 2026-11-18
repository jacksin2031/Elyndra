// Fixed sentences the Engine writes in Traditional Chinese (with names and numbers spliced in).
// Each rule maps one whole sentence to English and Japanese; captured parts pass through unchanged.
// Text is first tried as a whole line, then sentence by sentence (split after "。"), so several
// sentences joined together, or lines joined with "\n", still translate.
const R=(re,en,ja)=>({re,en,ja});
const RULES=[
 R(/^你還沒解決的開場異常明顯惡化了，局勢不再給你慢慢觀察的餘地。$/u,"The opening anomaly you left unresolved has clearly worsened; the situation no longer gives you time to just watch.","放置していた冒頭の異変がはっきりと悪化し、もう様子見を続ける余裕はありません。"),
 R(/^你在(.+?)完成了「(.+?)」，結果比預期更順利。$/u,'You completed "$2" at $1, and it went better than expected.',"$1で「$2」を達成し、予想以上に順調な結果になりました。"),
 R(/^你在(.+?)完成了「(.+?)」。眼前是否真的出現新線索，還要看你實際觀察到(?:甚麼|什麼)。$/u,'You completed "$2" at $1. Whether a new clue has really appeared depends on what you actually notice.',"$1で「$2」を達成しました。目の前に本当に新しい手掛かりが現れたかは、実際に何を観察できたかで決まります。"),
 R(/^你在(.+?)完成了「(.+?)」。$/u,'You completed "$2" at $1.',"$1で「$2」を達成しました。"),
 R(/^你在(.+?)嘗試「(.+?)」時出了明顯差錯，現場局勢變得更不利。$/u,'Your attempt at "$2" in $1 went clearly wrong, and the situation got worse.',"$1で「$2」を試みましたが、明確な失敗が起き、状況はさらに不利になりました。"),
 R(/^你在(.+?)嘗試「(.+?)」，但沒有達到原本的目的；局勢仍在變化，你可以換一種做法。$/u,'You tried "$2" at $1 but did not achieve what you intended; the situation is still shifting, so you can try another approach.',"$1で「$2」を試みましたが、目的は達成できませんでした。状況は動いているため、別の方法を試せます。"),
 R(/^目前狀態：HP ([^；]+)；飽食度 ([^；]+)；疲勞 ([^；]+)；傷勢 ([^。]+)。$/u,"Current condition: HP $1; satiety $2; fatigue $3; injury $4.","現在の状態：HP $1；満腹度 $2；疲労 $3；負傷 $4。"),
 R(/^你休息了 (\d+) 分鐘。$/u,"You rested for $1 minutes.","$1分間休息しました。"),
 R(/^身體狀態按時間與環境條件恢復。$/u,"Your body recovers with time and conditions.","身体の状態は、時間と環境条件に応じて回復します。"),
 R(/^你沿著已知且可安全通行的路線抵達 (.+)。$/u,"You followed a known, safe route and arrived at $1.","既知の安全な経路を通って$1に到着しました。"),
 R(/^你沿著可通行路線抵達 (.+)。$/u,"You followed a passable route and arrived at $1.","通行可能な経路を通って$1に到着しました。"),
 R(/^目前沒有已知路線前往 (.+)。$/u,"There is no known route to $1.","$1へ向かう既知の経路がありません。"),
 R(/^目前無法前往 (.+)。$/u,"You cannot travel to $1 right now.","現在は$1へ移動できません。"),
 R(/^你來到「(.+?)」。$/u,'You arrive at "$1".',"「$1」に到着しました。"),
 R(/^探索受到遺構本身的危險阻礙。$/u,"The ruin's own hazards hinder your exploration.","探索は遺構そのものの危険に阻まれました。"),
 R(/^遺構的危險阻礙了你。$/u,"The ruin's hazards stand in your way.","遺構の危険があなたを阻みました。"),
 R(/^你受了傷（生命 -(\d+)）。$/u,"You are hurt (HP -$1).","負傷しました（HP -$1）。"),
 R(/^你在遺構中取得了可驗證的歷史證據。$/u,"You obtain verifiable historical evidence in the ruin.","遺構で、検証可能な歴史的証拠を手に入れました。"),
 R(/^你在遺構中找到一件持久存在的遺物。$/u,"You find a lasting relic in the ruin.","遺構で、長く残る遺物を見つけました。"),
 R(/^你再次檢查已走過的區域，沒有找到新的東西。$/u,"You re-check the area you already walked and find nothing new.","通過済みの区域を調べ直しましたが、新しいものは見つかりませんでした。"),
 R(/^你在「(.+?)」仔細搜索。$/u,'You search "$1" carefully.',"「$1」を念入りに調べました。"),
 R(/^你在遺構中找到一件持久存在的遺物：(.+)。$/u,"You find a lasting relic in the ruin: $1.","遺構で、長く残る遺物を見つけました：$1。"),
 R(/^委託「(.+?)」有了進展。$/u,'The request "$1" has made progress.',"依頼「$1」が進展しました。"),
 R(/^這座遺構的每個區域都已探索完畢。$/u,"Every part of this ruin has now been explored.","この遺構のすべての区域を探索し終えました。"),
 R(/^你再次檢查已走過的區域，沒有憑空刷新內容。$/u,"You re-check the area you already walked; nothing new appears out of thin air.","通過済みの区域を調べ直しましたが、何もない所から新しいものは現れませんでした。"),
 R(/^你將這個空間正式納入已探索的遺構地圖。$/u,"You add this space to your map of the explored ruin.","この空間を、探索済みの遺構の地図に正式に加えました。"),
 R(/^你接下了(.+?)的委託「(.+?)」。$/u,'You accept $1\'s request: "$2".',"$1の依頼「$2」を引き受けました。"),
 R(/^你婉拒了(.+?)的委託「(.+?)」。$/u,'You decline $1\'s request: "$2".',"$1の依頼「$2」を断りました。"),
 R(/^目標：(.+)$/u,"Objective: $1","目標：$1"),
 R(/^(.+?) 對你的搭話明顯不耐，態度變得更戒備。$/u,"$1 is visibly impatient with you and grows more guarded.","$1はあなたの呼びかけに明らかに苛立ち、警戒を強めました。"),
 R(/^(.+?) 沒有多談，這次對話沒有得到你想知道的事。$/u,"$1 says little, and the conversation told you nothing you wanted to know.","$1は多くを語らず、この会話では知りたいことを得られませんでした。"),
 R(/^(.+?) 願意和你多聊幾句。$/u,"$1 is willing to talk with you a little more.","$1はもう少し話をしてくれそうです。"),
 R(/^(.+?) 的抵抗意志被瓦解，選擇停止對抗。$/u,"$1's will to resist breaks, and they stop fighting.","$1の抵抗する意志は崩れ、戦うのをやめました。"),
 R(/^(.+?) 做出實質讓步，但仍保留自己的底線。$/u,"$1 makes a real concession but keeps their own limits.","$1は実質的に譲歩しましたが、自分の一線は守っています。"),
 R(/^你沒有可以這樣施展的法術，這一擊只是虛張聲勢。$/u,"You have no spell that works that way, so the strike is only a bluff.","そのように使える魔法がないため、この一撃はただのはったりです。"),
 R(/^你嘗試在戰鬥中施展魔法。$/u,"You try to cast a spell in combat.","戦闘中に魔法を使おうとしました。"),
 R(/^你想使用道具，但沒有指明要用哪一件。$/u,"You want to use an item but did not say which one.","道具を使おうとしましたが、どれを使うか指定していません。"),
 R(/^你試圖使用道具，但沒有產生可用效果。$/u,"You try to use an item, but it has no usable effect.","道具を使おうとしましたが、使える効果は生まれませんでした。"),
 R(/^你在戰鬥中使用了「(.+?)」。$/u,'You use "$1" in combat.',"戦闘中に「$1」を使いました。"),
 R(/^你把附近普通物件改造成足以完成這次嘗試的臨時工具。$/u,"You turn ordinary objects nearby into a makeshift tool good enough for this attempt.","近くにある普通の物を、今回の試みに足る間に合わせの道具に作り替えました。"),
 R(/^你沒有強行冒進，而是改走更慢的安全路線；代價是額外 (\d+) 分鐘。$/u,"You do not push ahead recklessly and take a slower, safer route instead, at a cost of $1 extra minutes.","無理に進まず、より遅い安全な経路を選びました。代償として$1分余計にかかります。"),
 R(/^你迎上原本會擊中同行者的攻勢，自己承受 (\d+) 點傷害，並減輕了剩餘衝擊。$/u,"You step into the attack meant for your companion, take $1 damage yourself, and soften the rest of the blow.","同行者に向かうはずだった攻撃に割って入り、自分で$1ダメージを受け、残りの衝撃を和らげました。"),
 R(/^AI 仍在生成，已等待 (\d+) 秒；回應較慢時會自動重試或改用安全(?:備援|模式)$/u,"The AI is still generating (waited $1 s). If it is slow, the game retries automatically or switches to safe mode.","AIが生成中です（$1秒待機）。応答が遅い場合は自動で再試行するか、セーフモードに切り替えます。")
];
const X=(zh,en,ja)=>R(new RegExp("^"+zh.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"$","u"),en,ja);
RULES.push(
 X("沒有發現硬性阻擋條件；這個行動可以嘗試，成敗由擲骰與規則決定。","Nothing hard blocks this action; you can try it, and the dice and rules decide how it goes.","行動を妨げる決定的な条件は見つかりません。試すことはでき、成否はダイスとルールで決まります。"),
 X("從可觀察的痕跡與零碎動靜中，你察覺周遭的風險正在上升。","From the traces and small movements you can see, you sense the risk around you is rising.","目に見える痕跡やかすかな気配から、周囲の危険が高まっていることに気づきます。"),
 X("背包中找不到你指定的物品。","You cannot find the item you named in your inventory.","指定した物は持ち物の中に見つかりません。"),
 X("需要先擁有並明確指定該物品","You need to own the item and name it clearly.","その物を所持し、はっきり指定する必要があります。"),
 X("遠處輪廓逐漸變得模糊。","Distant outlines slowly blur.","遠くの輪郭が徐々にぼやけていく。"),
 X("周圍沒有明顯的天候異常。","There is nothing unusual about the weather around you.","周囲に目立った天候異常はない。"),
 X("空氣與遠方景象變得不穩定。","The air and the distant view are growing unsteady.","空気と遠景が不安定に揺らいでいる。"),
 X("光線、聲音或空氣質感出現不尋常變化。","Light, sound or the feel of the air changes in an unusual way.","光や音、空気の質感に異常な変化が現れる。")
);
const PREFIXES=[
 ["需要先滿足：","Requirement: ","先に満たす条件："], ["背包：","Inventory: ","持ち物："],["已知地點：","Known places: ","既知の場所："],["主線：","Main: ","メイン："],["支線：","Side: ","サブ："],
 ["交易無法完成：","Trade could not be completed: ","取引を完了できません："],
 ["你很快察覺到先前的選擇已留下具體痕跡：","You quickly notice that your earlier choice left a concrete mark: ","先ほどの選択が具体的な痕跡を残したことに気づきます："],
 ["從旁人的語氣與反應中，你開始察覺：","From the tone and reactions of those around you, you begin to realize: ","周囲の人々の口調や反応から、次のことに気づき始めます："],
 ["這個變化已經直接進入你的日常行動範圍：","This change has already entered the range of your daily actions: ","この変化は、すでにあなたの日常の行動範囲へ直接影響しています："],
 ["眼前已出現一項可以直接確認的改變：","A change you can confirm directly has appeared before you: ","目の前に直接確認できる変化が現れています："]
];
const PLACEHOLDER_NAMES={"未知地點":{en:"an unknown place",ja:"不明な場所"},"未知地点":{en:"an unknown place",ja:"不明な場所"}};
function fill(template,m,key){return template.replace(/\$(\d)/g,(_,i)=>{const v=m[Number(i)]??"";return PLACEHOLDER_NAMES[v]?.[key]??v})}
function translateSentence(s,locale){
 const key=locale==="en"?"en":"ja";
 for(const rule of RULES){const m=s.match(rule.re);if(m)return fill(rule[key],m,key)}
 for(const p of PREFIXES){if(s.startsWith(p[0])){const rest=s.slice(p[0].length),inner=translateLine(rest,locale);return (locale==="en"?p[1]:p[2])+(inner??rest)}}
 return null
}
function translateLine(line,locale){
 const whole=translateSentence(line,locale);if(whole!==null)return whole;
 const pieces=line.match(/[^。]+。?/gu);if(!pieces||pieces.length<2)return null;
 let hit=false;const out=pieces.map(piece=>{const t=translateSentence(piece.trim(),locale);if(t===null)return piece;hit=true;return t});
 return hit?out.join(locale==="en"?" ":""):null
}
// Returns the translated text, or null when no rule applies to any line.
export function translateEngineSentences(text,locale){
 if(locale!=="en"&&locale!=="ja")return null;
 const lines=String(text??"").split("\n");let hit=false;
 const out=lines.map(line=>{const body=line.replace(/\r$/,"");if(!body.trim())return line;const t=translateLine(body.trim(),locale);if(t===null)return line;hit=true;return t});
 return hit?out.join("\n"):null
}
