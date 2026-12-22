/** Windshield in vehicle-rig metres, including the wrap that the render mesh uses. */
export const PANE={left:-1.36,right:.66,middle:-.35,base:-.322,rise:.72,depth:.44,front:-1.142} as const;
export type Pt={x:number;y:number};
export type Edge={inner:Pt;outer:Pt};
export type Sweep={from:Edge;to:Edge};
export const lipMounts=[{x:.28,y:-.326,arm:.34,length:.50,ratio:1},{x:-.24,y:-.322,arm:.33,length:.48,ratio:.96}] as const;
export function paneUV(x:number,y:number){
 const nx=(x-PANE.middle)/.95;
 return {x:(x-PANE.left)/(PANE.right-PANE.left),y:(y-PANE.base-.016*(1-nx*nx))/PANE.rise};
}
export function paneDepth(x:number,y:number){
 const nx=(x-PANE.middle)/.95;
 return PANE.front+paneUV(x,y).y*PANE.depth-.072*nx*nx;
}
export function onPane(m:typeof lipMounts[number],sweep:number,x:number,y:number,z:number){
 const a=-.03-sweep*m.ratio,c=Math.cos(a),sn=Math.sin(a);
 const px=m.x+x*c-y*sn,py=m.y+(x*sn+y*c)*Math.cos(Math.atan2(PANE.depth,PANE.rise));
 return {x:px,y:py,z:paneDepth(px,py)+z-.003};
}
export function lipEdge(m:typeof lipMounts[number],sweep:number){
 const edge=(x:number)=>onPane(m,sweep,x,.001,.002);
 return {inner:edge(-m.arm-.03+m.length/2),outer:edge(-m.arm-.03-m.length/2)};
}
const area=(a:Pt,b:Pt,p:Pt)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
function inTri(a:Pt,b:Pt,c:Pt,p:Pt){
 if(Math.abs(area(a,b,c))<1e-12)return false;
 const u=area(a,b,p),v=area(b,c,p),w=area(c,a,p);
 return (u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0);
}
export function swept(s:Sweep,p:Pt){
 return inTri(s.from.inner,s.from.outer,s.to.outer,p)||inTri(s.from.inner,s.to.outer,s.to.inner,p);
}
