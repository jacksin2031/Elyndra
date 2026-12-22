import test from "node:test";
import assert from "node:assert/strict";
import {repairStatePatchCandidate} from "../src/ai-output-repair.js";

const plan={baseRevision:0,capabilities:["DISCOVER_FACT"]};
const snapshot={player:{location:"試煉鎮廣場"},registry:{npcs:[{id:"NPC-1",name:"米拉"}]},directorCanon:[{id:"FACT-1",title:"港口封鎖",text:"港口已被封鎖。"}]};

test("an observation labeled CANON with an invented fact id becomes a current-place observation (live Agnes patch)",()=>{
 const raw={baseRevision:0,operations:[{op:"DISCOVER_FACT",title:"廣場警戒升高",text:"詢問後周遭警戒升高",factId:"FACT-f1",evidenceType:"OBSERVED",sourceKind:"CANON",sourceId:"試煉鎮廣場"}]};
 const out=repairStatePatchCandidate(raw,{plan,snapshot});
 assert.equal(out.value.operations.length,1);
 assert.deepEqual({kind:out.value.operations[0].sourceKind,id:out.value.operations[0].sourceId,fact:out.value.operations[0].factId},{kind:"LOCATION",id:"試煉鎮廣場",fact:""});
 assert.ok(out.reasons.includes("DISCOVERY_SOURCE_REBOUND"));
});

test("something heard from a known NPC is rebound to that NPC; a real canon fact keeps CANON",()=>{
 const heard=repairStatePatchCandidate({baseRevision:0,operations:[{op:"DISCOVER_FACT",title:"傳聞",text:"米拉說遺跡夜裡有腳步聲",factId:"FACT-x",evidenceType:"HEARD",sourceKind:"CANON",sourceId:"米拉"}]},{plan,snapshot});
 assert.equal(heard.value.operations[0].sourceKind,"NPC");assert.equal(heard.value.operations[0].sourceId,"NPC-1");
 const canon=repairStatePatchCandidate({baseRevision:0,operations:[{op:"DISCOVER_FACT",title:"港口封鎖",text:"港口已被封鎖。",factId:"FACT-1",evidenceType:"READ",sourceKind:"CANON",sourceId:"FACT-1"}]},{plan,snapshot});
 assert.equal(canon.value.operations[0].sourceKind,"CANON");assert.equal(canon.value.operations[0].factId,"FACT-1");
});

test("a CANON claim that is neither a canon fact nor an observation is still dropped",()=>{
 const out=repairStatePatchCandidate({baseRevision:0,operations:[{op:"DISCOVER_FACT",title:"秘密",text:"遺跡底下藏著古代兵器",factId:"FACT-z",evidenceType:"READ",sourceKind:"CANON",sourceId:"FACT-z"}]},{plan,snapshot});
 assert.equal(out.value.operations.length,0);
 assert.ok(out.reasons.includes("FACT_NOT_CANONICAL"));
});
