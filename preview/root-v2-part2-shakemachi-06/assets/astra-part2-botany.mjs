/** Original geometry for temperate Japanese summer roadside graminoids.
 * Morphology studies (no third-party artwork copied):
 * Hokkaido University: https://hosho.ees.hokudai.ac.jp/tsuyu/top/plt/grass/miscanthus/sin.html
 * University of Minnesota: https://miscanthus.cfans.umn.edu/habitat/miscanthus-japan
 * Japan MLIT seasonal guide: https://www.mlit.go.jp/tagengo-db/common/001561578.pdf
 * Susuki-like arches and short/mown sedge-like growth, not a surveyed species
 * map. August green blades; no generic dense autumn seed heads.
 */
const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const mix=(a,b,t)=>a+(b-a)*t;
function rng(seed) {
  let x=seed>>>0;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
}

export function vergeVariant(x,z){
  // Coherent wetter/shaded/short-grass pockets; randomize individual
  // specimens only within their local morphology family.
  let h=Math.imul(Math.floor(x*17.71),0x45d9f3b)^Math.imul(Math.floor(z*13.13),0x27d4eb2d);
  h=Math.imul(h^(h>>>16),0x7feb352d);h=(h^(h>>>15))>>>0;
  const patch=Math.sin(x*.071+z*.037)+.5*Math.sin(z*.122-x*.091);
  const variant=(patch>.12?3:0)+h%3;
  return {variant,width:.88+((h>>>9)&255)/255*.22,height:.82+((h>>>17)&255)/255*.30};
}

/** Folded open leaf surfaces. Every blade has its own root, arc, taper, twist,
 * age and longitudinal vein. No alpha-cutout sheets or billboard basis.
 * Normalized y=0 is the ground contact; the original instance scale controls
 * metres in the world. */
export function buildVergeGrass(variant=0){
  if(!Number.isInteger(variant)||variant<0||variant>5)throw RangeError("grass variant");
  const rnd=rng(74197+variant*11239),short=variant>=3;
  const position=[],color=[],uv=[],indices=[],roots=[];
  const groups=short?4:3;let bladeCount=0;
  const push=(p,c,u,v)=>{const id=position.length/3;position.push(...p);color.push(...c);uv.push(u,v);return id;};
  for(let g=0;g<groups;g++){
    const gx=(g-(groups-1)/2)*(.23+.025*rnd()),gz=(rnd()-.5)*.30;
    const phase=rnd()*TAU,perGroup=(short?12:15)+(variant%3===2?1:0);
    for(let j=0;j<perGroup;j++){
      const angle=phase+j*2.399963+(rnd()-.5)*.85;
      const radial=[Math.cos(angle),0,Math.sin(angle)];
      const side=[-radial[2],0,radial[0]];
      const root=[gx+radial[0]*(.012+.042*rnd()),-.009+rnd()*.007,gz+radial[2]*(.012+.042*rnd())];
      roots.push(root);bladeCount++;
      const young=rnd()<.24,old=rnd()<.18;
      const upright=young||rnd()<.13;
      const h=(short?.31:.43)+rnd()*(short?.57:.68);
      const reach=(short?.15:.24)+rnd()*(short?.24:.23);
      const bend=(rnd()-.5)*.09, twist=(rnd()-.5)*1.2;
      const width=(.0051+rnd()*.0070)*(short?.84:1);
      const curve=t=>{
        const arch=upright?t:(Math.sin(Math.PI*.78*t)*.88+.12*t);
        return add(add(add(root,radial,reach*t**1.42),[0,1,0],h*arch),side,bend*t*t);
      };
      const base=[.055+rnd()*.04,.105+rnd()*.065,.018+rnd()*.025];
      const leaf=young?[.095+rnd()*.045,.22+rnd()*.07,.04+rnd()*.025]:[.08+rnd()*.05,.17+rnd()*.055,.035+rnd()*.03];
      let prior=null;
      const rings=6;
      for(let ring=0;ring<rings;ring++){
        const t=ring/rings, center=curve(t);
        const tangent=norm(add(curve(Math.min(1,t+.003)),curve(Math.max(0,t-.003)),-1));
        const up=norm(cross(side,tangent));
        // Rotate the leaf width around its growing midrib; the crease follows
        // the path and its exposed face rolls naturally with age and arc.
        const turn=twist*t;
        const transverse=norm(add(side.map(x=>x*Math.cos(turn)),up,Math.sin(turn)));
        const ridge=norm(cross(transverse,tangent));
        const w=width*(.44+.80*Math.sin(Math.PI*(t+.04)))*Math.pow(1-t,.52);
        const shade=clamp(t*2.0,0,1);
        let c=base.map((b,k)=>mix(b,leaf[k],shade));
        if(old&&t>.6){const dry=(t-.6)*.82;c=c.map((v,k)=>mix(v,[.26,.215,.085][k],dry));}
        const row=[
          push(add(center,transverse,-w),c,0,t),
          push(add(center,ridge,w*.34),c.map(x=>x*1.065),.5,t),
          push(add(center,transverse,w),c,1,t)
        ];
        if(prior){
          for(let k=0;k<2;k++)indices.push(prior[k],row[k],prior[k+1],prior[k+1],row[k],row[k+1]);
        }
        prior=row;
      }
      const tipColor=old?[.235,.195,.077]:leaf.map(v=>v*.90);
      const tip=push(curve(1),tipColor,.5,1);
      indices.push(prior[0],tip,prior[1],prior[1],tip,prior[2]);
    }
  }
  return {position,color,uv,indices,roots,bladeCount,variant};
}

// The same bend is installed in standard and depth materials. The world-root
// position sets a coherent gust, while individual species share sunlight, wet
// PBR and existing ground shade. Root displacement is exactly zero.
const WIND_PREAMBLE=
"uniform float uVergeWindTime;\n"+
"vec2 vergeBend(){\n"+
"  vec2 q=instanceMatrix[3].xz;\n"+
"  float gust=.55+.45*sin(uVergeWindTime*.94+q.x*.12+q.y*.077);\n"+
"  return vec2((.023+.016*gust)*sin(uVergeWindTime*1.89+q.x*.09+q.y*.043),\n"+
"              (.017+.010*gust)*cos(uVergeWindTime*1.39+q.y*.113));\n"+
"}\n";
export function installGrassWind(material,clock,visible=true){
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
  const inject=(s,anchor,addition)=>{
    if(s.split(anchor).length!==2)throw Error("Verge grass shader anchor "+anchor);
    return s.replace(anchor,anchor+"\n"+addition);
  };
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    shader.uniforms.uVergeWindTime=clock;
    shader.vertexShader=WIND_PREAMBLE+(visible?"varying vec2 vVergeBlade;\n":"")+shader.vertexShader;
    if(visible){
      shader.vertexShader=inject(shader.vertexShader,"#include <beginnormal_vertex>",
        "vec2 vergeSlope=vergeBend()*2.*max(0.,position.y); objectNormal.y-=dot(vergeSlope,objectNormal.xz);");
    }
    shader.vertexShader=inject(shader.vertexShader,"#include <begin_vertex>",
      "float vergeHeight=max(0.,position.y); transformed.xz+=vergeBend()*vergeHeight*vergeHeight;"+
      (visible?"vVergeBlade=uv;":""));
    if(visible){
      shader.fragmentShader="varying vec2 vVergeBlade;\n"+shader.fragmentShader;
      shader.fragmentShader=inject(shader.fragmentShader,"#include <map_fragment>",
        // Pale midrib bounded in reflectance, not emissive. Longitudinal leaf
        // tissue running beside it is modeled without a color/alpha picture.
        "float vein=1.-smoothstep(.015,.08,abs(vVergeBlade.x-.5));"+
        "float cuticle=.95+.05*cos(vVergeBlade.x*31.4159);"+
        "diffuseColor.rgb*=cuticle; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.10,1.17),vein*.55);");
    }
  };
  material.customProgramCacheKey=()=>key+"|verge-native-folded-"+Number(visible)+"-v1";
  material.needsUpdate=true;
  return material;
}

