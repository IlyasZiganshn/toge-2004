"""Road furniture patch for the exact c003 route. No protected textures/assets."""
MODULES=()
SIGNAGE = r"""
// Roadside traffic furniture sourced to the 1984 Japanese delineator directive.
// Native anchor placement and route labels retained. No new official route IDs.
function createAstraSignage(scene,instance,plane){
  const named=(geometry,material,capacity,name,cast=false)=>{
    const place=instance(geometry,material,capacity,cast);
    // instance() installs its InstancedMesh directly into the route scene.
    const mesh=scene.children[scene.children.length-1];
    mesh.name=name;mesh.receiveShadow=true;
    return {place,mesh};
  };
  const galvanised=new Y({name:'Astra galvanised sign plate',color:0xa4a8a5,metalness:.68,roughness:.56});
  const postPaint=new Y({name:'Astra chalked white delineator steel',color:0xe1e0d5,metalness:.15,roughness:.76});
  const housing=new Y({name:'Astra sealed dark reflector frame',color:0x494a42,metalness:.05,roughness:.73});
  const round=(diam,depth,segments=32)=>new wu(diam*.5,diam*.5,depth,segments).rotateX(Math.PI/2);
  const post=named(new wu(.028,.036,1.02,12).translate(0,.49,0),postPaint,400,'Astra delineator white steel post',true);
  const frame=named(round(.108,.042,24).translate(0,.93,0),housing,400,'Astra delineator sealed reflector housing');
  // 1984 minimum photometric values are normalized by the 70 mm test area:
  // response at observation angle .2/.5/1.5 deg and entrance 0/10/20 deg;
  // scale is engineering estimate in the engine's existing lighting units,
  // not a laboratory certified JIS D5500 lamp.
  const photometry=(color,gain,name,white)=>{
    const mat=new Y({name, color,roughness:.31,metalness:0});
    const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=function(shader,renderer){
      prior.call(this,shader,renderer);
      shader.uniforms.uAstraRetroGain={value:gain};
      shader.uniforms.uAstraRetroWhite={value:white?1:0};
      const include='#include <lights_physical_pars_fragment>';
      const hook='reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;';
      const chunk=i_.lights_physical_pars_fragment;
      if(!shader.fragmentShader.includes(include)||chunk.split(hook).length!==2)throw Error('Astra 1984 delineator PBR hook missing');
      shader.fragmentShader=shader.fragmentShader.replace(include,`uniform float uAstraRetroGain,uAstraRetroWhite;
float astraRoadRetro(float alpha,float beta){
  // Log interpolation between the documented photometric points.
  float mid=mix(11./22.,17./35.,uAstraRetroWhite);
  float end=mix(.34/22.,.55/35.,uAstraRetroWhite);
  float obs=alpha<=.2?1.:
      (alpha<=.5?exp(log(mid)*(alpha-.2)/.3):
      (alpha<=1.5?mid*exp(log(end/mid)*(alpha-.5)):end*exp(-3.8*(alpha-1.5))));
  float enter=beta<=20.?1.-.4*beta/20.:.6*(1.-smoothstep(20.,58.,beta));
  return obs*enter;
}
`+chunk.replace(hook,hook+`
  // Actual per-light irradiance already contains spot map, range and shadow
  // terms. No emissive, camera flashlight or night-mode brightness fiction.
  if(dotNL>0.){
    float observation=degrees(acos(clamp(dot(geometryViewDir,directLight.direction),-1.,1.)));
    float entrance=degrees(acos(clamp(dotNL,0.,1.)));
    float response=astraRoadRetro(observation,entrance);
    vec3 pigment=max(material.diffuseColor,vec3(.00001));
    pigment/=max(.02,dot(pigment,vec3(.2126,.7152,.0722)));
    reflectedLight.directSpecular+=irradiance*pigment*(uAstraRetroGain*response);
  }
`));
    };
    mat.customProgramCacheKey=()=>key+'|astra-roadside-retro-1984-v1';
    mat.needsUpdate=true;return mat;
  };
  // Round 90 mm lenses, seated in one sealed housing. The same pole presents
  // the appropriate colour to the opposite travel direction on its other face.
  const lensGeo=round(.09,.005,32).translate(0,.93,.023);
  const area=Math.PI*.035**2;
  const white=named(lensGeo,photometry(0xf0e8d5,35/10.76/area,'Astra 1984 white retro lens',true),400,'Astra directional white lens');
  const amber=named(lensGeo,photometry(0xffa326,22/10.76/area,'Astra 1984 amber retro lens',false),400,'Astra directional amber lens');
  const speedPost=named(new wu(.50,.50,1,16),galvanised,64,'Astra circular regulatory steel pole',true);
  const delineator=(p,side,yaw)=>{
    post.place(p,1,1,1,yaw,0xffffff);
    frame.place(p,1,1,1,yaw,0xffffff);
    white.place(p,1,1,1,yaw+(side>0?Math.PI:0),0xffffff);
    amber.place(p,1,1,1,yaw+(side<0?Math.PI:0),0xffffff);
  };
  const rows=[post.mesh,frame.mesh,white.mesh,amber.mesh,speedPost.mesh];
  let boardNo=0;
  function board(texture,kind='plate'){
    // Keep the inherited convex mirror unchanged (known non-live optical
    // substitute, not represented as a faithful retroreflector).
    if(kind==='mirror')return instance(plane,new Y({map:texture,alphaTest:.45,roughness:.24,metalness:.18,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.18}),64);
    const id=boardNo++;
    const face=named(plane,new em({name:'Astra passive reflective sign face',map:texture,alphaTest:.45,
      roughness:.24,metalness:0,retroreflectivity:.92}),64,'Astra sign face '+kind+' '+id);
    const backGeo=kind==='round'?round(1,.014,48).translate(0,0,-.009):new Su(1,1,.014).translate(0,0,-.009);
    const back=named(backGeo,galvanised,64,'Astra physical sign backing '+kind+' '+id,true);
    rows.push(face.mesh,back.mesh);
    let rails=[];
    if(kind==='round')for(const y of [-.19,.19]){
      const a=named(new Su(.48,.068,.064).translate(0,y,-.05),galvanised,64,'Astra regulatory rear mounting rail '+id);
      rails.push(a);rows.push(a.mesh);
    }
    return(p,w,h,d,yaw,color=0xffffff,roll=0,tilt=0)=>{
      face.place(p,w,h,d,yaw,color,roll,tilt);
      back.place(p,w,h,d,yaw,0xffffff,roll,tilt);
      for(const rail of rails)rail.place(p,w,h,d,yaw,0xffffff,roll,tilt);
    };
  }
  if(new URLSearchParams(location.search).get('qa')==='1')Object.defineProperty(window,'qaPart2Signs',{get:()=>({
    geometry:{lensDiameter:.09,frameDiameter:.108,lensHeight:.93,postHeight:1.02,spacing:32/3},
    source:'1984 Ministry Construction delineator standard; candidate route placement',
    instances:rows.map(m=>({name:m.name,count:m.count,retroreflectivity:m.material.retroreflectivity??0,emissive:m.material.emissiveIntensity??0,
      emission:[m.material.emissive?.r??0,m.material.emissive?.g??0,m.material.emissive?.b??0],
      first:m.count?{position:Array.from(m.instanceMatrix.array.slice(12,15)),rotationZ:Array.from(m.instanceMatrix.array.slice(8,11))}:null}))
  })});
  return{delineator,board,speedPost:speedPost.place};
}

"""

def patch(source,once):
    # Define the factory before the native built-environment setup.
    source=once(source,'function CE(e){return()=>((e=Math.imul(1664525,e)+0x3c6ef35f|0)>>>0)/4294967296}',
        SIGNAGE+'\nfunction CE(e){return()=>((e=Math.imul(1664525,e)+0x3c6ef35f|0)>>>0)/4294967296}')
    old='me=e=>I(j,new Y({map:e,alphaTest:.45,roughness:.24,metalness:.18,emissive:0xffffff,emissiveMap:e,emissiveIntensity:.18}),64)'
    source=once(source,old,'__astraSignage=createAstraSignage(e,I,j),me=__astraSignage.board')
    source=once(source,')),_e=me(wE(128,160',"),'round'),_e=me(wE(128,160")
    source=once(source,')),ye=me(wE(96,256',"),'mirror'),ye=me(wE(96,256")
    source=once(source,'e.fillStyle=`#dc301e`,e.beginPath(),e.arc(128,128,126,0,7),e.fill(),e.fillStyle=`white`,e.beginPath(),e.arc(128,128,104,0,7)',
        'e.fillStyle=`#eeeae1`,e.beginPath(),e.arc(128,128,126,0,7),e.fill(),e.fillStyle=`#cb2b24`,e.beginPath(),e.arc(128,128,121,0,7),e.fill(),e.fillStyle=`#f4f1e9`,e.beginPath(),e.arc(128,128,100,0,7)')
    source=once(source,'L(m(s+10,-4.66,1.35),.075,2.7,.075,b,0xb3b5ba)','__astraSignage.speedPost(m(s+10,-4.66,1.35),.075,2.7,.075,b,0xffffff)')
    source=once(source,'he(m(s+23.84,-2.12,5.82),4.3,1.88,1,t,r?0xb7c8da:0xffffff)','he(m(s+23.84,-2.12,5.82),4.3,1.88,1,t,0xffffff)')
    source=once(source,'r?0xdbba92:0xffffff,n>0?Math.PI:0','0xffffff,n>0?Math.PI:0')
    old='let e=m(r,n*4.55,.51);L(e,.083,1.02,.083,b,0xe5e2da),te(e.add(new G(0,.42,0)),.107,.12,.103,b,n>0?0xff9433:0xfffada)'
    source=once(source,old,'let edge=rootNearTerrainPoint(r,1).sub(rootNearTerrainPoint(r,0)),yaw=Math.atan2(-edge.z,edge.x);__astraSignage.delineator(m(r,n*4.55,0),n,yaw)')
    return source

