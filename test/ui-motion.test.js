import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("UI motion layer is loaded by the main page",async()=>{
 const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
 assert.match(html,/<link rel="stylesheet" href="ui-motion\.css\?v=\d+">/);
 assert.match(html,/<script type="module" src="\.\/src\/ui-motion\.js\?v=\d+"><\/script>/);
 assert.ok(html.indexOf("ui-motion.js")<html.indexOf("app.js?v="),"ui-motion must load before app.js so alert() is replaced early");
});

test("UI motion layer covers every agreed improvement and respects reduced motion",async()=>{
 const [js,css]=await Promise.all([readFile(new URL("../src/ui-motion.js",import.meta.url),"utf8"),readFile(new URL("../ui-motion.css",import.meta.url),"utf8")]);
 for(const fn of ["initCombatHudMotion","initOtherworldAmbience","attachMotes","magicCircleSvg","initDice3D","buildD20","createWorldLoadingScreen","initWorldGenProgress","initThinkingCard","initNarrativeReveal","initActionFeedback","initStatMotion","initNotices","initLocationTransition"])assert.match(js,new RegExp(`function ${fn}\\(`),fn);
 assert.match(js,/export function showNotice/);
 assert.match(css,/\.world-loading\{position:fixed;inset:0/);assert.match(js,/creatorConsoleArtwork/);
 assert.match(js,/prefers-reduced-motion: reduce/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
 for(const locale of ['"zh-Hant"','"zh-Hans"',"en:","ja:"])assert.ok(js.includes(locale),locale);
 assert.doesNotMatch(js,/^import /m,"ui-motion stays dependency-free");
});

test("3D d20 has twenty faces numbered 1-20 with opposite faces summing to 21",async()=>{
 const js=(await readFile(new URL("../src/ui-motion.js",import.meta.url),"utf8")).replace(/\r\n/g,"\n");
 const src=js.match(/const PHI[\s\S]*?\nfunction buildD20\(\)\{[\s\S]*?\n\}\n/)[0];
 const die=new Function(src+"return buildD20()")();
 assert.equal(die.faces.length,20);
 assert.deepEqual(die.faces.map(f=>f.value).sort((a,b)=>a-b),Array.from({length:20},(_,i)=>i+1));
 for(const f of die.faces){const opp=die.faces.find(g=>g.n.every((x,i)=>Math.abs(x+f.n[i])<1e-6));assert.equal(f.value+opp.value,21)}
});

test("UI testing fixes: hotkeys re-assign on screen change, locale card, loading preview, layout overrides",async()=>{
 const [js,css]=await Promise.all([readFile(new URL("../src/ui-motion.js",import.meta.url),"utf8"),readFile(new URL("../ui-motion.css",import.meta.url),"utf8")]);
 assert.match(js,/attributeFilter:\["data-screen"\]\}\);\s*const game=\$\("#game"\)/,"hotkey badges are re-assigned once the game screen is visible");
 assert.match(js,/function showLocaleNeedsAI\(/);assert.match(js,/aiSettingsBtn/);
 for(const msg of ["需要 AI 才能把目前世界切換到所選語言。","AI is required to switch the current world to the selected language."])assert.ok(js.includes(msg),msg);
 assert.match(js,/function initUiPreview\(/);assert.match(js,/uiPreview"\)!=="world-loading"/);
 assert.doesNotMatch(js,/box\.dataset\.loading==="true"&&!box\.classList\.contains\("hidden"\)/,"loading view follows data-loading alone");
 assert.match(css,/#game \.sidebar>\*\{flex-shrink:0\}/);
 assert.match(css,/#topLocation\{[^}]*white-space:normal/);
});

test("Layout helpers keep the sidebar and version badge out of the way",async()=>{
 const [js,css]=await Promise.all([readFile(new URL("../src/ui-motion.js",import.meta.url),"utf8"),readFile(new URL("../ui-motion.css",import.meta.url),"utf8")]);
 assert.match(js,/function initLayoutHelpers\(/);assert.match(js,/initUiPreview,initLayoutHelpers\]/);
 assert.match(css,/\.scene-art>\.version-badge\{position:absolute/);
 assert.match(css,/#game \.primary-nav \.navbtn\.more-nav\{grid-column:auto\}/);
});

test("UI motion labels repaint when the game applies a stored locale",async()=>{
 const js=await readFile(new URL("../src/ui-motion.js",import.meta.url),"utf8");
 assert.match(js,/function onLocaleChange\(/);
 assert.match(js,/observe\(document\.documentElement,\{attributes:true,attributeFilter:\["lang"\]\}\)/);
 assert.match(js,/onLocaleChange\(paintHint\)/);assert.match(js,/onLocaleChange\(paintToggle\)/);
});

test("Regenerate-suggestions button never takes a number key",async()=>{
 const js=await readFile(new URL("../src/ui-motion.js",import.meta.url),"utf8");
 assert.match(js,/NOT_ACTIONS="[^"]*#refreshSuggestionsBtn/);
 assert.match(js,/filter\(b=>!b\.closest\(NOT_ACTIONS\)/);
});
