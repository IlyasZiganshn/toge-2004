/** Reuse the production light integral. Store view distance in half-float alpha.
 * Reintegrate along the original ray where depth discontinuities cross a pixel. */
export function installScatter(composer, optics, Pass, Target, type) {
  const {fragmentShader:fs,vertexShader}=optics.material;
  const start=fs.indexOf("uniform sampler2D uSceneDepth;");
  const end=fs.indexOf("uniform float uTime;",start);
  const call="col+=airLight(uv);";
  if(start<0||end<0||!fs.includes(call))throw Error("Unknown optics shader");
  const target=new Target(1,1,{type,depthBuffer:false,stencilBuffer:false});
  target.texture.name="Toge.airDistance";
  const integrate=new Pass({name:"TogeScatter",uniforms:{},vertexShader,
    fragmentShader:fs.slice(start,end)+`
      varying vec2 vUv;
      void main(){
        vec4 p=invProjection*vec4(vUv*2.-1.,texture2D(uSceneDepth,vUv).r*2.-1.,1.);
        gl_FragColor=vec4(airLight(vUv),min(104.,length(p.xyz)/max(p.w,.000001)));
      }`});
  const u=optics.uniforms;
  for(const key of ["uSceneDepth","invProjection","sources","axes","flux","opticalDepth","highBeam"])
    integrate.uniforms[key]=u[key];
  integrate.material.depthTest=integrate.material.depthWrite=false;
  u.airDistance={value:target.texture};
  optics.material.fragmentShader="uniform sampler2D airDistance;\n"+fs.replace(call,`{
    vec4 a=texture2D(airDistance,uv);
    vec4 pos=invProjection*vec4(uv*2.-1.,texture2D(uSceneDepth,uv).r*2.-1.,1.);
    float z=min(104.,length(pos.xyz)/max(pos.w,.000001));
    if(z>1.5){
      if(abs(z-a.a)>max(.12,.035*z)) col+=airLight(uv);
      else col+=a.rgb;
    }
  }`);
  composer.addPass({enabled:true,needsSwap:false,clear:false,
    setSize(w,h){target.setSize(Math.ceil(w/2),Math.ceil(h/2));},
    render(renderer,write,read){
      if(!optics.enabled||u.opticalDepth.value<=.00001875)return;
      u.uSceneDepth.value=read.depthTexture;
      integrate.render(renderer,target,read);
    },
    dispose(){integrate.dispose();target.dispose();}
  });
}
