// Conservative broad phase for existing per-pass instance-sphere selection.
// Matrices, instance order, LOD, shadow visibility and emitted triangles are unchanged.
const BLOCK = 32, MIN_BANK = 128;
const boundsCache = new WeakMap();

export function buildBlocks(bounds, count) {
  const result = new Float64Array(Math.ceil(count / BLOCK) * 6);
  for (let first=0, k=0; first<count; first+=BLOCK, k+=6) {
    let lx=Infinity, ly=Infinity, lz=Infinity, hx=-Infinity, hy=-Infinity, hz=-Infinity;
    for (let n=first, stop=Math.min(count, first+BLOCK); n<stop; n++) {
      const i=n*4, x=bounds[i], y=bounds[i+1], z=bounds[i+2], r=bounds[i+3];
      lx=Math.min(lx,x-r); ly=Math.min(ly,y-r); lz=Math.min(lz,z-r);
      hx=Math.max(hx,x+r); hy=Math.max(hy,y+r); hz=Math.max(hz,z+r);
    }
    result[k]=(lx+hx)*.5; result[k+1]=(ly+hy)*.5; result[k+2]=(lz+hz)*.5;
    // Outward bias makes coarse tests conservative even for planes tangent to a sphere.
    result[k+3]=(hx-lx)*.5+1e-7; result[k+4]=(hy-ly)*.5+1e-7; result[k+5]=(hz-lz)*.5+1e-7;
  }
  return result;
}

function classifyPlanes(planes,a,k) {
  let inside=true;
  for (let j=0;j<planes.length;j++){
    const p=planes[j],n=p.normal,d=n.x*a[k]+n.y*a[k+1]+n.z*a[k+2]+p.constant;
    const r=Math.abs(n.x)*a[k+3]+Math.abs(n.y)*a[k+4]+Math.abs(n.z)*a[k+5];
    if (d+r < -1e-7) return -1;
    if (!(d-r>1e-7)) inside=false;
  }
  return inside?1:0;
}

function classifyRegion(zone,a,k) {
  if(zone.all) return 1;
  if(zone.planes) return classifyPlanes(zone.planes,a,k);
  const x=Math.abs(a[k]-zone.point[0]),y=Math.abs(a[k+1]-zone.point[1]),z=Math.abs(a[k+2]-zone.point[2]);
  const farX=x+a[k+3],farY=y+a[k+4],farZ=z+a[k+5],r2=zone.range*zone.range;
  if(farX*farX+farY*farY+farZ*farZ<r2) return 1;
  const nearX=Math.max(0,x-a[k+3]),nearY=Math.max(0,y-a[k+4]),nearZ=Math.max(0,z-a[k+5]);
  return nearX*nearX+nearY*nearY+nearZ*nearZ>r2+1e-7?-1:0;
}

export function selectInstances(bounds,count,planes,zones,ids,inEye,inShadow,enabled=true) {
  let used=0;
  if(!enabled||count<MIN_BANK) {
    for(let i=0;i<count;i++) if(inEye(planes,bounds,i)||(zones&&inShadow(zones,bounds,i))) ids[used++]=i;
    return used;
  }
  let cached=boundsCache.get(bounds);
  if(!cached||cached.count!==count){cached={count,blocks:buildBlocks(bounds,count)};boundsCache.set(bounds,cached);}
  const a=cached.blocks;
  for(let first=0,k=0;first<count;first+=BLOCK,k+=6) {
    const end=Math.min(count,first+BLOCK);
    let state=classifyPlanes(planes,a,k);
    if(zones&&state!==1) for(let j=0;j<zones.length;j++) {
      state=Math.max(state,classifyRegion(zones[j],a,k));
      if(state===1)break;
    }
    if(state===-1)continue;
    if(state===1){for(let i=first;i<end;i++)ids[used++]=i;continue;}
    for(let i=first;i<end;i++)if(inEye(planes,bounds,i)||(zones&&inShadow(zones,bounds,i)))ids[used++]=i;
  }
  return used;
}

