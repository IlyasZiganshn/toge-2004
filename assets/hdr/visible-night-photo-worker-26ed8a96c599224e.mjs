// One genuine CC0 night source decode off the main render thread.
import {NIGHT_SOURCES,decodeOfficialNightRGBE} from './main-night-photo-sky-75decc0c8dccb3cf.mjs';
self.onmessage=async ev=>{try{
 const {key,bytes}=ev.data,source=NIGHT_SOURCES.find(s=>s.key===key);
 if(key!=='clear'||!source||!(bytes instanceof ArrayBuffer)||bytes.byteLength!==source.bytes)throw Error('Night photo worker input');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==source.sha256)throw Error('Night photo worker SHA mismatch');
 const {packed,stats}=decodeOfficialNightRGBE(bytes,key);
 self.postMessage({ok:true,sourceSHA256:sha,stats,packed},[packed.buffer]);
}catch(e){self.postMessage({ok:false,error:String(e?.message??e)})}};
