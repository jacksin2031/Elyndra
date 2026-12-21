// Node module hooks that apply index.html's import map, so headless runs load the same
// module graph (hotfix wrappers, cache-busted URLs) that the browser loads.
let root="",imports={};
export async function initialize(data={}){root=String(data.root||"");imports=data.imports||{}}
export async function resolve(specifier,context,next){
 const parent=context?.parentURL;
 const relative=/^\.{1,2}\//.test(specifier);
 if(root&&((relative&&parent)||specifier.startsWith("file:"))){
  const url=new URL(specifier,relative?parent:undefined);
  if(url.href.startsWith(root)){
   const mapped=imports["./"+url.href.slice(root.length)];
   if(mapped)return next(new URL(mapped,root).href,context)
  }
 }
 return next(specifier,context)
}
