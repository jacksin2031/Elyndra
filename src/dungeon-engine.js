import {discoverHistoryEvidence} from "./world-history.js?v=57025";
import {ensureSurvival} from "./survival-engine.js?v=57025";
import {evaluateQuestEvidence,progressSideQuest,ensureQuestProgress} from "./quest-engine.js?v=61033";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return Math.abs(h)};
const uid=p=>p+"-"+(crypto.randomUUID?.()||Math.random().toString(36).slice(2));
function currentLocation(state){const name=String(state.player?.location||"");return (state.world?.registry?.locations||[]).find(x=>x.name===name)||null}
function eligible(loc){return Boolean(loc&&/遺跡|廢墟|洞|地城|地下|塔|神殿|墓|迷宮|ruin|cave|dungeon|tower|temple|crypt|maze/i.test((loc.type||"")+" "+(loc.description||"")))}
// A ruin's rooms hold evidence of the history tied to that ruin: its own historyRefs first, then history that names it, then its region.
function historyFor(state,loc){const rows=state.world?.history||[],refs=new Set(loc?.historyRefs||[]),own=rows.filter(x=>refs.has(x.id));if(own.length)return own[0];const named=rows.filter(x=>loc?.name&&[x.title,x.summary,x.description,...(x.locations||[]),...(x.places||[])].some(v=>typeof v==="string"&&v.includes(loc.name)));if(named.length)return named[0];const regional=rows.filter(x=>(x.regions||[]).some(r=>r===loc.region||loc.description?.includes(r)));const pool=regional.length?regional:rows;return pool.length?pool[hash(loc.id+"|history")%pool.length]:null}
function roomName(loc,index){const names=["外圍入口","殘存通道","封閉內層","核心遺構","深層斷面"];return (loc.name||"未知遺跡")+" · "+names[index]}
function buildSite(state,loc){
 const count=4+(hash(loc.id+"|rooms")%2),history=historyFor(state,loc),rooms=[];
 for(let i=0;i<count;i++)rooms.push({id:"ROOM-"+hash(loc.id+"|"+i),name:roomName(loc,i),depth:i,hazard:clamp(1+(hash(loc.id+"|hazard|"+i)%5),1,5),visited:false,cleared:false,lootTaken:false,historyId:i===count-1||i===2?history?.id||null:null,artifactLabel:history?("與「"+history.title+"」相關的殘留證據"):"無法立即辨識的異世界遺物",connections:[]});
 for(let i=0;i<count-1;i++){rooms[i].connections.push(rooms[i+1].id);rooms[i+1].connections.push(rooms[i].id)}
 if(count>4){rooms[1].connections.push(rooms[3].id);rooms[3].connections.push(rooms[1].id)}
 return {id:"SITE-"+hash(loc.id),locationId:loc.id,name:loc.name+"探索區",status:"ACTIVE",currentRoomId:rooms[0].id,rooms,createdDay:state.world.state.day,completedDay:null}
}
export function ensureDungeonSites(state){
 state.world.dungeons??={version:1,sites:[]};const d=state.world.dungeons;d.sites=Array.isArray(d.sites)?d.sites:[];
 for(const loc of state.world?.registry?.locations||[])if(eligible(loc)&&!d.sites.some(s=>s.locationId===loc.id))d.sites.push(buildSite(state,loc));
 return d
}
export function currentDungeon(state){const loc=currentLocation(state);if(!loc)return null;return ensureDungeonSites(state).sites.find(s=>s.locationId===loc.id&&s.status!=="SEALED")||null}
function room(site){return site.rooms.find(r=>r.id===site.currentRoomId)||site.rooms[0]}
const DEEPER_RE=/深入|深處|深处|往深|更深|往裡|往里|前進|前进|deeper|further in|go deep|奥へ|深部/i,BACK_RE=/往回走|退回|返回入口|回到入口|撤回|折返|go back|head back|retreat|back to the entrance|引き返|戻る/i;
function shortName(name){return String(name||"").split(" · ").pop()}
function moveRequested(site,label){
 const q=String(label||""),cur=site.rooms.find(r=>r.id===site.currentRoomId)||site.rooms[0],links=site.rooms.filter(r=>r.connections.includes(site.currentRoomId));
 const named=links.find(r=>q.includes(r.name))||links.find(r=>{const s=shortName(r.name);return s.length>=2&&q.includes(s)});if(named)return named;
 if(site.rooms.some(r=>r!==cur&&(q.includes(r.name)||(shortName(r.name).length>=2&&q.includes(shortName(r.name))))))return null;
 const d=Number(cur?.depth)||0;
 if(BACK_RE.test(q))return links.filter(r=>(Number(r.depth)||0)<d).sort((a,b)=>b.depth-a.depth)[0]||null;
 if(DEEPER_RE.test(q))return links.filter(r=>(Number(r.depth)||0)>d).sort((a,b)=>Number(a.visited)-Number(b.visited)||a.depth-b.depth)[0]||null;
 return null
}
// Evidence dug out of a ruin counts toward active quests without waiting for AI: keyword matches first,
// then any active quest set at this ruin advances once per room that yields evidence.
function advanceRuinQuests(state,site,target,history,loot){
 if(!history&&!loot)return [];const before=new Map(ensureQuestProgress(state).map(q=>[q.id,Number(q.progress)||0]));
 const h=(state.world?.history||[]).find(x=>x.id===(history?.historyId||target.historyId));
 evaluateQuestEvidence(state,[history?.title,history?.text,h?.title,h?.summary,loot?.name].filter(Boolean).join(" "),{source:"ENGINE_EVENT"});
 for(const q of ensureQuestProgress(state)){if(q.status!=="ACTIVE"||q.known!==true||q.locationId!==site.locationId||(Number(q.progress)||0)>(before.get(q.id)||0))continue;progressSideQuest(state,q.id,"遺跡證據："+target.name)}
 return ensureQuestProgress(state).filter(q=>(Number(q.progress)||0)>(before.get(q.id)||0)).map(q=>({questId:q.id,title:q.title,progress:q.progress,status:q.status}))
}
export function exploreDungeon(state,label,roll){
 const site=currentDungeon(state);if(!site||!/探索|深入|深處|深处|進入|进入|搜尋|搜索|搜查|翻找|調查|调查|打開|前進|前进|往回走|退回|返回入口|折返|explore|enter|search|investigate|open|advance|deeper|go back|retreat|調べ|奥へ|引き返|戻る/i.test(String(label||"")))return null;
 const current=room(site),requested=moveRequested(site,label);if(requested&&roll?.success!==false)site.currentRoomId=requested.id;
 const target=room(site),beforeVisited=target.visited;target.visited=true;let history=null,loot=null,hazardDamage=0;
 if(roll?.success!==false){target.cleared=true;if(target.historyId&&!target.evidenceRecovered){history=discoverHistoryEvidence(state,target.historyId,{type:"ARCHAEOLOGY",siteId:site.id,roomId:target.id,label:target.artifactLabel});target.evidenceRecovered=Boolean(history)}
  if(!target.lootTaken&&target.depth>0&&(hash(target.id+"|loot")%3===0)){loot={id:uid("ART"),name:target.artifactLabel,description:"從 "+target.name+" 中取得的實體遺物；它的價值與用途還有待查明。",identified:false,source:"DUNGEON",historyId:target.historyId||null};state.inventory.push(loot);target.lootTaken=true}
 }else{const danger=target.hazard;hazardDamage=Math.max(1,danger+Math.floor(danger/2));state.player.hp=Math.max(1,(Number(state.player.hp)||1)-hazardDamage);ensureSurvival(state).injury=clamp(ensureSurvival(state).injury+danger*2,0,100)}
 const allCleared=site.rooms.every(r=>r.cleared);if(allCleared&&!site.completedDay){site.status="CLEARED";site.completedDay=state.world.state.day}
 const summary=roll?.success===false?"探索受到遺構本身的危險阻礙。":history?"你在遺構中取得了可驗證的歷史證據。":loot?"你在遺構中找到一件持久存在的遺物。":beforeVisited?"你再次檢查已走過的區域，沒有找到新的東西。":"你將這個空間正式納入已探索的遺構地圖。";
 // The turn text names the room, what was found, and any hurt taken, so the player can follow the map without AI.
 const where=target.id!==current.id?`你來到「${shortName(target.name)}」。`:`你在「${shortName(target.name)}」仔細搜索。`,found=roll?.success===false?`遺構的危險阻礙了你。你受了傷（生命 -${hazardDamage}）。`:[history?"你在遺構中取得了可驗證的歷史證據。":"",loot?`你在遺構中找到一件持久存在的遺物：${/[「」]/.test(loot.name)?loot.name:"「"+loot.name+"」"}。`:"",!history&&!loot?(beforeVisited?"你再次檢查已走過的區域，沒有找到新的東西。":"你將這個空間正式納入已探索的遺構地圖。"):""].filter(Boolean).join(""),cleared=site.status==="CLEARED"&&site.completedDay===state.world.state.day&&allCleared?"這座遺構的每個區域都已探索完畢。":"";
 const questProgress=roll?.success===false?[]:advanceRuinQuests(state,site,target,history,loot);
 const text=where+found+cleared+(questProgress.length?`委託「${questProgress.map(x=>x.title).join("」「")}」有了進展。`:"");
 const ev={id:uid("EV"),type:"DUNGEON_EXPLORE",visibility:"PLAYER_KNOWN",siteId:site.id,roomId:target.id,summary,text,day:state.world.state.day,at:Date.now()};state.events.push(ev);return {handled:true,siteId:site.id,roomId:target.id,roomName:target.name,moved:target.id!==current.id,history,loot,hazardDamage,status:site.status,text,questProgress}
}
export function dungeonSnapshot(state,{director=false}={}){
 const site=currentDungeon(state);if(!site)return null;const current=room(site);
 if(director)return {siteId:site.id,name:site.name,status:site.status,currentRoomId:site.currentRoomId,rooms:site.rooms.map(r=>({id:r.id,name:r.name,depth:r.depth,hazard:r.hazard,visited:r.visited,cleared:r.cleared,lootTaken:r.lootTaken,connections:[...r.connections],historyId:r.historyId}))};
 const byId=new Map(site.rooms.map(r=>[r.id,r]));
 return {name:site.name,status:site.status,currentRoom:current?.name||'',rooms:site.rooms.filter(r=>r.visited).map(r=>({name:r.name,depth:r.depth,hazard:r.hazard,visited:true,cleared:r.cleared,lootTaken:r.lootTaken,connections:[...new Set(r.connections.map(id=>{const target=byId.get(id);return target?.visited?target.name:'未探索連通區域'}).filter(Boolean))]}))}
}