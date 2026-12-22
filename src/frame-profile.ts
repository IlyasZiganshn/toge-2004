// Bounded history of completed wall-clock display frames (not simulation substeps).
export class FrameWindow{
 private times:Float64Array;private cursor=0;private samples=0;
 constructor(cap=240){this.times=new Float64Array(Math.max(1,Math.floor(cap)))}
 add(ms:number){if(!Number.isFinite(ms)||ms<=0)return;this.times[this.cursor]=ms;this.cursor=(this.cursor+1)%this.times.length;this.samples=Math.min(this.times.length,this.samples+1)}
 read(){const z=Array.from(this.times.subarray(0,this.samples)).sort((a,b)=>a-b);const pick=(f:number)=>z[Math.max(0,Math.ceil(z.length*f)-1)]??0;
 return {n:z.length,p50:pick(.5),p95:pick(.95),p99:pick(.99),over33:z.filter(x=>x>1000/30).length}}
 reset(){this.cursor=this.samples=0}
}
type Timer={TIME_ELAPSED_EXT:number,GPU_DISJOINT_EXT:number};
export function gpuScope(gl:WebGL2RenderingContext){
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2') as Timer|null;
 let running:WebGLQuery|null=null,latest:number|null=null;const pend:WebGLQuery[]=[];
 return {begin(enabled:boolean){
  if(!ext)return;
  if(gl.getParameter(ext.GPU_DISJOINT_EXT)){for(const q of pend)gl.deleteQuery(q);pend.length=0;latest=null}
  while(pend.length&&gl.getQueryParameter(pend[0],gl.QUERY_RESULT_AVAILABLE)){const q=pend.shift()!;latest=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q)}
  if(enabled&&!running&&pend.length<6){const q=gl.createQuery();if(q){gl.beginQuery(ext.TIME_ELAPSED_EXT,q);running=q}}
 },end(){if(ext&&running){gl.endQuery(ext.TIME_ELAPSED_EXT);pend.push(running);running=null}},get ms(){return latest}};
}
