// Native stock donor node357: exact original downloaded clock photo texture.
// The display originally reads static 1:00. Only the functional luminous digit
// field is updated to the existing game clock. Actual source photo pixels
// supply every glyph and the unlit lens background: no decorative drawing.
export const STOCK_CLOCK_SOURCE_RECT=Object.freeze({x:272,y:648,w:320,h:72,atlasW:2048,atlasH:1024});
const C=STOCK_CLOCK_SOURCE_RECT,SEG={'0':'ab cdef'.replace(/ /g,''),'1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd','7':'abc','8':'abcdefg','9':'abfgcd'};
export function stockClockSourcePixels(original,time,powered){
 if(!(original instanceof Uint8ClampedArray)||original.length!==C.w*C.h*4)throw Error('Stock source clock crop size');
 const out=new Uint8ClampedArray(original),at=(x,y)=>((y-C.y)*C.w+x-C.x)*4;
 const src=(x,y)=>{const i=at(x,y);return original.subarray(i,i+4)};
 const set=(x,y,p)=>{const i=at(x,y);out.set(p,i)};
 // Remove ONLY the baked static functional time. Sample the original adjacent
 // unlit lens strip at the same row to preserve genuine lens shading/photo.
 for(let y=664;y<=701;y++)for(let x=398;x<=536;x++){const q=src(355+Math.round((x-398)/138*35),y),p=src(x,y),f=Math.min(1,(x-398)/3,(536-x)/3,(y-664)/2,(701-y)/2);set(x,y,new Uint8ClampedArray([p[0]*(1-f)+q[0]*f,p[1]*(1-f)+q[1]*f,p[2]*(1-f)+q[2]*f,255]));}
 if(!powered)return out;
 const match=/^(\d{1,2}):(\d{2})$/.exec(String(time));if(!match||+match[1]>23||+match[2]>59)return out;
 const digits=(match[1].padStart(2,'0')+match[2]).split('');
 const luminous=p=>(p[1]>=110&&p[0]>=85)||(p[1]>=60&&p[0]>=38&&p[1]>=p[2]*1.025);
 // Original source 0 has six illuminated photographed strokes. Assign only
 // its already luminous original pixels to those strokes, preserving true
 // per-pixel green-white glow/blur. Center uses actual top stroke pixels
 // shifted down along the source photograph's slight shear.
 const seg={a:[],b:[],c:[],d:[],e:[],f:[],g:[]};
 for(let y=664;y<=699;y++)for(let x=442;x<=486;x++){
  const p=src(x,y);if(!luminous(p))continue;
  const sx=x-441,sy=y-664,ux=sx-.24*sy;
  let k;if(y<=672)k='a';else if(y>=690)k='d';else if(y<682)k=ux<19?'f':'b';else k=ux<19?'e':'c';
  seg[k].push([sx,sy,p]);if(k==='a'&&x>=448&&x<=476)seg.g.push([sx+3,sy+14,p]);
 }
 if(Object.values(seg).some(q=>q.length<20))throw Error('Stock source original clock stroke pixels missing');
 function digit(value,x){
  if(value==='1'){
   // Actual original source numeral 1, not a simulated font.
   for(let yy=664;yy<=699;yy++)for(let xx=400;xx<=425;xx++){const p=src(xx,yy);if(luminous(p)&&!(xx>=424&&(yy<679||yy>684)))set(x+10+xx-400,yy,p)}
   return;
  }
  for(const k of SEG[value])for(const [dx,dy,p]of seg[k])set(x+dx,664+dy,p);
 }
 digit(digits[0],354);digit(digits[1],400);
 // Source genuine colon points, copied from original functional digits.
 for(let y=667;y<=695;y++)for(let x=424;x<=441;x++){const p=src(x,y);if(luminous(p)&&((y>=669&&y<=678)||(y>=686&&y<=695)))set(446+x-424,y,p)}
 digit(digits[2],464);digit(digits[3],510);
 return out;
}
export function bindDownloadedStockClock(T,mesh){
 const ensure=(x,msg)=>{if(!x)throw Error('Stock original functional clock: '+msg)};
 const original=mesh.material,old=original.map,g=mesh.geometry,uv=g.getAttribute('uv');
 ensure(mesh.userData?.sourceNode===357&&g.index?.count===6&&g.getAttribute('position')?.count===4&&uv?.count===4,'exact original source clock plane');
 ensure(original.name==='int4'&&old?.image?.width===C.atlasW&&old.image.height===C.atlasH&&old.flipY===false,'exact source 2048×1024 photo atlas');
 const mn=[Infinity,Infinity],mx=[-Infinity,-Infinity];for(let i=0;i<4;i++){const a=[uv.getX(i),uv.getY(i)];for(let k=0;k<2;k++){mn[k]=Math.min(mn[k],a[k]);mx[k]=Math.max(mx[k],a[k])}}
 ensure(Math.abs(mn[0]-.1351358)<1e-6&&Math.abs(mn[1]-.6366059)<1e-6&&Math.abs(mx[0]-.2875745)<1e-6&&Math.abs(mx[1]-.6992638)<1e-6,'exact original source clock UV extent');
 const canvas=document.createElement('canvas');canvas.width=C.w;canvas.height=C.h;const ctx=canvas.getContext('2d',{willReadFrequently:true});ensure(ctx,'source clock functional canvas');ctx.drawImage(old.image,C.x,C.y,C.w,C.h,0,0,C.w,C.h);const originalPixels=ctx.getImageData(0,0,C.w,C.h).data.slice();
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=old.colorSpace;tex.flipY=old.flipY;tex.magFilter=old.magFilter;tex.minFilter=old.minFilter;tex.generateMipmaps=old.generateMipmaps;tex.anisotropy=old.anisotropy;tex.matrixAutoUpdate=false;tex.matrix.set(C.atlasW/C.w,0,-C.x/C.w,0,C.atlasH/C.h,-C.y/C.h,0,0,1);
 const m=mesh.material=original.clone();m.map=tex;m.emissiveMap=tex;m.emissive.setRGB(1,1,1);m.emissiveIntensity=0;m.needsUpdate=true;
 let key=null,updates=0,display=null,power=0;
 function update(v){const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));const enabled=Number.isFinite(v.power)&&v.power>0,clock=String(v.clock??'');power=Math.max(0,Math.min(1.5,v.power??0))*sat(v.gain);m.emissiveIntensity=power*(.85-.40*sat(v.night));const next=enabled?clock:'OFF';if(next===key)return;key=next;display=enabled?clock:null;const pixels=stockClockSourcePixels(originalPixels,clock,enabled);const image=ctx.createImageData(C.w,C.h);image.data.set(pixels);ctx.putImageData(image,0,0);tex.needsUpdate=true;updates++}
 update({power:0,gain:1,night:0});return {update,info:()=>({sourceNode:357,sourceClockUV:[mn,mx],display,updates,emission:m.emissiveIntensity,sourceOriginalPhoto:true,sourcePixelGlyphs:true,power,fieldOnly:true})};
}
