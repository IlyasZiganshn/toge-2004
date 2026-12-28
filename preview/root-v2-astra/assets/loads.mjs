export function trackLoads(perf=performance, Observer=PerformanceObserver){
  let count=0,bytes=0,peak=0,slowest="",start=0;
  const observer=new Observer(list=>{
    for(const resource of list.getEntries()){
      if(resource.responseEnd<start)continue;
      count++;
      bytes+=resource.transferSize||0;
      if(resource.duration>peak){
        peak=resource.duration;
        slowest=resource.name.split(/[?#]/)[0].split("/").pop().slice(-100);
      }
    }
  });
  observer.observe({type:"resource",buffered:true});
  return {
    snapshot(info){return {count,transferBytes:bytes,peakMs:peak,slowest,
      heapBytes:perf.memory?.usedJSHeapSize??null,
      textures:info.memory.textures,geometries:info.memory.geometries,
      programs:info.programs?.length??null};},
    reset(){start=perf.now();count=bytes=peak=0;slowest="";},
    dispose(){observer.disconnect();}
  };
}
