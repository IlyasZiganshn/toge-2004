export function loadNativeCompiledForestLayout(base=import.meta.url,{prepack=false}={}){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./compiled-forest-layout-worker.mjs',base),{type:'module'});
  worker.onmessage=({data})=>{worker.terminate();if(data.error)reject(Error(data.error));else resolve(data.layout)};
  worker.onerror=e=>{worker.terminate();reject(Error(e.message))};
  worker.postMessage({url:new URL('./actual-native-forest-layout-compiled.bin.gz',base).href,atlasURL:prepack?new URL('./tree-impostors-native-mip.json',base).href:null});
 })
}
