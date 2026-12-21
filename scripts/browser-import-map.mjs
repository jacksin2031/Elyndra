// Load Elyndra modules in Node through the same import map the browser uses.
//   import {installBrowserImportMap,appImport} from "./browser-import-map.mjs";
//   installBrowserImportMap(); const client=await appImport("ai-client");
// appImport(name) imports the module exactly as app.js does (same ?v= specifier), so the
// import map can redirect it to the current hotfix wrapper.
import {readFileSync} from "node:fs";
import {register} from "node:module";

const ROOT=new URL("../",import.meta.url);
let installed=false;

export function readImportMap(html=readFileSync(new URL("index.html",ROOT),"utf8")){
 const out={};
 for(const m of html.matchAll(/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi))Object.assign(out,JSON.parse(m[1])?.imports||{});
 return out
}

export function installBrowserImportMap(){
 if(installed)return;
 register("./browser-import-map-hooks.mjs",import.meta.url,{data:{root:ROOT.href,imports:readImportMap()}});
 installed=true
}

export function appSpecifier(name,appSource=readFileSync(new URL("app.js",ROOT),"utf8")){
 const escaped=String(name).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const m=appSource.match(new RegExp(`["'](\\./src/${escaped}\\.js(?:\\?v=\\d+)?)["']`));
 if(!m)throw new Error("APP_IMPORT_NOT_FOUND: "+name);
 return m[1]
}

export async function appImport(name){
 installBrowserImportMap();
 return import(new URL(appSpecifier(name),ROOT).href)
}
