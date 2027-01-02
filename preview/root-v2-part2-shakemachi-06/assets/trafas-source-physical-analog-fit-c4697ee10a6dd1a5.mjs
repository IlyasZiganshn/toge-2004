// Licensed AE86 source static mesh; preserve original actuator, radio, source analog chart and geometry.
import {registerStockCabinLocalShadowSources} from "./source-cabin-local-sun-shadow-trafas-proxy-19496e94651c614a.mjs";
const model={path:"/toge-2004/models/cabins/trafas-functional-source-color2k-266a40e1379bb6ff.glb",sha:"266a40e1379bb6ff89c40fc912d8eaea0a6cb0c7af0b04709d8f5026d4018a84"},distance={path:"/toge-2004/models/cabins/trafas-functional-baffle-81542491fd873343.bin",sha:"81542491fd873343a9ee3ef502bfa06ff3797f2d8e766d9077f839d6fdae1a82"};
const exact=async x=>{const r=await fetch(x.path);if(!r.ok)throw Error('Source cabin HTTP '+r.status);const b=await r.arrayBuffer(),h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');if(h!==x.sha)throw Error('Source cabin integrity mismatch');return b;};
const modelPack={path:"/toge-2004/models/cabins/trafas-functional-source-color2k-8c7110c8ffb67eab.glb.gzip.bin",sha:"8c7110c8ffb67eab3cbba02391d4f58ea65376714b6f582491fe6d845ce56176"};
async function exactModel(){
 const packed=await exact(modelPack);
 if(packed.byteLength!==11940808||typeof DecompressionStream!=="function")throw Error("Verified compressed source decoder unavailable");
 const bytes=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
 if(hash!==model.sha||bytes.byteLength!==12920892)throw Error("Exact decompressed source model mismatch");
 return bytes;
}
const depthProxyAsset={path:"/toge-2004/models/cabins/trafas-source-collapse-shadow-0b47687fbe9fe37d.bin",sha:"0b47687fbe9fe37d55a4e01abfe6bb73c760aeaf58e210e32d5f5a5fb5995710"};
const pendingExact=Promise.all([exactModel(),exact(distance),exact(depthProxyAsset).catch(()=>null)]).then(value=>({value}),error=>({error}));

// Exact downloaded source HVAC face component. Reuse original color sample, not a generated legend map or fake indicators.
const sourceHVACVertices=[1855,1856,1857,1858,1859,1860,1861,1862,1863,1864,1865,1866,1867,1868,1869,1870,1871,1872,1873,1874,1875,1876,1877,1878,1879,1880,1881,1882,1883,1884,1885,1886,1887,1888,1889,1890,1891,1892,1893,1894,1895,1896,1897,1898,1899,1900,1901,1902,1903,1904,1905,1906,1907,1908,1909,1910,1911,1912,1913,1914,1915,1916,1917,1918,1919,1920,1921,1922,1923,1924,1925,1926,1927,1928,1929,1930,1931,1932,1933,1934,1935,1936,1937,1938,1939,1940,1941,1942,1943,1944,1945,1946,1947,1948,1949,1950,1951,1952,1953,1954,1955,1956,1957,1958,1959,1960,1961,1962,1963,1964,1965,1966,1967,1968,1969,1970,1971,1972,1973,1974,1975,1976,1977,1978,1979,1980,1981,1982,1983,1984,1985,1986,1987,1988,1989,1990,1991,1992,1993,1994,1995,1996,1997,1998,1999,2000,2001,2002,2003,2004,2005,2006,2007,2008,2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026,2027,2028,2029,2030,2031,2032,2033,2034,2035,2036,2037,2038,2039,2040,2041,2042,2043,2044,2045,2046,2047,2048,2049,2050,2051,2052,2053,2054,2055,2056,2057,2058,2059,2060,2061,2062,2063,2064,2065,2066,2067,2068,2069,2070,2071,2072,2073,2074,2075,2076,2077,2078,2079,2080,2081,2082,2083,2084,2085,2086,2087,2088,2089,2090,2091,2092,2093,2094,2095,2096,2097,2098,2099,2100,2101,2102,2103,2104,2105,2106,2107,2108,2109,2110,2111,2112,2113,2114];
function bindSourceHVAC(T,source){
 const mesh=source.getObjectByName("Interior_Interior_0"),g=mesh?.geometry,m=mesh?.material;
 if(!mesh?.isMesh||g.getAttribute("position").count!==27527||g.index.count!==43865*3||m?.name!=="Interior")throw Error("Exact source HVAC component changed");
 const mask=new Float32Array(27527);
 for(const i of sourceHVACVertices)mask[i]=1;
 g.setAttribute("togeSourceHVAC",new T.Attr(mask,1));
 const value={value:1},on=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=function(shader,renderer){
  on.call(this,shader,renderer);
  shader.uniforms.uTogeHVACBacklight=value;
  const vtoken="#include <begin_vertex>",ftoken="#include <emissivemap_fragment>";
  if(shader.vertexShader.split(vtoken).length!==2||shader.fragmentShader.split(ftoken).length!==2)throw Error("Exact native source HVAC shader anchors");
  shader.vertexShader="attribute float togeSourceHVAC; varying float vTogeSourceHVAC;\n"+shader.vertexShader.replace(vtoken,vtoken+"\nvTogeSourceHVAC=togeSourceHVAC;");
  shader.fragmentShader="varying float vTogeSourceHVAC; uniform float uTogeHVACBacklight;\n"+shader.fragmentShader.replace(ftoken,ftoken+"\n#ifdef USE_MAP\n totalEmissiveRadiance += sampledDiffuseColor.rgb*(.23*max(0.,uInstrumentPower.x))*step(.99,vTogeSourceHVAC)*uTogeHVACBacklight;\n#endif\n");
 };
 m.customProgramCacheKey=()=>key+"|trafas-source-original-hvac-v1";m.needsUpdate=true;
 if(new URLSearchParams(location.search).get("qa")==="1")window.qaTrafasHVACBacklight=v=>{if(v!==0&&v!==1)throw Error("QA source HVAC state");value.value=v;return value.value;};
 return {sourceComponentTriangles:373,sourceVertices:sourceHVACVertices.length,sourceAtlas:true,originalColor:true,newTextureSamplers:0,newDraws:0};
}

export async function installTrafasPhysicalCabin(T,live){
 const {d,cabin,metrics}=live,old=d.st,parent=old.parent,root=cabin.parent;
 const loaded=await pendingExact;if(loaded.error)throw loaded.error;const [bytes,dist,depth]=loaded.value;
 let depthProxy=null;if(depth){const h=new DataView(depth),n=h.getUint32(4,true),t=h.getUint32(8,true);if(h.getUint32(0,true)===0x50485354&&n===38250&&t===65376&&depth.byteLength===12+n*12+t*12)depthProxy={positions:new Float32Array(depth,12,n*3),indices:new Uint32Array(depth,12+n*12,t*3)};}
 if(dist.byteLength!==105856*2)throw Error('Source cabin distance table length');
 const mount=new T.Group,group=new T.Group;group.name='DownloadedCabinStatic';mount.name='Trafas AE86 exact source static mount';mount.rotation.y=Math.PI;mount.scale.setScalar(.01);
 const w=metrics.nativeWheelPivot,q=[-36.68043834588956,79.21517317292346,54.40508395564143];
 mount.position.set(w[0]+q[0]*.01,w[1]-q[1]*.01,w[2]+q[2]*.01);
 const source=await T.parseStock(bytes,new URL(model.path,location.href).href);mount.add(source);group.add(mount);
 let tris=0;source.traverse(o=>{if(o.isMesh){o.userData.trafasDepthSource=true;tris+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;o.castShadow=false;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){m.userData.downloadedCabinSource=true;m.userData.trafasSourceCabin=true;}}});
 if(tris!==117287)throw Error('Source cabin triangle census '+tris);
 const sourceHVAC=bindSourceHVAC(T,source);
 const originals=[];old.traverse(o=>{if(o.isMesh&&[313,287,351,353].includes(o.userData?.sourceNode))originals.push(o)});
 if(!originals.some(o=>o.userData.sourceNode===313))throw Error('Exact analog face missing');
 const backing=old.getObjectByName('DownloadedCabinStaticBatch_int1.001_391_393');
 const range=metrics.sourceStaticBatch.groups.find(x=>x.name===backing?.name)?.sourceRanges.find(x=>x.sourceNode===393);
 if(!range||range.firstIndex!==3756||range.indexCount!==48||range.firstVertex!==1481||range.vertexCount!==18)throw Error('Exact analog backing range changed');
 const parentInv=parent.matrixWorld.clone().invert();
 parent.updateWorldMatrix(true,true);parentInv.copy(parent.matrixWorld).invert();
 for(const o of originals){const z=o.clone();z.matrixAutoUpdate=false;z.matrix.copy(parentInv).multiply(o.matrixWorld);z.visible=true;group.add(z);}
 const z=backing.clone(),g=backing.geometry.clone(),indices=[];
 for(const f of [2,3,4,5,6,7])for(let i=0;i<3;i++){const v=backing.geometry.index.getX(range.firstIndex+f*3+i);if(v<range.firstVertex||v>=range.firstVertex+range.vertexCount)throw Error('Backing source index');indices.push(v);}
 g.setIndex(new T.Attr(new Uint16Array(indices),1));z.geometry=g;z.matrixAutoUpdate=false;z.matrix.copy(parentInv).multiply(backing.matrixWorld);z.visible=true;group.add(z);
 parent.add(group);root.updateWorldMatrix(true,true);
 const actual=root.matrixWorld.clone().invert().multiply(mount.matrixWorld).elements,exp=[-.01,0,0,0,0,.01,0,0,0,0,-.01,0,-.36679991721133565,-1.1382518721102346,.0981121821774143,1],delta=Math.max(...actual.map((x,i)=>Math.abs(x-exp[i])));
 if(delta>1e-5){group.removeFromParent();throw Error('Source cabin exact transport frame '+delta);}

 // Fit the genuine Nix analog pack as one physical assembly in the Trafas
 // binnacle. Retain dimensions and original gauge-plane depth; recenter
 // the actual speed/RPM midpoint on the wheel and drop 23mm in that plane.
 // Never touch the steering wheel, hands, view, settings, maps or tick calibration.
 const fitOffset=[.006311923124374666,-.023,.004148055690122579];
 const fittedStatic=group.children.filter(o=>o!==mount),fittedNeedles=Object.values(d.needles);
 const ids=fittedStatic.filter(o=>o.userData?.sourceNode!==undefined).map(o=>o.userData.sourceNode).sort((a,b)=>a-b);
 if(fittedStatic.length===5&&fittedStatic.every(o=>o.isMesh&&o.matrixAutoUpdate===false)&&ids.join(',')==='287,313,351,353'
    &&fittedNeedles.length===4&&fittedNeedles.every(o=>o.isObject3D&&o.children.length>0&&o.parent===cabin&&o.matrixAutoUpdate===true)
    &&Math.abs(.5*(d.needles.Speed.position.x+d.needles.RPM.position.x)+fitOffset[0]-metrics.nativeWheelPivot[0])<.000001){
   const visible=[...fittedStatic,...fittedNeedles],before=visible.map(o=>o.matrix.toArray());
   for(const o of fittedStatic){for(let i=0;i<3;i++)o.matrix.elements[12+i]+=fitOffset[i];o.matrixWorldNeedsUpdate=true;}
   for(const o of fittedNeedles){o.position.x+=fitOffset[0];o.position.y+=fitOffset[1];o.position.z+=fitOffset[2];o.updateMatrix();}
   root.userData.sourceAnalogFitOffset=Object.freeze(fitOffset.slice());
   const lamp=root.userData.sourceAnalogLamp;if(lamp)lamp.position.set(fitOffset[0],-.308+fitOffset[1],-.615+fitOffset[2]);
   metrics.sourceAnalogFit={offset:fitOffset.slice(),sourceNodes:ids,backingTriangles:indices.length/3,needleCount:fittedNeedles.length,sourceDimensionsUnchanged:true,unchangedSourceUV:true,sourceControlsPreserved:true};
   if(new URLSearchParams(location.search).get('qa')==='1')root.userData.qaSourceAnalogFit={rows:visible.slice(),before};
 }
 // Keep hidden donor for unchanged native functional bindings; no duplicate rendering or shadow caster.
 old.visible=false;old.name='DownloadedCabinStaticLegacyHidden';
 registerStockCabinLocalShadowSources(root,[group,d.radio],[d.wh,d.ge,...Object.values(d.needles)],depthProxy);
 metrics.trafas={sourceSHA:model.sha,sourcePackSHA:modelPack.sha,packedBytes:11940808,sourceDistanceSHA:distance.sha,sourceTriangles:tris,originalSource:"Martin Trafas, Toyota AE86 Black Limited Kouki, CC BY 4.0",analog:originals.map(o=>o.userData.sourceNode),sourceBackingTriangles:indices.length/3,sourceDepthProxy:!!depthProxy,sourceDepthProxySHA:depthProxy?depthProxyAsset.sha:null,sourceHVAC,transformError:delta,preservedNativeRadio:true,preservedNativeSelector:true,preservedNativeWheel:true};
 return new Uint16Array(dist);
}
