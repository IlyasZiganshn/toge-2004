// The webgl drawing buffer is transient: capture synchronously after the completed
// game draw, not in an unrelated rAF after the browser has discarded it.
export type RecorderState={recording:boolean;elapsed:number;mime:string;failed?:boolean};
const ORDER=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4;codecs=avc1,opus','video/mp4;codecs=vp9,opus','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
export const OUTPUT={w:1920,h:1080};
// FHD output remains fixed. Only opt out of a native-FHD re-render when the
// established display budget cannot carry it (or the browser reports software GL).
export function canCaptureNative(software:boolean,n:number,p50:number,p95:number){return !software&&!(n>=6&&(p50>66||p95>145));}
export function fitCapture(w:number,h:number){
 const ratio=Math.min(OUTPUT.w/Math.max(1,w),OUTPUT.h/Math.max(1,h));const width=Math.max(2,Math.round(w*ratio/2)*2),height=Math.max(2,Math.round(h*ratio/2)*2);
 return {x:Math.floor((OUTPUT.w-width)/2),y:Math.floor((OUTPUT.h-height)/2),width,height};
}
export function createRecorder(game:HTMLCanvasElement,glass:HTMLCanvasElement,audio:()=>MediaStream|null,update:(s:RecorderState)=>void){
 const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d',{alpha:false});
 let mr:MediaRecorder|null=null,chunks:Blob[]=[],vt:CanvasCaptureMediaStreamTrack|null=null,active=false,mixed:MediaStreamTrack[]=[],startMs=0,earliest=0,mime='';
 const emit=(failed=false)=>update({recording:active,elapsed:active?(performance.now()-startMs)/1000:0,mime,failed});
 const cleanup=()=>{vt?.stop();vt=null;mr=null;active=false;chunks=[];emit();};
 function stop(){
  if(!active)return;active=false;emit();if(!mr){cleanup();return;}
  if(mr.state==='recording'){try{mr.requestData();}catch{}mr.stop();}else cleanup();
 }
 function start(){
  if(active||mr||!ctx||typeof MediaRecorder==='undefined'||!canvas.captureStream)return;
  try{mixed=audio()?.getAudioTracks()??[];if(!mixed.length)throw Error('missing game audio');
   canvas.width=OUTPUT.w;canvas.height=OUTPUT.h;chunks=[];active=true;earliest=0;startMs=performance.now();emit();
  }catch{cleanup();emit(true);}
 }
 // CaptureStream snapshots the canvas on creation even for manual requestFrame.
 // Construct the stream only AFTER compositing the first real render.
 function armStream(){
  try{
   let stream=canvas.captureStream(0);vt=stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
   if(!vt.requestFrame){vt.stop();stream=canvas.captureStream(30);vt=stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;}
   for(const track of mixed)stream.addTrack(track); // borrowed audio tracks: NEVER stop the game's master output
   let choice:MediaRecorder|null=null;
   for(const m of ORDER){if(!MediaRecorder.isTypeSupported(m))continue;try{choice=new MediaRecorder(stream,{mimeType:m,videoBitsPerSecond:10000000,audioBitsPerSecond:192000});break;}catch{}}
   if(!choice)throw Error('no supported muxer');
   mr=choice;mime=mr.mimeType;
   mr.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   mr.onerror=()=>{cleanup();emit(true);};
   mr.onstop=()=>{const token=mime,parts=chunks.slice();cleanup();if(parts.length===0){emit(true);return;}
    const blob=new Blob(parts,{type:token}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
    a.download='toge-2004-'+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+(token.includes('mp4')?'.mp4':'.webm');
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   };return mr;
  }catch{cleanup();emit(true);return null;}
 }
 function frame(){
  if(!active||!ctx)return;const at=performance.now();if(at<earliest)return;
  const r=fitCapture(game.width,game.height);
  try{
   // Aspect is preserved. Native scene resolution is negotiated by main while active.
   ctx.fillStyle='#000';ctx.fillRect(0,0,OUTPUT.w,OUTPUT.h);
   ctx.drawImage(game,r.x,r.y,r.width,r.height);ctx.drawImage(glass,r.x,r.y,r.width,r.height);
   const rec=mr??armStream();if(!rec)return;if(rec.state==='inactive'){rec.start(500);startMs=at;}vt?.requestFrame?.();earliest=at+1000/30-1;emit();
  }catch{stop();emit(true);}
 }
 return {get supported(){return typeof MediaRecorder!=='undefined'&&!!ctx&&typeof canvas.captureStream==='function'&&ORDER.some(m=>MediaRecorder.isTypeSupported(m));},
 get recording(){return active;},toggle(){if(active)stop();else start();},stop,frame};
}
