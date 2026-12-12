const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return Math.abs(h)};
function loc(state){const name=String(state.player?.location||"");return (state.world?.registry?.locations||[]).find(x=>x.name===name)||null}
function goodsFor(location){
 const names=[...(location?.trade?.commonBarter||[]),...(location?.culture?.food||[])].filter(Boolean),seen=new Set(),out=[];
 for(const name of names){if(seen.has(name))continue;seen.add(name);out.push({id:"GOOD-"+hash(location.id+"|"+name),name,basePrice:2+(hash(name+"|"+location.id)%19),stock:3+(hash(location.id+"|stock|"+name)%8)})}
 return out.slice(0,12)
}
export function ensureLocalMarket(state){
 const l=loc(state);if(!l)return null;l.market??={version:1,goods:goodsFor(l),lastMinute:Number(state.world?.state?.clock?.totalMinutes)||0};if(!Array.isArray(l.market.goods))l.market.goods=goodsFor(l);return l.market
}
const ECONOMY_REASON_TEXT={NO_MARKET:"這裡沒有可以交易的市場",NO_LOCAL_MARKET:"這裡沒有可以交易的市場",NO_EXCHANGE_MARKET:"這裡沒有可以兌換貨幣的地方",OUT_OF_STOCK:"這項貨物已經賣完了",BARTER_ITEM_REQUIRED:"你沒有當地人願意接受的以物易物物品",BARTER_ONLY:"這裡只接受以物易物，不收購物品換錢",NO_LOCAL_CURRENCY:"這裡沒有通行的貨幣",INSUFFICIENT_FUNDS:"你身上的錢不夠",ITEM_NOT_OWNED:"你身上沒有這件物品",ITEM_EQUIPPED:"這件物品正在裝備中，請先卸下",CURRENCY_NOT_ACCEPTED:"這裡不接受這種貨幣"};
export function economyReasonText(reason){return ECONOMY_REASON_TEXT[String(reason||"")]||"條件不足"}
const finiteOr=(v,d)=>{const n=Number(v);return v!==null&&v!==""&&Number.isFinite(n)?n:d};
function priceMultiplier(state){const l=loc(state),ws=l?.worldState||{},pros=finiteOr(ws.prosperity,50),supply=finiteOr(ws.supply,50);return clamp(1+(50-supply)/100+(pros-50)/200,.5,1.8)}
export function marketSnapshot(state){
 const l=loc(state),m=ensureLocalMarket(state);if(!l||!m)return null;
 const currency=l.trade?.currencies?.[0]||null;
 const goods=m.goods.map(g=>({...g,price:Math.max(1,Math.round(g.basePrice*priceMultiplier(state)))}));
 return {locationId:l.id,mode:l.trade?.mode||"barter",currency,goods}
}
export function buyGood(state,goodId,quantity=1){
 const n=Math.max(1,Math.min(99,Math.round(Number(quantity)||1)));if(n>1){const first=buyGood(state,goodId,1);if(!first.ok)return first;let bought=1,cost=Number(first.cost)||0,reason="";for(;bought<n;bought++){const r=buyGood(state,goodId,1);if(!r.ok){reason=r.reason;break}cost+=Number(r.cost)||0}return {...first,quantity:bought,cost:first.cost==null?null:cost,requested:n,partialReason:bought<n?reason:""}}
 const snap=marketSnapshot(state),m=ensureLocalMarket(state);if(!snap||!m)return {ok:false,reason:"NO_MARKET"};const good=m.goods.find(x=>x.id===goodId);if(!good||good.stock<=0)return {ok:false,reason:"OUT_OF_STOCK"};let cost=null,currency=null;
 if(snap.mode==="barter"){const barter=(loc(state)?.trade?.commonBarter||[]),idx=(state.inventory||[]).findIndex(x=>barter.includes(x.name));if(idx<0)return {ok:false,reason:"BARTER_ITEM_REQUIRED"};state.inventory.splice(idx,1)}
 else{const cur=snap.currency;if(!cur)return {ok:false,reason:"NO_LOCAL_CURRENCY"};const price=Math.max(1,Math.round(good.basePrice*priceMultiplier(state)));state.player.wallet??={};if((Number(state.player.wallet[cur.id])||0)<price)return {ok:false,reason:"INSUFFICIENT_FUNDS"};state.player.wallet[cur.id]-=price;cost=price;currency=cur}
 good.stock--;state.inventory??=[];const same=state.inventory.find(x=>x?.name===good.name&&x.equipped!==true&&x.stackable!==false&&!["EQUIPMENT","TOOL","KEY","QUEST","ARTIFACT"].includes(String(x.category||"").toUpperCase()));
 if(same)same.quantity=Math.min(999,(Number(same.quantity)||1)+1);else state.inventory.push({id:"BUY-"+Date.now()+"-"+good.id+"-"+Math.random().toString(36).slice(2,6),name:good.name,description:"在 "+loc(state).name+" 的地方市場取得。",identified:true,equipped:false,quantity:1,source:"MARKET"});
 return {ok:true,action:"BUY",good,itemName:good.name,quantity:1,cost,currency}
}
export function sellItem(state,itemId,quantity=1){
 const snap=marketSnapshot(state);if(!snap)return {ok:false,reason:"NO_MARKET"};const idx=(state.inventory||[]).findIndex(x=>x.id===itemId||x.name===itemId);if(idx<0)return {ok:false,reason:"ITEM_NOT_OWNED"};const item=state.inventory[idx];
 const slots=Object.values(state.player?.equipment||{}).filter(Boolean);if(item.equipped===true||slots.includes(item.id)||slots.includes(item.name))return {ok:false,reason:"ITEM_EQUIPPED"};
 if(snap.mode==="barter")return {ok:false,reason:"BARTER_ONLY"};
 const cur=snap.currency;if(!cur)return {ok:false,reason:"NO_LOCAL_CURRENCY"};
 // The shop buys back at half of its own shelf price; items it does not stock get a modest appraisal.
 const shelf=snap.goods.find(g=>g.name===item.name),unit=shelf?Math.max(1,Math.floor(shelf.price/2)):Math.max(1,Math.round((2+(hash(item.name+"|sell")%12))*priceMultiplier(state)*.5));
 const have=item.quantity==null?1:Math.max(0,Number(item.quantity)||0),n=Math.max(1,Math.min(have,Math.round(Number(quantity)||1))),value=unit*n;
 if(have>n)item.quantity=have-n;else state.inventory.splice(idx,1);state.player.wallet??={};state.player.wallet[cur.id]=(Number(state.player.wallet[cur.id])||0)+value;return {ok:true,action:"SELL",item,itemName:item.name,quantity:n,unitPrice:unit,value,currency:cur}
}
export function exchangeCurrency(state,fromId,amount){
 const snap=marketSnapshot(state),trade=loc(state)?.trade;if(!snap?.currency||!trade)return {ok:false,reason:"NO_EXCHANGE_MARKET"};
 const n=Math.max(1,Math.round(Number(amount)||0)),wallet=state.player.wallet??={},fromKnown=(trade.foreignAcceptance||[]).includes(fromId)||(trade.foreignAcceptance||[]).some(x=>String(x).toLowerCase()===String(fromId).toLowerCase());
 if(!fromKnown||fromId===snap.currency.id)return {ok:false,reason:"CURRENCY_NOT_ACCEPTED"};if((Number(wallet[fromId])||0)<n)return {ok:false,reason:"INSUFFICIENT_FUNDS"};
 const received=Math.max(1,Math.floor(n*.8));wallet[fromId]-=n;wallet[snap.currency.id]=(Number(wallet[snap.currency.id])||0)+received;return {ok:true,action:"EXCHANGE",fromId,toId:snap.currency.id,fromName:currencyName(state,fromId),toName:snap.currency.name||currencyName(state,snap.currency.id),spent:n,received}
}
export function payForLodging(state){
 const snap=marketSnapshot(state),l=loc(state);if(!snap||!l)return {ok:false,reason:"NO_LOCAL_MARKET"};
 if(snap.mode==="barter"){const barter=(l.trade?.commonBarter||[]),idx=(state.inventory||[]).findIndex(x=>barter.includes(x.name));if(idx<0)return {ok:false,reason:"BARTER_ITEM_REQUIRED"};const [item]=state.inventory.splice(idx,1);return {ok:true,mode:"barter",item:item.name}}
 const cur=snap.currency;if(!cur)return {ok:false,reason:"NO_LOCAL_CURRENCY"};const cost=Math.max(1,Math.round((3+(hash(l.id+"|lodging")%5))*priceMultiplier(state)));state.player.wallet??={};if((Number(state.player.wallet[cur.id])||0)<cost)return {ok:false,reason:"INSUFFICIENT_FUNDS"};state.player.wallet[cur.id]-=cost;return {ok:true,mode:"currency",cost,currency:cur}
}
function currencyName(state,id){return (state.world?.economy?.currencies||[]).find(c=>c?.id===id)?.name||id}
// "兩瓶", "3個", "x2", "two" — how many units the player asked to buy or sell.
const QTY_ZH={一:1,兩:2,两:2,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
export function tradeQuantity(text,{all=Infinity}={}){
 const q=String(text||"");if(/全部|所有|全都|all of|everything|すべて|全て/i.test(q))return all;
 let m=q.match(/[x×*]\s*(\d+)|(\d+)\s*(?:個|个|瓶|份|包|把|件|束|捆|塊|块|張|张|顆|颗|枝|支|根|袋|罐|只|隻|つ|本|枚|杯|pcs?|units?)?/i);if(m&&(m[1]||m[2]))return Math.max(1,Number(m[1]||m[2]));
 m=q.match(/([一兩两二三四五六七八九十])\s*(?:個|个|瓶|份|包|把|件|束|捆|塊|块|張|张|顆|颗|枝|支|根|袋|罐|只|隻|つ|本|枚|杯)/u);if(m)return QTY_ZH[m[1]];
 m=q.match(/\b(two|three|four|five|six|seven|eight|nine|ten)\b/i);if(m)return {two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10}[m[1].toLowerCase()];
 return 1
}
const BUY_VERB=/購買|購入|买|買|採購|采购|buy|purchase/i,SELL_VERB=/出售|賣掉|賣出|賣給|賣|卖|sell|売る|売り|売却/i;
export function resolveEconomyAction(state,label,roll){
 const q=String(label||"");if(roll?.success===false)return null;const snap=marketSnapshot(state);if(!snap)return null;
 if(/住宿|旅店|投宿|lodging|inn|stay overnight/i.test(q))return {handled:true,...payForLodging(state)};
 if(/兌換|兑换|換錢|换钱|換成|换成|exchange|両替/i.test(q)){const wallet=state.player.wallet||{},named=id=>q.includes(id)||(currencyName(state,id)!==id&&q.includes(currencyName(state,id))),from=Object.keys(wallet).find(id=>id!==snap.currency?.id&&Number(wallet[id])>0&&named(id));if(from){const m=q.match(/(\d+)/),amount=m?Number(m[1]):Math.min(Number(wallet[from])||0,10);return {handled:true,...exchangeCurrency(state,from,Math.min(Number(wallet[from])||0,amount))}}}
 if(SELL_VERB.test(q)&&!/買賣|买卖/.test(q)){const item=[...(state.inventory||[])].filter(x=>x?.name&&q.includes(x.name)).sort((a,b)=>b.name.length-a.name.length)[0];if(item)return {handled:true,...sellItem(state,item.id,tradeQuantity(q,{all:item.quantity==null?1:Number(item.quantity)||1}))}}
 if(BUY_VERB.test(q)){const g=[...snap.goods].filter(x=>q.includes(x.name)).sort((a,b)=>b.name.length-a.name.length)[0];if(g)return {handled:true,...buyGood(state,g.id,Math.min(tradeQuantity(q,{all:g.stock}),g.stock||1))}}
 return null
}
