// Dungeon exploration map: turns dungeonSnapshot(state,{director:true}) into a fog-of-war room map (pure render, no state writes).
const LABELS={
 "zh-Hant":{title:"地城地圖",explored:"已探索",here:"你在這裡",entrance:"入口・撤退點",core:"核心區",unknown:"未探索",hazard:"危險",cleared:"已清理",loot:"遺物已取",evidence:"找到線索",searchHere:"搜索這裡",deeper:"往深處",back:"退回",exploreTo:"前往",status:{ACTIVE:"探索中",CLEARED:"已完全探索",SEALED:"已封印"},hint:"點相鄰的房間前往；失敗時會觸發陷阱。",verbs:{explore:"探索{room}",search:"搜索{room}"}},
 "zh-Hans":{title:"地城地图",explored:"已探索",here:"你在这里",entrance:"入口・撤退点",core:"核心区",unknown:"未探索",hazard:"危险",cleared:"已清理",loot:"遗物已取",evidence:"找到线索",searchHere:"搜索这里",deeper:"往深处",back:"退回",exploreTo:"前往",status:{ACTIVE:"探索中",CLEARED:"已完全探索",SEALED:"已封印"},hint:"点相邻的房间前往；失败时会触发陷阱。",verbs:{explore:"探索{room}",search:"搜索{room}"}},
 en:{title:"Dungeon map",explored:"Explored",here:"You are here",entrance:"Entrance · way out",core:"Core",unknown:"Unexplored",hazard:"Danger",cleared:"Cleared",loot:"Relic taken",evidence:"Clue found",searchHere:"Search here",deeper:"Go deeper",back:"Go back",exploreTo:"Go to",status:{ACTIVE:"Exploring",CLEARED:"Fully explored",SEALED:"Sealed"},hint:"Tap a connected room to move; a failed roll springs its trap.",verbs:{explore:"Explore {room}",search:"Search {room}"}},
 ja:{title:"ダンジョンマップ",explored:"探索済み",here:"現在地",entrance:"入口・脱出地点",core:"最深部",unknown:"未探索",hazard:"危険",cleared:"踏破",loot:"遺物回収済み",evidence:"手がかり発見",searchHere:"ここを調べる",deeper:"奥へ進む",back:"引き返す",exploreTo:"移動",status:{ACTIVE:"探索中",CLEARED:"完全踏破",SEALED:"封印"},hint:"隣の部屋を選ぶと移動します。判定に失敗すると罠が作動します。",verbs:{explore:"{room}へ進んで探索する",search:"{room}を調べて探索する"}}
};
const defaultEsc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function dungeonMapLabels(locale="zh-Hant"){return LABELS[locale]||LABELS["zh-Hant"]}
export function shortRoomName(name){const parts=String(name||"").split(" · ");return parts[parts.length-1]||String(name||"")}
// Action labels carry the room's short source name ("殘存通道"): dungeon-engine's moveRequested() matches it in any UI language, and narration quoting the action stays clean.
export function dungeonRoomAction(room,kind="explore",locale="zh-Hant"){const v=dungeonMapLabels(locale).verbs;return (kind==="search"?v.search:v.explore).replace("{room}",shortRoomName(room?.name))}
// Room one step deeper (unvisited first) or one step back toward the entrance, matching dungeon-engine moveRequested().
export function dungeonStepTarget(site,direction="deeper"){const rooms=site?.rooms||[],cur=rooms.find(r=>r.id===site?.currentRoomId)||rooms[0];if(!cur)return null;const links=rooms.filter(r=>(cur.connections||[]).includes(r.id)),d=Number(cur.depth)||0;if(direction==="back")return links.filter(r=>(Number(r.depth)||0)<d).sort((a,b)=>b.depth-a.depth)[0]||null;return links.filter(r=>(Number(r.depth)||0)>d).sort((a,b)=>Number(a.visited)-Number(b.visited)||a.depth-b.depth)[0]||null}
export function dungeonMapModel(site,{locale="zh-Hant"}={}){
 if(!site||!Array.isArray(site.rooms)||!site.rooms.length)return null;
 const L=dungeonMapLabels(locale),rooms=site.rooms,current=rooms.find(r=>r.id===site.currentRoomId)||rooms[0],maxDepth=Math.max(...rooms.map(r=>Number(r.depth)||0));
 const adjacent=new Set(current.connections||[]);
 const seenRoom=r=>Boolean(r.visited||r.id===current.id||(Number(r.depth)||0)===0),visible=rooms.filter(r=>seenRoom(r)||adjacent.has(r.id));
 const nodes=visible.map(r=>{const known=seenRoom(r),depth=Number(r.depth)||0;return {id:String(r.id),name:known?String(r.name):"",depth,known,current:r.id===current.id,adjacent:adjacent.has(r.id),hazard:known?Math.max(0,Math.min(5,Number(r.hazard)||0)):0,cleared:Boolean(r.cleared),lootTaken:Boolean(r.lootTaken),evidence:Boolean(r.evidenceRecovered),entrance:depth===0,core:known&&depth===maxDepth&&maxDepth>0}});
 const ids=new Set(nodes.map(n=>n.id)),seen=new Set(),edges=[];
 for(const r of visible)for(const to of r.connections||[]){if(!ids.has(to))continue;const key=[r.id,to].sort().join("|");if(seen.has(key))continue;seen.add(key);const a=nodes.find(n=>n.id===r.id),b=nodes.find(n=>n.id===to);if(a.known||b.known)edges.push({from:a.id,to:b.id,known:a.known&&b.known})}
 const exploredCount=rooms.filter(r=>r.visited).length,cur=nodes.find(n=>n.current);
 const deeperOpen=rooms.some(r=>adjacent.has(r.id)&&(Number(r.depth)||0)>(Number(current.depth)||0)),backOpen=rooms.some(r=>adjacent.has(r.id)&&(Number(r.depth)||0)<(Number(current.depth)||0));
 return {name:String(site.name||"").replace(/\s*探索區$/,""),status:String(site.status||"ACTIVE"),statusLabel:L.status[site.status]||String(site.status||""),labels:L,locale,nodes,edges,current:cur,explored:exploredCount,total:rooms.length,deeperOpen,backOpen};
}
export function renderDungeonMap(model,{esc=defaultEsc,translate=x=>x}={}){
 if(!model)return "";const L=model.labels,t=v=>esc(translate(String(v??"")));
 const depths=[...new Set(model.nodes.map(n=>n.depth))].sort((a,b)=>a-b),col=new Map(depths.map((d,i)=>[d,i])),W=Math.max(2,depths.length)*110,H=132,pos=new Map(model.nodes.map(n=>[n.id,{x:55+col.get(n.depth)*110,y:58}]));
 const edge=e=>{const a=pos.get(e.from),b=pos.get(e.to),skip=Math.abs(col.get(model.nodes.find(n=>n.id===e.from).depth)-col.get(model.nodes.find(n=>n.id===e.to).depth))>1;return skip?`<path class="dmap-edge${e.known?"":" is-fog"}" d="M${a.x} ${a.y-24} Q${(a.x+b.x)/2} ${a.y-64} ${b.x} ${b.y-24}"/>`:`<line class="dmap-edge${e.known?"":" is-fog"}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`};
 const clip=v=>{const max=/[\u3000-\u9fff]/.test(v)?8:16;return v.length>max?v.slice(0,max-1)+"…":v};
 const node=n=>{const p=pos.get(n.id),cls=["dmap-node",n.current?"is-current":"",n.known?"":"is-fog",n.adjacent&&!n.current?"is-adjacent":"",n.cleared?"is-cleared":"",n.core?"is-core":"",n.entrance?"is-entrance":""].filter(Boolean).join(" ");
  const icon=n.current?"◆":!n.known?"?":n.core?"♛":n.entrance?"⇱":n.cleared?"✓":"·";
  const pips=n.known&&n.hazard?`<text class="dmap-hazard" x="${p.x}" y="${p.y+52}">${"▲".repeat(n.hazard)}</text>`:"";
  const name=n.known?shortRoomName(translate(n.name)):L.unknown;
  const act=n.adjacent&&!n.current?` data-dungeon-room="${esc(n.id)}" role="button" tabindex="0" aria-label="${esc(L.exploreTo)}：${esc(name)}"`:` aria-label="${esc(name)}"`;
  return `<g class="${cls}"${act}><circle cx="${p.x}" cy="${p.y}" r="22"/><text class="dmap-icon" x="${p.x}" y="${p.y+6}">${icon}</text><text class="dmap-name" x="${p.x}" y="${p.y+38}">${esc(clip(name))}</text>${pips}</g>`};
 const c=model.current,flags=[c.entrance?L.entrance:"",c.core?L.core:"",c.cleared?L.cleared:"",c.lootTaken?L.loot:"",c.evidence?L.evidence:""].filter(Boolean);
 return `<section class="dungeon-map" aria-label="${esc(L.title)}"><header class="dmap-top"><strong>${t(model.name)}</strong><span class="dmap-title">${esc(L.title)}</span><span class="dmap-status">${esc(model.statusLabel)}</span><span class="dmap-count">${esc(L.explored)} ${model.explored}/${model.total}</span></header><svg class="dmap-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(L.title)}">${model.edges.map(edge).join("")}${model.nodes.map(node).join("")}</svg><div class="dmap-room"><span class="dmap-here">${esc(L.here)}</span><strong>${t(c.name)}</strong>${c.hazard?`<span class="dmap-danger" aria-label="${esc(L.hazard)} ${c.hazard}/5">${esc(L.hazard)} ${"▲".repeat(c.hazard)}${"△".repeat(5-c.hazard)}</span>`:""}${flags.length?`<span class="dmap-flags">${flags.map(f=>`<i>${esc(f)}</i>`).join("")}</span>`:""}</div><div class="dmap-actions"><button type="button" data-dungeon-action="search">${esc(L.searchHere)}</button>${model.deeperOpen?`<button type="button" data-dungeon-action="deeper">${esc(L.deeper)}</button>`:""}${model.backOpen?`<button type="button" data-dungeon-action="back">${esc(L.back)}</button>`:""}</div><small class="dmap-hint">${esc(L.hint)}</small></section>`;
}
