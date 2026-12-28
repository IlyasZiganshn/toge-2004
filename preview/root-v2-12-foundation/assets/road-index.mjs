/** Cache immutable survey triangles in the same bins used by the vehicle.
 * Weak keys let streamed-out meshes and their indexes be collected together.
 */
export function createRoadIndex(){
  let meshCache=new WeakMap();
  const binWidth=2,margin=25;
  const version=(g,sv,pos)=>[g,sv,sv.version,pos,pos.version,g.index,g.index?.version];
  const same=(a,b)=>a.every((v,i)=>v===b[i]);

  function build(mesh,sv,pos,matrix){
    const index=mesh.geometry.index;
    const count=index?.count??pos.count;
    const ids=index?i=>index.getX(i):i=>i;
    const xyz=new Float64Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const w=1/(matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15]);
      xyz[3*i]=(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])*w;
      xyz[3*i+1]=(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])*w;
      xyz[3*i+2]=(matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14])*w;
    }
    const bands=new Map(),spans=[];
    for(let j=0;j+2<count;j+=3){
      const a=ids(j),b=ids(j+1),c=ids(j+2);
      const lo=Math.min(sv.getY(a),sv.getY(b),sv.getY(c));
      const hi=Math.max(sv.getY(a),sv.getY(b),sv.getY(c));
      const xl=Math.min(sv.getX(a),sv.getX(b),sv.getX(c));
      const xh=Math.max(sv.getX(a),sv.getX(b),sv.getX(c));
      const [ax,ay,az,bx,by,bz,cx,cy,cz]=[
        xyz[3*a],xyz[3*a+1],xyz[3*a+2],
        xyz[3*b],xyz[3*b+1],xyz[3*b+2],
        xyz[3*c],xyz[3*c+1],xyz[3*c+2],
      ];
      const determinant=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(determinant)<1e-10)continue;
      const tri=[ax,ay,az,bx,by,bz,cx,cy,cz,1/determinant,mesh.receiveShadow,j/3,
        Math.min(ax,bx,cx),Math.max(ax,bx,cx),Math.min(az,bz,cz),Math.max(az,bz,cz)];
      const span={lo,hi,tri};
      spans.push(span);
      for(let u=Math.floor(lo/binWidth);u<=Math.floor(hi/binWidth);u++){
        let columns=bands.get(u);
        if(!columns){columns=new Map();bands.set(u,columns);}
        for(let v=Math.floor(xl/binWidth);v<=Math.floor(xh/binWidth);v++){
          let entries=columns.get(v);
          if(!entries){entries=[];columns.set(v,entries);}
          entries.push(span);
        }
      }
    }
    return {bands,spans,matrix:Array.from(matrix),receives:mesh.receiveShadow};
  }

  return {
    clear(){meshCache=new WeakMap();},
    fill(scene,chainage,bins){
      const from=chainage-margin,to=chainage+margin;
      const result={meshes:0,triangles:0,cacheMisses:0};
      scene.traverseVisible(mesh=>{
        if(!mesh.isMesh||mesh.isInstancedMesh)return;
        const g=mesh.geometry,sv=g?.getAttribute("survey"),pos=g?.getAttribute("position");
        if(!sv||!pos||(sv.itemSize!==2&&sv.itemSize!==3)||sv.count!==pos.count)return;
        const stamp=version(g,sv,pos);
        let entry=meshCache.get(mesh);
        if(!entry||!same(stamp,entry.stamp)){
          let min=Infinity,max=-Infinity;
          for(let i=0;i<sv.count;i++){
            const s=sv.getY(i);
            min=Math.min(min,s);
            max=Math.max(max,s);
          }
          entry={min,max,stamp,data:null};
          meshCache.set(mesh,entry);
        }
        if(entry.max<from||entry.min>to)return;
        mesh.updateWorldMatrix(true,false);
        const matrix=mesh.matrixWorld.elements;
        if(!entry.data||entry.data.receives!==mesh.receiveShadow||!same(entry.data.matrix,matrix)){
          entry.data=build(mesh,sv,pos,matrix);
          result.cacheMisses++;
        }
        result.meshes++;
        for(const span of entry.data.spans)if(span.hi>=from&&span.lo<=to)result.triangles++;
        for(const [u,columns] of entry.data.bands){
          for(const [v,spans] of columns){
            const key=u+":"+v;
            for(const span of spans){
              if(span.hi<from||span.lo>to)continue;
              let list=bins.get(key);
              if(!list){list=[];bins.set(key,list);}
              list.push(span.tri);
            }
          }
        }
      });
      return result;
    },
  };
}
