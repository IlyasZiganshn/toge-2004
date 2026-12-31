// Startup split: light exact physical providers and precomputed fallback only.
// The injected visual adapter MUST be built from native baked source sectors;
// never call the old synchronous prepareHarunaWorld in the background.
import {loadResidentRoadContact} from './resident-road-contact.mjs';
import {makeResidentRoadMaterials,loadResidentRoadVisual} from './resident-road-visual-fa48fa52052fe895.mjs';
import {bindResidentApronContact} from './resident-south-turn-apron-7b37a2a6159a1222.mjs';
import {createResidentUnifiedMainController} from './unified-controller-earliest-route-5d6416d4abdaf91e.mjs';
import {createMikageReturn} from './mikage-return-runtime-c7689ad66eee5742.mjs';
export async function prepareResidentWorld({T,rootScene,rootSun,rootHemi,prepareEarlyVisualFallback,loadRoadScans,scannedRoadMaterial,bootProgress=()=>{},assetBase=new URL('./',import.meta.url).href,signal,...controllerOptions}){
 if(!rootScene?.isScene||!T?.Scene||!T?.Color||!T?.Fog||!rootSun||!rootHemi||typeof prepareEarlyVisualFallback!=='function')throw Error('Missing early resident world visual adapter');
 const scene=new T.Scene();scene.name='Toge / resident geographic geometry';scene.background=new T.Color(0xb5c6ce);scene.fog=new T.Fog(0xb5c6ce,.0018);scene.environment=rootScene.environment;scene.environmentIntensity=.45;
 const hemi=rootHemi.clone();hemi.color.set(0xdbe5f9);hemi.groundColor?.set(0x77755c);hemi.intensity=1.15;scene.add(hemi);const sun=rootSun.clone();sun.color.set(0xffeed4);sun.intensity=2.25;sun.castShadow=false;scene.add(sun,sun.target);
 const ready0=performance.now(),abort=new AbortController(),externalAbort=()=>abort.abort();if(signal?.aborted)abort.abort();else signal?.addEventListener('abort',externalAbort,{once:true});let earlyFallback=null,residentRoads=null,returnLoop=null;
 try{bootProgress('resident-physics-and-road');
 const physicsJob=loadResidentRoadContact(new URL('resident-road-contact.bin.gz',assetBase),{signal:abort.signal});
 const roadJob=makeResidentRoadMaterials(T,{loadRoadScans,scannedRoadMaterial}).then(materials=>loadResidentRoadVisual({T,scene,materials,baseURL:new URL('resident-road-visual-early/',assetBase).href,signal:abort.signal})).then(roads=>{residentRoads=roads;return roads});
 // No full visual scene generation in this boot path. Coarse exact source
 // terrain/connector/bridge/skirts and all five permanent road surfaces ready
 // before native drive starts. Adapter owns worker decode/GPU warm budgets.
 const [sourcePhysics]=await Promise.all([physicsJob,roadJob]),residentPhysics=bindResidentApronContact(sourcePhysics,residentRoads),physicsRoadMs=performance.now()-ready0;returnLoop=createMikageReturn(T,rootScene,residentRoads.connectorMaterials);bootProgress('native-fallback');
 earlyFallback=await prepareEarlyVisualFallback({T,scene,rootScene,sun,hemi,roads:residentRoads,assetBase,signal:abort.signal,legacy:{...controllerOptions.legacy,initialStation:controllerOptions.initialStation,returnLoop},bootProgress});
 if(earlyFallback.scene!==scene||earlyFallback.loaded?.scene!==scene||earlyFallback.loaded?.sun!==sun||earlyFallback.loaded?.hemi!==hemi)throw Error('Early native art changed persistent scene/light identity');
 // A native source adapter may only mount art under the original local scene.
 // Inject connector rendering references from permanent road asset, never replace them.
 const loaded=earlyFallback.loaded;loaded.connectorRoad=residentRoads.connectorRoad;loaded.connectorMaterials=residentRoads.connectorMaterials;
 const world=createResidentUnifiedMainController({...controllerOptions,T,rootScene,residentPhysics,residentRoads,earlyFallback,rootSun,rootHemi,returnLoop});
 return Object.freeze({world,diagnostics:{residentPhysicsFaces:85238+residentPhysics.apronProof.addedFaces,baseResidentPhysicsFaces:85238,regionalFaces:76426+residentPhysics.apronProof.addedFaces,connectorFaces:8812,modeledApron:residentPhysics.apronProof,modeledMikageReturn:returnLoop.sourceProof,roadVisualBytes:residentRoads.totalBytes,physicsRoadMs,earlyBootMs:performance.now()-ready0,fullVisualGenerationAwaited:false,originalDefault:true,geometryMountErrorM:world.mount.geometryMountErrorM,oneScene:world.mount.originalChildrenPreserved,criticalFallback:world.visuals.snapshot()}});
 }catch(e){abort.abort();try{earlyFallback?.dispose?.();returnLoop?.dispose()}catch{}scene.removeFromParent();for(const r of residentRoads?.records??[]){r.mesh.removeFromParent();r.geometry.dispose()}throw e}finally{signal?.removeEventListener('abort',externalAbort)}
}
