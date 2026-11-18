// Shared phrase recognisers for typed actions the Engine can resolve without AI.
// Used by the game engine (to resolve them) and by the AI client fast path (so they never wait for AI).
const NUM={零:0,〇:0,一:1,兩:2,两:2,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
function chineseNumber(raw){
 const s=String(raw||"");if(/^\d+(?:\.\d+)?$/.test(s))return Number(s);
 if(!s||![...s].every(c=>c in NUM))return null;
 if(s.includes("十")){const [a,b]=s.split("十");return (a?NUM[a]:1)*10+(b?NUM[b]:0)}
 return [...s].reduce((n,c)=>n*10+NUM[c],0)
}
const EN_NUM={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twenty:20,thirty:30,forty:40,fifty:50};
// Minutes named in the text ("一個小時", "半小時", "一個半小時", "30分鐘", "an hour", "half an hour", "20 minutes"), or null.
export function parseDurationMinutes(text){
 const q=String(text||"");
 if(/半(?:個)?(?:小時|鐘頭)|half an? hour|半時間/i.test(q)&&!/[一二兩两三四五六七八九十\d]\s*(?:個)?半(?:個)?(?:小時|鐘頭)/.test(q))return 30;
 let m=q.match(/([\d一二兩两三四五六七八九十]+)\s*(?:個)?(半)?\s*(?:小時|鐘頭|钟头|小时)/u);if(m){const n=chineseNumber(m[1]);if(n!=null)return Math.round(n*60+(m[2]?30:0))}
 m=q.match(/([\d一二兩两三四五六七八九十]+)\s*(?:分鐘|分钟|分(?![享配別别]))/u);if(m){const n=chineseNumber(m[1]);if(n!=null)return Math.round(n)}
 m=q.match(/(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty)\s+(hours?|hrs?|minutes?|mins?)\b/i);if(m){const n=EN_NUM[m[1].toLowerCase()]??Number(m[1]);if(Number.isFinite(n))return Math.round(/^h/i.test(m[2])?n*60:n)}
 m=q.match(/(\d+)\s*(?:時間|分)(?:ほど|間)?/u);if(m&&/時間/.test(q))return Number(m[1])*60;
 return null
}
const END=/[。.!！~～]*$/;
// "休息", "睡一覺", "睡一晚", "紮營到天亮", "在這裡過夜", "rest", "sleep until morning", "camp for the night"…
export const REST_COMMAND=/^(?:請|我要|我想|我)?(?:先)?(?:(?:在(?:這裡|这里|此|原地|路邊|路边)|就地|找個地方|找个地方|找地方)?(?:好好)?(?:休息|歇息|歇一下|睡眠|睡覺|睡觉|睡一覺|睡一觉|睡個覺|睡个觉|睡一晚|睡一夜|睡到天亮|睡到早上|小睡|午睡|打個盹|打个盹|紮營|扎营|露營|露营|過夜|过夜)(?:一下|一會兒?|一会儿?|一陣子?|一阵子?|片刻|吧|一晚|一夜|一整晚|過夜|过夜|到天亮|到早上|到明天早上|休息)?)$/u;
export const REST_COMMAND_EN=/^(?:let'?s |i )?(?:rest|sleep|camp|nap|take a nap|take a rest|go to sleep|get some sleep|make camp|set up camp|sleep (?:until|till) (?:morning|dawn)|rest (?:for )?(?:the|a) night|camp (?:for|until|till) (?:the night|dawn|morning)|sleep for the night|stay the night here)$/i;
export function isRestCommand(value){const q=String(value||"").trim().replace(END,"");return REST_COMMAND.test(q)||REST_COMMAND_EN.test(q)}
// Minutes a typed rest takes: a nap or camp break is short, sleeping or "until dawn" covers the night.
export function restMinutes(value,clock={}){
 const q=String(value||"");
 if(/小睡|午睡|打個盹|打个盹|nap/i.test(q))return 60;
 if(/天亮|早上|明天|dawn|morning/i.test(q)){const hour=Number(clock.hour)||0,minute=Number(clock.minute)||0,now=hour*60+minute,target=6*60;let wait=(target-now+1440)%1440;if(wait<240)wait=Math.max(wait,480);return Math.min(720,wait)}
 if(/睡|過夜|过夜|一晚|一夜|整晚|sleep|night/i.test(q))return 480;
 if(/紮營|扎营|露營|露营|camp/i.test(q))return 60;
 return 120
}
// "等一個小時", "在這裡等半小時", "稍等一下", "wait an hour".
export const WAIT_COMMAND=/^(?:請|我)?(?:先)?(?:在(?:這裡|这里|此|原地|門口|门口)[^，。,]{0,4})?(?:等待|等候|等著|等着|等|稍等|待著|待着|待在原地)(?![到至]|他|她|對方|对方)/u;
export const WAIT_COMMAND_EN=/^(?:i )?(?:wait|stay put|wait here|wait around)\b(?! for (?:him|her|them)\b)/i;
export function isWaitCommand(value){const q=String(value||"").trim();return WAIT_COMMAND.test(q)||WAIT_COMMAND_EN.test(q)}
// Asking the time is not a check.
export const TIME_QUESTION=/^(?:請問)?(?:現在|现在|目前|這時|这时)?(?:是)?(?:幾點|几点|甚麼時候|什麼時候|什么时候|甚麼時間|什麼時間|什么时间|幾點鐘|几点钟)(?:了)?(?:呢)?[？?。]*$|^(?:看看|確認|确认|查看)?(?:現在|现在|目前)?(?:的)?(?:時間|时间)[？?。]*$|^what(?:'s| is) the time|^what time is it|^(?:check|look at) the time/i;
export function isTimeQuestion(value){return TIME_QUESTION.test(String(value||"").trim())}
// Writing in a notebook is bookkeeping, not a check.
export const NOTE_COMMAND=/^(?:我)?(?:把[^，。]{1,30})?(?:寫|写|記|记|做|整理)(?:下|一下|一些)?(?:筆記|笔记|紀錄|纪录|記錄|记录|備忘|备忘)|^(?:記下|记下|寫下|写下)|^(?:take|write|make|jot down)(?: down)? (?:some |a )?notes?\b|^(?:write|jot) (?:it|this|that) down/i;
export function isNoteCommand(value){return NOTE_COMMAND.test(String(value||"").trim())}
// Companions by typing: "邀請瑪爾塔同行", "請歐倫加入隊伍", "接受莉瑟的同行提議"; "讓歐倫離隊", "和莉瑟分開行動".
export const COMPANION_INVITE=/同行|一起走|一起去|一起冒險|一起冒险|加入(?:我的)?(?:隊伍|队伍|旅程|隊|队)|跟我走|跟我一起|當(?:我的)?同伴|当(?:我的)?同伴|入隊|入队|\b(?:invite|ask)\b.*\b(?:join|along|come with)\b|\bjoin (?:me|my party|the party)\b/i;
export const COMPANION_LEAVE=/離隊|离队|離開(?:隊伍|队伍|我的隊伍)|离开(?:队伍|我的队伍)|退出(?:隊伍|队伍)|分開行動|分开行动|分頭行動|分头行动|暫時離開|暂时离开|\bdismiss\b|\bpart ways\b|\bleave (?:the|my) party\b/i;
export function companionRequest(value){const q=String(value||"").trim();if(!q||/[?？]|嗎|吗|要不要|是否|如果|假如|\bif\b|\bwhether\b/i.test(q))return null;if(COMPANION_LEAVE.test(q))return "LEAVE";if(COMPANION_INVITE.test(q))return "INVITE";return null}
