import {roadEdge} from "./roadside";
import * as T from "three";

type Sample = (s:number,x:number)=>T.Vector3;
const section=[
  [.10,.412,.48],[.058,.432,.68],[.008,.478,.9],[0,.5,1],
  [.011,.52,.92],[.066,.574,.68],[.068,.602,.65],[.012,.658,.96],
  [0,.68,1],[.008,.699,.94],[.069,.752,.85],[.104,.765,.72],
];
const up=new T.Vector3(0,1,0);

// Sweep the rolled steel section along the road. Texture distances in metres,
// indexed independently of chunk boundaries, including the reverse-facing verge.
export function beam(point:Sample,start:number,end:number,side:number){
  const v:number[]=[],uv:number[]=[],idx:number[]=[],colors:number[]=[];
  const count=section.length;
  for(let s=start;s<=end;s++){
    const seam=(s%4===0);
    for(let j=0;j<count;j++){
      const [x,y,light]=section[j];
      const p=point(s,side*(roadEdge(s,side)+x));
      v.push(p.x,p.y+y,p.z);
      uv.push((y-.412)/.353,s/4);
      const c=light*(seam?.94:1);
      colors.push(c,c,c);
      if(s>start && j){
        const i=v.length/3-1;
        idx.push(i-count-1,i-count,i,i-count-1,i,i-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(v,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Joined post, collar, stand-off, hex fasteners and hooded reflector.
// The local X axis points towards the traffic lane.
export function support(detail:boolean){
  const v:number[]=[],colors:number[]=[],indices:number[]=[];
  function lathe(axis:"x"|"y"|"z",x:number,y:number,z:number,n:number,
    profile:number[][],color:number){
    const base=v.length/3,tint=new T.Color(color);
    for(const [h,r] of profile){
      for(let i=0;i<n;i++){
        const a=(i+.5)*Math.PI*2/n,u=r*Math.cos(a),w=r*Math.sin(a);
        if(axis==="x")v.push(x+h,y+u,z+w);
        if(axis==="y")v.push(x+w,y+h,z+u);
        if(axis==="z")v.push(x+u,y+w,z+h);
        colors.push(tint.r,tint.g,tint.b);
      }
    }
    for(let j=0;j<profile.length-1;j++){
      const k=base+j*n;
      for(let i=0;i<n;i++){
        const a=k+i,b=k+(i+1)%n;
        indices.push(a,b,b+n,a,b+n,a+n);
      }
    }
    const cap=base+n*(profile.length-1);
    const backward=profile[0][0]>profile[profile.length-1][0];
    for(let i=1;i<n-1;i++)indices.push(cap,cap+i+(backward?1:0),cap+i+(backward?0:1));
  }
  const zinc=0xadb1ad;
  lathe("y",0,0,0,detail?10:6,[[-.13,.065],[.784,.065]],0xc1c3bd);
  if(detail){
    lathe("y",0,0,0,12,[[.756,.068],[.785,.071],[.796,.057]],0x747979);
    lathe("y",0,0,0,12,[[-.052,.081],[.032,.081],[.046,.067]],0x78746e);
    lathe("x",0,.59,0,8,[[.03,.048],[.113,.048]],0x787f7e);
    lathe("x",0,.59,0,12,[[.105,.027],[.119,.027]],0x67615a);
    lathe("x",0,.59,0,6,[[.117,.017],[.135,.017],[.138,.014]],zinc);
    for(const dy of [.474,.704]){
      lathe("x",0,dy,0,8,[[.156,.018],[.178,.018],[.183,.012]],0x838887);
    }
  }
  lathe("y",0,0,0,6,[[.78,.019],[.857,.019]],zinc);
  const n=detail?10:6;
  if(detail)lathe("z",0,.866,0,n,[[-.035,.058],[.035,.058]],0x5e6262);
  for(const d of [-1,1]){
    if(detail)lathe("z",0,.866,0,n,[[d*.034,.055],[d*.041,.05]],zinc);
    lathe("z",0,.866,0,n,detail?[[d*.042,.045],[d*.044,.045]]:[[d*.044,.045]],0xffa622);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(v,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function guardrails(point:Sample,metal:T.Texture){
  const panel=new T.MeshStandardMaterial({map:metal,vertexColors:true,roughness:.54,
    metalness:.28,side:T.DoubleSide});
  const fittings=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    roughness:.48,metalness:.27});
  fittings.onBeforeCompile=shader=>{
    // Boost only light returned towards its source. Use the projected beam
    // after clipping, cookie and shadow attenuation, not ambient daylight.
    const chunk=T.ShaderChunk.lights_fragment_begin;
    const spot=chunk.indexOf("spotLight = spotLights[ i ];");
    const direct=chunk.indexOf("RE_Direct(",spot);
    if(spot<0||direct<0)return;
    const retro=`
      if(vColor.r>.95 && vColor.b<.05 && directLight.visible){
        directLight.color*=vec3(1.,.86,.57)+vec3(5.,2.4,.45)*pow(max(0.,dot(directLight.direction,normalize(vViewPosition))),100.);
      }
    `;
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
      chunk.slice(0,direct)+retro+chunk.slice(direct));
  };
  const shared=[support(false),support(true)];
  const pooled=new Set(shared);
  const posts=new Map<T.InstancedMesh,number>();
  return {
    build(group:T.Group,start:number,end:number,side:number){
      const rail=new T.Mesh(beam(point,start,end,side),panel);
      rail.receiveShadow=true;
      const legs=new T.InstancedMesh(shared[0],fittings,(end-start)/4);
      const m=new T.Matrix4();
      for(let i=0;i<legs.count;i++){
        const s=start+4*i;
        const p=point(s,side*(roadEdge(s,side)+.18));
        const inward=point(s,0).sub(p).normalize();
        const tangent=new T.Vector3().crossVectors(inward,up);
        legs.setMatrixAt(i,m.makeBasis(inward,up,tangent).setPosition(p));
      }
      legs.receiveShadow=true;
      posts.set(legs,(start+end)/2);
      group.add(rail,legs);
    },
    release(mesh:T.Mesh){
      if(mesh instanceof T.InstancedMesh)posts.delete(mesh);
      if(!pooled.has(mesh.geometry))mesh.geometry.dispose();
    },
    update(position:number){
      for(const [legs,centre] of posts){
        const geometry=shared[Math.abs(centre-position)<52?1:0];
        if(legs.geometry!==geometry){
          legs.geometry=geometry;
          legs.boundingSphere=null;
        }
      }
    },
  };
}
