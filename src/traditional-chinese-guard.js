import {toTraditionalChinese} from "./v0594-static-i18n.js?v=61022";
const SIMPLIFIED_TO_TRADITIONAL=Object.freeze({
 "严":"嚴","为":"為","争":"爭","仅":"僅","仪":"儀","会":"會","冻":"凍","则":"則","剧":"劇","动":"動","区":"區","压":"壓","发":"發","变":"變","听":"聽","响":"響","围":"圍","垄":"壟","垒":"壘","声":"聲","夹":"夾","夺":"奪","实":"實","对":"對","导":"導","尘":"塵","尝":"嘗","层":"層","属":"屬","峡":"峽","币":"幣","废":"廢","异":"異","弃":"棄","录":"錄","战":"戰","抢":"搶","换":"換","断":"斷","无":"無","机":"機","来":"來","桥":"橋","检":"檢","气":"氣","济":"濟","浓":"濃","涟":"漣","温":"溫","灭":"滅","点":"點","烧":"燒","狭":"狹","现":"現","离":"離","称":"稱","竞":"競","筑":"築","纳":"納","线":"線","经":"經","给":"給","绝":"絕","维":"維","绿":"綠","缘":"緣","缝":"縫","缴":"繳","网":"網","肤":"膚","脉":"脈","舱":"艙","节":"節","蚀":"蝕","补":"補","视":"視","记":"記","语":"語","财":"財","货":"貨","贸":"貿","边":"邊","过":"過","运":"運","进":"進","连":"連","钉":"釘","铁":"鐵","铆":"鉚","铜":"銅","锁":"鎖","锈":"鏽","镇":"鎮","门":"門","阀":"閥","随":"隨","雾":"霧","须":"須","颗":"顆","风":"風","驱":"驅","鸣":"鳴","齿":"齒",
 "这":"這","转":"轉","询":"詢","问":"問","当":"當","轻":"輕","触":"觸","锋":"鋒","锐":"銳","缘":"緣","测":"測","质":"質","闭":"閉","监":"監","从":"從","确":"確","认":"認","详":"詳","标":"標","环":"環","参":"參","见":"見","续":"續","验":"驗","证":"證","获":"獲","长":"長","设":"設","报":"報","体":"體","统":"統","络":"絡","灵":"靈","观":"觀","级":"級","开":"開","关":"關","处":"處","应":"應","术":"術","觉":"覺","话":"話","资":"資","轮":"輪","暂":"暫","时":"時","栅":"柵","紧":"緊","简":"簡","后":"後","频":"頻","该":"該","显":"顯","侧":"側","试":"試","图":"圖","饰":"飾","艺":"藝","踪":"蹤","辆":"輛","摆":"擺","间":"間","带":"帶","并":"並","细":"細","击":"擊","积":"積","响":"響","远":"遠","内":"內","写":"寫","读":"讀","签":"簽","钟":"鐘","伤":"傷","号":"號","从":"從","复":"復","变":"變","准":"準"
});
const SIMPLIFIED_CHINESE_RE=new RegExp("["+Object.keys(SIMPLIFIED_TO_TRADITIONAL).join("")+"]");
const SIMPLIFIED_CHINESE_GLOBAL_RE=new RegExp("["+Object.keys(SIMPLIFIED_TO_TRADITIONAL).join("")+ "]","g");
export const WORLD_TRADITIONAL_CHINESE_CONTRACT="所有中文文字欄位一律使用繁體中文（正體字）。JSON key、ID、enum、既有專有代碼保持原樣；人物名、地名、世界名、描述、歷史、社會、任務與建議中的中文不得使用簡體字。";
// Characters whose simplified form is also a standard Traditional character with its own meaning
// (e.g. 公里, 北斗, 余 as a surname, 准許). The broad table must leave these alone; derived from
// OpenCC STCharacters entries that list the character itself as a Traditional candidate.
const TRADITIONAL_AMBIGUOUS=new Set(Array.from("㐹亘布占幸杰佣仆雇俊凶胄划恤念咽采涂冢伙奸娘尸昆岳岩佛后栗戚舍挂拐杆杠梁朴柜僵涌准淀沈漓熏呆璇酸愈症皂朱硷棱范筑帘扎彩膻唇腊庵席卜芸姜荐苔苹蝎蚝蜡蔑里托注夸咨噪丰跖挽游适腌厘旋辟云秋千愿余喂斗哄郁挲棋泄埼蓑踊糖飧"));
function broadTraditional(ch,prev,next){
 if(ch==="里")return /[這那哪堡城屋房家林洞心手夜店室殿窟營帳霧水鎮街巷院廳館袋箱腦眼]/.test(prev)||/[面頭]/.test(next)?"裡":ch;
 if(TRADITIONAL_AMBIGUOUS.has(ch))return ch;
 return toTraditionalChinese(ch)
}
export function traditionalizeChineseText(value){
 const chars=Array.from(String(value??"").replace(SIMPLIFIED_CHINESE_GLOBAL_RE,(ch,index,text)=>legitimateTraditionalAmbiguousUse(text,index,ch)?ch:SIMPLIFIED_TO_TRADITIONAL[ch]||ch));
 for(let i=0;i<chars.length;i++){const ch=chars[i];if(ch.charCodeAt(0)<0x3400)continue;chars[i]=broadTraditional(ch,chars[i-1]||"",chars[i+1]||"")}
 return chars.join("")
}
function legitimateTraditionalAmbiguousUse(text,index,ch){
 if(ch!=="后")return false;
 const around=String(text||"").slice(Math.max(0,index-2),Math.min(String(text||"").length,index+3));
 return /(?:皇后|王后|太后|后土|后羿)/.test(around)
}
export function simplifiedChineseLeak(value){
 let found=null;
 const walk=(v,path="$" )=>{if(found||v==null)return;if(typeof v==="string"){for(let i=0;i<v.length;i++){const ch=v[i];if(!SIMPLIFIED_TO_TRADITIONAL[ch]||legitimateTraditionalAmbiguousUse(v,i,ch))continue;found={character:ch,path,sample:v.slice(Math.max(0,i-20),Math.min(v.length,i+21))};break}return}if(Array.isArray(v)){for(let i=0;i<v.length;i++)walk(v[i],`${path}[${i}]`);return}if(typeof v==="object")for(const [k,x] of Object.entries(v))walk(x,`${path}.${k}`)};
 const keyWalk=(v,path="$" )=>{
  if(found||v==null)return;
  if(Array.isArray(v)){for(let i=0;i<v.length;i++)keyWalk(v[i],`${path}[${i}]`);return}
  if(typeof v!=="object")return;
  for(const [key,child] of Object.entries(v)){
   for(let i=0;i<key.length;i++){
    const ch=key[i];if(!SIMPLIFIED_TO_TRADITIONAL[ch]||legitimateTraditionalAmbiguousUse(key,i,ch))continue;
    found={character:ch,path:`${path}.[key:${key}]`,sample:key.slice(Math.max(0,i-20),Math.min(key.length,i+21))};break
   }
   if(found)return;
   keyWalk(child,`${path}.${key}`)
  }
 };
 keyWalk(value);if(found)return found;
 walk(value);return found
}
export function hasSimplifiedChineseLeak(value){return Boolean(simplifiedChineseLeak(value))}
