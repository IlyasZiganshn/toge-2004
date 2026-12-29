// Original Shakemachi utility-and-eaves vignette. No road, terrain, ecology, audio, save or address edits.
// Static poles and complete spans were selected together against the as-built contact and ecological geometry.
// The envelope below refuses installation if future revisions invalidate a site. No current geometry is displaced.
const site={"sites":[{"s":105,"x":84.80317898159555,"y":13.32211012708223,"z":-62.38952176849798},{"s":129,"x":105.20014064354277,"y":16.31941976511465,"z":-75.04878154806192},{"s":155,"x":125.72332802400327,"y":20.138557412290233,"z":-92.44489918337429},{"s":177,"x":147.1356625678583,"y":22.137304583364777,"z":-98.8319100218544}],"wires":[{"A":[85.06733380768888,21.52211012708223,-61.964995882536236],"B":[105.4638243622211,24.519419765114648,-74.62396288497852],"sag":0.38,"r":0.015},{"A":[84.53902415550222,21.52211012708223,-62.81404765445972],"B":[104.93645692486443,24.519419765114648,-75.47360021114532],"sag":0.38,"r":0.015},{"A":[84.80317898159555,19.87211012708223,-62.38952176849798],"B":[105.20014064354277,22.86941976511465,-75.04878154806192],"sag":0.62,"r":0.023},{"A":[105.4638243622211,24.519419765114648,-74.62396288497852],"B":[125.95981997123607,28.338557412290232,-92.00436364690302],"sag":0.38,"r":0.015},{"A":[104.93645692486443,24.519419765114648,-75.47360021114532],"B":[125.48683607677046,28.338557412290232,-92.88543471984556],"sag":0.38,"r":0.015},{"A":[105.20014064354277,22.86941976511465,-75.04878154806192],"B":[125.72332802400327,26.688557412290233,-92.44489918337429],"sag":0.62,"r":0.023},{"A":[125.95981997123607,28.338557412290232,-92.00436364690302],"B":[147.38117604223416,30.337304583364777,-98.39633783047861],"sag":0.38,"r":0.015},{"A":[125.48683607677046,28.338557412290232,-92.88543471984556],"B":[146.89014909348245,30.337304583364777,-99.26748221323018],"sag":0.38,"r":0.015},{"A":[125.72332802400327,26.688557412290233,-92.44489918337429],"B":[147.1356625678583,28.687304583364778,-98.8319100218544],"sag":0.62,"r":0.023},{"A":[84.80317898159555,19.87211012708223,-62.38952176849798],"B":[85.20634692342635,20.40067253,-80.55148315975829],"sag":0.36,"r":0.018},{"A":[147.1356625678583,28.687304583364778,-98.8319100218544],"B":[147.04013364683885,27.059987384844277,-104.63698768068103],"sag":0.29,"r":0.018}],"E":[81.0800018,16.30067253,-81.56999969],"shop":{"x":142.40300815688065,"z":-105.31372041254774,"y":22.879987384844277,"yaw":0.5088290632199631,"diff":0.9451121143759451,"lo":21.909875270468333,"s":176},"edge":1.9995654856630567,"wireRoad":1.4846741142472961};
const same=(a,b,e)=>Number.isFinite(a)&&Math.abs(a-b)<=e;
export function installServiceFrontage(scene,model,net,ground,ecology,blocked,house,residenceModel){
 const fail=reason=>({installed:false,reason,setNight(){},update(){},snapshot(){return {installed:false,reason}}});
 if(!model||!house||!residenceModel?.getObjectByName)return fail('missing asset or prior frontage');
 const e=residenceModel.getObjectByName('E_LOD0');
 if(!e||!same(e.position.x,site.E[0],.12)||!same(e.position.y,site.E[1],.12)||!same(e.position.z,site.E[2],.12)||!same(house.x,site.shop.x,.12)||!same(house.z,site.shop.z,.12)||!same(house.y,site.shop.y,.12)||!same(house.yaw,site.shop.yaw,.01))return fail('prior facade moved');
 if(new URLSearchParams(globalThis.location?.search||'').get('qa')==='1'&&new URLSearchParams(globalThis.location?.search||'').get('serviceFrontage')==='off')return fail('matched QA control');
 const trees=(ecology.shadowLayout||ecology.layout||[]).filter(t=>t.x>48&&t.x<182&&t.z>-137&&t.z< -34);const stats={installed:true,poleStationsM:site.sites.map(p=>p.s),poles:site.sites.length,spans:site.wires.length-2,drops:2,fittedShades:3,lamps:1,minimumGroundWireClearanceM:100,minimumRoadsideM:site.edge,minimumEntireCableToRoadM:site.wireRoad,minimumTreeProxyClearanceM:100,visible:false,night:0};
 for(const p of site.sites){
  if(!same(ground.at(p.x,p.z),p.y,.26)||blocked(p.x,p.z,.42))return fail('ground or installed roadside asset changed');
  for(let i=0;i<16;i++){let a=i*Math.PI/8,x=p.x+1.16*Math.sin(a),z=p.z+1.16*Math.cos(a);if(net.hit(x,z))return fail('road surface changed')}
  if(trees.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<(t.kind<3?t.r+.64:t.r+.22)))return fail('vegetation now intersects pole');
 }
 for(const w of site.wires){
  for(let i=0;i<=48;i++){let u=i/48,x=w.A[0]+u*(w.B[0]-w.A[0]),y=w.A[1]+u*(w.B[1]-w.A[1])-4*w.sag*u*(1-u),z=w.A[2]+u*(w.B[2]-w.A[2]);
   if(net.hit(x,z))return fail('a span now crosses a road');let d=y-ground.at(x,z);
   if(!(d>2.6))return fail('insufficient cable-to-earth clearance');
   stats.minimumGroundWireClearanceM=Math.min(stats.minimumGroundWireClearanceM,d);
   for(const t of trees){if(t.kind>=3||y<t.y-.12||y>t.y+t.h+.16)continue;const radius=y-t.y>.2*t.h?t.r:Math.max(.30,t.r*.22),clear=Math.hypot(t.x-x,t.z-z)-radius-w.r;if(clear<.12)return fail('complete span intersects existing canopy');stats.minimumTreeProxyClearanceM=Math.min(stats.minimumTreeProxyClearanceM,clear)}
  }
 }
 const lamps=new Set();model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.layers?.enable?.(29);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m?.name==='opal shade'){m.emissiveIntensity=0;lamps.add(m)}});
 if(!lamps.size)return fail('opal housing absent');
 model.name='Shakemachi / connected service line and fitted summer facades';model.visible=false;scene.add(model);let on=false,last= -1;
 const update=(x,z)=>{const d=Math.hypot(x-112,z+85),next=d<(on?238:220);if(next!==on){on=next;model.visible=next;stats.visible=on}};
 const setNight=n=>{n=Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;if(Math.abs(n-last)<.005)return;last=n;stats.night=n;for(const m of lamps)m.emissiveIntensity=1.95*n};
 return {installed:true,update,setNight,snapshot:()=>({...stats})};
}