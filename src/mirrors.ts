import * as T from "three";

// Each glass has its own rear frustum. Project reflected directions through
// the capture camera so moving the seat changes the visible part of the road.
export function mirrors(rig:T.Group, eye:T.PerspectiveCamera, renderer:T.WebGLRenderer, scene:T.Scene){
  const views: Array<{glass:T.Mesh, camera:T.PerspectiveCamera, target:T.WebGLRenderTarget,
    uniforms:ReturnType<typeof uniformsFor>, last:number}>=[];
  function uniformsFor(texture:T.Texture,side:number){
    return {back:{value:texture}, projection:{value:new T.Matrix4()}, rain:{value:0},
      side:{value:side}, enabled:{value:0},clock:{value:0}};
  }
  function add(parent:T.Group,z:number,side:number){
    const w=side?.192:.260,h=side?.09:.068;
    const geo=new T.PlaneGeometry(w,h,32,16);
    const pos=geo.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      const r=side?.97:24;
      pos.setZ(i,Math.sqrt(r*r-x*x-y*y)-r+(side?.006:0));
    }
    geo.computeVertexNormals();
    const target=new T.WebGLRenderTarget(side?320:448,side?192:192,{type:T.HalfFloatType});
    const camera=new T.PerspectiveCamera(side?35:23,target.width/target.height,2.05,320);
    rig.add(camera);
    const uniforms=uniformsFor(target.texture,side);
    const material=new T.ShaderMaterial({uniforms,
      vertexShader:`
        varying vec3 n,v;
        varying vec2 st;
        void main(){
          st=uv;
          n=mat3(modelMatrix)*normal;
          vec4 world=modelMatrix*vec4(position,1.);
          v=world.xyz-cameraPosition;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform sampler2D back;
        uniform mat4 projection;
        uniform float side,rain,enabled,clock;
        varying vec3 n,v;
        varying vec2 st;
        vec2 hash(vec2 p){
          return fract(sin(vec2(dot(p,vec2(17.3,39.7)),dot(p,vec2(79.1,13.5))))*43758.5);
        }
        void main(){
          vec2 corner=abs(st-.5)*vec2(2.,1.)-vec2(.915,.415);
          float edge=length(max(corner,0.));
          if(edge>.085)discard;
          vec4 p=projection*vec4(reflect(normalize(v),normalize(n)),0.);
          vec2 q=.5+.5*p.xy/p.w;
          float highlight=0.;
          if(side!=0. && rain>.005){
            vec2 cell=st*vec2(47.,22.);
            vec2 rand=hash(floor(cell)+side);
            vec2 d=fract(cell)-.24-.52*rand;
            d.y+=.095*sin(clock*.64+rand.y*36.);
            float radius=.065+.17*rand.x;
            float drop=(1.-smoothstep(radius*.74,radius,length(d)))*smoothstep(rand.y,rand.y+.15,rain);
            q+=drop*d*.17;
            highlight=drop*.18*exp(-900.*dot(d-vec2(.035,.041),d-vec2(.035,.041)));
          }
          vec2 border=smoothstep(vec2(0.),vec2(.035),min(q,1.-q));
          vec3 color=texture2D(back,q).rgb*vec3(.71,.79,.80)*border.x*border.y;
          color*=1.-.38*smoothstep(.068,.085,edge);
          gl_FragColor=vec4((color+highlight)*enabled,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const glass=new T.Mesh(geo,material);
    glass.name='MirrorGlass'+side;
    glass.position.z=z;parent.add(glass);
    views.push({glass,camera,target,uniforms,last:-100});
  }
  const frustum=new T.Frustum(),mat=new T.Matrix4(),origin=new T.Vector3();
  let tick=0;
  function render(enabled:boolean,rain:number){
    tick++;
    eye.updateWorldMatrix(true,false);
    frustum.setFromProjectionMatrix(mat.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    let pending:typeof views[number]|undefined;
    for(const item of views){
      const {glass,uniforms}=item;
      uniforms.enabled.value=+enabled;
      uniforms.clock.value=performance.now()*.001;
      uniforms.rain.value=rain;
      if(!enabled)continue;
      glass.updateWorldMatrix(true,false);
      if(!frustum.intersectsObject(glass))continue;
      if(!pending||item.last<pending.last)pending=item;
    }
    if(!pending)return;
    const {glass,camera,target,uniforms}=pending;
    rig.worldToLocal(glass.getWorldPosition(origin));
    camera.position.copy(origin);
    camera.rotation.set(-.065,Math.PI+uniforms.side.value*.225,0,'YXZ');
    camera.updateWorldMatrix(true,false);
    uniforms.projection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const saved=renderer.getRenderTarget();
    const shadows=renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      pending.last=tick;
    }finally{
      renderer.shadowMap.autoUpdate=shadows;
      renderer.setRenderTarget(saved);
    }
  }
  return {add,render};
}
