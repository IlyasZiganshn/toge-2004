import {createPublicForestReceipt} from "./public-forest-structural-guard-c9816b0adce3ab87.mjs";
import {packForestHorizon} from "./pack-forest-horizon-worker.mjs";
import {readCompiledForestLayout} from './compiled-forest-layout.mjs';
self.onmessage=async({data})=>{try{
 const r=await fetch(data.url,{cache:'force-cache'});if(!r.ok||!r.body)throw Error('Native forest layout HTTP '+r.status);
 const buffer=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))).map(x=>x.toString(16).padStart(2,'0')).join('');if(sha!=='485fb4d4c62ab65593691c37a8966d3fb226d6826c46e8cfee2789fc02416a4a')throw Error('Native forest source layout checksum mismatch');
 const q=readCompiledForestLayout(buffer);if(data.atlasURL){const a=await fetch(data.atlasURL,{cache:'force-cache'});if(!a.ok)throw Error('Native forest atlas missing');const b=await a.arrayBuffer(),ah=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('');if(ah!=='0f0056076f869061add0690596571fd0189b2a5f4761f63f9d1f952d8e422568')throw Error('Exact native tree atlas metadata changed');const atlas=JSON.parse(new TextDecoder().decode(b)),horizon=packForestHorizon(q.renderLayout,atlas);q.horizon=horizon;q.publicForestProof=await createPublicForestReceipt(q,atlas,sha,ah);self.postMessage({layout:q,sha},horizon.sectors.flatMap(s=>[s.index.buffer,s.matrix.buffer,s.color.buffer,s.tile.buffer]))}else self.postMessage({layout:q,sha})
}catch(e){self.postMessage({error:String(e.message??e)})}};
