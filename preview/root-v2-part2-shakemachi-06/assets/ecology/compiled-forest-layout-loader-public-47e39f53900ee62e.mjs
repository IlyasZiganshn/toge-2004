import {sealPublicForestWorkerResult} from "./public-forest-structural-guard-c9816b0adce3ab87.mjs";
export function loadNativeCompiledForestLayout(base=import.meta.url,{prepack=false}={}){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./compiled-forest-layout-worker-public-0c41cdf47653f76c.mjs',base),{type:'module'});
  worker.onmessage=({data})=>{worker.terminate();if(data.error)reject(Error(data.error));else{try{resolve(prepack?sealPublicForestWorkerResult(data.layout):data.layout)}catch(e){reject(e)}}};
  worker.onerror=e=>{worker.terminate();reject(Error(e.message))};
  worker.postMessage({url:new URL('./actual-native-forest-layout-compiled.bin.gz',base).href,atlasURL:prepack?new URL('./tree-impostors-native-mip.json',base).href:null});
 })
}
