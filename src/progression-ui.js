import {abandonPlayerDrive,createPlayerDrive,fulfillPlayerDrive,questSnapshot,setFocusedDrive} from "./quest-engine.js?v=61034";
import {notesSnapshot,addNote,updateNote,deleteNote} from "./notes-engine.js?v=57025";
import {ensureItemRuntime,itemCategoryLabel,itemEffectText,canUseItem,craftingSnapshot} from "./item-engine.js?v=60005";
import {ensureWorldRegistry,isNpcPresent} from "./world-registry.js?v=57025";
import {saveWorldSlot,loadWorldSlot,listWorldSaves,deleteWorldSlot,exportWorld} from "./storage.js?v=60005";
import {historyClueSnapshot} from "./history-future.js?v=57025";
import {playerFutureSignals} from "./future-runtime.js?v=57025";
import {ensureKnowledgeMetadata} from "./knowledge-model.js?v=57025";

const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const $=s=>document.querySelector(s);
const qsa=s=>Array.from(document.querySelectorAll(s));

function questProgressLabel(q){
 if(q.status==="COMPLETED")return "已完成";
 const progress=Math.max(0,Number(q.progress)||0),target=Math.max(1,Number(q.target)||1),ratio=progress/target;
 return ratio<=0?"剛接下":ratio<.5?"已有線索":ratio<1?"接近收束":"等待確認"
}
function beliefLabel(value){
 return ({VERIFIED:"已確認",CORROBORATED:"多方吻合",SUPPORTED:"有佐證",DISPUTED:"說法矛盾",UNCONFIRMED:"未證實"})[String(value||"").toUpperCase()]||"未證實"
}
function evidenceLabel(value){
 return ({TESTIMONY:"口述",DOCUMENT:"文書",OBSERVATION:"親眼觀察",ARTIFACT:"實物"})[String(value||"").toUpperCase()]||"來源未明"
}
function clueStatusLabel(value){
 return ({VERIFIED:"已確認",CORROBORATED:"已有互相印證的證據",DISCOVERED:"已發現但仍未證實",UNDISCOVERED:"尚未發現"})[String(value||"").toUpperCase()]||"仍待確認"
}
export function openJournalUI(state,openModal,persist,section="quests"){
 const qs=questSnapshot(state),notes=notesSnapshot(state),knowledge=ensureKnowledgeMetadata(state),mysteries=historyClueSnapshot(state,{knownOnly:true}),signals=playerFutureSignals(state,16).slice().reverse();
 let tabs='<div class="settings-actions"><button class="'+(section==="quests"?"primary":"ghost")+'" data-journal-section="quests">旅途</button><button class="'+(section==="mysteries"?"primary":"ghost")+'" data-journal-section="mysteries">未解之謎</button><button class="'+(section==="knowledge"?"primary":"ghost")+'" data-journal-section="knowledge">線索</button><button class="'+(section==="rumors"?"primary":"ghost")+'" data-journal-section="rumors">傳聞與徵兆</button><button class="'+(section==="notes"?"primary":"ghost")+'" data-journal-section="notes">我的筆記</button></div>';
 let body="";
 if(section==="quests"){
  const side=qs.side||[],drives=qs.drives?.active||[],archive=qs.drives?.archive||[],typeLabel={PERSONAL:"個人追求",RELATIONSHIP:"人物關係",WORLD:"世界立場",MYSTERY:"未解之謎"};
  const driveCards=drives.map(d=>'<div class="lore-item"><small>'+esc(typeLabel[d.type]||d.type)+(d.focused?' · FOCUS':'')+' · '+d.progress+'/'+d.target+'</small><h3>'+esc(d.title)+'</h3><p>'+esc(d.description||"這是你自己決定要追下去的事情。")+'</p>'+(d.evidence?.length?'<small>最近進展：'+esc(d.evidence.at(-1).summary)+'</small>':'<small>還沒有足夠相關的經歷形成進展。</small>')+'<div class="settings-actions"><button class="'+(d.focused?'primary':'ghost')+'" data-drive-focus="'+esc(d.id)+'" '+(d.focused?'disabled':'')+'>'+(d.focused?'目前聚焦':'設為聚焦')+'</button><button class="secondary" data-drive-fulfill="'+esc(d.id)+'" '+(d.status==="READY"?'':'disabled')+'>確認告一段落</button><button class="ghost danger-ghost" data-drive-abandon="'+esc(d.id)+'">暫時放下</button></div></div>').join("");
  const archiveCards=archive.slice().reverse().slice(0,4).map(d=>'<div class="lore-item"><small>'+(d.status==="FULFILLED"?'已告一段落':'已放下')+' · '+esc(typeLabel[d.type]||d.type)+'</small><h3>'+esc(d.title)+'</h3></div>').join("");
  body='<form id="driveForm" class="settings-grid"><label>牽掛類型<select id="driveType"><option value="PERSONAL">個人追求</option><option value="RELATIONSHIP">人物關係</option><option value="WORLD">世界立場</option><option value="MYSTERY">未解之謎</option></select></label><label>你想追求甚麼<input id="driveTitle" maxlength="120" required placeholder="例如：找到失蹤的妹妹"></label><label class="full">為甚麼／要怎樣才算有進展<textarea id="driveDescription" maxlength="360" placeholder="用你自己的話記下這份牽掛"></textarea></label><button class="primary" type="submit">加入我的牽掛</button></form>';
  body+='<div class="lore-list">'+(driveCards||'<div class="lore-item"><p>你還沒有指定自己的長期牽掛。世界會繼續運作，但不會自動替你決定人生主線。</p></div>');
  body+='<div class="lore-item"><small>世界主線 · 世界會自行推進</small><h3>'+esc(qs.scaffold?.title||qs.main.title)+'</h3><p>'+((qs.scaffold?.objectives||qs.main.objectives||[]).map(esc).join("<br>")||"世界目前沒有明顯危機壓力。")+'</p><small>這不是你的強制主線；你可以介入、忽略、延後或以其他目標生活。</small></div>';
  body+=side.map(q=>'<div class="lore-item"><small>'+esc(questProgressLabel(q))+'</small><h3>'+esc(q.title)+'</h3><p>'+esc(q.objective||"")+'</p></div>').join("");
  if(!side.length)body+='<div class="lore-item"><p>目前沒有其他已答應處理的事情。</p></div>';
  if(archiveCards)body+='<details><summary>已收束／已放下的牽掛</summary>'+archiveCards+'</details>';
  body+='</div>';
 }else if(section==="mysteries"){
  body='<div class="lore-list">'+(mysteries.map(group=>'<div class="lore-item"><small>未解之謎</small><h3>'+esc(group.title)+'</h3>'+(group.clues.map(c=>'<p>• '+esc(c.hint)+'<br><small>'+esc(clueStatusLabel(c.status))+'</small></p>').join("")||'<p>你只知道這件事存在，還沒有摸到任何可靠線索。</p>')+'</div>').join("")||'<div class="lore-item"><p>你還沒有遇到足以形成「未解之謎」的可靠線索。</p></div>')+'</div>';
 }else if(section==="knowledge"){
  body='<div class="lore-list">'+(knowledge.slice().reverse().map(x=>'<div class="lore-item"><small>'+esc(evidenceLabel(x.evidenceType))+' · '+esc(beliefLabel(x.beliefState||x.status))+'</small><h3>'+esc(x.title)+'</h3><p>'+esc(x.text)+'</p></div>').join("")||'<div class="lore-item"><p>手帳裡還沒有值得保留的異世界線索。</p></div>')+'</div>';
 }else if(section==="rumors"){
  body='<div class="lore-list">'+(signals.map(x=>'<div class="lore-item"><small>DAY '+esc(x.day)+' · '+(x.visibility==="RUMOR"?"聽來的傳聞":"親眼可察覺的徵兆")+'</small><p>'+esc(x.summary)+'</p></div>').join("")||'<div class="lore-item"><p>最近沒有明顯到值得記下的世界徵兆。</p></div>')+'</div>';
 }else{
  body='<form id="noteForm" class="settings-grid"><label>標題<input id="noteTitle" maxlength="120" placeholder="例如：進入古塔前要準備的東西"></label><label class="full">內容<textarea id="noteText" maxlength="2000" placeholder="自由記錄自己的推理、懷疑或待辦事項"></textarea></label><button class="primary" type="submit">記下來</button></form>';
  body+='<div class="lore-list">'+(notes.map(n=>'<div class="lore-item"><small>DAY '+n.day+' · '+esc(n.location||"未知地點")+'</small><h3>'+esc(n.title)+'</h3><p>'+esc(n.text)+'</p><div class="settings-actions"><button class="ghost" data-note-edit="'+esc(n.id)+'">修改</button><button class="ghost danger-ghost" data-note-delete="'+esc(n.id)+'">撕掉</button></div></div>').join("")||'<div class="lore-item"><p>你還沒有寫下私人筆記。</p></div>')+'</div>';
 }
 openModal('<div class="eyebrow">TRAVEL JOURNAL</div><h2>旅途手帳</h2><p class="muted">這裡只保留你能知道、聽到、親眼看見或自己推理出的內容；世界內部數值與隱藏狀態不會出現在手帳。</p>'+tabs+body);
 qsa("#modalContent [data-journal-section]").forEach(b=>b.onclick=()=>openJournalUI(state,openModal,persist,b.dataset.journalSection));
 $("#driveForm")?.addEventListener("submit",async e=>{e.preventDefault();const r=createPlayerDrive(state,{type:$("#driveType")?.value,title:$("#driveTitle")?.value,description:$("#driveDescription")?.value,focus:true});if(!r.ok){alert(r.reason==="DUPLICATE"?"這份牽掛已經在進行中。":r.reason==="ACTIVE_LIMIT"?"同時最多保留 8 份進行中的牽掛。":"請先寫下你真正想追求的事情。");return}await persist();openJournalUI(state,openModal,persist,"quests")});
 qsa("#modalContent [data-drive-focus]").forEach(b=>b.onclick=async()=>{if(setFocusedDrive(state,b.dataset.driveFocus)){await persist();openJournalUI(state,openModal,persist,"quests")}});
 qsa("#modalContent [data-drive-fulfill]").forEach(b=>b.onclick=async()=>{const r=fulfillPlayerDrive(state,b.dataset.driveFulfill);if(r.ok){await persist();openJournalUI(state,openModal,persist,"quests")}});
 qsa("#modalContent [data-drive-abandon]").forEach(b=>b.onclick=async()=>{if(!confirm("暫時放下這份牽掛？它不會被刪除，仍會保留在旅途紀錄。"))return;if(abandonPlayerDrive(state,b.dataset.driveAbandon)){await persist();openJournalUI(state,openModal,persist,"quests")}});
 $("#noteForm")?.addEventListener("submit",async e=>{e.preventDefault();const r=addNote(state,{title:$("#noteTitle")?.value,text:$("#noteText")?.value});if(!r.ok)return;await persist();openJournalUI(state,openModal,persist,"notes")});
 qsa("#modalContent [data-note-delete]").forEach(b=>b.onclick=async()=>{deleteNote(state,b.dataset.noteDelete);await persist();openJournalUI(state,openModal,persist,"notes")});
 qsa("#modalContent [data-note-edit]").forEach(b=>b.onclick=async()=>{const note=(state.notes||[]).find(x=>x.id===b.dataset.noteEdit);if(!note)return;const title=prompt("筆記標題",note.title);if(title==null)return;const text=prompt("筆記內容",note.text);if(text==null)return;updateNote(state,note.id,{title,text});await persist();openJournalUI(state,openModal,persist,"notes")})
}

export function openInventoryUI(state,openModal,persist,runAction,{category="ALL",mode="items"}={}){
 ensureItemRuntime(state);
 const categories=["ALL","CONSUMABLE","MATERIAL","TOOL","EQUIPMENT","KEY","QUEST","ARTIFACT"];
 const items=state.inventory.filter(x=>category==="ALL"||x.category===category);
 const present=ensureWorldRegistry(state).npcs.filter(n=>n.known===true&&n.encountered===true&&isNpcPresent(state,n));
 let tabs='<div class="settings-actions"><button class="'+(mode==="items"?"primary":"ghost")+'" data-inventory-mode="items">物品</button><button class="'+(mode==="craft"?"primary":"ghost")+'" data-inventory-mode="craft">合成</button></div>';
 let body="";
 if(mode==="items"){
  const filters='<div class="settings-actions">'+categories.map(k=>'<button class="'+(category===k?"primary":"ghost")+'" data-item-category="'+k+'">'+(k==="ALL"?"全部":itemCategoryLabel(k))+'</button>').join("")+'</div>';
  const cards=items.map(x=>{
   const effect=itemEffectText(x),bonus=Object.entries(x.checkBonuses||{}).filter(([,v])=>Number(v)).map(([k,v])=>k+" "+(v>0?"+":"")+v).join(" · ");
   let actions='<div class="settings-actions">';
   if(canUseItem(x))actions+='<button class="primary" data-item-use="'+esc(x.id)+'">使用</button>';
   if(["TOOL","EQUIPMENT"].includes(x.category)&&Object.keys(x.checkBonuses||{}).length)actions+='<button class="'+(x.equipped?"ghost":"secondary")+'" data-item-equip="'+esc(x.id)+'">'+(x.equipped?"卸下":"裝備")+'</button>';
   actions+='</div>';
   if(present.length){
    actions+='<details><summary>向附近 NPC 展示／交付</summary><div class="settings-actions">'+present.map(n=>'<button class="ghost" data-item-show="'+esc(x.id)+'" data-npc-id="'+esc(n.id)+'">向 '+esc(n.name)+' 展示</button><button class="ghost" data-item-give="'+esc(x.id)+'" data-npc-id="'+esc(n.id)+'">交給 '+esc(n.name)+'</button>').join("")+'</div></details>';
   }
   return '<div class="lore-item"><small>'+esc(itemCategoryLabel(x.category))+(x.quantity>1?' · ×'+x.quantity:"")+(x.equipped?' · <span class="item-equipped">已裝備</span>':"")+'</small><h3>'+esc(x.name)+'</h3><p>'+esc(x.description||"暫時沒有更多描述。")+'</p>'+(effect?'<small>'+esc(effect)+'</small>':"")+(bonus?'<small>'+esc(bonus)+'</small>':"")+actions+'</div>';
  }).join("");
  body=filters+'<div class="lore-list">'+(cards||'<div class="lore-item"><p>這個分類目前沒有物品。</p></div>')+'</div>';
 }else{
  const snap=craftingSnapshot(state);
  body='<div class="lore-list">'+(snap.recipes.map(r=>{
   const need=r.inputs.map(i=>i.name+" ×"+i.quantity).join("、"),missing=(r.missing||[]).map(i=>i.name+" "+i.have+"/"+i.need).join("、");
   return '<div class="lore-item"><small>'+r.minutes+' 分鐘 · '+(r.craftable?"材料齊全":"材料不足")+'</small><h3>'+esc(r.name)+'</h3><p>'+esc(r.description||"")+'<br>材料：'+esc(need)+'<br>成品：'+esc(r.output.name)+(r.output.quantity>1?" ×"+r.output.quantity:"")+(missing?'<br><small>缺少：'+esc(missing)+'</small>':"")+'</p><button class="primary" data-craft-id="'+esc(r.id)+'" '+(r.craftable?"":"disabled")+'>製作</button></div>';
  }).join("")||'<div class="lore-item"><p>你尚未學會任何配方。</p></div>')+'</div>';
 }
 openModal('<div class="eyebrow">INVENTORY & CRAFTING</div><h2>背包</h2><p class="muted">所有使用、製作、展示與交付都會先由 AI 判斷是否合理，再由規則系統確認。</p>'+tabs+body);
 qsa("#modalContent [data-inventory-mode]").forEach(b=>b.onclick=()=>openInventoryUI(state,openModal,persist,runAction,{category,mode:b.dataset.inventoryMode}));
 qsa("#modalContent [data-item-category]").forEach(b=>b.onclick=()=>openInventoryUI(state,openModal,persist,runAction,{category:b.dataset.itemCategory,mode:"items"}));
 qsa("#modalContent [data-item-use]").forEach(b=>b.onclick=async()=>{const item=state.inventory.find(x=>x.id===b.dataset.itemUse);if(item){document.querySelector("#modal")?.classList.add("hidden");await runAction("free","使用「"+item.name+"」")}});
 qsa("#modalContent [data-craft-id]").forEach(b=>b.onclick=async()=>{const r=state.crafting.recipes.find(x=>x.id===b.dataset.craftId);if(r){document.querySelector("#modal")?.classList.add("hidden");await runAction("free","製作「"+r.name+"」")}});
 qsa("#modalContent [data-item-equip]").forEach(b=>b.onclick=async()=>{const item=state.inventory.find(x=>x.id===b.dataset.itemEquip);if(!item)return;if(!item.equipped&&state.inventory.filter(x=>x.equipped===true).length>=2){alert("最多同時裝備 2 件具判定加成的工具。");return}item.equipped=!item.equipped;await persist();openInventoryUI(state,openModal,persist,runAction,{category,mode:"items"})});
 qsa("#modalContent [data-item-show]").forEach(b=>b.onclick=async()=>{const item=state.inventory.find(x=>x.id===b.dataset.itemShow),npc=ensureWorldRegistry(state).npcs.find(x=>x.id===b.dataset.npcId);if(item&&npc){document.querySelector("#modal")?.classList.add("hidden");await runAction("free","向「"+npc.name+"」展示「"+item.name+"」")}});
 qsa("#modalContent [data-item-give]").forEach(b=>b.onclick=async()=>{const item=state.inventory.find(x=>x.id===b.dataset.itemGive),npc=ensureWorldRegistry(state).npcs.find(x=>x.id===b.dataset.npcId);if(item&&npc&&confirm("確定把「"+item.name+"」交給「"+npc.name+"」？交付後會從背包扣除 1 件。")){document.querySelector("#modal")?.classList.add("hidden");await runAction("free","把「"+item.name+"」交給「"+npc.name+"」")}})
}

export function saveManagerCapabilities(state){const loaded=Boolean(state&&typeof state==="object"&&state.world&&state.player);return {canSave:loaded,canExport:loaded}}
export function saveManagerModalHtml({capabilities={canSave:false,canExport:false},errorMessage="",auto=null,slots=[null,null,null]}={}){
 const disabled=allowed=>allowed?"":' disabled aria-disabled="true"';
 let rows="";
 slots.forEach((s,index)=>{
  const n=index+1;
  rows+='<div class="lore-item"><small>SLOT '+n+'</small><h3>'+(s?esc(s.saveLabel||("手動存檔 "+n)):"空存檔槽")+'</h3><p>'+(s?(esc(s.worldName)+" · Day "+s.day+" · "+esc(s.location)+"<br><small>"+esc(s.savedAt)+"</small>"):"尚未保存")+'</p><div class="settings-actions"><button class="primary" data-save-slot="'+n+'"'+disabled(capabilities.canSave)+'>保存</button>'+(s?'<button class="secondary" data-load-slot="'+n+'">讀取</button><button class="ghost danger-ghost" data-delete-slot="'+n+'">刪除</button>':"")+'</div></div>';
 });
 return '<div class="eyebrow">SAVE SYSTEM · LOCAL FIRST</div><h2>存檔管理</h2><p class="muted">遊戲仍會自動存檔；另外提供 3 個手動存檔槽。每個存檔包含角色狀態、任務、筆記、背包、配方、世界地圖與世界設定。</p>'
  +(capabilities.canSave?"":'<p class="muted">目前未載入世界；仍可讀取或匯入存檔，但不能保存或匯出。</p>')
  +(errorMessage?'<p role="alert">'+esc(errorMessage)+'</p>':"")
  +'<div class="lore-list"><div class="lore-item"><small>AUTOSAVE</small><h3>'+(auto?esc(auto.worldName):"尚無自動存檔")+'</h3><p>'+(auto?("Day "+auto.day+" · "+esc(auto.location)+"<br><small>"+esc(auto.savedAt)+"</small>"):"—")+'</p></div>'
  +rows
  +'<div class="lore-item"><div class="settings-actions"><button id="exportBtn" class="secondary"'+disabled(capabilities.canExport)+'>匯出 .elyndra</button><button id="importBtn" class="secondary">匯入 .elyndra</button></div></div></div>'
}
export async function openSaveManagerUI(state,openModal,{onLoad,onImport,errorMessage=""}={}){
 const capabilities=saveManagerCapabilities(state);
 const saves=await listWorldSaves().catch(()=>[]);
 const byId=new Map(saves.map(x=>[x.id,x]));
 const auto=byId.get("autosave");
 openModal(saveManagerModalHtml({capabilities,errorMessage,auto,slots:[1,2,3].map(n=>byId.get("slot-"+n)||null)}));
 qsa("#modalContent [data-save-slot]").forEach(b=>b.onclick=async()=>{if(!capabilities.canSave)return;const n=Number(b.dataset.saveSlot),label=prompt("存檔名稱","手動存檔 "+n);if(label==null)return;try{await saveWorldSlot(state,n,label);await openSaveManagerUI(state,openModal,{onLoad,onImport})}catch(e){await openSaveManagerUI(state,openModal,{onLoad,onImport,errorMessage:"保存失敗："+(e?.message||String(e))})}});
 qsa("#modalContent [data-load-slot]").forEach(b=>b.onclick=async()=>{const loaded=await loadWorldSlot(Number(b.dataset.loadSlot));if(loaded&&onLoad)await onLoad(loaded)});
 qsa("#modalContent [data-delete-slot]").forEach(b=>b.onclick=async()=>{if(!confirm("確定刪除這個手動存檔？"))return;await deleteWorldSlot(Number(b.dataset.deleteSlot));await openSaveManagerUI(state,openModal,{onLoad,onImport})});
 $("#exportBtn")?.addEventListener("click",()=>state&&exportWorld(state));
 $("#importBtn")?.addEventListener("click",()=>onImport&&onImport())
}
