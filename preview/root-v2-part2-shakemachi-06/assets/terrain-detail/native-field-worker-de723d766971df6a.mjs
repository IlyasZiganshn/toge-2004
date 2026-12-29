import {decodeNativeFields} from './native-field-decode-bce819429372aa87.mjs';
self.addEventListener('message',async({data})=>{
 if(data?.op!=='decodeNativeTerrainFields')return;
 try{const result=await decodeNativeFields(data.manifest,async name=>{if(typeof name!=='string'||name.startsWith('/')||name.includes('..'))throw Error('Invalid material field relative path');const r=await fetch(new URL(name,data.baseURL),{credentials:'same-origin'});if(!r.ok)throw Error(name+' HTTP '+r.status);return r.arrayBuffer()});self.postMessage({id:data.id,result},Object.values(result))}catch(e){self.postMessage({id:data.id,error:e.message||String(e)})}
});
