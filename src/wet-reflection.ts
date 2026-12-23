import * as T from 'three';

// Local tangent-plane reflection. Clip the half-space below the pavement
// in homogeneous coordinates, including when the driver looks down a grade.
export function reflectionProbe(scene:T.Scene,rig:T.Group,eye:T.PerspectiveCamera,renderer:T.WebGLRenderer){
  const probe=new T.PerspectiveCamera();
  const buffer=new T.WebGLRenderTarget(480,270,{type:T.HalfFloatType,
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  const normal=new T.Vector3(),line=new T.Vector3(),ground=new T.Plane();
  const clip=new T.Vector4(),corner=new T.Vector4();
  const pv=new T.Matrix4(),toProbe=new T.Matrix4();
  const uniforms={roadImage:{value:buffer.texture},roadProjection:{value:toProbe},reflectionWeight:{value:0}};
  let active=false,age=0;
  const lastPosition=new T.Vector3(),lastDirection=new T.Vector3(),pos=new T.Vector3();
  function update(centre:T.Vector3,ahead:T.Vector3,wet:number,quality:number,hidden:T.Material[]){
    uniforms.reflectionWeight.value=quality<.95?0:T.MathUtils.smoothstep(wet,.12,.64);
    if(!uniforms.reflectionWeight.value){active=false;return;}
    eye.updateWorldMatrix(true,false);
    eye.getWorldPosition(pos);
    eye.getWorldDirection(line);
    const moved=pos.distanceToSquared(lastPosition)>.32 || line.dot(lastDirection)<.997;
    // Reproject cached radiance while stationary, refresh on head turns or travel.
    const cadence=quality>1?2:pos.distanceToSquared(lastPosition)<.0025?8:3;
    if(!active||moved||++age>=cadence){
      lastPosition.copy(pos);
      lastDirection.copy(line);
      age=0;
      line.subVectors(ahead,centre).normalize();
      normal.set(0,1,0).addScaledVector(line,-line.y).normalize();
      ground.setFromNormalAndCoplanarPoint(normal,centre);
      eye.getWorldPosition(probe.position);
      probe.position.addScaledVector(normal,-2*ground.distanceToPoint(probe.position));
      probe.up.setFromMatrixColumn(eye.matrixWorld,1).reflect(normal);
      eye.getWorldDirection(line).reflect(normal).add(probe.position);
      probe.lookAt(line);
      probe.updateMatrixWorld();
      const projection=probe.projectionMatrix.copy(eye.projectionMatrix);
      ground.applyMatrix4(probe.matrixWorldInverse);
      clip.set(ground.normal.x,ground.normal.y,ground.normal.z,ground.constant);
      corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(eye.projectionMatrixInverse);
      clip.multiplyScalar(2/clip.dot(corner));
      const e=projection.elements;
      e[2]=clip.x; e[6]=clip.y; e[10]=clip.z+1;e[14]=clip.w;
      probe.projectionMatrixInverse.copy(projection).invert();
      pv.multiplyMatrices(projection,probe.matrixWorldInverse);
      const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate;
      const visible=rig.children.filter(child=>child.visible && !(child instanceof T.Light));
      try{
        for(const child of visible)child.visible=false;
        for(const m of hidden)m.visible=false;
        renderer.shadowMap.autoUpdate=false;
        renderer.setRenderTarget(buffer);
        renderer.render(scene,probe);
        active=true;
      }finally{
        renderer.setRenderTarget(previous);
        renderer.shadowMap.autoUpdate=shadow;
        for(const m of hidden)m.visible=true;
        for(const child of visible)child.visible=true;
      }
    }

    toProbe.multiplyMatrices(pv,eye.matrixWorld);
  }
  return {uniforms,update};
}
