import {d20} from "./world-engine.js?v=59014";
import {buildActionCheck,trainActionSkill,ensureCheckProfile} from "./check-engine.js?v=60004";
import {advanceTime,ensureClock} from "./world-clock.js?v=57025";
import {tickWorld} from "./world-simulation.js?v=57028";
import {ensureSurvival,tickSurvival,survivalActionGate,resolveForageAction,FOOD_SEARCH} from "./survival-engine.js?v=61031";
import {applyCultureAction} from "./culture-engine.js?v=57025";
import {resolveEconomyAction,economyReasonText} from "./economy-engine.js?v=57025";
import {resolveMagicAction,recoverMagic,isCastRequest,knownSpellNamed,unlearnedSpellText} from "./magic-engine.js?v=57025";
import {tickMainQuest,evaluateQuestState} from "./quest-engine.js?v=61031";
import {exploreDungeon} from "./dungeon-engine.js?v=57025";
import {resolveTalentAction} from "./talent-engine.js?v=60004";
import {buildResolutionOutcome} from "./resolution-engine.js?v=60000";
import {commitResolutionConsequences,primeStallBreaker,noteTurnQuietness} from "./consequence-engine.js?v=61031";
import {mitigateTravelFailureWithTalent,useImprovisedToolTalent} from "./talent-rules.js?v=60004";
import {resolveItemAction,ensureItemRuntime,needsOwnedItem,canonicalItemLabel} from "./item-engine.js?v=60005";
import {findTravelPlan,locationAccessStatus,travelTo} from "./travel-engine.js?v=57025";
import {groundedTravelDestination,UNNAMED_MOVE} from "./contextual-actions.js?v=60010";
import {isNpcPresent} from "./world-registry.js?v=57025";
import {markEntityObserved} from "./visibility-lock.js?v=57025";
import {playerVisibleLocationName} from "./player-location-visibility.js?v=57025";
import {playerVisibleNpcName} from "./player-entity-visibility.js?v=57029";
import {resolveSocialAction} from "./social-conflict-engine.js?v=60002";
import {typedQuestResponse} from "./npc-quest-interaction.js?v=60005";
import {isRestCommand,restMinutes,isWaitCommand,parseDurationMinutes,isTimeQuestion,isNoteCommand,companionRequest,INVENTORY_COMMAND,STATUS_COMMAND,QUEST_COMMAND,MAP_COMMAND} from "./action-phrases.js?v=61031";
import {inviteCompanion,acceptCompanionOffer,dismissCompanion} from "./npc-engine.js?v=57028";
const id=()=>crypto.randomUUID?.()||Math.random().toString(36).slice(2);
const clean=(v,max=180)=>typeof v==="string"?v.trim().slice(0,max):"";
const AMBIGUOUS_MUTATION=/(?:不想|不要|不打算|不會|別|並非要|不是要|沒有要|無意|如果|假如|若果|若|除非|是否|能否|可否|要不要|[?？]|[「」『』])/i;
function explicitMutationCommand(value){const q=clean(value,180);return Boolean(q)&&!AMBIGUOUS_MUTATION.test(q)}
function explicitRestCommand(value){const q=clean(value,180);return explicitMutationCommand(q)&&isRestCommand(q)}
function explicitTravelCommand(value,name){const q=clean(value,180),target=clean(name,120);if(!target||!explicitMutationCommand(q))return false;const normalized=q.replace(/[「」『』"']/g,"").replace(/[。.!！]+$/g,"").trim(),lower=normalized.toLowerCase(),t=target.toLowerCase();return normalized===`前往${target}`||normalized===`移動到${target}`||normalized===`走到${target}`||normalized===`去${target}`||normalized===`請前往${target}`||lower===`travel to ${t}`||lower===`go to ${t}`||lower===`walk to ${t}`}
const PROFILES={
 OBSERVE:{dc:10,minutes:15},
 SOCIAL:{dc:11,minutes:20},
 TRAVEL:{dc:12,minutes:45},
 RISKY:{dc:14,minutes:30},
 GENERAL:{dc:12,minutes:30}
};
export function actionProfile(input=""){
 const q=clean(input).toLowerCase();
 if(explicitRestCommand(q)||(/住宿|旅店|投宿|lodging|inn/.test(q)&&explicitMutationCommand(q)))return {kind:"GENERAL",dc:7,minutes:240,rest:true};
 if(/施法|施放|施展|詠唱|魔法|術式|咒|spell|cast|magic/.test(q))return {kind:"RISKY",dc:13,minutes:20,magic:true};
 if(/購買|買下|出售|賣掉|賣出|buy|sell/.test(q))return {kind:"SOCIAL",dc:9,minutes:20,economy:true};
 if(/觀察|查看|檢查|搜尋|搜索|搜查|翻找|調查|聆聽|閱讀|inspect|search|observe|listen/.test(q))return {kind:"OBSERVE",...PROFILES.OBSERVE};
 if(/交談|詢問|說服|談判|打招呼|對話|打聽|打听|稱讚|称赞|讚美|赞美|誇獎|夸奖|道歉|賠罪|赔罪|威脅|威胁|恐嚇|恐吓|talk|ask|persuade|negotiate|inquire|compliment|praise|apolog|threaten/.test(q))return {kind:"SOCIAL",...PROFILES.SOCIAL};
 if(/前往|移動|探索|穿越|攀爬|跟隨|travel|move|explore|climb|follow/.test(q))return {kind:"TRAVEL",...PROFILES.TRAVEL};
 if(/攻擊|破壞|闖入|偷|強行|冒險|attack|break|steal|force/.test(q))return {kind:"RISKY",...PROFILES.RISKY};
 return {kind:"GENERAL",...PROFILES.GENERAL}
}
function ensure(state){
 ensureClock(state);
 state.quests??={main:{id:"Q-main",title:"在陌生世界活下來",stage:0,status:"ACTIVE",objectives:["理解自己身處何地","尋找安全的落腳處","找到第一個可以交流的人"]}};
 state.discoveries??=0;ensureCheckProfile(state);ensureItemRuntime(state)
}
function localNarrative(state,label,roll,profile,effects={}){
 const loc=playerVisibleLocationName(state)||"目前位置",social=effects.npcRelationship;
 if(profile?.kind==="SOCIAL"&&social?.summary)return social.summary;
 if(roll.grade==="CRITICAL_SUCCESS")return `你在${loc}完成了「${label}」，結果比預期更順利。`;
 if(roll.grade==="CRITICAL_FAILURE")return `你在${loc}嘗試「${label}」時出了明顯差錯，現場局勢變得更不利。`;
 if(roll.success&&profile?.kind==="OBSERVE")return `你在${loc}完成了「${label}」。眼前是否真的出現新線索，還要看你實際觀察到甚麼。`;
 if(roll.success)return `你在${loc}完成了「${label}」。`;
 return `你在${loc}嘗試「${label}」，但沒有達到原本的目的；局勢仍在變化，你可以換一種做法。`
}
// In a ruin the room-by-room result carries the turn; keep only the roll line ahead of it.
function dungeonLead(state,label,roll,profile){return roll?.grade==="CRITICAL_SUCCESS"||roll?.grade==="CRITICAL_FAILURE"?localNarrative(state,label,roll,profile):""}
function localNpcActionTarget(state,label,assessment=null){
 const intent=String(assessment?.actionIntent?.intent||assessment?.intent||"").toUpperCase(),targetId=clean(assessment?.actionIntent?.targetId||assessment?.targetId,120),rows=state?.world?.registry?.npcs||[];
 const socialIntent=["TALK","PERSUADE","THREATEN","GIVE_ITEM","SHOW_ITEM"].includes(intent)||/詢問|請教|交談|對話|攀談|告訴|回答|打聽|打听|稱讚|称赞|讚美|誇獎|道歉|賠罪|威脅|威胁|恐嚇|說服|talk|ask|speak|tell|inquire|compliment|praise|apolog|threaten|persuade/i.test(label);
 if(!socialIntent)return null;
 const npc=rows.find(x=>x?.id===targetId||x?.name===targetId)||rows.find(x=>x?.name&&label.includes(x.name));
 if(npc)return isNpcPresent(state,npc)?npc:null;
 // The player usually addresses a stranger by what they see ("the worker on shift"), not by a name
 // they have not learned. When nobody is named, talk to the one local person, or the one whose
 // visible alias or role the action mentions.
 const local=rows.filter(x=>x?.companion?.status!=="ACTIVE"&&isNpcPresent(state,x));
 const byAlias=local.filter(x=>{const alias=clean(playerVisibleNpcName(state,x),80),role=clean(x?.observableRole||x?.playerRole,60);return alias.length>=2&&label.includes(alias)||role.length>=2&&label.includes(role)});
 if(byAlias.length===1)return byAlias[0];
 return local.length===1?local[0]:null
}
function markLocalNpcInteraction(state,label,assessment=null){
 const npc=localNpcActionTarget(state,label,assessment);if(!npc)return null;
 const firstEncounter=npc.encountered!==true;npc.known=true;npc.encountered=true;markEntityObserved(state,"npc",npc.id,{reason:"PLAYER_LOCAL_SOCIAL_ACTION"});
 npc.memories??=[];const minute=Number(state?.world?.state?.clock?.totalMinutes)||0,summary=`玩家在當前場景主動嘗試與${playerVisibleNpcName(state,npc)}互動：「${clean(label,140)}」`;
 if(!npc.memories.some(m=>m?.summary===summary))npc.memories.push({id:id(),type:"interaction",summary,day:state?.world?.state?.day||1,minute,mode:"LOCAL",grounded:true});npc.memories=npc.memories.slice(-12);npc.lastActionMinute=minute;
 state.events??=[];state.events.push({id:id(),type:"NPC_INTERACTION",visibility:"PLAYER_KNOWN",npcId:npc.id,firstEncounter,summary,day:state?.world?.state?.day||1,minute,at:Date.now()});
 return {npcId:npc.id,firstEncounter}
}
function applyLocalNpcRelationshipOutcome(state,interaction,resolution,kind,label,assessment=null){
 if(!interaction?.npcId||String(kind||"").toUpperCase()!=="SOCIAL"||!resolution)return null;
 const npc=(state.world?.registry?.npcs||[]).find(x=>x?.id===interaction.npcId);if(!npc)return null;
 const intent={...(assessment?.actionIntent||{}),raw:clean(label,180)};
 return resolveSocialAction(state,npc,intent,resolution,{combat:false})
}
export function resolveEngineFeasibility(state,label,assessment=null){
 const q=clean(label,180),intent=String(assessment?.actionIntent?.intent||assessment?.intent||"").toUpperCase(),targetId=String(assessment?.actionIntent?.targetId||assessment?.targetId||"");
 if(state.player?.status==="DOWNED")return {verdict:"BLOCK",reason:"你目前失去行動能力。",requirements:["先恢復可行動狀態"],source:"ENGINE_AUTHORITY"};
 const inventory=Array.isArray(state.inventory)?state.inventory:[];
 if(needsOwnedItem(q)&&!inventory.some(x=>x?.name&&q.includes(x.name)))return {verdict:"BLOCK",reason:"背包中找不到你指定的物品。",requirements:["需要先擁有並明確指定該物品"],source:"ENGINE_AUTHORITY"};
 if(isCastRequest(state,q)&&!knownSpellNamed(state,q)&&!/學習|学习|研究|請教|请教|詢問|询问|learn|study|ask/i.test(q))return {verdict:"BLOCK",reason:unlearnedSpellText(state,q),requirements:[],source:"ENGINE_AUTHORITY"};
 if(/飛上天空|直接飛行|瞬間移動|傳送到|teleport|fly into the sky/i.test(q)){
  const spells=state.player?.magic?.knownSpells||[],supported=spells.some(s=>/飛|傳送|移動|teleport|flight/i.test(String(s?.name||"")+" "+String(s?.effect||"")));
  if(!supported)return {verdict:"BLOCK",reason:"你還沒有學會能支援這種超常移動的能力。",requirements:["需要相應能力、魔法或工具"],source:"ENGINE_AUTHORITY"}
 }
 const registry=state.world?.registry||{};
 if(targetId){
  const npc=(registry.npcs||[]).find(x=>x.id===targetId||x.name===targetId);
  if(npc&&["TALK","PERSUADE","THREATEN","GIVE_ITEM","SHOW_ITEM"].includes(intent)&&!isNpcPresent(state,npc))return {verdict:"BLOCK",reason:"目標 NPC 目前不在可互動位置。",requirements:["目標 NPC 必須在場或可透過既有通訊方式聯絡"],source:"ENGINE_AUTHORITY"};
  const loc=(registry.locations||[]).find(x=>x.id===targetId||x.name===targetId);
  if(loc&&intent==="TRAVEL"){
   if(loc.known!==true)return {verdict:"BLOCK",reason:"這個地點目前尚未成為玩家可直接前往的已知目的地。",requirements:["先發現或取得可到達資訊"],source:"ENGINE_AUTHORITY"};
   const access=locationAccessStatus(state,loc);if(!access.allowed)return {verdict:"BLOCK",reason:"前往條件尚未滿足。",requirements:access.missing.map(x=>x.hint||x.id||x.type).filter(Boolean).slice(0,4),source:"ENGINE_AUTHORITY"};
   if(!findTravelPlan(state,loc.id))return {verdict:"BLOCK",reason:"目前沒有已知路線可以通往該地點。",requirements:["需要先建立可通行路線"],source:"ENGINE_AUTHORITY"}
  }
 }
 return {verdict:"ALLOW",reason:"沒有發現硬性阻擋條件；這個行動可以嘗試，成敗由擲骰與規則決定。",requirements:[],source:"ENGINE_AUTHORITY",aiProposal:String(assessment?.verdict||"NONE")}
}
function deterministicInfoAction(state,label){
 const q=clean(label,180),survival=ensureSurvival(state);
 if(INVENTORY_COMMAND.test(q)){
  const rows=(state.inventory||[]).slice(0,16).map(x=>x.name+" ×"+(Number(x.quantity)||1));return {handled:true,text:rows.length?"背包："+rows.join("、"):"背包目前是空的。",kind:"INVENTORY"}
 }
 if(STATUS_COMMAND.test(q))return {handled:true,text:`目前狀態：HP ${Number(state.player?.hp)||0}/${Number(state.player?.maxHp)||0}；飽食度 ${Math.round(survival.satiety)}；疲勞 ${Math.round(survival.fatigue)}；傷勢 ${Math.round(survival.injury)}。`,kind:"STATUS"};
 if(QUEST_COMMAND.test(q)){
  const main=state.quests?.main,side=(state.world?.registry?.sideQuests||[]).filter(x=>x.known===true&&x.status!=="COMPLETED");const parts=[];if(main)parts.push("主線："+(main.objectives?.[0]||main.title||"目前沒有明確目標"));if(side.length)parts.push("支線："+side.slice(0,6).map(x=>x.title).join("、"));return {handled:true,text:parts.join("\n")||"目前沒有已知任務。",kind:"QUEST"}
 }
 if(isTimeQuestion(q)){const c=state.world?.state?.clock||{};return {handled:true,text:`現在是第 ${Number(state.world?.state?.day)||1} 天 ${String(Number(c.hour)||0).padStart(2,"0")}:${String(Number(c.minute)||0).padStart(2,"0")}。`,kind:"TIME"}}
 if(MAP_COMMAND.test(q)){
  const names=(state.world?.registry?.locations||[]).filter(x=>x.known===true).map(x=>x.name).filter(Boolean).slice(0,20);return {handled:true,text:names.length?"已知地點："+names.join("、"):"目前沒有已知地點。",kind:"MAP"}
 }
 return null
}
function deterministicRestAction(state,label){
 const q=clean(label,180);if(!explicitRestCommand(q))return null;
 const minutes=restMinutes(q,state.world?.state?.clock),hpBefore=Number(state.player?.hp)||0;advanceTime(state,minutes);const survival=tickSurvival(state,minutes,{kind:"GENERAL",rest:true});recoverMagic(state,Math.max(8,Math.round(minutes/20)));const worldEvent=tickWorld(state);tickMainQuest(state);
 const healed=Math.max(0,(Number(state.player?.hp)||0)-hpBefore);
 return {handled:true,minutes,survival,worldEvent,healed,text:`你休息了 ${minutes} 分鐘。`+(healed?`生命恢復了 ${healed} 點（HP ${Number(state.player.hp)||0}/${Number(state.player.maxHp)||0}）。`:"身體狀態按時間與環境條件恢復。")}
}
// "等一個小時" waits exactly that long; "寫筆記" is bookkeeping. Neither is a check.
function deterministicPassTimeAction(state,label){
 const q=clean(label,180);if(!explicitMutationCommand(q))return null;
 if(isWaitCommand(q)){const minutes=Math.max(1,Math.min(720,parseDurationMinutes(q)??30));advanceTime(state,minutes);const survival=tickSurvival(state,minutes,{kind:"GENERAL"});const worldEvent=tickWorld(state);tickMainQuest(state);return {handled:true,kind:"WAIT",minutes,survival,worldEvent,text:`你在原地等待了 ${minutes} 分鐘。`}}
 if(isNoteCommand(q)){const minutes=Math.max(1,Math.min(120,parseDurationMinutes(q)??10)),note=clean(q.replace(/^[^：:]*[：:]/,"")===q?"":q.replace(/^[^：:]*[：:]/,""),300);advanceTime(state,minutes);const survival=tickSurvival(state,minutes,{kind:"GENERAL"});state.player.notes=Array.isArray(state.player.notes)?state.player.notes:[];if(note)state.player.notes=[...state.player.notes,{text:note,day:state.world.state.day,minute:Number(state.world.state.clock?.totalMinutes)||0}].slice(-50);return {handled:true,kind:"NOTE",minutes,survival,worldEvent:null,text:note?`你把「${note}」寫進了筆記。`:`你花了 ${minutes} 分鐘，把目前知道的事整理進筆記。`}}
 return null
}
function lodgingText(r,minutes){if(r?.mode==="currency"&&r.cost)return `你付了 ${r.cost} ${r.currency?.name||""}住宿，休息了 ${minutes} 分鐘。`.replace(" 住宿","住宿");if(r?.mode==="barter"&&r.item)return `你用「${r.item}」換得住宿，休息了 ${minutes} 分鐘。`;return "你完成住宿付款並休息。"}
// Trade results say what changed hands, never just "交易完成".
function economyResultText(r){
 const cur=r?.currency?.name||"";
 if(r?.action==="BUY"){const n=Number(r.quantity)||1;return r.cost!=null&&cur?`你花了 ${r.cost} ${cur}，買下「${r.good?.name||r.itemName}」×${n}。`:`你以物易物換得「${r.good?.name||r.itemName}」×${n}。`}
 if(r?.action==="SELL"){const n=Number(r.quantity)||1;return `你賣掉「${r.item?.name||r.itemName}」×${n}，得到 ${r.value} ${cur}。`}
 if(r?.action==="EXCHANGE")return `你用 ${r.spent} ${r.fromName||r.fromId} 換到 ${r.received} ${r.toName||r.toId}。`;
 return "交易完成。"
}
// Typed invitations and dismissals follow the same rules as the NPC panel: the person must be here,
// an open offer is accepted, otherwise the invitation depends on the relationship.
function typedCompanionAction(state,label){
 const q=clean(label,180),request=companionRequest(q);if(!request)return null;
 const npc=[...(state.world?.registry?.npcs||[])].filter(n=>n?.name&&n.known===true&&q.includes(n.name)).sort((a,b)=>b.name.length-a.name.length)[0];if(!npc)return null;
 const name=npc.name,status=npc.companion?.status||"NONE";
 if(request==="LEAVE"){if(status!=="ACTIVE")return {ok:false,request,npcId:npc.id,minutes:0,text:`${name} 目前不在你的隊伍裡。`};const ok=dismissCompanion(state,npc.id);return {ok,request,npcId:npc.id,minutes:ok?5:0,text:ok?`${name} 暫時離開了隊伍。`:"目前無法離隊。"}}
 if(status==="ACTIVE")return {ok:true,request,npcId:npc.id,minutes:0,text:`${name} 已經和你同行。`};
 if(!isNpcPresent(state,npc))return {ok:false,request,npcId:npc.id,minutes:0,text:`${name} 不在這裡，無法當面邀請同行。`};
 if(status==="OFFERED"){const ok=acceptCompanionOffer(state,npc.id);return {ok,request,npcId:npc.id,minutes:5,text:ok?`${name} 正式加入旅程。`:"這個同行提議已經失效。"}}
 const r=inviteCompanion(state,npc.id);return {ok:true,request,accepted:r.accepted===true,npcId:npc.id,minutes:10,text:r.accepted?`${name} 接受了同行邀請。`:`${name} 暫時沒有接受同行邀請。`}
}
function deterministicKnownTravel(state,label){
 const q=clean(label,180),target=(state.world?.registry?.locations||[]).find(x=>x.known===true&&x.name&&q.includes(x.name));if(!target||!explicitTravelCommand(q,target.name))return null;
 const gate=survivalActionGate(state,"TRAVEL");if(!gate.ok)return {handled:true,blocked:true,text:gate.message,reason:gate.reason};
 const access=locationAccessStatus(state,target);if(!access.allowed)return {handled:true,blocked:true,text:access.missing.map(x=>x.hint||"尚未滿足進入條件").join(" · "),reason:"ACCESS_REQUIREMENT_MISSING"};
 const plan=findTravelPlan(state,target.id);if(!plan)return {handled:true,blocked:true,text:"目前沒有已知路線前往 "+target.name+"。",reason:"NO_CANON_ROUTE"};
 if(plan.routes.some(r=>r.open===false||Number(r.hazard||0)>2))return null;
 const moved=travelTo(state,target,{roll:{success:true,profile:{kind:"TRAVEL"}},actionKind:"TRAVEL",baseMinutes:0});if(!moved.ok)return {handled:true,blocked:true,text:"目前無法前往 "+target.name+"。",reason:moved.reason};
 const worldEvent=tickWorld(state);const questProgress=evaluateQuestState(state);tickMainQuest(state);return {handled:true,minutes:plan.minutes,worldEvent,questProgress,text:"你沿著已知且可安全通行的路線抵達 "+target.name+"。",travel:moved}
}
// "Take the other passage out" names no place the player knows yet. When the roll succeeds, the
// player walks the open route to the next place they have not been to, so a stranger in an unknown
// spot can always leave it and find people.
function unnamedOnwardTravel(state,label,roll,profile,minutes){
 if(roll?.success!==true||!UNNAMED_MOVE.test(String(label||"")))return null;
 const target=groundedTravelDestination(state,label,roll,{kind:profile?.kind});if(!target)return null;
 const from=clean(state.player?.location,120),moved=travelTo(state,target,{roll:{...roll,profile:{...(roll.profile||{}),kind:"TRAVEL"}},actionKind:"TRAVEL",baseMinutes:minutes});
 if(!moved.ok)return null;
 return {target:moved.target,text:`你循著路走了出去，離開${from||"原處"}，來到${clean(moved.target?.name,80)}。`}
}
export function performAction(state,action="free",customText="",assessment=null){
 ensure(state);
 const originalLabel=canonicalItemLabel(state,clean(customText||action)||"觀察目前環境"),proposedLabel=canonicalItemLabel(state,clean(assessment?.normalizedAction,180)||originalLabel),engineFeasibility=resolveEngineFeasibility(state,proposedLabel,assessment);
 if(String(assessment?.verdict||"").toUpperCase()==="BLOCK"&&engineFeasibility.verdict!=="BLOCK"){state.events??=[];state.events.push({id:id(),type:"ACTION_ASSESSMENT_ENGINE_OVERRIDE",visibility:"INTERNAL",action:originalLabel,aiVerdict:"BLOCK",engineVerdict:engineFeasibility.verdict,aiReason:clean(assessment?.reason,320),engineReason:clean(engineFeasibility.reason,320),day:state.world.state.day,at:Date.now()})}
 if(engineFeasibility.verdict==="BLOCK"){
  const reason=engineFeasibility.reason,requirements=engineFeasibility.requirements||[],text=requirements.length?`${reason}\n需要先滿足：${requirements.join("、")}`:reason;
  state.narrative=text;state.events.push({id:id(),type:"PLAYER_ACTION_REJECTED",visibility:"PLAYER_KNOWN",action:"free",customText:originalLabel,reason,requirements,authority:"ENGINE",aiProposal:assessment?.verdict||null,day:state.world.state.day,at:Date.now()});
  return {blocked:true,feasibilityBlocked:true,roll:null,text,minutes:0,actionKind:String(assessment?.kind||"GENERAL"),check:null,training:null,ruleEffects:{assessment,engineFeasibility}}
 }
 const label=assessment?.verdict==="ADJUST"&&proposedLabel?proposedLabel:originalLabel,npcInteraction=markLocalNpcInteraction(state,label,assessment);
 const info=deterministicInfoAction(state,label);if(info){state.narrative=info.text;state.events.push({id:id(),type:"PLAYER_UTILITY_ACTION",visibility:"PLAYER_KNOWN",utilityKind:info.kind,customText:label,day:state.world.state.day,at:Date.now()});return {deterministic:true,roll:null,text:info.text,minutes:0,actionKind:"GENERAL",check:null,training:null,ruleEffects:{utility:info,npcInteraction,engineFeasibility}}}
 const companion=typedCompanionAction(state,label);if(companion){state.narrative=companion.text;state.events.push({id:id(),type:"PLAYER_COMPANION_REQUEST",visibility:"PLAYER_KNOWN",customText:label,npcId:companion.npcId,request:companion.request,ok:companion.ok,day:state.world.state.day,at:Date.now()});if(companion.minutes){advanceTime(state,companion.minutes);tickSurvival(state,companion.minutes,{kind:"SOCIAL"})}return {deterministic:companion.ok,blocked:!companion.ok,roll:null,text:companion.text,minutes:companion.minutes,actionKind:"SOCIAL",check:null,training:null,ruleEffects:{companion,npcInteraction,engineFeasibility}}}
 const questAnswer=explicitMutationCommand(label)?typedQuestResponse(state,label,npc=>isNpcPresent(state,npc)):null;if(questAnswer){const text=questAnswer.ok?questAnswer.text:questAnswer.reason==="QUEST_NOT_OPEN"?`「${questAnswer.quest?.title||""}」目前不是可以${questAnswer.action==="DECLINE"?"婉拒":"接下"}的委託。`:`這裡沒有人向你提出可以${questAnswer.action==="DECLINE"?"婉拒":"接下"}的委託。`,minutes=questAnswer.ok?5:0;if(minutes){advanceTime(state,minutes);tickSurvival(state,minutes,{kind:"SOCIAL"})}state.narrative=text;state.events.push({id:id(),type:"PLAYER_QUEST_RESPONSE",visibility:"PLAYER_KNOWN",customText:label,questId:questAnswer.quest?.id||null,response:questAnswer.action,ok:questAnswer.ok===true,day:state.world.state.day,at:Date.now()});const questProgress=questAnswer.ok?evaluateQuestState(state):null;return {deterministic:Boolean(questAnswer.ok),blocked:!questAnswer.ok,roll:null,text,minutes,actionKind:"SOCIAL",check:null,training:null,ruleEffects:{quest:questAnswer,questProgress,npcInteraction,engineFeasibility}}}
 const baseProfile=actionProfile(label),assessedKind=["OBSERVE","SOCIAL","TRAVEL","RISKY","GENERAL"].includes(String(assessment?.kind||"").toUpperCase())?String(assessment.kind).toUpperCase():baseProfile.kind;
 const namedMinutes=baseProfile.rest?null:parseDurationMinutes(label),profile={...baseProfile,kind:baseProfile.kind==="RISKY"?"RISKY":assessedKind,...(namedMinutes?{minutes:Math.max(1,Math.min(720,namedMinutes))}:{})},mutationFastPath=explicitMutationCommand(label),directItem=mutationFastPath?resolveItemAction(state,label,{success:true}):null;
 if(directItem?.handled){
  const minutes=Math.max(1,Math.round(Number(directItem.minutes)||2));advanceTime(state,minutes);const survival=tickSurvival(state,minutes,{kind:"GENERAL"}),questProgress=evaluateQuestState(state);
  const text=directItem.ok?(directItem.summary||directItem.output?`${directItem.summary||`你完成了「${directItem.recipe?.name||label}」，取得「${directItem.output?.name||""}」。`}`:directItem.effects?`你使用了「${directItem.itemName}」。`:`你完成了「${label}」。`):directItem.reason==="MATERIALS_MISSING"?"材料不足，無法完成這項合成。"+((directItem.missing||[]).length?"缺少："+directItem.missing.map(x=>`${x.name} ×${Math.max(1,(Number(x.need)||1)-(Number(x.have)||0))}`).join("、")+"。":""):directItem.reason==="EQUIP_LIMIT"?`最多同時裝備 2 件；你已裝備「${(directItem.equippedNames||[]).join("」「")}」，請先卸下一件。`:directItem.reason==="ITEM_NOT_USABLE"?"這件物品目前沒有可以直接使用的效果。":directItem.reason==="ITEM_NOT_OWNED"?"你目前沒有指定的物品。":directItem.reason==="NPC_NOT_PRESENT"?"對方目前不在你身邊，無法展示或交付物品。":directItem.reason==="ITEM_EQUIPPED"?"這件物品目前正在裝備，先卸下才可以交出去。":"目前無法完成這個物品操作。";
  state.narrative=text;state.events.push({id:id(),type:"PLAYER_ITEM_ACTION",visibility:"PLAYER_KNOWN",action:"item",customText:label,reason:directItem.reason||"",day:state.world.state.day,minutes,at:Date.now()});
  const worldEvent=tickWorld(state);tickMainQuest(state);return {deterministic:true,roll:null,text,minutes,worldEvent,actionKind:"GENERAL",check:null,training:null,ruleEffects:{item:directItem,npcInteraction,survival,questProgress,engineFeasibility}}
 }
 const directEconomy=mutationFastPath?resolveEconomyAction(state,label,{success:true}):null;if(directEconomy?.handled){
  const lodging=/住宿|旅店|投宿|lodging|inn|stay overnight/i.test(label),minutes=lodging&&directEconomy.ok?(/過夜|过夜|一晚|一夜|overnight|the night/i.test(label)?480:240):20;advanceTime(state,minutes);const survival=tickSurvival(state,minutes,{kind:"GENERAL",rest:lodging&&directEconomy.ok===true});if(lodging&&directEconomy.ok)recoverMagic(state,Math.max(8,Math.round(minutes/20)));const worldEvent=tickWorld(state);tickMainQuest(state);
  const text=directEconomy.ok?(lodging?lodgingText(directEconomy,minutes):economyResultText(directEconomy)):"交易無法完成："+economyReasonText(directEconomy.reason)+"。";state.narrative=text;state.events.push({id:id(),type:"PLAYER_ECONOMY_ACTION",visibility:"PLAYER_KNOWN",customText:label,ok:directEconomy.ok===true,reason:directEconomy.reason||"",day:state.world.state.day,minutes,at:Date.now()});
  return {deterministic:true,roll:null,text,minutes,worldEvent,actionKind:"GENERAL",check:null,training:null,ruleEffects:{economy:directEconomy,npcInteraction,survival,engineFeasibility}}
 }
 const directRest=deterministicRestAction(state,label);if(directRest){state.narrative=directRest.text;state.events.push({id:id(),type:"PLAYER_REST",visibility:"PLAYER_KNOWN",customText:label,minutes:directRest.minutes,day:state.world.state.day,at:Date.now()});return {deterministic:true,roll:null,text:directRest.text,minutes:directRest.minutes,worldEvent:directRest.worldEvent,actionKind:"GENERAL",check:null,training:null,ruleEffects:{survival:directRest.survival,npcInteraction,engineFeasibility}}}
 const passTime=deterministicPassTimeAction(state,label);if(passTime){state.narrative=passTime.text;state.events.push({id:id(),type:passTime.kind==="WAIT"?"PLAYER_WAIT":"PLAYER_NOTE",visibility:"PLAYER_KNOWN",customText:label,minutes:passTime.minutes,day:state.world.state.day,at:Date.now()});return {deterministic:true,roll:null,text:passTime.text,minutes:passTime.minutes,worldEvent:passTime.worldEvent,actionKind:"GENERAL",check:null,training:null,ruleEffects:{survival:passTime.survival,npcInteraction,engineFeasibility}}}
 const directTravel=deterministicKnownTravel(state,label);if(directTravel?.handled){state.narrative=directTravel.text;return {deterministic:!directTravel.blocked,blocked:Boolean(directTravel.blocked),roll:null,text:directTravel.text,minutes:directTravel.minutes||0,worldEvent:directTravel.worldEvent||null,actionKind:"TRAVEL",check:null,training:null,ruleEffects:{travel:directTravel.travel||null,questProgress:directTravel.questProgress||null,npcInteraction,engineFeasibility}}}
 // Resting or looking for food is how a tired or starving player recovers, so neither is refused for it.
 const gate=survivalActionGate(state,String(assessment?.actionIntent?.intent||"").toUpperCase()==="REST"?"GENERAL":FOOD_SEARCH.test(label)?"OBSERVE":profile.kind);
 if(!gate.ok){state.narrative=gate.message;state.events.push({id:id(),type:"PLAYER_ACTION_BLOCKED",visibility:"PLAYER_KNOWN",action:"free",customText:label,actionKind:profile.kind,reason:gate.reason,day:state.world.state.day,at:Date.now()});return {blocked:true,roll:null,text:gate.message,minutes:0,actionKind:profile.kind,check:null,training:null,ruleEffects:{gate,npcInteraction}}}
 const check=buildActionCheck(state,label,profile),improvised=useImprovisedToolTalent(state,{label});if(improvised.applied){check.modifiers.talentRule=Number(improvised.checkBonus)||1;check.bonus=Math.max(-6,Math.min(10,Number(check.bonus||0)+check.modifiers.talentRule))}
 const roll=d20(check.dc,check.bonus);Object.assign(roll,{profile:{kind:check.kind,attribute:check.attribute,skill:check.skill,skillLabel:check.skillLabel},modifiers:check.modifiers,baseDC:check.baseDC,difficulty:check.difficulty});
 const actionIntent={...(assessment?.actionIntent||{}),kind:profile.kind,raw:label},resolution=buildResolutionOutcome({roll,intent:actionIntent,snapshot:state}),travelMitigation=profile.kind==="TRAVEL"&&!resolution.goalAchieved?mitigateTravelFailureWithTalent(state,{baseMinutes:profile.minutes,resolution}):{applied:false},effectiveMinutes=profile.minutes+(travelMitigation.applied?Number(travelMitigation.extraMinutes)||0:0);
 if(travelMitigation.applied){resolution.costs=[...(resolution.costs||[]),{type:"TIME",severity:"MODERATE",source:"TALENT_RULE",committed:true,minutes:travelMitigation.extraMinutes}];resolution.talentRule={talentId:"TAL-SURVIVAL-3",effect:"DANGER_TO_TIME"}}
 const training=trainActionSkill(state,check.kind,roll);if(training.rankUp)roll.skillUp=training;
 const npcRelationship=applyLocalNpcRelationshipOutcome(state,npcInteraction,resolution,profile.kind,label,assessment);
 advanceTime(state,effectiveMinutes);
 const economy=resolveEconomyAction(state,label,roll),paidLodging=/住宿|旅店|投宿|lodging|inn|stay overnight/i.test(label),restGranted=profile.rest===true&&roll.success&&(!paidLodging||economy?.ok===true);
 const survival=tickSurvival(state,effectiveMinutes,{kind:profile.kind,rest:restGranted});if(restGranted)recoverMagic(state,Math.max(8,Math.round(effectiveMinutes/20)));
 const consequence=commitResolutionConsequences(state,resolution,{kind:profile.kind});
 const forage=resolveForageAction(state,label,roll);
 const culture=applyCultureAction(state,label,roll),magic=resolveMagicAction(state,label,roll),talent=resolveTalentAction(state,label),dungeon=exploreDungeon(state,label,roll);
 const onward=dungeon?.text?null:unnamedOnwardTravel(state,label,roll,profile,effectiveMinutes);
 const baseText=onward?.text||localNarrative(state,label,roll,profile,{npcRelationship}),text=[dungeon?.text?dungeonLead(state,label,roll,profile):baseText,dungeon?.text||"",magic?.event?.summary||"",improvised.applied?improvised.summary:"",travelMitigation.applied?travelMitigation.summary:"",forage?.ok?`你找到一些能吃的東西，飽食度回復到 ${forage.satietyAfter}。`:""].filter(Boolean).join("\n");
 state.narrative=text;
 state.events.push({id:id(),type:"PLAYER_ACTION",visibility:"PLAYER_KNOWN",action:"free",customText:label,originalAction:originalLabel,actionAssessment:assessment?{verdict:assessment.verdict,kind:assessment.kind,reason:assessment.reason,confidence:assessment.confidence}:null,actionKind:profile.kind,roll,resolutionTier:resolution.tier,...(consequence.summary?{summary:consequence.summary,consequenceSummary:consequence.promptSummary,consequences:consequence.changes}:{}),day:state.world.state.day,time:`${String(state.world.state.clock.hour).padStart(2,"0")}:${String(state.world.state.clock.minute).padStart(2,"0")}`,minutes:effectiveMinutes,at:Date.now()});
 primeStallBreaker(state);
 const worldEvent=tickWorld(state);const questProgress=evaluateQuestState(state);tickMainQuest(state);
 noteTurnQuietness(state,{changed:Boolean(consequence.changes.length||worldEvent)});
 return {roll,resolution,text,minutes:effectiveMinutes,worldEvent,actionKind:profile.kind,check,training,ruleEffects:{consequence,survival,forage,culture,economy,magic,talent,talentRule:{improvised,travelMitigation},dungeon,onwardTravel:onward?{toId:onward.target?.id||null,to:clean(onward.target?.name,80)}:null,questProgress,npcInteraction,npcRelationship,engineFeasibility}}
}