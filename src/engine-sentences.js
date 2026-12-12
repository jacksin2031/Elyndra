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
 // Rebuild R18–R34: rest, time, trade, items, magic, combat, quests, companions.
 R(/^生命恢復了 (\d+) 點（HP (\d+)\/(\d+)）。$/u,"You recover $1 HP (HP $2/$3).","HPが$1回復しました（HP $2/$3）。"),
 R(/^現在是第 (\d+) 天 (\d{2}:\d{2})。$/u,"It is now day $1, $2.","現在は$1日目の$2です。"),
 R(/^你在原地等待了 (\d+) 分鐘。$/u,"You wait where you are for $1 minutes.","その場で$1分間待ちました。"),
 R(/^你把「(.+?)」寫進了筆記。$/u,'You write "$1" in your notes.',"「$1」をメモに書き留めました。"),
 R(/^你花了 (\d+) 分鐘，把目前知道的事整理進筆記。$/u,"You spend $1 minutes putting what you know into your notes.","$1分かけて、今わかっていることをメモにまとめました。"),
 R(/^你付了 (\d+) (.*?)住宿，休息了 (\d+) 分鐘。$/u,"You pay $1 $2 for lodging and rest for $3 minutes.","宿代として$1$2を払い、$3分間休みました。"),
 R(/^你用「(.+?)」換得住宿，休息了 (\d+) 分鐘。$/u,'You trade "$1" for lodging and rest for $2 minutes.',"「$1」と引き換えに宿を取り、$2分間休みました。"),
 R(/^你花了 (\d+) (.+?)，買下「(.+?)」×(\d+)。$/u,'You spend $1 $2 and buy "$3" ×$4.',"$1$2を払い、「$3」×$4を買いました。"),
 R(/^你以物易物換得「(.+?)」×(\d+)。$/u,'You barter for "$1" ×$2.',"物々交換で「$1」×$2を手に入れました。"),
 R(/^你賣掉「(.+?)」×(\d+)，得到 (\d+) (.+?)。$/u,'You sell "$1" ×$2 for $3 $4.',"「$1」×$2を売り、$3$4を得ました。"),
 R(/^你用 (\d+) (.+?) 換到 (\d+) (.+?)。$/u,"You exchange $1 $2 for $3 $4.","$1$2を$3$4に両替しました。"),
 R(/^交易完成。$/u,"Trade complete.","取引が完了しました。"),
 R(/^材料不足，無法完成這項合成。$/u,"You lack the materials to craft this.","材料が足りず、この合成はできません。"),
 R(/^缺少：(.+)。$/u,"Missing: $1.","不足：$1。"),
 R(/^最多同時裝備 2 件；你已裝備「(.+?)」，請先卸下一件。$/u,'You can equip at most 2 items; you already have "$1" equipped, so take one off first.',"同時に装備できるのは2つまでです。すでに「$1」を装備しているので、先に1つ外してください。"),
 R(/^你拿出「(.+?)」給 (.+?) 看。$/u,'You show "$1" to $2.',"「$1」を$2に見せました。"),
 R(/^你把「(.+?)」送給了 (.+?)。$/u,'You give "$1" to $2.',"「$1」を$2に贈りました。"),
 R(/^(.+?) 似乎認得這件東西。$/u,"$1 seems to recognize it.","$1はこの品に見覚えがあるようです。"),
 R(/^(.+?) 收下了。$/u,"$1 accepts it.","$1は受け取りました。"),
 R(/^(.+?) 看了看，但認不出它的來歷。$/u,"$1 looks it over but cannot tell where it came from.","$1は眺めましたが、その由来はわからないようです。"),
 // Playtest fixes: plain item use, equipment, and the main quest's stage titles and goals.
 R(/^你使用了「(.+?)」。$/u,'You use "$1".',"「$1」を使いました。"),
 R(/^你裝備了「(.+?)」。$/u,'You equip "$1".',"「$1」を装備しました。"),
 R(/^你卸下了「(.+?)」。$/u,'You take off "$1".',"「$1」を外しました。"),
 R(/^在「(.+?)」站穩腳步$/u,'Get your footing in "$1"',"「$1」で足場を固める"),
 R(/^摸清「(.+?)」的生存規則$/u,'Learn how to survive in "$1"',"「$1」で生き抜く決まりを知る"),
 R(/^從「(.+?)」開始理解這裡的人$/u,'Start understanding the people here through "$1"',"「$1」からこの土地の人々を理解する"),
 R(/^追查「(.+?)」背後的矛盾$/u,'Trace the contradiction behind "$1"',"「$1」の裏にある矛盾を追う"),
 R(/^面對「(.+?)」累積至今的選擇$/u,'Face the choices "$1" has built up so far',"「$1」でこれまで積み重ねた選択と向き合う"),
 R(/^先確認自身狀態、眼前危險與可立即利用的安全條件。$/u,"First check your condition, the danger in front of you, and any safety you can use right away.","まず自分の状態、目の前の危険、すぐ使える安全な条件を確かめます。"),
 R(/^確認道路、生活方式與至少一項能被親自驗證的當地規則。$/u,"Learn the roads, how people live, and at least one local rule you can check for yourself.","道や暮らし方、そして自分で確かめられる土地の決まりを少なくとも一つ確認します。"),
 R(/^在不預設對方立場的前提下，建立可持續的交流並理解其自身目標。$/u,"Without assuming where they stand, build a lasting exchange and understand their own goals.","相手の立場を決めつけずに、続けられる交流を築き、相手自身の目的を理解します。"),
 R(/^尋找另一條獨立證據，確認目前理解是否能解釋已知現象。$/u,"Find another independent piece of evidence and check whether your current understanding explains what is known.","別の独立した証拠を探し、今の理解で既知の現象を説明できるか確かめます。"),
 R(/^根據已確認的證據、關係與後果，決定你願意承擔甚麼代價。$/u,"Based on the evidence, relationships and consequences you have confirmed, decide what price you are willing to pay.","確認した証拠、関係、結果をもとに、どんな代償を引き受けるかを決めます。"),
 // World and journal event lines (npc-engine.js, faction-engine.js, quest-engine.js, npc-quest-interaction.js, consequence-engine.js).
 R(/^本回合已確實成立的後果：(.+?)。?$/u,m=>consequenceList(m[1],"en"),m=>consequenceList(m[1],"ja")),
 R(/^(.+?) 在 (.+?) 繼續自己的「(.+?)」生活。$/u,'$1 carries on with life as "$3" in $2.',"$1は$2で「$3」としての暮らしを続けています。"),
 R(/^(.+?) 因「(.+)」移動到 (.+?)。$/u,m=>`${m[1]} moves to ${m[3]} (${npcReason(m[2],"en")}).`,m=>`${m[1]}は${npcReason(m[2],"ja")}ため、${m[3]}へ移動しました。`),
 R(/^(.+?) 暫時休息，恢復自己的體力。$/u,"$1 takes a short rest to recover.","$1はしばらく休み、体力を回復しています。"),
 R(/^(.+?) 維持現有勢力範圍，等待更合適的時機。$/u,"$1 holds its current ground and waits for a better moment.","$1は今の勢力範囲を保ち、より良い機会を待っています。"),
 R(/^鎮上的人開始談論「(.+?)」的徵兆。$/u,'People in town have started talking about signs of "$1".',"町の人々が「$1」の兆しについて噂し始めました。"),
 R(/^玩家在當前場景主動嘗試與眼前的陌生人互動：「(.+)」$/u,'You reached out to the person in front of you: "$1"',"目の前の相手に自分から関わろうとしました：「$1」"),
 R(/^你答應協助 (.+?)：(.+)$/u,"You agreed to help $1: $2","$1への協力を引き受けました：$2"),
 R(/^(.+?) 向你提出支線：「(.+?)」——(.+)$/u,'$1 offers you a side quest: "$2" ($3)',"$1からサブクエスト「$2」を持ちかけられました（$3）"),
 R(/^完成支線任務：(.+?)，獲得 (\d+) (.+)$/u,"Side quest complete: $1. You receive $2 $3.","サブクエスト達成：$1。$2 $3を獲得しました。"),
 R(/^完成支線任務：(.+)$/u,"Side quest complete: $1","サブクエスト達成：$1"),
 R(/^玩家完成了「(.+?)」。$/u,'The player completed "$1".',"プレイヤーが「$1」を達成しました。"),
 R(/^開局事件已進入玩家可直接感知的場景。$/u,"The opening event is now part of the scene in front of you.","冒頭の出来事が、目の前の場面に現れました。"),
 R(/^附近出現更多來源不明的活動痕跡，但你仍無法確認背後是誰。$/u,"More signs of unexplained activity turn up nearby, but you still cannot tell who is behind them.","近くで出所の分からない活動の痕跡が増えていますが、誰の仕業かはまだ確かめられません。"),
 R(/^這件物品目前沒有可以直接使用的效果。$/u,"This item has no effect you can use directly right now.","このアイテムには現在、直接使用できる効果がありません。"),
 R(/^你取得了關於「(.+?)」的可驗證歷史證據。$/u,'You obtain verifiable historical evidence about "$1".',"「$1」について、検証可能な歴史的証拠を手に入れました。"),
 // Combat round results (combat-engine.js, social-conflict-engine.js).
 R(/^你對 (.+?) 的攻擊取得效果。$/u,"Your attack on $1 lands.","$1への攻撃が決まりました。"),
 R(/^你的戰術動作改變了 (.+?) 的處境。$/u,"Your tactical move changes $1's position.","あなたの戦術的な動きが$1の状況を変えました。"),
 R(/^(.+?) 沒有接受你的交涉。$/u,"$1 does not accept your terms.","$1はあなたの交渉を受け入れませんでした。"),
 R(/^你成功利用了環境中的「(.+?)」。$/u,'You make good use of "$1" in your surroundings.',"周囲の「$1」をうまく利用しました。"),
 R(/^你成功改變站位：([A-Z_]+|近身|近距離|遠距離) → ([A-Z_]+|近身|近距離|遠距離)。$/u,m=>`You change position: ${zoneName(m[1],"en")} → ${zoneName(m[2],"en")}.`,m=>`立ち位置を変えました：${zoneName(m[1],"ja")} → ${zoneName(m[2],"ja")}。`),
 R(/^主要目的沒有達成，但戰鬥局勢繼續推進。$/u,"You do not achieve your main aim, but the fight moves on.","主な目的は果たせませんでしたが、戦況は進んでいきます。"),
 R(/^戰鬥局勢繼續推進。$/u,"The fight moves on.","戦況は進んでいきます。"),
 R(/^你成功脫離了戰鬥。$/u,"You get clear of the fight.","戦闘から離脱しました。"),
 R(/^你把這個回合用來協助同伴取得更好的位置。$/u,"You spend this round helping your companion into a better position.","このターンは、仲間がよい位置を取れるよう手助けしました。"),
 R(/^你採取防禦姿態，準備承受接下來的攻勢。$/u,"You take a defensive stance and brace for the next attack.","防御の構えを取り、次の攻撃に備えました。"),
 R(/^你的協助沒有完全形成優勢，但仍試圖替同伴分擔壓力。$/u,"Your help does not quite create an advantage, but you still try to take some pressure off your companion.","手助けは有利にまではつながりませんでしたが、仲間の負担を少しでも引き受けようとしました。"),
 R(/^你的行動改變了戰場局勢。$/u,"Your action changes the state of the battlefield.","あなたの行動が戦場の状況を変えました。"),
 R(/^(.+?) 發動攻擊。$/u,"$1 attacks.","$1が攻撃してきました。"),
 R(/^(.+?) 的戰鬥方式發生變化。$/u,"$1 changes how it fights.","$1の戦い方が変わりました。"),
 R(/^(.+?) 失去戰意並退出戰鬥。$/u,"$1 loses the will to fight and leaves the battle.","$1は戦意を失い、戦闘から退きました。"),
 R(/^(.+?) 使用「(.+?)」，恢復了 (\d+) 點生命。$/u,'$1 uses "$2" and recovers $3 HP.',"$1は「$2」を使い、HPが$3回復しました。"),
 R(/^你取得 (.+?)。$/u,"You obtain $1.","$1を手に入れました。"),
 R(/^你得到 (\d+) (.+?) 賞金。$/u,"You receive a bounty of $1 $2.","賞金として$1$2を受け取りました。"),
 R(/^(.+?) 拒絕了你的要求。$/u,"$1 refuses your demand.","$1はあなたの要求を拒みました。"),
 R(/^(.+?) 的立場開始動搖，但尚未完全同意。$/u,"$1 begins to waver but has not fully agreed.","$1の立場は揺らぎ始めましたが、まだ完全には同意していません。"),
 R(/^(.+?) 的抵抗意志被瓦解，選擇停止對抗。$/u,"$1's will to resist breaks, and they stop fighting.","$1は抵抗する意志をくじかれ、争うのをやめました。"),
 R(/^(.+?) 沒有完全接受你的要求，而是提出了自己的條件。$/u,"$1 does not fully accept your demand and names their own terms instead.","$1はあなたの要求をすべては受け入れず、自分の条件を出してきました。"),
 R(/^(.+?) 察覺到不對勁，對你的信任明顯下降。$/u,"$1 senses something is off, and their trust in you drops sharply.","$1は何かおかしいと気づき、あなたへの信頼が大きく下がりました。"),
 R(/^(.+?) 對這次交涉產生更強烈的反感與戒備。$/u,"$1 grows more hostile and wary after this attempt to negotiate.","$1は今回の交渉で、いっそう反感と警戒を強めました。"),
 R(/^你還沒有學會「(.+?)」。$/u,'You have not learned "$1".',"「$1」はまだ習得していません。"),
 R(/^你還沒有學會這個法術。$/u,"You have not learned that spell.","その魔法はまだ習得していません。"),
 R(/^目前會的法術：(.+)。$/u,"Spells you know: $1.","使える魔法：$1。"),
 R(/^你目前還沒有學會任何法術。$/u,"You have not learned any spells yet.","まだ魔法をひとつも習得していません。"),
 R(/^你施展了「(.+?)」，法術順利生效，相應的代價也已付出。$/u,'You cast "$1"; it takes effect, and its price has been paid.',"「$1」を唱え、魔法は効果を発揮しました。相応の代償も支払われました。"),
 R(/^你施展了「(.+?)」，法術順利生效。$/u,'You cast "$1", and it takes effect.',"「$1」を唱え、魔法は効果を発揮しました。"),
 R(/^你施展「(.+?)」失敗了，反噬讓你受了 (\d+) 點傷。$/u,'Your casting of "$1" fails, and the backlash deals you $2 damage.',"「$1」の詠唱に失敗し、反動で$2のダメージを受けました。"),
 R(/^你施展「(.+?)」失敗了。$/u,'Your casting of "$1" fails.',"「$1」の詠唱に失敗しました。"),
 R(/^你得到 (\d+) (.+?) 賞金。$/u,"You receive a $1 $2 bounty.","賞金として$1$2を受け取りました。"),
 R(/^你被(.+?)的攻擊擊倒，失去了意識。$/u,"You are struck down by $1 and lose consciousness.","$1の攻撃に倒れ、意識を失いました。"),
 R(/^你被敵人擊倒，失去了意識。$/u,"You are struck down by the enemy and lose consciousness.","敵に倒され、意識を失いました。"),
 R(/^「(.+?)」目前不是可以(?:接下|婉拒)的委託。$/u,'"$1" is not a request you can answer right now.',"「$1」は今は応じられる依頼ではありません。"),
 R(/^這裡沒有人向你提出可以(?:接下|婉拒)的委託。$/u,"No one here has offered you a request to answer.","ここには、あなたに依頼を持ちかけている人はいません。"),
 R(/^(.+?) 目前不在你的隊伍裡。$/u,"$1 is not in your party.","$1は今、あなたの一行にいません。"),
 R(/^(.+?) 暫時離開了隊伍。$/u,"$1 leaves the party for now.","$1はひとまず一行を離れました。"),
 R(/^目前無法離隊。$/u,"They cannot leave the party right now.","今は一行を離れられません。"),
 R(/^(.+?) 已經和你同行。$/u,"$1 is already traveling with you.","$1はすでに同行しています。"),
 R(/^(.+?) 不在這裡，無法當面邀請同行。$/u,"$1 is not here, so you cannot invite them in person.","$1はここにいないため、直接同行に誘えません。"),
 R(/^(.+?) 正式加入旅程。$/u,"$1 officially joins your journey.","$1が正式に旅に加わりました。"),
 R(/^這個同行提議已經失效。$/u,"That offer to travel together is no longer open.","その同行の申し出はもう有効ではありません。"),
 R(/^(.+?) 接受了同行邀請。$/u,"$1 accepts your invitation to travel together.","$1は同行の誘いを受け入れました。"),
 R(/^(.+?) 暫時沒有接受同行邀請。$/u,"$1 does not accept your invitation for now.","$1は今のところ同行の誘いを受けませんでした。"),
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
 X("光線、聲音或空氣質感出現不尋常變化。","Light, sound or the feel of the air changes in an unusual way.","光や音、空気の質感に異常な変化が現れる。"),
 X("不安的傳聞開始在各地流傳，危機正在醞釀。","Uneasy rumors are spreading everywhere; a crisis is brewing.","不穏な噂が各地に広まり、危機が近づいています。"),
 X("局勢明顯升級，危機的影響已擴散到日常生活。","The situation has clearly escalated, and the crisis now reaches into daily life.","情勢ははっきりと悪化し、危機の影響が日々の暮らしにまで広がっています。"),
 X("危機全面爆發，各方勢力都被迫做出反應。","The crisis has fully broken out, and every faction is forced to respond.","危機が全面的に勃発し、各勢力が対応を迫られています。"),
 X("危機走到終局，世界的命運將由接下來的選擇決定。","The crisis has reached its endgame; the world's fate rests on the choices that follow.","危機は終局を迎え、世界の行く末はこれからの選択にかかっています。"),
 X("世界的危機出現了新的變化。","The world's crisis has taken a new turn.","世界の危機に新たな変化が起きました。"),
 X("這裡沒有可以交易的市場。","There is no market to trade at here.","ここには取引できる市場がありません。"),
 X("這裡沒有可以兌換貨幣的地方。","There is nowhere to exchange currency here.","ここには通貨を両替できる場所がありません。"),
 X("這項貨物已經賣完了。","That item is sold out.","その品物はもう売り切れです。"),
 X("你沒有當地人願意接受的以物易物物品。","You have nothing the locals will accept in barter.","地元の人が物々交換に応じる品を持っていません。"),
 X("這裡只接受以物易物，不收購物品換錢。","Only barter is accepted here; nobody buys goods for money.","ここでは物々交換しか受け付けておらず、品物をお金で買い取ってはもらえません。"),
 X("這裡沒有通行的貨幣。","No currency is in use here.","ここでは通用する通貨がありません。"),
 X("你身上的錢不夠。","You do not have enough money.","所持金が足りません。"),
 X("你身上沒有這件物品。","You do not have that item.","その品物を持っていません。"),
 X("這件物品正在裝備中，請先卸下。","That item is equipped; take it off first.","その品物は装備中です。先に外してください。"),
 X("這裡不接受這種貨幣。","That currency is not accepted here.","ここではその通貨は使えません。"),
 X("條件不足。","The conditions are not met.","条件が足りません。"),
 X("你還沒有學會這個法術。","You have not learned that spell yet.","その魔法はまだ習得していません。"),
 X("你的體力不足以承受這個法術的代價。","You are not healthy enough to bear this spell's cost.","この魔法の代償に耐えられるだけの体力がありません。"),
 X("你缺少施展這個法術所需的材料。","You lack the materials this spell needs.","この魔法を使うのに必要な素材が足りません。"),
 X("你的施術負荷已經太重，現在無法再施展這個法術。","Your casting strain is too heavy to cast this spell right now.","魔法の負荷が重すぎて、今はこの魔法を使えません。"),
 X("這個法術現在無法施展。","You cannot cast that spell right now.","今はその魔法を使えません。"),
 X("戰鬥結束。","The fight is over.","戦闘が終わりました。"),
 R(/^(.+?) 被成功施展，相應的代價已經生效。$/u,"You cast $1 successfully, and its cost has taken effect.","$1の発動に成功し、それに伴う代償が生じました。"),
 R(/^(.+?) 被成功施展；這個世界另有代價，但尚未具體生效。$/u,"You cast $1 successfully; this world has another cost, but it has not taken effect yet.","$1の発動に成功しました。この世界には別の代償もありますが、まだ具体的には生じていません。"),
 R(/^(.+?) 被成功施展。$/u,"You cast $1 successfully.","$1の発動に成功しました。"),
 R(/^(.+?) 的施術沒有成功，施術負荷與反噬已照規則結算。$/u,"Your casting of $1 failed; the strain and backlash have been applied.","$1の発動に失敗し、魔法の負荷と反動が適用されました。"),
 R(/^((?:擊敗 [^；。]+|[^；。]+ 放棄戰鬥|[^；。]+ 撤離戰場)(?:；(?:擊敗 [^；。]+|[^；。]+ 放棄戰鬥|[^；。]+ 撤離戰場))*)。$/u,m=>combatEndText(m[1],"en"),m=>combatEndText(m[1],"ja"))
);
// "擊敗 A、B；C 放棄戰鬥；D 撤離戰場。" (the end-of-combat summary) is translated part by part.
function combatEndText(body,key){
 const parts=String(body).split("；").map(part=>{
  let m=part.match(/^擊敗 (.+)$/u);if(m)return key==="en"?"Defeated "+m[1].split("、").join(", "):m[1]+"を倒した";
  m=part.match(/^(.+) 放棄戰鬥$/u);if(m)return key==="en"?m[1].split("、").join(", ")+" gave up the fight":m[1]+"は戦いを放棄した";
  m=part.match(/^(.+) 撤離戰場$/u);if(m)return key==="en"?m[1].split("、").join(", ")+" fled the battlefield":m[1]+"は戦場から撤退した";
  return part});
 return key==="en"?parts.join("; ")+".":parts.join("。")+"。"
}
const ZONES={ENGAGED:["close quarters","接近戦"],NEAR:["near","近距離"],FAR:["far","遠距離"],"近身":["close quarters","接近戦"],"近距離":["near","近距離"],"遠距離":["far","遠距離"]};
function zoneName(id,key){const z=ZONES[id];return z?(key==="en"?z[0]:z[1]):id}
const PREFIXES=[
 ["需要先滿足：","Requirement: ","先に満たす条件："], ["背包：","Inventory: ","持ち物："],["已知地點：","Known places: ","既知の場所："],["主線：","Main: ","メイン："],["支線：","Side: ","サブ："],
 ["交易無法完成：","Trade could not be completed: ","取引を完了できません："],
 ["你很快察覺到先前的選擇已留下具體痕跡：","You quickly notice that your earlier choice left a concrete mark: ","先ほどの選択が具体的な痕跡を残したことに気づきます："],
 ["從旁人的語氣與反應中，你開始察覺：","From the tone and reactions of those around you, you begin to realize: ","周囲の人々の口調や反応から、次のことに気づき始めます："],
 ["這個變化已經直接進入你的日常行動範圍：","This change has already entered the range of your daily actions: ","この変化は、すでにあなたの日常の行動範囲へ直接影響しています："],
 ["眼前已出現一項可以直接確認的改變：","A change you can confirm directly has appeared before you: ","目の前に直接確認できる変化が現れています："]
];
// "本回合已確實成立的後果：疲勞 +3、耗時 10 分鐘、開場異常持續逼近（2/4）" — the same parts consequence-engine.js writes in each locale.
const CONSEQUENCE_PARTS=[
 [/^疲勞 ([+-]\d+)$/u,m=>`Fatigue ${m[1]}`,m=>`疲労 ${m[1]}`],
 [/^傷勢 ([+-]\d+)$/u,m=>`Injury ${m[1]}`,m=>`負傷 ${m[1]}`],
 [/^魔法負荷 ([+-]\d+)$/u,m=>`Magic strain ${m[1]}`,m=>`魔力負荷 ${m[1]}`],
 [/^耗時 (\d+) 分鐘$/u,m=>`Time spent ${m[1]} min`,m=>`経過時間 ${m[1]}分`],
 [/^周遭警戒升高$/u,()=>"Local alert rose",()=>"周囲の警戒が上昇"],
 [/^開場異常已經惡化爆發$/u,()=>"The opening anomaly has erupted",()=>"冒頭の異変が悪化して噴出した"],
 [/^開場異常被及時壓制$/u,()=>"The opening anomaly was contained in time",()=>"冒頭の異変を間に合ううちに抑え込んだ"],
 [/^開場異常持續逼近（(\d+)\/(\d+)）$/u,m=>`The opening anomaly keeps closing in (${m[1]}/${m[2]})`,m=>`冒頭の異変が迫り続けている（${m[1]}/${m[2]}）`]
];
function consequenceList(body,locale){
 const parts=body.split("、").map(part=>{const x=part.trim();for(const [re,en,ja] of CONSEQUENCE_PARTS){const m=x.match(re);if(m)return (locale==="en"?en:ja)(m)}return null});
 if(parts.some(x=>x===null))return null;
 return locale==="en"?`Consequences locked in this turn: ${parts.join(", ")}.`:`このターンで確定した結果：${parts.join("、")}。`
}
// Why an NPC moved: "先休息恢復體力" or "推進目標：「替商會拉攏外地人」".
// The plans npc-cognition.js writes.
const NPC_PLANS={
 "先休息恢復體力":["to rest first","まず休んで体力を戻す"],
 "先處理飢餓並尋找食物":["to find food first","まず空腹を満たす食べ物を探す"],
 "處理目前最嚴重的身體狀態":["to deal with their worst injury","いちばん重い体の不調に対処する"],
 "離開危險區域並確保基本安全":["to get away from danger","危険な場所を離れて身の安全を確保する"],
 "履行尚未完成的承諾":["to keep an unfinished promise","まだ果たしていない約束を守る"],
 "推進自己的長期目標":["to work toward a long-term goal","自分の長期的な目標を進める"],
 "維持工作與日常生活":["to keep up with work and daily life","仕事と日々の暮らしを続ける"],
 "維持自己的生活與安全":["to keep their life safe","自分の暮らしと安全を守る"]
};
function npcReason(reason,locale){
 const goal=reason.match(/^推進目標：「(.+)」$/u);if(goal)return locale==="en"?`pursuing "${goal[1]}"`:`「${goal[1]}」を進める`;
 const promise=reason.match(/^履行承諾：「(.+)」$/u);if(promise)return locale==="en"?`keeping a promise: "${promise[1]}"`:`「${promise[1]}」という約束を守る`;
 const plan=NPC_PLANS[reason];if(plan)return locale==="en"?plan[0]:plan[1];
 return locale==="en"?`"${reason}"`:`「${reason}」の`
}
const PLACEHOLDER_NAMES={"未知地點":{en:"an unknown place",ja:"不明な場所"},"未知地点":{en:"an unknown place",ja:"不明な場所"}};
function fill(template,m,key){return template.replace(/\$(\d)/g,(_,i)=>{const v=m[Number(i)]??"";return PLACEHOLDER_NAMES[v]?.[key]??v})}
function translateSentence(s,locale){
 const key=locale==="en"?"en":"ja";
 // A lazy capture must not swallow a following sentence: "A 收下了。" after "你把…送給了 A。" is its own sentence.
 for(const rule of RULES){const m=s.match(rule.re);if(m&&m.slice(1).some(g=>g&&/。[^」]/u.test(g)&&!/「[^」]*。/u.test(g)))continue;if(m)return typeof rule[key]==="function"?rule[key](m):fill(rule[key],m,key)}
 for(const p of PREFIXES){if(s.startsWith(p[0])){const rest=s.slice(p[0].length),inner=translateLine(rest,locale);return (locale==="en"?p[1]:p[2])+(inner??rest)}}
 // A goal and its description joined by "：" ("摸清「X」的生存規則：確認道路…。") translate as two parts.
 const colon=s.indexOf("：");if(colon>0&&!/「[^」]*$/u.test(s.slice(0,colon))){const head=translateSentence(s.slice(0,colon),locale),tail=head===null?null:translateLine(s.slice(colon+1),locale);if(head!==null&&tail!==null)return head+(locale==="en"?": ":"：")+tail}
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
