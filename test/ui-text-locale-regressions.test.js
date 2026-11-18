import test from "node:test";
import assert from "node:assert/strict";
import {localizedStaticText} from "../src/v0594-static-i18n.js";
import {localizeEngineActionLabel} from "../src/action-label-templates.js";

test("combat action buttons have English and Japanese labels",()=>{
 for(const key of ["戰技","移動","利用環境","協助","交涉","自由戰鬥行動…"]){
  assert.doesNotMatch(localizedStaticText(key,"en"),/[㐀-鿿]/u,key);
  assert.match(localizedStaticText(key,"ja"),/[぀-ヿ㐀-鿿]/u);
 }
 assert.equal(localizedStaticText("利用環境","en"),"Use surroundings");
});

test("zh-Hans conversion covers whole suggestion sentences",()=>{
 const out=localizedStaticText("用「火花術」檢查眼前異常；先觀察廣場的出入口與新痕跡","zh-Hans");
 assert.equal(out,"用「火花术」检查眼前异常；先观察广场的出入口与新痕迹");
 assert.doesNotMatch(out,/[術檢觀廣與蹟]/u);
});

test("Engine suggestion templates localize without leaving Chinese",()=>{
 assert.equal(localizeEngineActionLabel("用「火花術」檢查眼前異常","ja"),"「火花術」で目の前の異変を調べる");
 assert.equal(localizeEngineActionLabel("用「Spark」檢查眼前異常","en"),'Use "Spark" to examine the anomaly in front of you');
 assert.equal(localizeEngineActionLabel("問瑪爾塔目前目標最直接的線索","en"),"Ask 瑪爾塔 for the most direct lead on the current goal");
 assert.equal(localizeEngineActionLabel("某個未知句子","ja"),"");
 assert.equal(localizeEngineActionLabel("用「火花術」檢查眼前異常","zh-Hant"),"");
});
test("templates translate captured names",()=>{assert.equal(localizeEngineActionLabel("用「火花術」檢查眼前異常","ja",x=>x==="火花術"?"スパーク":x),"「スパーク」で目の前の異変を調べる")});
