// Create a classic deferred entry for file://, where module scripts require CORS.
import { readFile, writeFile, readdir } from "node:fs/promises";
const html = await readFile("dist/index.html", "utf8");
const entry = html.match(
  /<script type="module" crossorigin src="(.+?)"><\/script>/,
);
if (!entry) throw Error("Expected a single Vite module entry");
const js = await readFile("dist/" + entry[1], "utf8");
// Local origins cannot upload external file:// images to WebGL. Embed the same licensed
// textures for double-click Play.html only, without increasing the hosted module download.
const textures=Object.fromEntries(await Promise.all((await readdir("dist/textures")).filter(n=>/\.(jpg|webp|png)$/.test(n)).map(async n=>["./textures/"+n,"data:image/"+(n.endsWith(".jpg")?"jpeg":n.split(".").pop())+";base64,"+(await readFile("dist/textures/"+n)).toString("base64")])));
const models=Object.fromEntries(await Promise.all((await readdir("dist/models")).filter(n=>n.endsWith(".glb")).map(async n=>["./models/"+n,"data:model/gltf-binary;base64,"+(await readFile("dist/models/"+n)).toString("base64")])));
// Multiple ordinary scripts preserve file:// compatibility and defer order. Content-address
// every piece so a cached Play.html can never match a newer incompatible model registry.
const {createHash}=await import('node:crypto');
const entries=[];async function emit(label,source){new Function(source);const url='./assets/portable-'+label+'-'+createHash('sha256').update(source).digest('hex').slice(0,12)+'.js';await writeFile('dist/'+url,source);entries.push('<script defer src="'+url+'"></script>');}
for(const [name,registry]of [['Models',models],['Textures',textures]]){
 let group={},size=0,n=0;const flush=async()=>{if(!size)return;await emit(name.toLowerCase()+n++,'globalThis.togePortable'+name+'??={};Object.assign(globalThis.togePortable'+name+','+JSON.stringify(group)+');');group={};size=0;};
 for(const [key,value]of Object.entries(registry).sort(([a],[b])=>a.localeCompare(b))){if(size+value.length>3000000)await flush();group[key]=value;size+=value.length;}await flush();
}
await emit('game','(async()=>{"use strict";\n'+js+'\n})();');
await writeFile('dist/Play.html',html.replace(entry[0],entries.join('\n')).replace('stylesheet" crossorigin','stylesheet"'));
