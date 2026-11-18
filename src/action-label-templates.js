// Fixed sentence templates that the Engine writes in Traditional Chinese for suggested actions.
// Names (spells, NPCs, places, clues) are captured and run through `translate` so world-translated names stay in the player's language.
const T=[
 [/^從另一個可驗證角度推進目前目標$/,"Advance the current goal from another verifiable angle","現在の目標を、確認できる別の角度から進める"],
 [/^找出能推進目前目標的具體證據$/,"Find concrete evidence that moves the current goal forward","現在の目標を進められる具体的な証拠を探す"],
 [/^改查場景中先前忽略的細節$/,"Check a detail in the scene you overlooked earlier","場面の中で見落としていた細部を調べ直す"],
 [/^沿著剛取得的線索繼續查證$/,"Keep following the clue you just found","手に入れたばかりの手掛かりをたどって確かめる"],
 [/^用不同方式測試現場反應$/,"Test the reaction around you in a different way","別の方法で周囲の反応を試す"],
 [/^用熟練的危境判斷測試眼前阻礙$/,"Use your seasoned sense of danger to test the obstacle ahead","危険への経験を頼りに、目の前の障害を試す"],
 [/^先找出(.+)最安全有效的進退路線$/,"Find the safest effective route in and out of $1","$1で最も安全で有効な進退ルートを見つける"],
 [/^先觀察(.+)的出入口與新痕跡$/,"Watch the entrances and fresh traces at $1","$1の出入口と新しい痕跡をまず観察する"],
 [/^問(.+)剛才最在意的是哪件事$/,"Ask $1 what they were most worried about just now","$1に、さきほど最も気にしていたことを尋ねる"],
 [/^問(.+)目前目標最直接的線索$/,"Ask $1 for the most direct lead on the current goal","$1に、現在の目標への最も直接的な手掛かりを尋ねる"],
 [/^在(.+)找出最值得繼續追查的新線索$/,"Find the most promising new lead in $1","$1で、追う価値のある新しい手掛かりを探す"],
 [/^換一條線索追查「(.+)」$/,"Chase a different lead on \"$1\"","「$1」について別の手掛かりを追う"],
 [/^換個問題詢問(.+)$/,"Ask $1 a different question","別の質問を$1に投げかける"],
 [/^改往「(.+)」尋找新線索$/,"Go to \"$1\" and look for new leads","「$1」へ向かい、新しい手掛かりを探す"],
 [/^用「(.+)」檢查眼前異常$/,"Use \"$1\" to examine the anomaly in front of you","「$1」で目の前の異変を調べる"],
 [/^用熟練觀察比對(.+)的新痕跡$/,"Compare the fresh traces at $1 with practiced eyes","慣れた観察眼で$1の新しい痕跡を見比べる"],
 [/^試探(.+)略過的細節$/,"Probe the details $1 glossed over","$1が触れなかった細部を探る"],
 [/^追查「(.+)」留下的下一條線索$/,"Follow the next lead left by \"$1\"","「$1」が残した次の手掛かりを追う"],
 [/^重新檢查「(.+)」能提供(?:甚麼|什麼)線索$/,"Re-examine \"$1\" for clues","「$1」から得られる手掛かりを調べ直す"],
// Full action sentences (the text shown on suggestion buttons).
 [/^保持可撤退距離，觀察(.+)的出入口、人流與最新痕跡，先確認哪個方向最值得行動$/,"Keep a way to retreat and watch the entrances, foot traffic and fresh traces at $1, then decide which direction is worth acting on","退路を保ったまま$1の出入口・人の流れ・新しい痕跡を観察し、どの方向に動く価値があるかまず確かめる"],
 [/^停止沿用上一批建議，從最近已知事件「(.+)」的另一個可觀察影響重新追查一項具體證據$/,"Drop the previous suggestions and look for concrete evidence from another observable effect of the recent event \"$1\"","前回の提案をやめ、最近の出来事「$1」が及ぼした別の観察できる影響から具体的な証拠を探し直す"],
 [/^利用(.+?)可見的遮蔽物、人流或聲音，換一個不需要未知資源的方法測試誰會作出反應$/,"Use the cover, foot traffic or sounds visible at $1 to test who reacts, without relying on anything unknown","$1で見える遮蔽物・人の流れ・音を使い、未知の資源に頼らない方法で誰が反応するか試す"],
 [/^利用(.+?)現有的人流、遮蔽物或聲音製造一個小干擾，藉機觀察誰會對異常作出反應$/,"Create a small disturbance using the foot traffic, cover or sounds at $1 and watch who reacts to the anomaly","$1にある人の流れ・遮蔽物・音で小さな混乱を作り、異変に誰が反応するか観察する"],
 [/^利用熟練的旅行判斷，在(.+?)比較可見通道、地形與人流，找出一條能繼續前進又保留退路的路線$/,"Use your travel experience to compare the visible passages, terrain and foot traffic at $1 and find a route that moves forward while keeping a way back","旅の経験を活かして$1の見える通路・地形・人の流れを比べ、前進しつつ退路も残せる経路を探す"],
 [/^取出「(.+)」，只根據目前已知用途與可見特徵檢查它是否能協助判斷眼前局勢，不消耗或交出物品$/,"Take out \"$1\" and check, using only its known use and visible features, whether it helps you read the situation, without using it up or handing it over","「$1」を取り出し、既知の用途と見た目の特徴だけで状況判断の助けになるか確かめる。消費したり手放したりはしない"],
 [/^只利用(.+?)目前可見的人流、聲音或遮蔽物，以不消耗未知資源的另一種方式測試環境反應$/,"Using only the foot traffic, sounds or cover visible at $1, test how the surroundings react in a different way that uses no unknown resources","$1で今見える人の流れ・音・遮蔽物だけを使い、未知の資源を使わない別の方法で周囲の反応を試す"],
 [/^向(.+?)改問一項尚未重複、而且對方可憑親身觀察回答的具體細節$/,"Ask $1 about a specific detail not yet asked, one they can answer from what they saw themselves","$1に、まだ聞いていない具体的な細部のうち、本人が自分の目で見て答えられることを尋ねる"],
 [/^向(.+?)詢問剛才最值得注意的變化，要求對方只說自己能確認的部分$/,"Ask $1 about the most noteworthy change just now, and ask them to say only what they can confirm","$1に、さきほど最も注目すべき変化について尋ね、本人が確認できる範囲だけを話してもらう"],
 [/^向(.+?)詢問目前目標下一個可親眼確認的具體線索，只問對方親身知道或能指出的位置、人物或事件$/,"Ask $1 for the next lead on the current goal that can be checked firsthand, asking only about places, people or events they know personally or can point to","$1に、現在の目標に関する次の直接確認できる手掛かりを尋ねる。本人が直接知っている、または指し示せる場所・人物・出来事だけを聞く"],
 [/^在(.+?)尋找目前可接觸、並可能親眼看過剛才變化的人詢問$/,"Look around $1 for someone within reach who may have seen the change just now, and ask them","$1で、今話せて、さきほどの変化を自分の目で見たかもしれない人を探して尋ねる"],
 [/^在(.+?)比較最新痕跡與周圍環境，找出最不自然的一處$/,"Compare the freshest traces with the surroundings at $1 and find the spot that looks least natural","$1で最新の痕跡と周囲の環境を見比べ、最も不自然な箇所を探す"],
 [/^在(.+?)刻意避開上一批建議所指向的位置與對象，檢查另一處可直接看到的出入口、痕跡或環境變化$/,"At $1, deliberately avoid the places and targets the previous suggestions pointed to, and check another entrance, trace or environmental change you can see directly","$1で前回の提案が指していた場所や対象をあえて避け、直接見える別の出入口・痕跡・環境の変化を調べる"],
 [/^在(.+?)尋找一項可以直接驗證、並能指出下一步去向的具體線索$/,"Look at $1 for a concrete lead you can verify directly and that points to where to go next","$1で、直接確かめられて次の行き先を示す具体的な手掛かりを探す"],
 [/^在(.+?)檢查最近出現的異常、痕跡或人物反應，找出一項可以實際追查的下一步線索$/,"Check the recent anomalies, traces or people's reactions at $1 and find a next lead you can actually follow up","$1で最近現れた異変・痕跡・人々の反応を調べ、実際に追える次の手掛かりを探す"],
 [/^在(.+?)沿著「(.+?)」指向的可見方向、聲音、痕跡或符號查證下一個具體證據$/,"At $1, follow the visible direction, sound, trace or sign pointed to by \"$2\" to confirm the next concrete piece of evidence","$1で、「$2」が示す見える方向・音・痕跡・印をたどり、次の具体的な証拠を確かめる"],
 [/^在(.+?)選擇一個可以撤退的位置，先用最小代價測試眼前最明顯的危險或阻礙$/,"Pick a spot at $1 where you can retreat, and test the most obvious danger or obstacle ahead at the lowest cost","$1で退避できる位置を選び、目の前で最も目立つ危険や障害を最小限の代償でまず試す"],
 [/^在(.+?)避開剛才的做法，改從另一個可直接觀察的跡象驗證「(.+?)」下一步$/,"At $1, avoid what you just tried and verify the next step of \"$2\" from another sign you can observe directly","$1でさきほどのやり方を避け、直接観察できる別の兆候から「$2」の次の一歩を確かめる"],
 [/^在不超出「(.+?)」已知效果的前提下，用它檢查(.+?)最明顯的異常來源$/,"Without going beyond what \"$1\" is known to do, use it to check the most obvious source of the anomaly at $2","「$1」の既知の効果を超えない範囲で、それを使って$2で最も目立つ異変の原因を調べる"],
 [/^沿已確認可通行路線前往「(.+?)」，到達後先確認當地與目前目標直接相關的可見變化$/,"Take the confirmed passable route to \"$1\" and, on arrival, first check the visible changes there that relate directly to the current goal","通行できると確認済みの経路で「$1」へ向かい、到着したら現在の目標に直接関わる目に見える変化をまず確かめる"],
 [/^沿著最近事件「(.+?)」造成的可見影響，找出一項能繼續追查的具體證據$/,"Follow the visible effects of the recent event \"$1\" to find concrete evidence you can keep pursuing","最近の出来事「$1」が残した目に見える影響をたどり、追い続けられる具体的な証拠を探す"],
 [/^用較熟練的交涉方式向(.+?)追問前後不一致或刻意略過的細節，但不預設對方正在說謊$/,"Use your practiced negotiating skill to press $1 on details that are inconsistent or deliberately skipped, without assuming they are lying","交渉に慣れたやり方で$1に、食い違いや意図的に省かれた細部を問いただす。ただし相手が嘘をついていると決めつけない"],
 [/^直接靠近(.+?)目前最明顯的危險或阻礙，嘗試在被迫撤退前確認它後面是否有可利用的通路或線索$/,"Walk straight up to the most obvious danger or obstacle at $1 and try to see whether a usable passage or lead lies behind it before you are forced to retreat","$1で今最も目立つ危険や障害に直接近づき、撤退を迫られる前にその先に使える通路や手掛かりがあるか確かめる"],
 [/^運用已累積的觀察經驗，在(.+?)比對痕跡的新舊、方向與不自然之處$/,"Draw on your accumulated observation experience to compare how old the traces are, which way they point and what looks unnatural at $1","積み重ねた観察の経験を活かして、$1で痕跡の新旧・向き・不自然な点を見比べる"]
];
export function localizeEngineActionLabel(value,locale,translate=x=>x){
 const text=String(value??"").trim();if(!text||(locale!=="en"&&locale!=="ja"))return "";
 for(const [re,en,ja] of T){const m=text.match(re);if(m){const out=locale==="en"?en:ja;return out.replace(/\$(\d)/g,(_,i)=>translate(m[Number(i)]||""))}}
 return ""
}
