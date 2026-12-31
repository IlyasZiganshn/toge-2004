import {regionalDonor,sourceNativeEnvelope,sourceGeometryEnvelope,configureDownloadedFoliage} from "../public-forest/world-public-forest-reconstructed-cad30f4c43f6c6c3.mjs";
import {createResidentPackedHorizon} from "./resident-packed-horizon-public-structural-80d2424f9094a465.mjs";
import {approvePublicForest,verifyPublicForestCaps} from "./public-forest-structural-guard-c9816b0adce3ab87.mjs";
import {prepareMultiBatterRoots} from "../multi-batter-runtime-public-af540ecc144e8fcd.mjs";
import {prepareAlternateForest,verifyAlternateForestActive} from "./alternate-forest-public-6786a55f250122dc.mjs";
import {installResidentRightWoodland,installResidentWillowShrubs,prepareResidentSpecialWoodland} from "./resident-special-woodland.mjs";
import {loadNativeCompiledForestLayout} from "./compiled-forest-layout-loader-public-47e39f53900ee62e.mjs";
import {localEcologyCaps as __localCaps} from "./ecology-local-capacity.mjs";
import {makeFarImpostorWindow} from "./far-impostor-window.mjs";
import {createFarImpostorBanks,configureImpostorMaterial} from "./far-impostor-banks.mjs";
import {makeMask,rng} from './layout.mjs';
// Designed succession along the lake approach, independent of the surveyed
// tree records. Placement is in metres in the same local ground frame.
// Existing ecological placements use a historical mask. For new shadows only,
// index all actual network centerline segments in 16-segment bounding groups.
// Same metric as the base grove: centreline distance less its 0.85m shoulder
// and the measured arm's half width. No query is run per displayed frame.
function lakeShadowDistance(net){
 const groups=[];
 for(const arm of net.arms){const {p,half}=arm,w=half+.85;
  for(let a=1;a<p.length;a+=16){const rows=[];let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
   for(let j=a;j<Math.min(a+16,p.length);j++){
    const [x,,z]=p[j-1],[X,,Z]=p[j],dx=X-x,dz=Z-z;
    x0=Math.min(x0,x,X);z0=Math.min(z0,z,Z);x1=Math.max(x1,x,X);z1=Math.max(z1,z,Z);
    rows.push([x,z,dx,dz,1/(dx*dx+dz*dz||1)]);
   }
   groups.push({rows,w,x0,z0,x1,z1});
  }
 }
 return (x,z)=>{let best=Infinity;
  for(const g of groups){const dx=Math.max(g.x0-x,0,x-g.x1),dz=Math.max(g.z0-z,0,z-g.z1),r=best+g.w;
   if(r<=0||dx*dx+dz*dz>r*r)continue;
   let min2=Infinity;
   for(const [X,Z,vx,vz,inv] of g.rows){const ax=x-X,az=z-Z,t=Math.min(1,Math.max(0,(ax*vx+az*vz)*inv)),qx=ax-t*vx,qz=az-t*vz;
    min2=Math.min(min2,qx*qx+qz*qz);
   }
   best=Math.min(best,Math.sqrt(min2)-g.w);
  }
  return best;
 };
}
export function lakeBanks(args,existing,mask,random){
 const {net}=args,ground=args.reanchorGround??args.ground;
 const road=net.byId.lake,out=[],occupied=new Map(),vergeDistance=lakeShadowDistance(net);
 const key=(x,z)=>Math.floor(x/3)+','+Math.floor(z/3);
 const remember=p=>{
   const k=key(p.x,p.z);
   if(!occupied.has(k))occupied.set(k,[]);
   occupied.get(k).push(p);
 };
 const open=(x,z,r)=>{
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    for(const p of occupied.get(key(x+3*i,z+3*j))??[])
      if((p.x-x)**2+(p.z-z)**2<(.32*(r+Math.min(3,p.r)))**2)return false;
   return true;
 };
 for(const p of existing)if(p.road<45)remember(p);
 for(let s=32;s<Math.min(1350,road.length-40);s+=3.5+random()*5.5){
   for(const side of [-1,1]){
     if(random()<.17)continue;
     const off=road.half+2.4+random()**2*12;
     const center=net.sample(road,s,side*off);
     const wet=random()>.42,woody=off>8&&random()<.77;
     const total=6+Math.floor(8*random());
     for(let i=0;i<total;i++){
       const angle=2.4*i+random()*.8,dist=Math.sqrt(i)*(.64+.54*random());
       const x=center[0]+Math.cos(angle)*dist,z=center[2]+Math.sin(angle)*dist;
       const kind=woody&&i===0?2:random()<(wet?.78:.22)?3:4;
       const h=(kind===2?2.9:kind===3?.64:.78)*(.58+random()*.76);
       const r=h*(kind===2?.58:kind===3?1.12:.64);
       if(Math.hypot(x-81.08,z+81.57)<16+r||Math.hypot(x+25.72,z-24.26)<16+r)continue;
       if(mask.blocked(x,z,r)||!open(x,z,r))continue;
       const y=ground.at(x,z),dx=ground.at(x+.5,z)-ground.at(x-.5,z),dz=ground.at(x,z+.5)-ground.at(x,z-.5);
       if(!Number.isFinite(y+dx+dz)||Math.hypot(dx,dz)>(kind===2?.78:.91))continue;
       const p={x,z,y:y-.025,kind,h,r,road:vergeDistance(x,z),stage:0,variant:Math.floor(random()*(kind===3?4:3)),rot:random()*6.283185,tone:.72+.31*random()};
       remember(p);out.push(p);
     }
   }
 }
 // Small uneven stands beyond the seeded verge. Leave gaps between stands.
 for(let s=38;s<Math.min(1340,road.length-55);s+=5+random()*8){
   for(const side of [-1,1]){
     if(random()<.24)continue;
     const off=17+random()*33, size=4+Math.floor(random()*7);
     for(let i=0;i<size;i++){
       const station=s+random()*17-8;
       const bank=net.sample(road,station,side*(off+random()*19-9));
       const x=bank[0],z=bank[2];
       const kind=random()<.56?0:2;
       const h=(kind===0?10:5)*(.48+.72*random()),r=h*(kind===0?.235:.43);
       if(Math.hypot(x-81.08,z+81.57)<20+r||Math.hypot(x+25.72,z-24.26)<20+r)continue;
       if(!open(x,z,r+2.4)||mask.blocked(x,z,r)||mask.dist(x,z)<5.5)continue;
       const y=ground.at(x,z);
       const slope=Math.hypot(ground.at(x+.5,z)-ground.at(x-.5,z),ground.at(x,z+.5)-ground.at(x,z-.5));
       if(!Number.isFinite(y+slope)||slope>1.02)continue;
       const p={x,z,y:y-.06,kind,h,r,road:vergeDistance(x,z),stage:1,variant:Math.floor(random()*3),rot:random()*6.283185,tone:.69+.24*random()};
       out.push(p);remember(p);
     }
   }
 }
 return out;
}
// The new lake succession originally chose only the historical 0..2 assets.
// In particular that made a real crown of triangles/opaque lumps instead of
// the already-authored maple foliage, even next to the player. Keep the seeded
// botanical layout, apply its homologous original Sugi/Acer model only to the
// extra lake rows, after the terrain root fits. No impact on guarded source
// layout hashes, species, geometry bounds scale, bank generation or distances.
export function assignLakeBankForms(rows,first,assets){
 let sugi=0,acer=0;
 for(let i=first;i<rows.length;i++){
  const p=rows[i];
  if(p.variant<0||p.variant>2)continue;
  if(p.kind===0&&assets.standData&&assets.standModels)sugi++;
  else if(p.kind===2&&assets.acerData&&assets.acerModels)acer++;
  else continue;
  // The mapped copy is used by both visual LODs AND fixed sun-casters.
  // Original seeded row variant remains recorded, and roots are untouched.
  rows[i]={...p,baseVariant:p.variant,variant:p.variant+3};
 }
 return {sugi,acer};
}
// Source-grounded woodland composition along the existing lake arm 510–610m.
// Immutable authored rows from two MoE forest maps, native terrain and existing
// grove spacing, not a survey of individual 2004 trees. Only the render/caster
// copy gets rows; original guarded GSI, willow and mature stand inputs stay exact.
const lakeWoodlandRows=Object.freeze([{"id":"lakewood:602:-1:12","x":-44.526785925462576,"z":-548.5089761479212,"y":71.86074941073531,"kind":0,"h":15.569628677796572,"r":3.1530777973608384,"stage":2,"variant":3,"rot":2.290358681078065,"tone":0.7740066794259474,"road":11.149999888221368,"station":602,"side":-1,"offset":12,"grade":0.3574729554891727,"historic":24400,"modern":2156961},{"id":"lakewood:587:1:12","x":-14.28744941140145,"z":-533.4483059805158,"y":67.91762169761797,"kind":2,"h":14.297577209142037,"r":3.9024117607595263,"stage":2,"variant":8,"rot":5.2105428190401835,"tone":0.8972326053096913,"road":11.149929399286432,"station":587,"side":1,"offset":12,"grade":0.2739103228865854,"historic":24341,"modern":2156961},{"id":"lakewood:518:1:9.5","x":-25.172924765755543,"z":-464.6917298969991,"y":61.645978587980714,"kind":0,"h":14.785321964556351,"r":3.0255564615131276,"stage":2,"variant":5,"rot":0.8040780326889835,"tone":0.8711199577967637,"road":8.575730997545206,"station":518,"side":1,"offset":9.5,"grade":0.10147661367480006,"historic":24400,"modern":2156961},{"id":"lakewood:524:1:12","x":-21.94743223015182,"z":-468.89711883442516,"y":61.41517278717564,"kind":0,"h":16.662865565251558,"r":3.2787490060151883,"stage":2,"variant":5,"rot":4.358774855096998,"tone":0.8653129265410826,"road":11.14999999936558,"station":524,"side":1,"offset":12,"grade":0.10098478397640354,"historic":24400,"modern":2156961},{"id":"lakewood:539:1:9.5","x":-22.221708313289994,"z":-484.10160947337073,"y":62.23696819315251,"kind":2,"h":8.36046160729602,"r":2.7918932642111174,"stage":1,"variant":8,"rot":3.117447598845633,"tone":0.8270186312077568,"road":8.64999999987877,"station":539,"side":1,"offset":9.5,"grade":0.1311154611421267,"historic":24400,"modern":2156961},{"id":"lakewood:533:1:12","x":-20.628147003259528,"z":-477.7998985391919,"y":61.6224348458948,"kind":0,"h":17.355482562584804,"r":3.360663854380017,"stage":2,"variant":5,"rot":0.07668297070209938,"tone":0.9642132094898261,"road":11.149999999365582,"station":533,"side":1,"offset":12,"grade":0.08015686776357904,"historic":24400,"modern":2156961},{"id":"lakewood:605:-1:9.5","x":-42.04094576117991,"z":-551.5204910870204,"y":70.5616174849086,"kind":0,"h":6.614653502311558,"r":1.4107486438142005,"stage":1,"variant":5,"rot":6.2713387531059155,"tone":0.9619356760801747,"road":8.649999902323176,"station":605,"side":-1,"offset":9.5,"grade":0.5950327861025683,"historic":24400,"modern":2156961},{"id":"lakewood:545:1:14.5","x":-16.39628696444741,"z":-489.3038482324892,"y":62.39039110766434,"kind":0,"h":16.578143728803845,"r":3.3959608306465796,"stage":2,"variant":5,"rot":0.06314675209854716,"tone":0.9689075335068629,"road":13.649999996060545,"station":545,"side":1,"offset":14.5,"grade":0.07221185375123602,"historic":24400,"modern":2156961},{"id":"lakewood:524:1:17","x":-17.001438282681892,"z":-468.16421783729743,"y":61.29147454062389,"kind":0,"h":14.972574018500746,"r":3.0317073133304526,"stage":2,"variant":4,"rot":4.794167395698224,"tone":0.8772375144436956,"road":16.14999999915578,"station":524,"side":1,"offset":17,"grade":0.02220637889255377,"historic":24400,"modern":2156961},{"id":"lakewood:605:-1:17","x":-49.540860276304684,"z":-551.4846823475734,"y":72.87971027914502,"kind":0,"h":16.823712226422504,"r":3.31714839039983,"stage":2,"variant":3,"rot":0.4455109890466472,"tone":0.953379981664475,"road":16.14999984427435,"station":605,"side":-1,"offset":17,"grade":0.3311743985854889,"historic":24400,"modern":2156961},{"id":"lakewood:599:-1:17","x":-49.512260528377425,"z":-545.5224703632349,"y":72.92007690901269,"kind":0,"h":16.68545721261762,"r":3.4161806638284786,"stage":2,"variant":3,"rot":0.42931050842588786,"tone":0.7719312512059696,"road":16.149960932143376,"station":599,"side":-1,"offset":17,"grade":0.1909458032367933,"historic":24400,"modern":2156961},{"id":"lakewood:605:-1:32","x":-64.54068930655421,"z":-551.4130648686793,"y":77.72082127242926,"kind":0,"h":7.4721295068506155,"r":1.5369211218472751,"stage":1,"variant":3,"rot":6.080645697654732,"tone":0.9837974123214371,"road":31.149999728176688,"station":605,"side":-1,"offset":32,"grade":0.4444405768349083,"historic":24400,"modern":2156961},{"id":"lakewood:542:-1:29.5","x":-66.53335697467334,"z":-493.7004384498298,"y":81.68337546595015,"kind":0,"h":16.821350841317326,"r":3.3635170321171874,"stage":2,"variant":4,"rot":5.74115315569624,"tone":0.8744771797256544,"road":28.6499999986313,"station":542,"side":-1,"offset":29.5,"grade":0.45991233474244914,"historic":24400,"modern":2157015},{"id":"lakewood:548:1:27","x":-3.591498744613208,"z":-490.4391828087057,"y":62.373295038845185,"kind":0,"h":8.310967391356826,"r":1.8313739645819642,"stage":1,"variant":4,"rot":4.522601436114539,"tone":0.9823571308050305,"road":26.14999999326583,"station":548,"side":1,"offset":27,"grade":0.055230439162442156,"historic":24400,"modern":2156961},{"id":"lakewood:560:-1:22","x":-56.475916506661044,"z":-510.4066642804964,"y":76.84365537315367,"kind":0,"h":7.754661229066551,"r":1.631507782719687,"stage":1,"variant":4,"rot":4.978786990211096,"tone":0.8633408319763839,"road":21.149999994383723,"station":560,"side":-1,"offset":22,"grade":0.36408823521232475,"historic":24400,"modern":2157015},{"id":"lakewood:605:-1:22","x":-54.54080328638786,"z":-551.4608098546087,"y":74.40398246181876,"kind":0,"h":6.9798633680213245,"r":1.4772382121690726,"stage":1,"variant":3,"rot":0.1668948439544366,"tone":0.8936620329529978,"road":21.14999980557513,"station":605,"side":-1,"offset":22,"grade":0.4375837231709697,"historic":24400,"modern":2156961},{"id":"lakewood:548:-1:32","x":-68.12682777120085,"z":-500.00207501922836,"y":81.98241534274297,"kind":0,"h":15.231083978340031,"r":2.938729246577415,"stage":2,"variant":3,"rot":1.8863274877628347,"tone":0.800263936938718,"road":31.14999999214794,"station":548,"side":-1,"offset":32,"grade":0.44087577823481355,"historic":24400,"modern":2157015},{"id":"lakewood:542:1:34.5","x":2.9479659993842233,"z":-483.40464524217936,"y":63.18038175722842,"kind":2,"h":6.793616351950914,"r":2.3444625580359744,"stage":1,"variant":6,"rot":0.39265746314228706,"tone":0.7653104639006779,"road":33.649999998421485,"station":542,"side":1,"offset":34.5,"grade":0.25785758704095607,"historic":24400,"modern":2156961},{"id":"lakewood:551:-1:29.5","x":-65.21407174778103,"z":-502.60321815459656,"y":80.58187818182587,"kind":0,"h":9.507436554087326,"r":2.0595641122226755,"stage":1,"variant":3,"rot":1.6117482285374098,"tone":0.8420297734788619,"road":28.649999998631294,"station":551,"side":-1,"offset":29.5,"grade":0.42227408742554096,"historic":24400,"modern":2157015},{"id":"lakewood:554:1:19.5","x":-10.131026556391976,"z":-497.4736652149512,"y":62.87837450274611,"kind":0,"h":15.693639931967482,"r":3.0527329283944864,"stage":2,"variant":5,"rot":4.758342204052336,"tone":0.9425648883660325,"road":18.649999998376355,"station":554,"side":1,"offset":19.5,"grade":0.08773075660503321,"historic":24400,"modern":2156961},{"id":"lakewood:539:1:22","x":-9.856714690965092,"z":-482.2694160556704,"y":61.92484788212451,"kind":0,"h":14.715428291633726,"r":3.026836504306759,"stage":2,"variant":5,"rot":0.2663336004692118,"tone":0.9063144318107516,"road":21.149999999758705,"station":539,"side":1,"offset":22,"grade":0.05971500079263592,"historic":24400,"modern":2156961},{"id":"lakewood:533:1:24.5","x":-8.263162134584707,"z":-475.9676460463726,"y":61.6102551684839,"kind":2,"h":6.922883156267926,"r":2.281959370458748,"stage":1,"variant":6,"rot":3.2818379548438075,"tone":0.7954349286085927,"road":23.649999998841086,"station":533,"side":1,"offset":24.5,"grade":0.040767087895519596,"historic":24400,"modern":2156961},{"id":"lakewood:593:-1:29.5","x":-61.99254108080953,"z":-539.6139518463492,"y":77.16250380863698,"kind":2,"h":12.118959184805863,"r":3.408731027176007,"stage":2,"variant":7,"rot":4.885128989596578,"tone":0.9479133556247689,"road":28.649639079446317,"station":593,"side":-1,"offset":29.5,"grade":0.31954194641653505,"historic":24400,"modern":2156961},{"id":"lakewood:605:-1:27","x":-59.54074629647104,"z":-551.436937361644,"y":76.06256823587877,"kind":2,"h":8.123358438676224,"r":2.770645116563686,"stage":1,"variant":6,"rot":4.235147064131845,"tone":0.8306561432848685,"road":26.149999766875915,"station":605,"side":-1,"offset":27,"grade":0.4398275717441569,"historic":24400,"modern":2156961},{"id":"lakewood:554:-1:32","x":-67.24734078654404,"z":-505.9373670505861,"y":81.16540408743641,"kind":0,"h":8.06763879461214,"r":1.7919531482704991,"stage":1,"variant":5,"rot":3.896774611252416,"tone":0.8894810999417677,"road":31.149999997479107,"station":554,"side":-1,"offset":32,"grade":0.38991845484665066,"historic":24400,"modern":2157015},{"id":"lakewood:551:1:24.5","x":-5.624736668663328,"z":-493.7732269412016,"y":62.56472359436558,"kind":2,"h":8.096733782673255,"r":2.6835644450214966,"stage":1,"variant":6,"rot":1.6396780761791003,"tone":0.8655144113418647,"road":23.649999998841093,"station":551,"side":1,"offset":24.5,"grade":0.05844477147696456,"historic":24400,"modern":2156961},{"id":"lakewood:545:1:19.5","x":-11.45029301697748,"z":-488.5709472353615,"y":62.31213791175527,"kind":0,"h":14.599450554512442,"r":2.788804323839358,"stage":2,"variant":4,"rot":0.5261082530804897,"tone":0.8650958621874452,"road":18.649999994942657,"station":545,"side":1,"offset":19.5,"grade":0.06576848492377789,"historic":24400,"modern":2156961},{"id":"lakewood:527:1:19.5","x":-14.088678071377405,"z":-470.7653603520762,"y":61.3750894908203,"kind":0,"h":9.715557013032958,"r":2.009214069851434,"stage":1,"variant":5,"rot":1.1480953378420247,"tone":0.9087763502611779,"road":18.64999999494266,"station":527,"side":1,"offset":19.5,"grade":0.02151427076245225,"historic":24400,"modern":2156961},{"id":"lakewood:551:-1:34.5","x":-70.16006569525096,"z":-503.3361191517243,"y":82.57501228517324,"kind":0,"h":6.721437949081883,"r":1.450382561268145,"stage":1,"variant":3,"rot":0.8139268185190168,"tone":0.8974674984137527,"road":33.64999999842151,"station":551,"side":-1,"offset":34.5,"grade":0.42750193171287515,"historic":24400,"modern":2157015},{"id":"lakewood:557:-1:22","x":-56.91565035797031,"z":-507.43909203424806,"y":77.06787606506575,"kind":0,"h":8.242601349484175,"r":1.697775693618954,"stage":1,"variant":3,"rot":1.6749675208918355,"tone":0.8165918430918828,"road":21.149999998706047,"station":557,"side":-1,"offset":22,"grade":0.397044998976529,"historic":24400,"modern":2157015},{"id":"lakewood-low:518:1:14.5","x":-20.176641093978706,"z":-464.4989879162679,"y":61.1759995015693,"kind":3,"h":0.6395348695013672,"r":0.7482557973165995,"stage":0,"variant":3,"rot":1.4248886504345164,"tone":0.7215561455860734,"road":13.546305877713683,"station":518,"side":1,"offset":14.5,"grade":0.03412810040017401,"historic":24400,"modern":2156961},{"id":"lakewood-low:521:1:12","x":-22.293967605771023,"z":-466.6911627891095,"y":61.40015831056953,"kind":3,"h":0.6462721999455243,"r":0.7561384739362634,"stage":0,"variant":2,"rot":1.508534806906967,"tone":0.7985380106046795,"road":11.130536647192688,"station":521,"side":1,"offset":12,"grade":0.10114682760105255,"historic":24400,"modern":2156961},{"id":"lakewood-low:521:1:14.5","x":-19.805564210509853,"z":-466.450645549701,"y":61.21975023184874,"kind":3,"h":0.35332793682813646,"r":0.41339368608891963,"stage":0,"variant":1,"rot":1.1972067134479472,"tone":0.7449332278221845,"road":13.627318500233814,"station":521,"side":1,"offset":14.5,"grade":0.021014395472727168,"historic":24400,"modern":2156961},{"id":"lakewood-low:524:1:14.5","x":-19.474435256416857,"z":-468.5306683358613,"y":61.26408711290852,"kind":3,"h":0.3891396564478055,"r":0.45529339804393243,"stage":0,"variant":3,"rot":5.96260420420415,"tone":0.8951186974905431,"road":13.64999999926067,"station":524,"side":1,"offset":14.5,"grade":0.021981837948698367,"historic":24400,"modern":2156961},{"id":"lakewood-low:527:1:14.5","x":-19.034672018847335,"z":-471.4982613492039,"y":61.328447650843785,"kind":3,"h":0.5585179651575163,"r":0.653466019234294,"stage":0,"variant":3,"rot":0.9580760483301828,"tone":0.7762111726216971,"road":13.649999996060549,"station":527,"side":1,"offset":14.5,"grade":0.02426908445082247,"historic":24400,"modern":2156961},{"id":"lakewood-low:530:1:14.5","x":-18.594868667687972,"z":-474.4658484182398,"y":61.44553532512651,"kind":3,"h":0.38349525225348774,"r":0.4486894451365806,"stage":0,"variant":2,"rot":5.85669667263893,"tone":0.9560884710028767,"road":13.649999996060542,"station":530,"side":1,"offset":14.5,"grade":0.048173390394708186,"historic":24400,"modern":2156961},{"id":"lakewood-low:533:1:7","x":-25.574140950729458,"z":-478.5327995363196,"y":62.174366003221714,"kind":3,"h":0.3929487174842507,"r":0.4597499994565733,"stage":0,"variant":1,"rot":1.4033935386654033,"tone":0.8586613899841904,"road":6.1499999995753765,"station":533,"side":1,"offset":7,"grade":0.34602421654728793,"historic":24400,"modern":2156961},{"id":"lakewood-low:533:1:9.5","x":-23.101143976994493,"z":-478.16634903775577,"y":61.89357272490681,"kind":3,"h":0.5353400466963649,"r":0.626347854634747,"stage":0,"variant":0,"rot":1.7532741755926051,"tone":0.7295953423529863,"road":8.649999999470474,"station":533,"side":1,"offset":9.5,"grade":0.12056262081773013,"historic":24400,"modern":2156961},{"id":"lakewood-low:533:1:14.5","x":-18.155150029524567,"z":-477.43344804062804,"y":61.594417208879086,"kind":3,"h":0.5457581462943927,"r":0.6385370311644394,"stage":0,"variant":1,"rot":2.4205835567125598,"tone":0.9345545755885541,"road":13.649999999260677,"station":533,"side":1,"offset":14.5,"grade":0.05026878019405149,"historic":24400,"modern":2156961},{"id":"lakewood-low:536:1:7","x":-25.134420058270702,"z":-481.50045040906474,"y":62.34934765904057,"kind":3,"h":0.6014874410489575,"r":0.7037403060272802,"stage":0,"variant":0,"rot":3.61235701435788,"tone":0.8154952338896692,"road":6.149999999914172,"station":536,"side":1,"offset":7,"grade":0.3476912116916115,"historic":24400,"modern":2156961},{"id":"lakewood-low:536:1:17","x":-15.242424772570907,"z":-480.0346982923366,"y":61.767486632400235,"kind":3,"h":0.625373022928834,"r":0.7316864368267357,"stage":0,"variant":2,"rot":6.2341962198217455,"tone":0.762075770124793,"road":16.149999999829365,"station":536,"side":1,"offset":17,"grade":0.06555368723592689,"historic":24400,"modern":2156961},{"id":"lakewood-low:548:1:14.5","x":-15.956483613288032,"z":-492.27143530152506,"y":62.58300084801848,"kind":3,"h":0.632474092100747,"r":0.7399946877578739,"stage":0,"variant":3,"rot":4.0734004278552085,"tone":0.9148386037163436,"road":13.649999996060549,"station":548,"side":1,"offset":14.5,"grade":0.06576848492377707,"historic":24400,"modern":2156961},{"id":"lakewood-low:551:1:19.5","x":-10.570730616133257,"z":-494.5061279383293,"y":62.661508105419635,"kind":3,"h":0.38104923056438567,"r":0.4458275997603312,"stage":0,"variant":2,"rot":4.83280642103158,"tone":0.8781957949697972,"road":18.649999999050888,"station":551,"side":1,"offset":19.5,"grade":0.06393792070811985,"historic":24400,"modern":2156961},{"id":"lakewood-low:563:-1:19.5","x":-53.57638350450692,"z":-512.916996147211,"y":75.81477482977151,"kind":3,"h":0.6256363738141955,"r":0.7319945573626087,"stage":0,"variant":1,"rot":6.013814065574714,"tone":0.7468920457363128,"road":18.64981190240635,"station":563,"side":-1,"offset":19.5,"grade":0.3411655579966243,"historic":24400,"modern":2157015},{"id":"lakewood-low:599:-1:19.5","x":-52.01225001737452,"z":-545.5152208871135,"y":73.57384856221607,"kind":3,"h":0.4215288769965992,"r":0.493188786086021,"stage":0,"variant":0,"rot":3.9779561910996435,"tone":0.9538878347910941,"road":18.64995607778743,"station":599,"side":-1,"offset":19.5,"grade":0.32758661306237724,"historic":24400,"modern":2156961},{"id":"lakewood-low:602:-1:9.5","x":-42.02681411493901,"z":-548.5208482407244,"y":70.46400455347342,"kind":3,"h":0.4384743550838903,"r":0.5130149954481517,"stage":0,"variant":2,"rot":0.42790445982403413,"tone":0.8556386230699717,"road":8.649999906703282,"station":602,"side":-1,"offset":9.5,"grade":0.586250647253367,"historic":24400,"modern":2156961},{"id":"lakewood-low:602:-1:17","x":-49.5267295465097,"z":-548.4852319623149,"y":72.67826104790615,"kind":3,"h":0.5626616377430037,"r":0.6583141161593143,"stage":0,"variant":3,"rot":0.8702610785756401,"tone":0.8453654804639518,"road":16.149999851257526,"station":602,"side":-1,"offset":17,"grade":0.18495940212080686,"historic":24400,"modern":2156961},{"id":"lakewood-low:602:-1:19.5","x":-52.02670135703327,"z":-548.4733598695118,"y":73.33984505666133,"kind":4,"h":0.6068731316132472,"r":0.40053626686474314,"stage":0,"variant":0,"rot":0.9596967596793159,"tone":0.8613168581016362,"road":18.649999832775613,"station":602,"side":-1,"offset":19.5,"grade":0.33246317650326435,"historic":24400,"modern":2156961},{"id":"lakewood-low:605:-1:14.5","x":-47.0408887712631,"z":-551.4966185940557,"y":72.49717561478639,"kind":3,"h":0.6350579179869965,"r":0.7430177640447859,"stage":0,"variant":0,"rot":5.706175888924111,"tone":0.8188311171345413,"road":13.649999863623963,"station":605,"side":-1,"offset":14.5,"grade":0.3013425152733182,"historic":24400,"modern":2156961}]);
// Residual historical 0..2 forms in the existing 1.2 km control corridor.
 // The prior approach stand, native mature groves and lake bank assignments
 // remain untouched. This render/caster-only alias selects the exact 88
 // remaining legacy Sugi/Acer within 60 m of the finite control centerline.
 // Coordinates in the guard are millimetres; all rendered transforms retain
 // the original unrounded source values. No new tree, species or seed.
const CONTROL_LEGACY=Object.freeze([["t:-14,-74",2,1,-135995,-755013],["t:-13,-79",0,2,-126748,-807463],["t:-13,-78",0,1,-131785,-796347],["t:-13,-77",2,0,-128996,-781825],["t:-13,-75",2,1,-125974,-762074],["t:-13,-73",2,0,-124120,-746456],["t:-13,-72",2,2,-124583,-735799],["t:-12,-80",0,2,-120066,-815367],["t:-12,-78",0,0,-120689,-796300],["t:-12,-77",0,1,-121673,-786715],["t:-12,-76",2,2,-119427,-771470],["t:-12,-75",2,1,-118821,-767374],["t:-12,-73",2,2,-117914,-742470],["t:-12,-72",2,2,-116823,-729980],["t:-12,-71",0,2,-116454,-720550],["t:-11,-81",0,1,-105176,-826102],["t:-11,-80",0,1,-109986,-815781],["t:-11,-79",0,1,-106822,-804198],["t:-11,-76",2,1,-105701,-772068],["t:-11,-75",2,1,-104098,-762090],["t:-11,-74",2,0,-104348,-756979],["t:-11,-73",2,2,-110667,-744020],["t:-11,-72",2,2,-105408,-735908],["t:-11,-70",0,2,-109152,-712339],["t:-10,-81",0,0,-101022,-824168],["t:-10,-80",0,2,-95402,-810917],["t:-10,-79",0,1,-99740,-803805],["t:-10,-78",2,0,-97826,-792652],["t:-10,-73",2,1,-98028,-744692],["t:-10,-72",2,0,-94090,-736761],["t:-10,-71",2,1,-98474,-722754],["t:-10,-70",2,0,-100118,-713418],["t:-9,-81",0,1,-91004,-828841],["t:-9,-80",0,0,-88242,-816589],["t:-9,-79",0,1,-89074,-807873],["t:-9,-78",2,1,-84583,-797868],["t:-9,-77",0,1,-83466,-784855],["t:-9,-76",0,0,-84319,-777367],["t:-9,-75",2,1,-88819,-765240],["t:-9,-74",0,1,-89005,-754700],["t:-9,-72",2,0,-87929,-730885],["t:-9,-71",2,2,-85424,-722300],["t:-9,-70",2,2,-85553,-710698],["t:-9,-69",2,0,-87171,-702687],["t:-8,-82",0,1,-75839,-832326],["t:-8,-81",0,2,-78817,-829205],["t:-8,-80",0,2,-80454,-814265],["t:-8,-79",2,0,-73873,-806597],["t:-8,-77",2,0,-79176,-781246],["t:-8,-72",2,0,-75608,-729194],["t:-8,-71",2,1,-77365,-726423],["t:-8,-70",2,2,-78571,-715320],["t:-8,-68",2,2,-75541,-692002],["t:-8,-59",2,0,-75929,-595797],["t:-7,-82",0,1,-64213,-833362],["t:-7,-80",2,1,-63241,-812127],["t:-7,-79",0,2,-65758,-801051],["t:-7,-70",2,2,-68394,-712280],["t:-7,-67",2,2,-69058,-683078],["t:-7,-65",2,2,-66751,-658661],["t:-7,-59",2,2,-64394,-595991],["t:-6,-81",2,2,-53710,-822014],["t:-6,-80",0,1,-53845,-817601],["t:-6,-79",0,1,-53538,-802385],["t:-6,-77",2,2,-55347,-782638],["t:-6,-73",2,1,-58056,-741723],["t:-6,-67",2,2,-53369,-684890],["t:-6,-61",2,0,-58131,-620822],["t:-6,-57",2,0,-59463,-581225],["t:-5,-81",2,2,-42840,-828615],["t:-5,-80",0,1,-46326,-817545],["t:-5,-79",2,2,-48387,-806044],["t:-5,-78",2,0,-44206,-793416],["t:-5,-72",2,1,-47711,-736449],["t:-4,-81",2,0,-34469,-828824],["t:-4,-80",2,1,-38779,-812317],["t:-4,-79",2,2,-34140,-804085],["t:-4,-78",2,2,-33622,-796817],["t:-3,-81",2,2,-26887,-822471],["t:-3,-80",2,1,-23734,-813510],["t:-3,-78",2,0,-27998,-793883],["t:-2,-80",2,2,-18183,-814073],["t:-2,-79",2,1,-18527,-806349],["t:-1,-80",2,1,-4588,-811455],["t:-1,-78",2,0,-8965,-792217],["t:0,-81",2,0,5132,-825609],["t:1,-82",0,0,15537,-831976],["t:7,-74",2,1,74756,-756255]]);
export function assignControlLegacyForms(rows,first,args){
 const inactive=reason=>({enabled:false,reason,sugi:0,acer:0,limitM:60});
 const {assets,net}=args;
 if(first!==114809||!Array.isArray(rows)||rows.length<first)return inactive('different guarded base layout');
 if(!assets?.standData||!assets?.standModels||!assets?.acerData||!assets?.acerModels)return inactive('original authored Sugi/Acer forms unavailable');
 const N=net?.byId?.inbound,L=net?.byId?.lake;
 if(!N||!L||Math.abs(N.length-1150.1554510480487)>.002||Math.abs(L.length-3675.635083823076)>.002)return inactive('different native control corridor');
 // Use only mapped segments of inbound 0–200 and lake 0–1000, not
 // rectangular sectors, other arms or invented distances.
 const seg=[],box=[Infinity,Infinity,-Infinity,-Infinity];
 for(const [a,finish]of [[N,200],[L,1000]])for(let j=1;j<a.d.length;j++){
  const s0=a.d[j-1],s1=Math.min(finish,a.d[j]);if(s1<=s0)break;
  const A=a.pt(s0),B=a.pt(s1),x=A[0],z=A[2],dx=B[0]-x,dz=B[2]-z,iv=1/(dx*dx+dz*dz||1);
  seg.push([x,z,dx,dz,iv]);box[0]=Math.min(box[0],x,B[0]);box[1]=Math.min(box[1],z,B[2]);box[2]=Math.max(box[2],x,B[0]);box[3]=Math.max(box[3],z,B[2]);
 }
 const expected=new Map(CONTROL_LEGACY.map(p=>[p[0],p.slice(1)])),staged=[];let sugi=0,acer=0;
 for(let i=0;i<first;i++){const p=rows[i];
  if(!p||p.kind!==0&&p.kind!==2||!Number.isInteger(p.variant)||p.variant<0||p.variant>2)continue;
  if(p.x<box[0]-60||p.z<box[1]-60||p.x>box[2]+60||p.z>box[3]+60)continue;
  let d2=Infinity;for(const [x,z,dx,dz,iv]of seg){const a=p.x-x,b=p.z-z,t=Math.min(1,Math.max(0,(a*dx+b*dz)*iv));d2=Math.min(d2,(a-t*dx)**2+(b-t*dz)**2)}
  if(d2>3600)continue;
  const want=expected.get(p.id);
  if(!want||want[0]!==p.kind||want[1]!==p.variant||want[2]!==Math.round(p.x*1000)||want[3]!==Math.round(p.z*1000))return inactive('control vegetation signature changed');
  expected.delete(p.id);staged.push([i,{...p,baseVariant:p.variant,variant:p.variant+3}]);if(p.kind===0)sugi++;else acer++;
 }
 if(expected.size||staged.length!==88||sugi!==28||acer!==60)return inactive('control vegetation selection changed');
 for(const [i,p]of staged)rows[i]=p;
 return {enabled:true,sugi,acer,limitM:60,total:88,controlM:[200,1000]};
}
export function installLakeWoodland(renderLayout,args,mask){
 const at=args.woodlandGroundAt,assets=args.assets;
 if(!at||!assets?.standData||!assets?.acerData||!assets?.matureData)return {enabled:false,reason:'native forest/terrain disabled'};
 if(renderLayout.length!==118159)return {enabled:false,reason:'different existing forest count'};
 const arm=args.net.byId.lake;if(!arm||!mask)return {enabled:false,reason:'missing native corridor'};
 const nearDistance=lakeShadowDistance(args.net),staged=[],seen=new Set();
 const rootClearance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
 const xs=lakeWoodlandRows.map(p=>p.x),zs=lakeWoodlandRows.map(p=>p.z),box=[Math.min(...xs)-16,Math.max(...xs)+16,Math.min(...zs)-16,Math.max(...zs)+16];
 const local=renderLayout.filter(p=>p.x>=box[0]&&p.x<=box[1]&&p.z>=box[2]&&p.z<=box[3]);
 for(const p of lakeWoodlandRows){
  if(seen.has(p.id)||p.station<510||p.station>=610||Math.abs(p.side)!==1||p.offset<7||p.offset>40||p.h<=0||p.r<=0||p.r>4.3||![p.x,p.y,p.z,p.h,p.r,p.rot,p.tone,p.road].every(Number.isFinite))return {enabled:false,reason:'invalid woodland row'};
  if(p.kind<3&&!((p.kind===0&&p.variant>=3&&p.variant<=5)||(p.kind===2&&p.variant>=6&&p.variant<=8)))return {enabled:false,reason:'wrong native tree form'};
  if(p.kind>=3&&!((p.kind===3&&p.variant>=0&&p.variant<=3)||(p.kind===4&&p.variant>=0&&p.variant<=2)))return {enabled:false,reason:'wrong native understory'};
  const q=args.net.sample(arm,p.station,p.side*(arm.half+p.offset)),y=at(p.x,p.z)-(p.kind<3?.015:.02),d=nearDistance(p.x,p.z);
  const grade=Math.hypot((at(p.x+1,p.z)-at(p.x-1,p.z))*.5,(at(p.x,p.z+1)-at(p.x,p.z-1))*.5);
  if(Math.hypot(p.x-q[0],p.z-q[2])>.001||!Number.isFinite(y+grade+d)||Math.abs(y-p.y)>.012||grade>.780001||Math.abs(grade-p.grade)>.02||Math.abs(d-p.road)>.001||d<p.r+(p.kind<3?5.5:2.5)||mask.blocked(p.x,p.z,p.r))return {enabled:false,reason:'native ground/road/site unchanged requirement'};
  // Prior accepted mature grove spacing with an additional full trunk
  // exclusion: crown envelopes may interdigitate, stems cannot enter another
  // specimen's projected crown and no new root may intersect an existing herb.
  for(const old of local.concat(staged)){
   if(old.id===p.id)return {enabled:false,reason:'duplicate native plant'};
   let separation;
   if(p.kind<3&&old.kind<3)separation=Math.max(2.9,.72*(p.r+old.r)+.24,Math.max(p.r,old.r)+.20);
   else if(p.kind<3)separation=old.r+p.r*.072+.15;
   else separation=p.r+(old.kind<3?old.r*.18:old.r)+.22;
   if(rootClearance(p,old)<separation-.000005)return {enabled:false,reason:'native root/crown overlap'};
  }
  staged.push({...p,y,road:d});seen.add(p.id);
 }
 renderLayout.push(...staged);
 return {enabled:true,trees:staged.filter(p=>p.kind<3).length,understory:staged.filter(p=>p.kind>=3).length,stationM:[510,610],source:'two-era forest composition'};
}
// Coherent uphill stand on the actual seven-sector measured southern
// landscape. Current 895–975 m inbound corridor only, independently pinned
// source/forest evidence. Original guarded layouts and lake woodland remain.
const southWoodlandRows=Object.freeze([{"id":"southwood:910:-1:22","x":-319.6088021424393,"z":826.6414147115794,"y":-54.10479184581737,"kind":0,"h":17.452068567276,"r":3.3714583501961353,"stage":2,"variant":5,"rot":2.5845206407101364,"tone":0.9457158370432445,"road":21.03200168016747,"station":910,"side":-1,"offset":22,"grade":0.28768162867696034,"historic":25522,"modern":2157299,"habitatMarginsM":[97.9038566740999,130.8701371272048]},{"id":"southwood:912.5:-1:14.5","x":-327.7489962789527,"z":824.5420346085491,"y":-56.00810247578589,"kind":0,"h":17.29852205584757,"r":3.6110287271078274,"stage":2,"variant":8,"rot":1.3150595372796814,"tone":0.8740415435330943,"road":13.62347201940417,"station":912.5,"side":-1,"offset":14.5,"grade":0.12521707686048972,"historic":25522,"modern":2157299,"habitatMarginsM":[95.69939906082293,127.2349734677801]},{"id":"southwood:920:-1:22","x":-327.95584276351576,"z":835.8689356896182,"y":-56.24150819843682,"kind":0,"h":17.378867838764563,"r":3.407687145644842,"stage":2,"variant":4,"rot":1.8922123507652857,"tone":0.8308384719956666,"road":21.149999909827347,"station":920,"side":-1,"offset":22,"grade":0.36869440687590316,"historic":25522,"modern":2157299,"habitatMarginsM":[107.02757961475068,118.43541525777638]},{"id":"southwood:900:-1:14.5","x":-318.93765554975937,"z":811.038724160529,"y":-56.810151208696965,"kind":0,"h":18.75581547478214,"r":4.044770538024258,"stage":2,"variant":3,"rot":1.260597407136212,"tone":0.8821107045072132,"road":13.649857497288528,"station":900,"side":-1,"offset":14.5,"grade":0.7656482171457708,"historic":25522,"modern":2157299,"habitatMarginsM":[82.3751145375351,143.24012224423154]},{"id":"southwood:915:-1:19.5","x":-326.21041666374236,"z":830.2853859724888,"y":-56.166184318192705,"kind":0,"h":18.384568971581757,"r":3.5741139460867735,"stage":2,"variant":5,"rot":2.346612950237032,"tone":0.9727558923163452,"road":18.648147316705113,"station":915,"side":-1,"offset":19.5,"grade":0.16301259203868476,"historic":25522,"modern":2157299,"habitatMarginsM":[101.40968548985734,123.83133825147011]},{"id":"southwood:905:-1:17","x":-319.8437976357003,"z":818.1129080688074,"y":-54.43201305880208,"kind":0,"h":16.425364195369184,"r":3.1650315326946497,"stage":2,"variant":8,"rot":1.2948497175395688,"tone":0.8895598344714382,"road":16.071174626770087,"station":905,"side":-1,"offset":17,"grade":0.5075806667009035,"historic":25522,"modern":2157299,"habitatMarginsM":[89.37553507473058,137.244104757077]},{"id":"southwood:905:-1:22","x":-315.61372648073757,"z":820.7787096413091,"y":-52.61116312991797,"kind":0,"h":10.483721548039465,"r":2.171892381113718,"stage":1,"variant":5,"rot":1.2380737191284843,"tone":0.9013267193036154,"road":21.05158581632529,"station":905,"side":-1,"offset":22,"grade":0.19992542263779345,"historic":25522,"modern":2157299,"habitatMarginsM":[92.36851642514098,137.92818348796598]},{"id":"southwood:922.5:-1:17","x":-333.32612502219007,"z":834.3169914993939,"y":-57.712413607900565,"kind":0,"h":18.459789994871244,"r":3.807000798234256,"stage":2,"variant":4,"rot":2.672783969986367,"tone":0.8284359790896997,"road":16.149999927751747,"station":922.5,"side":-1,"offset":17,"grade":0.23093427808923012,"historic":25522,"modern":2157299,"habitatMarginsM":[105.76548337017452,116.16493260675304]},{"id":"southwood:910:-1:27","x":-315.62096852598154,"z":829.6575683959014,"y":-53.312427575822944,"kind":0,"h":14.233691049506888,"r":2.7617275704781616,"stage":2,"variant":4,"rot":0.10444230792706102,"tone":0.9783280242560431,"road":26.015370477065915,"station":910,"side":-1,"offset":27,"grade":0.414789852417449,"historic":25522,"modern":2157299,"habitatMarginsM":[101.2051919916871,131.13018104957814]},{"id":"southwood:917.5:-1:12","x":-333.61266224290785,"z":827.2518230681392,"y":-57.0370482742911,"kind":0,"h":16.022051477106288,"r":3.16210254774022,"stage":2,"variant":5,"rot":5.229834722053951,"tone":0.8721322996914387,"road":11.14999994572409,"station":917.5,"side":-1,"offset":12,"grade":0.27553698610399263,"historic":25522,"modern":2157299,"habitatMarginsM":[98.74879310049108,121.38609220253441]},{"id":"southwood:927.5:-1:12","x":-340.39164643422805,"z":834.6033788732486,"y":-58.678879594111535,"kind":0,"h":15.494175184052438,"r":3.195961648109823,"stage":2,"variant":4,"rot":2.298285044797215,"tone":0.9952568505494855,"road":11.149999945724097,"station":927.5,"side":-1,"offset":12,"grade":0.3102730910296536,"historic":25522,"modern":2157299,"habitatMarginsM":[106.84127510805544,111.39636099711335]},{"id":"southwood:905:-1:27","x":-311.38365532577484,"z":823.4445112138108,"y":-51.62703008818372,"kind":0,"h":7.359974067937583,"r":1.5004431641454505,"stage":1,"variant":3,"rot":1.6755248634216746,"tone":0.9960282911499962,"road":26.031997005880495,"station":905,"side":-1,"offset":27,"grade":0.27854556450608875,"historic":25522,"modern":2157299,"habitatMarginsM":[95.52957334389481,138.6122622187905]},{"id":"southwood:895:-1:24.5","x":-307.72534652928294,"z":811.0882183937522,"y":-52.805661041123166,"kind":0,"h":15.137393137905747,"r":2.9149276383430105,"stage":2,"variant":6,"rot":1.38856622463683,"tone":0.9198456809925847,"road":23.64999993759791,"station":895,"side":-1,"offset":24.5,"grade":0.42462035277265736,"historic":25522,"modern":2157299,"habitatMarginsM":[83.99042775622533,150.4218011740123]},{"id":"southwood:902.5:-1:19.5","x":-316.0937762046409,"z":816.3985827781936,"y":-53.813245353430354,"kind":0,"h":9.949591666739433,"r":2.0840043553828185,"stage":1,"variant":4,"rot":1.9070710663304304,"tone":0.9072035781806336,"road":18.625950980915334,"station":902.5,"side":-1,"offset":19.5,"grade":0.5042270440540834,"historic":25522,"modern":2157299,"habitatMarginsM":[87.96230585020697,140.97037843537234]},{"id":"southwood:895:-1:19.5","x":-312.174651835223,"z":808.807060289952,"y":-55.06169569394126,"kind":0,"h":9.645271455775946,"r":2.0543767129344266,"stage":1,"variant":3,"rot":3.1393370782188823,"tone":0.8348377172788606,"road":18.64999994889447,"station":895,"side":-1,"offset":19.5,"grade":0.4865344767773843,"historic":25522,"modern":2157299,"habitatMarginsM":[80.93855611754516,149.30226259875386]},{"id":"southwood:900:-1:49.5","x":-287.85745009067966,"z":827.1328482007306,"y":-45.26961714029377,"kind":0,"h":14.242333783535287,"r":2.8409349900942162,"stage":2,"variant":4,"rot":2.77709877728823,"tone":1.0137280587339774,"road":48.64957443287881,"station":900,"side":-1,"offset":49.5,"grade":0.2136983027018347,"historic":25522,"modern":2157299,"habitatMarginsM":[104.53200216930068,150.94565829123266]},{"id":"southwood:900:-1:59.5","x":-278.97739138808544,"z":831.7311693550738,"y":-42.759183983583284,"kind":0,"h":17.452966895420104,"r":3.3979195711797217,"stage":2,"variant":7,"rot":2.4267205741268256,"tone":0.9502092430437915,"road":58.64949355733316,"station":900,"side":-1,"offset":59.5,"grade":0.34226486737791734,"historic":25522,"modern":2157299,"habitatMarginsM":[111.55980489331236,153.2332241591576]},{"id":"southwood:897.5:-1:32","x":-302.1918180771355,"z":816.7346848678428,"y":-49.907263016901084,"kind":0,"h":15.375882349675521,"r":3.0612129278565257,"stage":2,"variant":5,"rot":5.361590159636781,"tone":0.9424070972343908,"road":31.149999920653116,"station":897.5,"side":-1,"offset":32,"grade":0.34541791534814903,"historic":25522,"modern":2157299,"habitatMarginsM":[90.75175629412844,149.66462079455263]},{"id":"southwood:910:-1:37","x":-307.64530129306604,"z":835.6898757645455,"y":-50.507423270958625,"kind":0,"h":16.32087262906134,"r":3.2446676002327366,"stage":2,"variant":5,"rot":0.48846202100952985,"tone":0.8626131396670826,"road":35.99457371110686,"station":910,"side":-1,"offset":37,"grade":0.3167482266101984,"historic":25522,"modern":2157299,"habitatMarginsM":[108.1995487740003,131.65026889438911]},{"id":"southwood:935:-1:24.5","x":-336.2866748524206,"z":848.590780918886,"y":-59.59295544427457,"kind":0,"h":17.248862193431705,"r":3.593263674480923,"stage":2,"variant":4,"rot":4.345097066985079,"tone":1.014035850611981,"road":23.649999904949734,"station":935,"side":-1,"offset":24.5,"grade":0.28395224172216504,"historic":25522,"modern":2157299,"habitatMarginsM":[120.24265057774107,103.3375734998903]},{"id":"southwood:955:-1:22","x":-345.86528061916283,"z":858.3734018794274,"y":-61.625577654635215,"kind":0,"h":14.160552244633436,"r":3.014891449422115,"stage":2,"variant":4,"rot":5.535321039836709,"tone":1.0182827911269852,"road":21.149999901097548,"station":955,"side":-1,"offset":22,"grade":0.1520614852290517,"historic":25522,"modern":2157403,"habitatMarginsM":[131.1677417430297,89.6851384370809]},{"id":"southwood:930:-1:27","x":-331.05893085254905,"z":846.6098328965423,"y":-59.32655758326,"kind":0,"h":17.181325235636905,"r":3.4045582789159767,"stage":2,"variant":4,"rot":2.8766637207277683,"tone":0.895075690150261,"road":26.149999909538117,"station":930,"side":-1,"offset":27,"grade":0.1764841062469414,"historic":25522,"modern":2157299,"habitatMarginsM":[117.88459136723961,108.21934187116646]},{"id":"southwood:945:-1:17","x":-346.3827654850579,"z":848.790844271754,"y":-62.1496828440206,"kind":0,"h":15.807572821853682,"r":3.1128984768679264,"stage":2,"variant":4,"rot":2.842913776392832,"tone":0.9072923596063629,"road":16.063436550725367,"station":945,"side":-1,"offset":17,"grade":0.44659835753383115,"historic":25522,"modern":2157299,"habitatMarginsM":[121.80732681745474,96.68368179609882]},{"id":"southwood:967.5:-1:22","x":-351.9105549634005,"z":869.3148164396466,"y":-63.23809819204155,"kind":0,"h":14.196236621122807,"r":2.840652671951198,"stage":2,"variant":4,"rot":2.7735100739300442,"tone":0.8504517098306679,"road":21.149999999585756,"station":967.5,"side":-1,"offset":22,"grade":0.5816159265734414,"historic":25522,"modern":2157403,"habitatMarginsM":[142.9954128837256,77.42118793250829]},{"id":"southwood:952.5:-1:14.5","x":-351.2210827322906,"z":852.5577897022051,"y":-63.94438301090744,"kind":0,"h":14.605831507127732,"r":2.9930657941822836,"stage":2,"variant":3,"rot":4.700930858856507,"tone":0.9120182427554392,"road":13.649999969489192,"station":952.5,"side":-1,"offset":14.5,"grade":0.6942156156887461,"historic":25522,"modern":2157403,"habitatMarginsM":[126.43324423667816,90.68617163417727]},{"id":"southwood:937.5:-1:19.5","x":-341.1372663828718,"z":846.4556853893342,"y":-60.28247069443116,"kind":0,"h":8.302517804410309,"r":1.8254074742940722,"stage":1,"variant":3,"rot":5.880853201049586,"tone":0.8976304016960786,"road":18.63656609163799,"station":937.5,"side":-1,"offset":19.5,"grade":0.33894057768091623,"historic":25522,"modern":2157299,"habitatMarginsM":[118.68093087777787,101.8478942811425]},{"id":"southwood:945:-1:22","x":-342.24886158006854,"z":851.6034655587946,"y":-60.7236440324129,"kind":0,"h":17.151391483843327,"r":3.3559770576848216,"stage":2,"variant":3,"rot":2.8518022340384843,"tone":0.8398854301241226,"road":21.04192475915614,"station":945,"side":-1,"offset":22,"grade":0.2339980699252388,"historic":25522,"modern":2157403,"habitatMarginsM":[123.93285219317427,97.1935051110634]},{"id":"southwood:932.5:-1:19.5","x":-338.2673498596916,"z":843.3631757267705,"y":-59.214114588053,"kind":0,"h":16.8346665808931,"r":3.5987245364313485,"stage":2,"variant":6,"rot":5.835867804484394,"tone":0.8025321777188219,"road":18.649999918774558,"station":932.5,"side":-1,"offset":19.5,"grade":0.37113541373223136,"historic":25522,"modern":2157299,"habitatMarginsM":[115.25137567894858,106.06194115744165]},{"id":"southwood:962.5:-1:17","x":-353.86899434912203,"z":862.5207199051719,"y":-62.70563143535796,"kind":2,"h":8.666564234718681,"r":2.9140511143443586,"stage":1,"variant":8,"rot":0.6931376708690381,"tone":0.8941802488313988,"road":16.149999928386027,"station":962.5,"side":-1,"offset":17,"grade":0.33483692715944,"historic":25522,"modern":2157403,"habitatMarginsM":[136.72990441160644,81.35841748120545]},{"id":"southwood:935:-1:12","x":-345.47599102615266,"z":840.1169111854533,"y":-60.481001903301134,"kind":0,"h":15.878484991611913,"r":3.1334159900544143,"stage":2,"variant":6,"rot":4.276395184841639,"tone":0.939807520620525,"road":11.149999947966704,"station":935,"side":-1,"offset":12,"grade":0.3333956863884783,"historic":25522,"modern":2157299,"habitatMarginsM":[113.11093205439964,103.90409699100118]},{"id":"southwood:962.5:-1:22","x":-349.4925318621193,"z":864.9386893218224,"y":-62.51662968301145,"kind":0,"h":15.563823845935985,"r":2.962589146431005,"stage":2,"variant":7,"rot":0.4163901081136393,"tone":0.8390485152276234,"road":21.149999910589262,"station":962.5,"side":-1,"offset":22,"grade":0.2646552914942826,"historic":25522,"modern":2157403,"habitatMarginsM":[138.2505866418852,82.32637668929542]},{"id":"southwood:957.5:-1:17","x":-351.4508044927405,"z":858.1441343665274,"y":-62.61543046952266,"kind":0,"h":15.815379578620195,"r":3.076754020182189,"stage":2,"variant":5,"rot":2.9058896391788673,"tone":0.9994479381782003,"road":16.149999999668232,"station":957.5,"side":-1,"offset":17,"grade":0.33162765506998915,"historic":25522,"modern":2157403,"habitatMarginsM":[131.9487346246049,86.26406435499526]},{"id":"southwood:960:-1:27","x":-343.9068062221185,"z":865.1682248331668,"y":-61.91961482466779,"kind":0,"h":18.56979048671201,"r":3.6914741234602633,"stage":2,"variant":5,"rot":5.317819005558234,"tone":1.002315130799543,"road":26.149999999552545,"station":960,"side":-1,"offset":27,"grade":0.3861303820138954,"historic":25522,"modern":2157403,"habitatMarginsM":[137.59647346378202,85.74737563837465]},{"id":"southwood:942.5:-1:12","x":-349.50415575629216,"z":844.3509681172926,"y":-62.5100365881271,"kind":0,"h":8.371825621463358,"r":1.7811204830355172,"stage":1,"variant":3,"rot":2.2419118169917147,"tone":0.9382386098615826,"road":11.05885599386214,"station":942.5,"side":-1,"offset":12,"grade":0.4175118552386763,"historic":25522,"modern":2157299,"habitatMarginsM":[118.0487910762345,98.07084627652725]},{"id":"southwood:960:-1:12","x":-357.0362688342616,"z":857.9144526065018,"y":-65.63395265334994,"kind":0,"h":7.326373602217063,"r":1.5701837445349196,"stage":1,"variant":3,"rot":3.1651304905380377,"tone":0.863186461685691,"road":11.14999999977538,"station":960,"side":-1,"offset":12,"grade":0.528418194163371,"historic":25522,"modern":2157403,"habitatMarginsM":[132.95996097920488,82.84334555145573]},{"id":"southwood:970:-1:12","x":-361.87240572705815,"z":866.6671407182165,"y":-66.49745673768926,"kind":0,"h":18.005331778898835,"r":3.5202220475024952,"stage":2,"variant":6,"rot":0.38661820522866824,"tone":0.8172999393125066,"road":11.14999992826571,"station":970,"side":-1,"offset":12,"grade":0.3857396974156165,"historic":25522,"modern":2157403,"habitatMarginsM":[142.64433686074113,73.03257767824432]},{"id":"southwood:972.5:-1:19.5","x":-356.7340898564761,"z":872.8674677996046,"y":-62.498195005956084,"kind":0,"h":8.952032397128642,"r":1.800553475961061,"stage":1,"variant":5,"rot":3.464185911145258,"tone":0.8583554301969707,"road":18.64563067351606,"station":972.5,"side":-1,"offset":19.5,"grade":0.18356054611914926,"historic":25522,"modern":2157403,"habitatMarginsM":[147.449817496094,71.59715544963457]},{"id":"southwood:927.5:-1:17","x":-336.7159259606358,"z":837.9929332687428,"y":-58.717974120851785,"kind":0,"h":10.221800609864294,"r":2.2304058046054984,"stage":1,"variant":4,"rot":4.7340304029796645,"tone":0.83026771357283,"road":16.14999992777565,"station":927.5,"side":-1,"offset":17,"grade":0.3314683399126508,"historic":25522,"modern":2157299,"habitatMarginsM":[109.74171955137682,111.16974276504868]},{"id":"southwood:935:-1:42","x":-323.4216322091958,"z":860.4541985456918,"y":-55.620089162183426,"kind":0,"h":14.367338167270645,"r":3.0841606734443268,"stage":2,"variant":4,"rot":5.3772534596646695,"tone":0.8229063162906096,"road":41.14999984472595,"station":935,"side":-1,"offset":42,"grade":0.3527021898486975,"historic":25522,"modern":2157299,"habitatMarginsM":[131.5796029512829,102.54444061222706]},{"id":"southwood:925:-1:52","x":-309.2907332800196,"z":859.8813442032732,"y":-51.55780679188387,"kind":0,"h":14.777538777329028,"r":3.1084715668462026,"stage":2,"variant":4,"rot":1.627161003844224,"tone":0.8978077690326609,"road":51.14999981891295,"station":925,"side":-1,"offset":52,"grade":0.27496283892926143,"historic":25522,"modern":2157299,"habitatMarginsM":[131.93076664206106,112.13245024763816]},{"id":"southwood:930:-1:37","x":-323.7074278669748,"z":853.3888744108784,"y":-55.66721771796038,"kind":0,"h":14.684004281647503,"r":3.05012753316274,"stage":2,"variant":4,"rot":0.5744439602624232,"tone":0.887962835545186,"road":36.14999987950426,"station":930,"side":-1,"offset":37,"grade":0.2855132503663136,"historic":25522,"modern":2157299,"habitatMarginsM":[124.51159826076767,107.76619682744693]},{"id":"southwood:960:-1:64.5","x":-311.08314969176087,"z":883.3026553998295,"y":-45.06723127153719,"kind":0,"h":15.323391549522057,"r":3.269956622270111,"stage":2,"variant":4,"rot":3.321624433138899,"tone":0.855255581298843,"road":63.6499999989954,"station":960,"side":-1,"offset":64.5,"grade":0.4552463014567721,"historic":25522,"modern":2157403,"habitatMarginsM":[155.04075343221484,93.50570132387195]},{"id":"southwood:915:-1:32","x":-316.9139859070527,"z":838.6416037285119,"y":-54.389268690097985,"kind":0,"h":16.966214593034238,"r":3.6228672795035157,"stage":2,"variant":7,"rot":5.606702088206748,"tone":0.8067825249372982,"road":31.14712350851834,"station":915,"side":-1,"offset":32,"grade":0.44515739618174244,"historic":25522,"modern":2157299,"habitatMarginsM":[110.05207596041437,123.4238024625163]},{"id":"southwood:950:-1:62","x":-308.9989830949062,"z":874.338806611707,"y":-48.689861764610335,"kind":0,"h":14.206072096480057,"r":2.945643444482733,"stage":2,"variant":3,"rot":1.5305332093087267,"tone":0.8098734878422693,"road":61.13991999381801,"station":950,"side":-1,"offset":62,"grade":0.29623010087702817,"historic":25522,"modern":2157299,"habitatMarginsM":[146.32758441304722,101.4060347829431]},{"id":"southwood:915:-1:37","x":-313.1954136043768,"z":841.9840908309211,"y":-53.98845077358544,"kind":0,"h":14.160756134428084,"r":2.969255577248954,"stage":2,"variant":6,"rot":5.826392542601704,"tone":0.9953714432590641,"road":36.146713985243615,"station":915,"side":-1,"offset":37,"grade":0.6036950331020388,"historic":25522,"modern":2157299,"habitatMarginsM":[113.71004119256617,123.2607881469734]},{"id":"southwood:927.5:-1:64.5","x":-301.7965814615092,"z":870.1937000259386,"y":-47.97030334540221,"kind":0,"h":15.218625801848248,"r":3.2312861835507922,"stage":2,"variant":8,"rot":1.9214813097291952,"tone":0.7977121104858816,"road":63.649999757266016,"station":927.5,"side":-1,"offset":64.5,"grade":0.5388140494013897,"historic":25522,"modern":2157299,"habitatMarginsM":[143.19487062102965,109.36024191572587]},{"id":"southwood:962.5:-1:37","x":-336.363144401111,"z":872.1925975717742,"y":-56.343757611839216,"kind":0,"h":16.023717925185338,"r":3.0661503905298213,"stage":2,"variant":5,"rot":3.616792662434712,"tone":0.8999793859664351,"road":36.149999857199084,"station":962.5,"side":-1,"offset":37,"grade":0.555210506323873,"historic":25522,"modern":2157403,"habitatMarginsM":[143.76264656069287,85.2302543134122]},{"id":"southwood:920:-1:57","x":-302.2257994483699,"z":859.5958164580782,"y":-50.51804423180246,"kind":0,"h":16.769085831241682,"r":3.515180287348694,"stage":2,"variant":3,"rot":5.566166317900636,"tone":0.8918520125932992,"road":56.1499997841886,"station":920,"side":-1,"offset":57,"grade":0.1366304341635854,"historic":25522,"modern":2157299,"habitatMarginsM":[132.67333706297617,116.94693385008189]},{"id":"southwood:972.5:-1:34.5","x":-343.748943404715,"z":880.3765271032935,"y":-57.87027608528705,"kind":0,"h":17.30940017476678,"r":3.3343524474336204,"stage":2,"variant":7,"rot":4.757464839415149,"tone":0.8738621280831285,"road":33.642733242160645,"station":972.5,"side":-1,"offset":34.5,"grade":0.6122536795639127,"historic":25522,"modern":2157403,"habitatMarginsM":[152.65464639046087,74.21293738693105]},{"id":"southwood:962.5:-1:59.5","x":-316.6690632095986,"z":883.0734599467019,"y":-44.91156621841352,"kind":0,"h":16.85772750270553,"r":3.2075073386418027,"stage":2,"variant":4,"rot":5.158995383471157,"tone":0.9705504095926881,"road":58.64999977711381,"station":962.5,"side":-1,"offset":59.5,"grade":0.38008899108013855,"historic":25522,"modern":2157403,"habitatMarginsM":[154.41230295889514,89.78510494468716]},{"id":"southwood:942.5:-1:29.5","x":-335.41675094058473,"z":854.7334064416162,"y":-60.39257268774409,"kind":0,"h":14.780492447083816,"r":2.8367944142196917,"stage":2,"variant":5,"rot":3.4763558593524495,"tone":0.8654426193377004,"road":28.45336524601747,"station":942.5,"side":-1,"offset":29.5,"grade":0.09577399308345975,"historic":25522,"modern":2157403,"habitatMarginsM":[126.2841951948467,99.19790408491974]},{"id":"southwood:972.5:-1:57","x":-324.2712237270734,"z":891.6401160588268,"y":-44.790210767065474,"kind":0,"h":17.529984856722876,"r":3.7157375929158434,"stage":2,"variant":8,"rot":2.173149807452299,"tone":0.8803880491713062,"road":56.138387095127555,"station":972.5,"side":-1,"offset":57,"grade":0.5178256937007344,"historic":25522,"modern":2157403,"habitatMarginsM":[162.7580401763075,78.33442297132821]},{"id":"southwood:952.5:-1:34.5","x":-333.7146883148845,"z":862.2286818276614,"y":-59.67068927022869,"kind":2,"h":13.524780166102573,"r":3.6663803134439963,"stage":2,"variant":7,"rot":4.741332246970775,"tone":0.9189077222836204,"road":33.64999993485719,"station":952.5,"side":-1,"offset":34.5,"grade":0.6489277143704493,"historic":25522,"modern":2157403,"habitatMarginsM":[133.63275069966502,94.55911309872225]},{"id":"southwood:952.5:-1:42","x":-327.1497904083572,"z":865.8552663747075,"y":-55.41577954553217,"kind":0,"h":15.639941416215152,"r":3.3510773463857406,"stage":2,"variant":6,"rot":2.877873362337054,"tone":0.999745899529662,"road":41.1499999218702,"station":952.5,"side":-1,"offset":42,"grade":0.6992589935370801,"historic":25522,"modern":2157403,"habitatMarginsM":[136.98938686554288,96.01146614795834]},{"id":"southwood:937.5:-1:52","x":-316.49826788456807,"z":867.6493106809304,"y":-51.72780151435836,"kind":0,"h":17.54704888886772,"r":3.583227203459496,"stage":2,"variant":8,"rot":1.5055017622599118,"tone":0.9788289386173711,"road":51.117264499163866,"station":937.5,"side":-1,"offset":52,"grade":0.42226592579272126,"historic":25522,"modern":2157299,"habitatMarginsM":[139.02310802007668,101.54397738264646]},{"id":"southwood:950:-1:57","x":-313.33223796933856,"z":871.8442320601636,"y":-49.54579290795443,"kind":0,"h":8.69118440579623,"r":1.9165868162181474,"stage":1,"variant":5,"rot":5.6401349084750505,"tone":0.791880055628717,"road":56.140693950066606,"station":950,"side":-1,"offset":57,"grade":0.37185993180723675,"historic":25522,"modern":2157299,"habitatMarginsM":[143.43222096809234,100.41927825787069]},{"id":"southwood-low:917.5:-1:22","x":-326.2612212957234,"z":834.0309318591278,"y":-56.101557109199696,"kind":3,"h":0.44213302336633203,"r":0.5172956373386084,"stage":0,"variant":1,"rot":1.895401749170817,"tone":0.745111969448626,"road":21.149999909827308,"station":917.5,"side":-1,"offset":22,"grade":0.343044808828727,"historic":25522,"modern":2157299,"habitatMarginsM":[105.15557349145324,120.93285573840508]},{"id":"southwood-low:940:-1:42","x":-324.69361306766376,"z":861.6609567345353,"y":-55.73233965141123,"kind":4,"h":0.7203558867424726,"r":0.48984200298488145,"stage":0,"variant":1,"rot":5.32045578812224,"tone":0.8286341043189167,"road":41.032836901955484,"station":940,"side":-1,"offset":42,"grade":0.40533760756916165,"historic":25522,"modern":2157299,"habitatMarginsM":[132.77770726868974,100.80211112036963]},{"id":"southwood-low:962.5:-1:19.5","x":-351.68076310562066,"z":863.7297046134971,"y":-62.18752540779395,"kind":3,"h":0.5493846782669425,"r":0.6427800735723227,"stage":0,"variant":1,"rot":1.363483949962269,"tone":0.9201633185707032,"road":18.649999919487644,"station":962.5,"side":-1,"offset":19.5,"grade":0.04640592913342914,"historic":25522,"modern":2157403,"habitatMarginsM":[137.4696174927983,81.84239708525045]},{"id":"southwood-low:955:-1:32","x":-337.11222794029277,"z":863.2091095629961,"y":-60.57593801539149,"kind":3,"h":0.8185319036617875,"r":0.9576823272842914,"stage":0,"variant":2,"rot":5.823464073190627,"tone":0.741712966505438,"road":31.149999861725533,"station":955,"side":-1,"offset":32,"grade":0.598245619647445,"historic":25522,"modern":2157403,"habitatMarginsM":[134.87485540827853,91.62131593758389]},{"id":"southwood-low:907.5:-1:32","x":-309.1187938423023,"z":829.5835617794621,"y":-51.181353588292794,"kind":3,"h":0.7218778232112526,"r":0.8445970531571655,"stage":0,"variant":2,"rot":0.8034399107486433,"tone":0.8240487943030893,"road":31.117180222838975,"station":907.5,"side":-1,"offset":32,"grade":0.2863595016129439,"historic":25522,"modern":2157299,"habitatMarginsM":[101.93728411426942,135.37352112559438]},{"id":"southwood-low:897.5:-1:39.5","x":-295.5178601182254,"z":820.1564220235432,"y":-47.78689029067621,"kind":3,"h":0.8170020397007465,"r":0.9558923864498733,"stage":0,"variant":2,"rot":3.4504008340843235,"tone":0.8137624070048332,"road":38.6499999037083,"station":897.5,"side":-1,"offset":39.5,"grade":0.27116155459624025,"historic":25522,"modern":2157299,"habitatMarginsM":[95.79430029284761,151.34392865747253]},{"id":"southwood-low:967.5:-1:7","x":-365.04001969142274,"z":862.0610480427636,"y":-69.2020867482659,"kind":3,"h":0.613206588961184,"r":0.7174517090845852,"stage":0,"variant":3,"rot":5.058414362965073,"tone":0.7498573488928377,"road":6.14999999983311,"station":967.5,"side":-1,"offset":7,"grade":0.6010637011190688,"historic":25522,"modern":2157403,"habitatMarginsM":[139.08006322658116,74.51715355292647]},{"id":"southwood-low:920:-1:39.5","x":-315.09082110594284,"z":847.7323760738482,"y":-52.66886792461586,"kind":4,"h":0.7517964277788997,"r":0.5112215708896518,"stage":0,"variant":0,"rot":5.150393356407917,"tone":0.9500436730496585,"road":38.649999847007976,"station":920,"side":-1,"offset":39.5,"grade":0.12061674924662444,"historic":25522,"modern":2157299,"habitatMarginsM":[119.25732087716104,117.64225144558834]},{"id":"southwood-low:952.5:-1:39.5","x":-329.338089710533,"z":864.6464048590254,"y":-56.840817621972604,"kind":3,"h":0.604181745648384,"r":0.7068926424086093,"stage":0,"variant":3,"rot":5.866537848369115,"tone":0.7397301026433706,"road":38.649999926199165,"station":952.5,"side":-1,"offset":39.5,"grade":0.5073810110550503,"historic":25522,"modern":2157403,"habitatMarginsM":[135.8337173251731,95.52734846494812]},{"id":"southwood-low:895:-1:32","x":-301.05138857037286,"z":814.5099555494526,"y":-49.7492075630643,"kind":4,"h":0.5265703734382987,"r":0.35806785393804313,"stage":0,"variant":1,"rot":3.477736132800665,"tone":0.9567454201541841,"road":31.149999920653094,"station":895,"side":-1,"offset":32,"grade":0.35654539048239553,"historic":25522,"modern":2157299,"habitatMarginsM":[88.8971326013178,152.1011090369323]},{"id":"southwood-low:902.5:-1:27","x":-309.5847625213321,"z":820.1245378061694,"y":-51.43715600529787,"kind":3,"h":0.7313919901847838,"r":0.855728628516197,"stage":0,"variant":0,"rot":3.7109587447385857,"tone":0.8904325025528669,"road":26.117977168221472,"station":902.5,"side":-1,"offset":27,"grade":0.2665689354155778,"historic":25522,"modern":2157299,"habitatMarginsM":[92.52618831827468,142.310718174675]},{"id":"southwood-low:940:-1:37","x":-328.6039807133231,"z":858.5450259144142,"y":-57.43072562122258,"kind":3,"h":0.4475763542205095,"r":0.5236643344379961,"stage":0,"variant":3,"rot":5.561064657350283,"tone":0.941827144883573,"road":36.045799313443275,"station":940,"side":-1,"offset":37,"grade":0.5230668803203898,"historic":25522,"modern":2157299,"habitatMarginsM":[129.71292819522617,100.6682880206341]},{"id":"southwood-low:915:-1:27","x":-320.63255820972853,"z":835.2991166261027,"y":-54.00820623700651,"kind":4,"h":0.7102837450802326,"r":0.4829929466545582,"stage":0,"variant":1,"rot":5.528219100675294,"tone":0.8556975826621055,"road":26.147533031793067,"station":915,"side":-1,"offset":27,"grade":0.2705415731807637,"historic":25522,"modern":2157299,"habitatMarginsM":[106.50326463719156,123.58681677812353]},{"id":"southwood-low:950:-1:37","x":-330.6652574670681,"z":861.86593385399,"y":-57.87715660789805,"kind":3,"h":0.7203961158543825,"r":0.8428634555496274,"stage":0,"variant":2,"rot":1.101576551507852,"tone":0.7228273224458098,"road":36.143789775061094,"station":950,"side":-1,"offset":37,"grade":0.48835070713018797,"historic":25522,"modern":2157299,"habitatMarginsM":[133.105079611965,96.80016937627161]},{"id":"southwood-low:900:-1:27","x":-307.8375821715166,"z":816.7866256034581,"y":-51.66535950444092,"kind":4,"h":0.7009886479750276,"r":0.4766722806230188,"stage":0,"variant":2,"rot":1.9564011920767457,"tone":0.9401591893471777,"road":26.14975640285649,"station":900,"side":-1,"offset":27,"grade":0.3450114545077774,"historic":25522,"modern":2157299,"habitatMarginsM":[89.55378987735526,145.98960197266837]},{"id":"southwood-low:942.5:-1:14.5","x":-347.4916693540482,"z":845.834173592196,"y":-62.222180008359935,"kind":3,"h":0.6547081980481744,"r":0.7660085917163639,"stage":0,"variant":0,"rot":2.675217120205412,"tone":0.9002155543304979,"road":13.54378588702719,"station":942.5,"side":-1,"offset":14.5,"grade":0.30395256054505115,"historic":25522,"modern":2157299,"habitatMarginsM":[119.10277698774973,98.23185453490578]},{"id":"southwood-low:955:-1:17","x":-350.2418069585979,"z":855.9555480376431,"y":-62.58366572680958,"kind":4,"h":0.6420428774878382,"r":0.43658915669173,"stage":0,"variant":0,"rot":4.425017762128539,"tone":0.8052878333441913,"road":16.149999920783507,"station":955,"side":-1,"offset":17,"grade":0.3377278607662816,"historic":25522,"modern":2157403,"habitatMarginsM":[129.5640822151157,88.71704968686163]},{"id":"southwood-low:967.5:-1:39.5","x":-336.5928461140412,"z":877.7775462360103,"y":-55.17781650300355,"kind":3,"h":0.38160482220351694,"r":0.4464776419781148,"stage":0,"variant":0,"rot":3.886783945775383,"tone":0.9268853249028325,"road":38.649999999297215,"station":967.5,"side":-1,"offset":39.5,"grade":0.7270766992208,"historic":25522,"modern":2157403,"habitatMarginsM":[149.34836092486714,80.8092280419612]},{"id":"southwood-low:907.5:-1:17","x":-321.4568288411938,"z":821.052858856131,"y":-54.51327471935314,"kind":4,"h":0.6931300048902631,"r":0.47132840332537895,"stage":0,"variant":0,"rot":3.9069644340080063,"tone":0.7257900463230907,"road":16.11787689539285,"station":907.5,"side":-1,"offset":17,"grade":0.5585950718009919,"historic":25522,"modern":2157299,"habitatMarginsM":[92.23562446724006,133.95608475647398]},{"id":"southwood-low:922.5:-1:37","x":-318.62302086624254,"z":847.8749680512012,"y":-53.306652485441695,"kind":3,"h":0.6397577449306846,"r":0.7485165615689009,"stage":0,"variant":1,"rot":6.0668338755254725,"tone":0.9555067027173936,"road":36.14999985593432,"station":922.5,"side":-1,"offset":37,"grade":0.43037073820266974,"historic":25522,"modern":2157299,"habitatMarginsM":[119.15969095089659,115.25878720717212]},{"id":"southwood-low:922.5:-1:34.5","x":-320.460908885736,"z":846.1802209822254,"y":-54.205662072388655,"kind":3,"h":0.4681324455887079,"r":0.5477149613387883,"stage":0,"variant":2,"rot":0.7666889143221272,"tone":0.8293896720930933,"road":33.64999986491153,"station":922.5,"side":-1,"offset":34.5,"grade":0.5871616590491298,"historic":25522,"modern":2157299,"habitatMarginsM":[117.38268670521163,115.37205538213884]},{"id":"southwood-low:910:-1:17","x":-323.59663575889704,"z":823.6252610272572,"y":-55.29144812723794,"kind":4,"h":0.7092123785987496,"r":0.48226441744714976,"stage":0,"variant":2,"rot":2.388732327901032,"tone":0.9479611949063838,"road":16.054860159195012,"station":910,"side":-1,"offset":17,"grade":0.3447770669906312,"historic":25522,"modern":2157299,"habitatMarginsM":[94.75146129347921,130.61009320476705]},{"id":"southwood-low:930:-1:34.5","x":-325.54530361336833,"z":851.6941140322945,"y":-56.12973876328098,"kind":4,"h":0.484935383349657,"r":0.3297560606777668,"stage":0,"variant":2,"rot":0.6087297466201878,"tone":0.7984020200371742,"road":33.64999988701278,"station":930,"side":-1,"offset":34.5,"grade":0.3732139050306275,"historic":25522,"modern":2157299,"habitatMarginsM":[122.81204255505011,107.8794830883607]},{"id":"southwood-low:925:-1:14.5","x":-336.8589598797271,"z":834.4600365628866,"y":-58.219243432013464,"kind":3,"h":0.6106625784188509,"r":0.7144752167500554,"stage":0,"variant":3,"rot":0.8772499780570705,"tone":0.7207937770709395,"road":13.649999942112602,"station":925,"side":-1,"offset":14.5,"grade":0.2285304050319847,"historic":25522,"modern":2157299,"habitatMarginsM":[106.24578697729477,113.78071277001388]},{"id":"southwood-low:930:-1:24.5","x":-332.8968065989426,"z":844.9150725179583,"y":-58.50028470733504,"kind":3,"h":0.7676587003096937,"r":0.8981606793623417,"stage":0,"variant":0,"rot":1.2306607840642698,"tone":0.8804835986159741,"road":23.649999917046568,"station":930,"side":-1,"offset":24.5,"grade":0.3750268111519402,"historic":25522,"modern":2157299,"habitatMarginsM":[116.30320965879295,108.33262813200379]},{"id":"southwood-low:955:-1:24.5","x":-343.6770174494453,"z":859.5823288003196,"y":-62.36608609329151,"kind":3,"h":0.6793355591595173,"r":0.7948226042166352,"stage":0,"variant":3,"rot":1.3204725360556648,"tone":0.8070865496993065,"road":23.64999989125455,"station":955,"side":-1,"offset":24.5,"grade":0.117231065893008,"historic":25522,"modern":2157403,"habitatMarginsM":[132.03328751047084,90.1691828122549]},{"id":"southwood-low:962.5:-1:24.5","x":-347.3043006186179,"z":866.1476740301478,"y":-62.98820635996026,"kind":3,"h":0.5499821631237864,"r":0.6434791308548301,"stage":0,"variant":0,"rot":2.0195490311234257,"tone":0.9306016944162547,"road":23.649999901690936,"station":962.5,"side":-1,"offset":24.5,"grade":0.13933927964416065,"historic":25522,"modern":2157403,"habitatMarginsM":[139.0721168316439,82.81035629334038]},{"id":"southwood-low:945:-1:39.5","x":-327.78019791260573,"z":861.4476400634366,"y":-56.91336578612745,"kind":3,"h":0.7378206850588321,"r":0.8632502015188336,"stage":0,"variant":3,"rot":2.035243753168739,"tone":0.8837224870920181,"road":38.466785085608734,"station":945,"side":-1,"offset":39.5,"grade":0.33025463704604224,"historic":25522,"modern":2157299,"habitatMarginsM":[132.59429212783908,98.97788671336333]},{"id":"southwood-low:965:-1:22","x":-350.7016463285679,"z":867.1267192502122,"y":-62.76346228142941,"kind":3,"h":0.796088721230626,"r":0.9314238038398324,"stage":0,"variant":3,"rot":1.2853780705274525,"tone":0.774946195743978,"road":21.149999900761,"station":965,"side":-1,"offset":22,"grade":0.4371373920265396,"historic":25522,"modern":2157403,"habitatMarginsM":[140.62077754311545,79.87374177508651]},{"id":"southwood-low:905:-1:19.5","x":-317.72876205821893,"z":819.4458088550582,"y":-53.11432040981398,"kind":3,"h":0.5065985588356852,"r":0.5927203138377516,"stage":0,"variant":3,"rot":5.394147833051704,"tone":0.9014959804527461,"road":18.56138022154766,"station":905,"side":-1,"offset":19.5,"grade":0.3325698009763029,"historic":25522,"modern":2157299,"habitatMarginsM":[90.84995623690168,137.5861441224832]},{"id":"southwood-low:970:-1:22","x":-353.11939498353,"z":871.5029243076341,"y":-63.536942621731875,"kind":3,"h":0.7650050558149815,"r":0.8950559153035282,"stage":0,"variant":2,"rot":5.854337269583179,"tone":0.9448373222351074,"road":21.149999880822385,"station":970,"side":-1,"offset":22,"grade":0.6311450548598116,"historic":25522,"modern":2157403,"habitatMarginsM":[145.37424384727365,74.9686701002331]},{"id":"southwood-low:972.5:-1:39.5","x":-339.42056125412796,"z":882.8795468711897,"y":-55.595983439328904,"kind":4,"h":0.3559535940736532,"r":0.24204844397008418,"stage":0,"variant":1,"rot":4.241424300781091,"tone":0.7815114573016763,"road":38.64176743170886,"station":972.5,"side":-1,"offset":39.5,"grade":0.487394256037075,"historic":25522,"modern":2157403,"habitatMarginsM":[154.6741904550301,75.0848646993632]},{"id":"southwood-low:925:-1:34.5","x":-322.1559056932164,"z":848.0180673044262,"y":-55.01474328534488,"kind":3,"h":0.7616199405118822,"r":0.8910953303989021,"stage":0,"variant":0,"rot":2.5221920826012245,"tone":0.902066194396466,"road":33.649999876406156,"station":925,"side":-1,"offset":34.5,"grade":0.5951141168375577,"historic":25522,"modern":2157299,"habitatMarginsM":[119.16738598763794,112.87449373403159]},{"id":"southwood-low:915:-1:29.5","x":-318.7732720583906,"z":836.9703601773073,"y":-53.86706726182535,"kind":3,"h":0.5667199544981122,"r":0.6630623467627912,"stage":0,"variant":0,"rot":0.9435391922974937,"tone":0.7604101477749645,"road":28.647328270155704,"station":915,"side":-1,"offset":29.5,"grade":0.2953571795594815,"historic":25522,"modern":2157299,"habitatMarginsM":[108.26334744865592,123.50530962031993]},{"id":"southwood-low:922.5:-1:29.5","x":-324.1366849247229,"z":842.7907268442734,"y":-56.46423027184804,"kind":4,"h":0.7068742824718356,"r":0.4806745120808482,"stage":0,"variant":1,"rot":3.4189146369806886,"tone":0.7559476521424949,"road":28.6499998828658,"station":922.5,"side":-1,"offset":29.5,"grade":0.21191684828382748,"historic":25522,"modern":2157299,"habitatMarginsM":[113.91014669202488,115.59859173199584]},{"id":"southwood-low:952.5:-1:27","x":-340.27958622141176,"z":858.6020972806153,"y":-62.14842685425017,"kind":4,"h":0.5545223987847566,"r":0.3770752311736345,"stage":0,"variant":1,"rot":2.329462586666978,"tone":0.8076430827006698,"road":26.14999994784423,"station":952.5,"side":-1,"offset":27,"grade":0.10458148856525606,"historic":25522,"modern":2157403,"habitatMarginsM":[130.62094780429717,93.1067600495627]},{"id":"southwood-low:900:-1:19.5","x":-314.4976261984622,"z":813.3378847377007,"y":-54.64561459816455,"kind":3,"h":0.7770932319387793,"r":0.9091990813683718,"stage":0,"variant":1,"rot":3.1952004702962498,"tone":0.8108413974009454,"road":18.649817059515783,"station":900,"side":-1,"offset":19.5,"grade":0.5116363284317132,"historic":25522,"modern":2157299,"habitatMarginsM":[85.09904940480416,144.3399141355934]},{"id":"southwood-low:912.5:-1:22","x":-321.96465802677096,"z":829.3160717873263,"y":-55.08335817687054,"kind":3,"h":0.3556663047894835,"r":0.4161295766036957,"stage":0,"variant":1,"rot":1.3275949297376646,"tone":0.7700990255735815,"road":21.11220072162687,"station":912.5,"side":-1,"offset":22,"grade":0.30724766369067386,"historic":25522,"modern":2157299,"habitatMarginsM":[100.4770052511562,127.30679610454325]},{"id":"southwood-low:912.5:-1:32","x":-314.252207023862,"z":835.6814546923626,"y":-52.810558275153106,"kind":3,"h":0.5906872842088342,"r":0.691104122524336,"stage":0,"variant":0,"rot":0.33028045172367176,"tone":0.7844517118670046,"road":31.097172324590446,"station":912.5,"side":-1,"offset":32,"grade":0.4121943730306381,"historic":25522,"modern":2157299,"habitatMarginsM":[107.33266071315983,127.4025596201804]},{"id":"southwood-low:917.5:-1:17","x":-329.9369417693156,"z":830.6413774636335,"y":-56.83710519747236,"kind":4,"h":0.761260104291141,"r":0.517656870917976,"stage":0,"variant":2,"rot":0.5935764095943051,"tone":0.9466336622647941,"road":16.14999992777572,"station":917.5,"side":-1,"offset":17,"grade":0.23275710868146288,"historic":25522,"modern":2157299,"habitatMarginsM":[101.87987724550867,121.15947397046976]},{"id":"southwood-low:927.5:-1:24.5","x":-331.2023452502474,"z":843.0772648619843,"y":-58.01061546339546,"kind":3,"h":0.5882414517924189,"r":0.6882424985971302,"stage":0,"variant":3,"rot":6.059017907993337,"tone":0.8149498207680881,"road":23.649999900853093,"station":927.5,"side":-1,"offset":24.5,"grade":0.46962569319207165,"historic":25522,"modern":2157299,"habitatMarginsM":[114.3646598612159,110.82981541691342]},{"id":"southwood-low:945:-1:24.5","x":-340.1819096275739,"z":853.0097762023149,"y":-61.47508608044833,"kind":4,"h":0.8224345130845904,"r":0.5592554688975215,"stage":0,"variant":0,"rot":0.24624204302662728,"tone":0.7280060982517897,"road":23.531168863371526,"station":945,"side":-1,"offset":24.5,"grade":0.38896258140757295,"historic":25522,"modern":2157403,"habitatMarginsM":[125.05704836551811,97.44841676854577]},{"id":"southwood-low:940:-1:14.5","x":-346.2006351187901,"z":844.5233372238692,"y":-61.73419587157221,"kind":3,"h":0.6964891294762492,"r":0.8148922814872115,"stage":0,"variant":2,"rot":4.471218142879842,"tone":0.8734238020889461,"road":13.604130165138356,"station":940,"side":-1,"offset":14.5,"grade":0.26243279447414614,"historic":25522,"modern":2157299,"habitatMarginsM":[117.575731388291,100.06608407166904]},{"id":"southwood-low:942.5:-1:19.5","x":-343.4666965495604,"z":848.8005845420028,"y":-61.01582916446623,"kind":4,"h":0.4413435520231723,"r":0.3001136153757572,"stage":0,"variant":1,"rot":0.8562430566801896,"tone":0.9371279311180114,"road":18.513645673357278,"station":942.5,"side":-1,"offset":19.5,"grade":0.39583003185537324,"historic":25522,"modern":2157299,"habitatMarginsM":[121.33787664809658,98.5538710515342]},{"id":"southwood-low:965:-1:34.5","x":-339.7604628102395,"z":873.17159337779,"y":-57.18094790773517,"kind":3,"h":0.40703282460570334,"r":0.4762284047886729,"stage":0,"variant":1,"rot":0.6664534862684989,"tone":0.8036740230023861,"road":33.64999985137855,"station":965,"side":-1,"offset":34.5,"grade":0.38484754059520865,"historic":25522,"modern":2157403,"habitatMarginsM":[145.045949965448,82.29369518148707]}]);
export function installSouthWoodland(renderLayout,args,mask){
 const at=args.southWoodlandGroundAt,assets=args.assets;
 if(!args.southLandscapeActive||!at||!assets?.standData||!assets?.acerData||!assets?.matureData)return {enabled:false,reason:'measured terrain or source forest disabled'};
 if(renderLayout.length!==118208)return {enabled:false,reason:'different existing forest / prior lake woodland'};
 const arm=args.net.byId.inbound;if(!arm||!mask)return {enabled:false,reason:'missing native measured corridor'};
 const nearDistance=lakeShadowDistance(args.net),staged=[],seen=new Set();
 const xs=southWoodlandRows.map(p=>p.x),zs=southWoodlandRows.map(p=>p.z),box=[Math.min(...xs)-18,Math.max(...xs)+18,Math.min(...zs)-18,Math.max(...zs)+18];
 const local=renderLayout.filter(p=>p.x>=box[0]&&p.x<=box[1]&&p.z>=box[2]&&p.z<=box[3]);
 for(const p of southWoodlandRows){
  if(seen.has(p.id)||p.station<895||p.station>=975||p.side!==-1||p.offset<7||p.offset>66||p.h<=0||p.r<=0||p.r>4.25||Math.min(...p.habitatMarginsM)<=12.5||![p.x,p.y,p.z,p.h,p.r,p.rot,p.tone,p.road].every(Number.isFinite))return {enabled:false,reason:'invalid measured woodland row'};
  if(p.kind<3&&!((p.kind===0&&p.variant>=3&&p.variant<=8)||(p.kind===2&&p.variant>=6&&p.variant<=8)))return {enabled:false,reason:'wrong native tree form'};
  if(p.kind>=3&&!((p.kind===3&&p.variant>=0&&p.variant<=3)||(p.kind===4&&p.variant>=0&&p.variant<=2)))return {enabled:false,reason:'wrong native understory'};
  const q=args.net.sample(arm,p.station,p.side*(arm.half+p.offset)),y=at(p.x,p.z)-(p.kind<3?.015:.02),d=nearDistance(p.x,p.z),grade=Math.hypot((at(p.x+1,p.z)-at(p.x-1,p.z))*.5,(at(p.x,p.z+1)-at(p.x,p.z-1))*.5);
  if(Math.hypot(p.x-q[0],p.z-q[2])>.001||!Number.isFinite(y+d+grade)||Math.abs(y-p.y)>.012||grade>.780001||Math.abs(grade-p.grade)>.02||Math.abs(d-p.road)>.001||d<p.r+(p.kind<3?5.5:2.5)||mask.blocked(p.x,p.z,p.r))return {enabled:false,reason:'native measured ground, road or site differs'};
  if(p.kind<3){for(let i=0;i<8;i++){const t=i*Math.PI/4;if(Math.abs(at(p.x+p.r*.075*Math.cos(t),p.z+p.r*.075*Math.sin(t))-y)>.380001)return {enabled:false,reason:'root span exceeds measured ground support'}}}
  // Exact prior accepted author-grove spacing, strengthened by a full
  // trunk exclusion; natural crown envelopes can interdigitate, no new
  // mature stem is placed through another tree's projected crown.
  for(const old of local.concat(staged)){
   if(old.id===p.id)return {enabled:false,reason:'duplicate native plant'};
   let separation;
   if(p.kind<3&&old.kind<3)separation=Math.max(2.9,.72*(p.r+old.r)+.24,Math.max(p.r,old.r)+.20);
   else if(p.kind<3)separation=old.r+p.r*.075+.18;
   else separation=p.r+(old.kind<3?old.r*.18:old.r)+.22;
   if(Math.hypot(p.x-old.x,p.z-old.z)<separation-.000005)return {enabled:false,reason:'native root/crown overlap'};
  }
  staged.push({...p,y,road:d});seen.add(p.id);
 }
 renderLayout.push(...staged);
 return {enabled:true,trees:staged.filter(p=>p.kind<3).length,understory:staged.filter(p=>p.kind>=3).length,stationM:[895,975],source:'two-era forest / measured south sectors'};
}
export function growBanks(args,layout,stats,mask=makeMask(args.net,args.grid,args.house,args.exclude)){
 const bank=lakeBanks(args,layout,mask,rng(20040829));
 stats.bankCount=bank.length;
 return layout.concat(bank);
}

export function canopyWindow(cells,move,stats,rows=null,levels=null){
  // Initialize every distant tree once. Keep distant crowns visible.
  const nearby=[],side=28;
  let ix=Infinity,iz=Infinity;
  let initial=true;
  const order=new Map();
  for(const c of cells.values())order.set(c,order.size);
  const sequence={cells:cells.size,visited:0,rebuilds:0,lead:0,memberTests:0,mixedCells:0};
  stats.streaming=sequence;
  // Keep the original public fixture interface if a caller has no native rows.
  const transition=Array.isArray(rows),state=transition?(levels??new Int8Array(rows.length).fill(-2)):null;
  // A stable, spatial root key breaks ties without changing the authored rows,
  // order, rotations, colors, shadow forms, or consuming any placement RNG.
  const phase=transition?Float32Array.from(rows,p=>{
    let h=Math.imul(Math.round(p.x*100),0x9e3779b1)^Math.imul(Math.round(p.z*100),0x85ebca6b)^Math.imul(p.kind+1,0xc2b2ae35);
    h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);
    return ((h^h>>>16)>>>0)/4294967296
  }):null;
  // Cell-box distance is a conservative lower bound on the real root distance.
  // Blending the two preserves a generous near bank while each individual tree
  // crosses the same hysteretic LOD boundary at its own physical distance.
  // The former group-wide cut is spread; no alpha blending or dual geometry.
  const diag=side*Math.SQRT2,tn=-6.9,tx=.35*diag-2.9,un=-11,ux=.55*diag-7;
  const sq=x=>x*x,nearAll=sq(61-tx),midStart=sq(70-tn),midAll=sq(178-tx),farAll=sq(196-tn),underAll=sq(44-ux),underOff=sq(52-un);
  const assign=(i,v)=>{if(state[i]!==v){move(i,v);state[i]=v}};
  function classify(c,x,z){
    const dx=Math.max(0,Math.abs(x-c.x)-14),dz=Math.max(0,Math.abs(z-c.z)-14);
    const d=dx*dx+dz*dz;
    if(!transition){
      const near=c.tree===0?70:61,mid=c.tree===1?196:178,under=c.low===0?52:44;
      const tree=d<near*near?0:d<mid*mid?1:2,low=d<under*under?0:-1;
      if(c.tree!==tree){c.tree=tree;for(const i of c.ts)move(i,tree)}
      if(c.low!==low){c.low=low;for(const i of c.us)move(i,low)}
      return;
    }
    // Conservative diagonal bounds make uniform cells still a constant-time
    // state check. Only mixed hysteresis bands read actual root distances.
    const tree=d<nearAll?0:d>=farAll?2:d>=midStart&&d<midAll?1:3;
    const low=d<underAll?0:d>=underOff?-1:1;
    const mixedTree=tree===3&&c.ts.length>0,mixedLow=low===1&&c.us.length>0;
    if(mixedTree||mixedLow){
      sequence.mixedCells++;const edge=Math.sqrt(d);
      if(mixedTree){sequence.memberTests+=c.ts.length;for(const i of c.ts){
        const p=rows[i],r=Math.hypot(p.x-x,p.z-z),e=Math.max(0,edge*(1-.35)+r*.35-4.9+4*(phase[i]-.5));
        const near=state[i]===0?70:61,mid=state[i]===1?196:178;
        assign(i,e<near?0:e<mid?1:2);
      }}
      if(mixedLow){sequence.memberTests+=c.us.length;for(const i of c.us){
        const p=rows[i],r=Math.hypot(p.x-x,p.z-z),e=Math.max(0,edge*(1-.55)+r*.55-9+4*(phase[i]-.5));
        assign(i,e<(state[i]===0?52:44)?0:-1);
      }}
    }
    if(tree!==3&&c.tree!==tree)for(const i of c.ts)assign(i,tree);
    if(low!==1&&c.low!==low)for(const i of c.us)assign(i,low);
    c.tree=tree;c.low=low;
  }
  return function stream(x,z,heading=0,v=0){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    sequence.memberTests=sequence.mixedCells=0;
    const lead=Number.isFinite(v)&&Number.isFinite(heading)?Math.max(-18,Math.min(18,v*.65)):0;
    const fx=lead?x+Math.sin(heading)*lead:x,fz=lead?z-Math.cos(heading)*lead:z;
    const a=Math.floor(fx/side),b=Math.floor(fz/side);
    // A cell nine indices away starts at least 224m away (206m after lead),
    // still beyond the largest adjusted L2 exit distance of 202.9m.
    if(a!==ix||b!==iz){
      for(const c of nearby)if(Math.abs(Math.floor(c.x/side)-a)>8||Math.abs(Math.floor(c.z/side)-b)>8)classify(c,x,z);
      nearby.length=0;
      for(let i=a-8;i<=a+8;i++)for(let j=b-8;j<=b+8;j++){
        const cell=cells.get(i+','+j);
        if(cell)nearby.push(cell);
      }
      nearby.sort((u,v)=>order.get(u)-order.get(v));
      ix=a;iz=b;sequence.rebuilds++;
    }
    sequence.visited=nearby.length;sequence.lead=lead;
    for(const c of initial?cells.values():nearby)classify(c,x,z);
    initial=false;
  };
}


// Standalone native Three adapter. World 02 and the control course never import into their scenes.
import {planEcology,SPECIES} from './layout.mjs';
import {decodeGlb,form} from './forms.mjs';
import {applyApproachStand} from './stand-apply.mjs';
import {applyApproachAcer} from './acer-apply.mjs';
import {applyMatureGroves} from './grove-apply.mjs';
import {installWillowShrubs} from './willow-layer.mjs';
import {installRightWoodland} from './right-woodland.mjs';
const file=n=>new URL('./'+n,import.meta.url).href;
async function loadPinusAtlas(read,name,width=1024,height=width){
 const raw=await read(file(name));
 // CPU/native regression harnesses intentionally have no browser image API.
 if(typeof Image!=='function')return null;
 const href=URL.createObjectURL(new Blob([raw],{type:'image/webp'})),image=new Image();
 try{
  image.src=href;
  if(typeof image.decode==='function')await image.decode();else await new Promise((ok,no)=>{if(image.complete&&image.naturalWidth)return ok();image.onload=ok;image.onerror=no});
  if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('Unexpected ecology texture dimensions: '+name);
  return {image,release:()=>URL.revokeObjectURL(href)}
 }catch(e){URL.revokeObjectURL(href);throw e}
}
export async function loadEcologyAssets(read=async href=>{const r=await fetch(href);if(!r.ok)throw Error(href+' HTTP '+r.status);return r.arrayBuffer()},approach=typeof location==='undefined'||new URLSearchParams(location.search).get('sugi')!=='0',acer=typeof location==='undefined'||new URLSearchParams(location.search).get('acer')!=='0',mature=approach&&acer&&(typeof location==='undefined'||new URLSearchParams(location.search).get('groves')!=='0'),resident=false){
 const prebakedJob=resident?loadNativeCompiledForestLayout(import.meta.url,{prepack:true}):typeof location!=='undefined'&&new URLSearchParams(location.search).get('bakedForest')==='1'?loadNativeCompiledForestLayout():Promise.resolve(null);
 const willows=mature&&(typeof location==='undefined'||new URLSearchParams(location.search).get('willow')!=='0');
 const rightWoodland=mature&&(typeof location==='undefined'||new URLSearchParams(location.search).get('rightwood')!=='0');
 const [cedar,fern,pine,pineAtlas,pineDetailAtlas,standModels,standAtlas,standData,acerModels,acerAtlas,acerBark,acerNormal,acerRough,acerData,matureConifer,matureBroad,matureNeedleAtlas,matureBroadAtlas,matureData,willowModels,willowAtlas,willowData,larchModels,larchAtlas,rightWoodlandData]=await Promise.all([...['SugiGrove.glb','FernBank.glb','PinusGrove.glb'].map(async n=>decodeGlb(await read(file(n)))),loadPinusAtlas(read,'pinus-branchlets.webp'),loadPinusAtlas(read,'pinus-terminal.webp'),...(approach?[read(file('SugiApproach.glb')).then(decodeGlb),loadPinusAtlas(read,'sugi-stand.webp'),read(file('haruna-approach-stand.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null]),...(acer?[read(file('AcerApproach.glb')).then(decodeGlb),loadPinusAtlas(read,'acer-branchlets.webp'),...['acer-bark.webp','acer-bark-normal.webp','acer-bark-rough.webp'].map(n=>loadPinusAtlas(read,n,512,256)),read(file('haruna-acer-models.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null,null,null,null]),...(mature?[read(file('MatureConifer.glb')).then(decodeGlb),read(file('MatureBroad.glb')).then(decodeGlb),loadPinusAtlas(read,'mature-needle-clusters.webp'),loadPinusAtlas(read,'mature-broadleaf.webp'),read(file('haruna-mature-groves.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null,null,null]),...(willows?[read(file('WillowShrubBank.glb')).then(decodeGlb),loadPinusAtlas(read,'willow-branchlets.webp'),read(file('haruna-willow-shrubland.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null]),...(rightWoodland?[read(file('JapaneseLarchBank.glb')).then(decodeGlb),loadPinusAtlas(read,'larch-spur-shoots.webp'),read(file('haruna-right-woodland.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null])]);const [impostorAtlas,impostorMeta]=await Promise.all([loadPinusAtlas(read,'tree-impostors-native-mip.webp',1024,2048),read(file('tree-impostors-native-mip.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]);const prebakedLayout=await prebakedJob;const residentSpecial=resident?await prepareResidentSpecialWoodland({baked:prebakedLayout,rightData:rightWoodlandData,willowData}):null;const publicForestToken=resident?await approvePublicForest(prebakedLayout,impostorMeta):null;return {residentSpecial,publicForestToken,prebakedLayout,impostorAtlas,impostorMeta,cedar,fern,pine,pineAtlas,pineDetailAtlas,standModels,standAtlas,standData,acerModels,acerAtlas,acerBark,acerNormal,acerRough,acerData,matureConifer,matureBroad,matureNeedleAtlas,matureBroadAtlas,matureData,willowModels,willowAtlas,willowData,larchModels,larchAtlas,rightWoodlandData};
}
function metrics(layout){
 const counts=Object.fromEntries(SPECIES.map(k=>[k,0])),stages=[0,0,0];for(const p of layout){counts[SPECIES[p.kind]]++;if(p.kind<3)stages[p.stage]++}
 return {total:layout.length,trees:counts.sugi+counts.pine+counts.maple,understory:counts.fern+counts.sedge,species:counts,canopyStages:stages,placement:'designed / native road-adjusted terrain',active:[0,0,0,0]};
}
export function buildEcology(T,args){
 const {assets,net,downloadedForest,forestRegistry}=args;if(!(assets?.cedar?.Trunk0&&assets?.fern?.FernA&&assets?.pine?.PineNeedles0L0))throw Error('Ecology GLBs not ready');
 if(!T.Instanced||!T.Matrix||!T.ecologyTexture)throw Error('Incomplete native ecology adapter');
 const baked=assets.prebakedLayout,layout=baked?.layout??applyMatureGroves(applyApproachAcer(applyApproachStand(planEcology(args),args,assets.standData),assets.acerData),args,assets.matureData);
 const rooted=baked?baked.stats?.terrainReanchor:args.reanchorRoots?.(layout),stats=metrics(layout),group=new T.Group();if(rooted)stats.terrainReanchor=rooted;
 if(baked){Object.assign(stats,baked.stats,{active:[0,0,0,0],prebakedNativeLayout:true});delete stats.streaming;delete stats.farImpostors;delete stats.rightWoodland;delete stats.willow;}
 group.name='Shakemachi / summer forest and graded verge';
 const sourceStats={enabled:!!downloadedForest,reconstructed:true,sourceGLBs:downloadedForest?.proof?.sourceGLBs??[],sourceRowsUnchanged:true,originalFarHorizonPreserved:true,originalSpecialWoodlandPreserved:true,sourceFormCount:0,sourceNativeEnvelopeFits:0};
 stats.downloadedWorldForest=sourceStats;

 const pins={sugi:T.ecologyTexture(file('sugi-droop.webp')),fern:T.ecologyTexture(file('fern-scan.webp'))};
 function readyPin(atlas,name,linear=false){
  if(!atlas)return T.ecologyTexture(file(name)); // no DOM in numerical fixture
  const source=pins.sugi;if(!source?.isTexture)throw Error('Missing native Three texture sampler');
  const pin=new source.constructor(atlas.image);for(const k of ['colorSpace','wrapS','wrapT','anisotropy','minFilter','magFilter','flipY','generateMipmaps'])pin[k]=source[k];pin.repeat.copy(source.repeat);if(linear)pin.colorSpace='';pin.needsUpdate=true;return pin
 }
 pins.impostor=readyPin(assets.impostorAtlas,'tree-impostors-native-mip.webp');
 pins.pine=readyPin(assets.pineAtlas,'pinus-branchlets.webp');
 pins.pineMicro=readyPin(assets.pineDetailAtlas,'pinus-terminal.webp');
 if(assets.standData)pins.stand=readyPin(assets.standAtlas,'sugi-stand.webp');
 if(assets.acerData){
  pins.acer=readyPin(assets.acerAtlas,'acer-branchlets.webp');pins.acerBark=readyPin(assets.acerBark,'acer-bark.webp');pins.acerNormal=readyPin(assets.acerNormal,'acer-bark-normal.webp',true);pins.acerRough=readyPin(assets.acerRough,'acer-bark-rough.webp',true);
 }
 if(assets.matureData){pins.matureNeedle=readyPin(assets.matureNeedleAtlas,'mature-needle-clusters.webp');pins.matureBroad=readyPin(assets.matureBroadAtlas,'mature-broadleaf.webp')}
 if(assets.willowData)pins.willow=readyPin(assets.willowAtlas,'willow-branchlets.webp');
 if(assets.rightWoodlandData)pins.larch=readyPin(assets.larchAtlas,'larch-spur-shoots.webp');
 // Hard coverage-preserving cutout remains valid even without MSAA.
 // On the game's existing direct multisampled color framebuffer, the
 // native Three shader enables sample alpha-to-coverage antialiasing.
 let multisampled=false;
 try{const canvas=globalThis.document?.getElementById?.('game'),gl=canvas?.getContext?.('webgl2');multisampled=!!gl?.getContextAttributes()?.antialias&&gl.getParameter(gl.SAMPLES)>1}catch{}
 const materials={
  impostor:configureImpostorMaterial(new T.Material({map:pins.impostor,vertexColors:true,roughness:.94,side:2,alphaTest:.32,metalness:0})),
  opaque:new T.Material({vertexColors:true,roughness:.91,side:2}),
  bark:new T.Material({...T.pbr('bark',1,1),vertexColors:true,roughness:.93,side:2}),
  sugi:new T.Material({map:pins.sugi,vertexColors:true,side:2,alphaTest:.25,roughness:.94}),
  pine:new T.Material({map:pins.pine,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:false,roughness:.92,metalness:0}),
  pineMicro:new T.Material({map:pins.pineMicro,vertexColors:true,side:2,alphaTest:.37,alphaToCoverage:multisampled,roughness:.96,metalness:0}),
  fern:new T.Material({map:pins.fern,vertexColors:true,side:2,alphaTest:.34,roughness:.85})
 };
 // The authored normals represent a local 3D envelope of thin needles,
 // not the front/back plane of the support card. Keep the same outward
 // field when seeing a support triangle from the reverse side.
 const micro=materials.pineMicro;
 // Native Three's alpha-to-coverage implementation uses smoothstep with
 // one full fwidth of alpha. That is appropriate for a large, magnified
 // individual needle edge, but in a minified 4-30px foliage card it erases
 // a second large fraction of already filtered coverage. Keep the exact
 // authored .37 threshold and fully cover samples that survive it at those
 // scales. The common PBR color/roughness, UVs, depth, and envelope normals
 // are unchanged. No blending or global opacity increase.
 micro.onBeforeCompile=shader=>{
  const marker='#include <normal_fragment_begin>',cut='#include <alphatest_fragment>';
  if(!shader.fragmentShader.includes(marker)||!shader.fragmentShader.includes(cut))throw Error('Native foliage shader chunk absent');
  shader.fragmentShader=shader.fragmentShader.replace(marker,marker+'\n#ifdef DOUBLE_SIDED\n normal *= faceDirection; nonPerturbedNormal=normal;\n#endif');
  shader.fragmentShader=shader.fragmentShader.replace(cut,`
#ifdef USE_ALPHATEST
 #ifdef ALPHA_TO_COVERAGE
   float needleAlpha = diffuseColor.a;
   float alphaWidth = max(fwidth(needleAlpha),0.00001);
   float texelFootprint = max(length(dFdx(vMapUv*1024.0)),length(dFdy(vMapUv*1024.0)));
   // Fade the native edge smoothing over the 48-84-pixel sprite range.
   float softenEdge = 1.0-smoothstep(6.0,10.5,texelFootprint);
   if(needleAlpha < alphaTest)discard;
   float antialiasedCoverage = smoothstep(alphaTest,alphaTest+alphaWidth,needleAlpha);
   diffuseColor.a = mix(1.0,antialiasedCoverage,softenEdge);
   if(diffuseColor.a <= 0.0)discard;
 #else
   if(diffuseColor.a < alphaTest)discard;
 #endif
#endif
`);
 };
 micro.customProgramCacheKey=()=> 'pinus-terminal-envelope-r3-footprint-alpha';
 if(assets.standData){
  for(const [name,near] of [['sugiStandNear',true],['sugiStand',false]]){
   const material=new T.Material({map:pins.stand,vertexColors:true,side:2,alphaTest:.40,alphaToCoverage:near&&multisampled,roughness:.94,metalness:0});
   material.onBeforeCompile=micro.onBeforeCompile;
   material.customProgramCacheKey=()=> near?'sugi-approach-volume-near-r1':'sugi-approach-volume-far-r1';
   materials[name]=material
  }
 }
 if(assets.acerData){
  materials.acerBark=new T.Material({map:pins.acerBark,normalMap:pins.acerNormal,roughnessMap:pins.acerRough,roughness:1,metalness:0,vertexColors:true,side:2});
  for(const [name,near] of [['acerNear',true],['acerFar',false]]){
   const material=new T.Material({map:pins.acer,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:near&&multisampled,roughness:.86,metalness:0});
   material.onBeforeCompile=micro.onBeforeCompile;
   material.customProgramCacheKey=()=>near?'acer-summer-volume-near-v1':'acer-summer-volume-far-v1';materials[name]=material;
  }
 }
 if(assets.matureData){for(const [name,atlas,threshold,near] of [['matureNeedleNear',pins.matureNeedle,.40,true],['matureNeedle',pins.matureNeedle,.40,false],['matureBroadNear',pins.matureBroad,.34,true],['matureBroad',pins.matureBroad,.34,false]]){
  const material=new T.Material({map:atlas,vertexColors:true,side:2,alphaTest:threshold,alphaToCoverage:near&&multisampled,roughness:threshold===.40?.94:.89,metalness:0});material.onBeforeCompile=micro.onBeforeCompile;material.customProgramCacheKey=()=>name+'-rooted-volume-r1';materials[name]=material
 }}
 if(assets.willowData){const m=new T.Material({map:pins.willow,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:multisampled,roughness:.83,metalness:0});m.onBeforeCompile=micro.onBeforeCompile;m.customProgramCacheKey=()=> 'willow-low-upright-terminal-v2';materials.willow=m}
 if(assets.rightWoodlandData)for(const [k,near] of [['larchNear',true],['larchFar',false]]){const m=new T.Material({map:pins.larch,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:near&&multisampled,roughness:.93,metalness:0});m.onBeforeCompile=micro.onBeforeCompile;m.customProgramCacheKey=()=>k+'-woodland-spur-volume-r1';materials[k]=m}
 // Each L2 grove owns a bounded instance buffer. All groves of the same botanical
 // form still share the exact geometry/material. No extra distance cutoff or fog.
 let renderLayout;
 if(baked){
  renderLayout=baked.renderLayout;
  // Preserve exact connector preparation and commit checks: the small
  // modeled transition layer is still generated by authoritative geometry
  // and independently compared, but the full native forest is not generated.
  if(args.modelledConnectorRows){const added=args.modelledConnectorRows(layout),previous=renderLayout.filter(p=>p.modelledConnector);if(added.rows.length!==previous.length||added.rows.some((p,i)=>Object.entries(p).some(([k,v])=>previous[i][k]!==v)))throw Error('Baked connector forest rows differ from native source')}
  if(typeof window!=='undefined')window.qaBakedForestLayout={sourceRows:layout.length,renderRows:renderLayout.length,modeledConnector:renderLayout.filter(p=>p.modelledConnector).length};
 }else{
 const bankMask=makeMask(args.net,args.grid,args.house,args.exclude);
 renderLayout=growBanks(args,layout,stats,bankMask);
 // Fit Y only after ALL deterministic native ecological selections and before
 // creating LOD bounds, visual instance matrices and sunlight caster records.
 if(args.fitLakeBendRoots)stats.lakeBendRoots=args.fitLakeBendRoots(renderLayout);
 stats.lakeBankForms=assignLakeBankForms(renderLayout,layout.length,assets);
 stats.lakeWoodland=installLakeWoodland(renderLayout,args,bankMask);
 stats.southWoodland=installSouthWoodland(renderLayout,args,bankMask);
 stats.controlLegacyForms=assignControlLegacyForms(renderLayout,layout.length,args);
 // New endcap construction clears only physical pavement/graded shoulders
 // after all native deterministic stand/layout/data guards succeeded. Never
 // alter the original source rows or their positions. Visual/caster share copy.
 if(args.continuityClear||args.continuityGround){
  const kept=[],removed=[];let shifted=0,maxShiftM=0;
  for(const p of renderLayout){if(args.continuityClear?.(p)){removed.push(p);continue;}let y=args.continuityGround?.(p.x,p.z,p.y);if(Number.isFinite(y)&&Math.abs(y-p.y)>1e-6){shifted++;maxShiftM=Math.max(maxShiftM,Math.abs(y-p.y));kept.push({...p,y})}else kept.push(p)}
  stats.continuityCleared={trees:removed.filter(p=>p.kind<3).length,understory:removed.filter(p=>p.kind>=3).length,shiftedRoots:shifted,maxShiftM};renderLayout=kept;
 }
 // Unified connector landscape exists outside the regional source mask. It is
 // an explicit designed vegetation layer, after all native pinned guards.
 // Existing source layout and native model identity/physics are untouched.
 if(args.modelledConnectorRows){const added=args.modelledConnectorRows(layout);if(!Array.isArray(added?.rows)||added.state?.modelled!==true||added.rows.some(p=>!p.modelledConnector))throw Error('Invalid modeled connector woodland');stats.modelledConnectorWoodland=added.state;renderLayout=renderLayout.concat(added.rows);}
 }
 let horizon=baked?.horizon,lakeBatterToken=null;const publicForestToken=assets.publicForestToken??null;if(horizon&&!publicForestToken)throw Error("Native public forest source token missing");if(publicForestToken)stats.publicForest=publicForestToken.proof;if(args.lakeSupport===true){if(!baked||!publicForestToken)throw Error("Lake support needs approved original public forest");lakeBatterToken=prepareMultiBatterRoots(renderLayout,horizon,publicForestToken);renderLayout=lakeBatterToken.rows;horizon=lakeBatterToken.horizon;stats.lakeBatterRoots=lakeBatterToken.proof;stats.nextBatterRoots=lakeBatterToken.nextProof;}
 const SECTOR=320,farCells=new Map(),forms=new Map(),count=new Map(),cells=new Map(),batches=new Map(),levels=new Int8Array(renderLayout.length).fill(-1),offset=new Int32Array(renderLayout.length).fill(-1);
 const loc=(kind,variant)=>kind+':'+variant;
 const localCap=__localCaps(renderLayout).caps;if(publicForestToken)verifyPublicForestCaps(publicForestToken,localCap);
 const sourceRenderLayout=renderLayout,alternatePlan=args.alternateForest===true?prepareAlternateForest(sourceRenderLayout):null;if(alternatePlan&&(!horizon||!lakeBatterToken||!publicForestToken))throw Error('Alternate road requires verified public structural support');
 const impostors=horizon?createResidentPackedHorizon(T,sourceRenderLayout,horizon,group,materials.impostor,publicForestToken,lakeBatterToken,alternatePlan):createFarImpostorBanks(T,sourceRenderLayout,group,materials.impostor,assets.impostorMeta);if(horizon){for(let i=0;i<sourceRenderLayout.length;i++)if(sourceRenderLayout[i].kind<3)levels[i]=3;stats.active[3]=horizon.trees;}
 if(alternatePlan){renderLayout=alternatePlan.adjusted;for(const i of alternatePlan.blocked)if(levels[i]===3){impostors.remove(i);levels[i]=-1;stats.active[3]--;}stats.alternateForest=alternatePlan.proof;}
 
 const sectorKey=(p,model)=>model+'@'+Math.floor(p.x/SECTOR)+','+Math.floor(p.z/SECTOR);
 renderLayout.forEach((p,i)=>{if(alternatePlan?.blocked.has(i))return;const key=loc(p.kind,p.variant);count.set(key,(count.get(key)||0)+1);
  if(p.kind<3){
   const k=sectorKey(p,key);let a=farCells.get(k);
   if(!a){a={n:0,lx:Infinity,ly:Infinity,lz:Infinity,hx:-Infinity,hy:-Infinity,hz:-Infinity,mr:0,mh:0};farCells.set(k,a)}
   a.n++;a.lx=Math.min(a.lx,p.x);a.hx=Math.max(a.hx,p.x);a.ly=Math.min(a.ly,p.y);a.hy=Math.max(a.hy,p.y);a.lz=Math.min(a.lz,p.z);a.hz=Math.max(a.hz,p.z);
   a.mr=Math.max(a.mr,Math.abs(p.r));a.mh=Math.max(a.mh,Math.abs(p.h));
  }
  const x=Math.floor(p.x/28),z=Math.floor(p.z/28),ck=x+','+z;if(!cells.has(ck))cells.set(ck,{x:x*28+14,z:z*28+14,tree:99,low:99,ts:[],us:[]});cells.get(ck)[p.kind<3?'ts':'us'].push(i)});
 let disposed=false;const geometries=[],M=new T.Matrix(),C=new T.Color();
 function nativeFormData(p,lod){
  const formKey='native:'+loc(p.kind,p.variant)+':'+lod;
  if(!forms.has(formKey))forms.set(formKey,form(p.kind,p.variant,lod,assets).map(f=>{
   const g=new T.Geometry();g.setAttribute('position',new T.Attr(f.p,3));g.setAttribute('uv',new T.Attr(f.uv,2));g.setAttribute('color',new T.Attr(f.c,3));g.setIndex(f.idx);if(f.n)g.setAttribute('normal',new T.Attr(f.n,3));else g.computeVertexNormals();g.computeBoundingSphere();geometries.push(g);
   // Bounds from the actual float vertex data (including roots below y=0).
   let radial=0,below=0,above=0;
   if(lod===2){const xyz=g.attributes.position.array;for(let j=0;j<xyz.length;j+=3){radial=Math.max(radial,Math.hypot(xyz[j],xyz[j+2]));below=Math.max(below,-xyz[j+1]);above=Math.max(above,xyz[j+1])}}
   return {g,mat:f.mat,radial,below,above}
  }));
  return forms.get(formKey);
 }
 function sourceFormData(p,lod){
  const formKey=loc(p.kind,p.variant)+':'+lod;
  if(forms.has(formKey))return forms.get(formKey);
  const donor=downloadedForest&&regionalDonor(p.kind,p.variant,lod);
  if(!donor){const raw=nativeFormData(p,lod);forms.set(formKey,raw);return raw}
  const nativeForms=form(p.kind,p.variant,lod,assets),target=sourceNativeEnvelope(nativeForms);
  if(!(Number.isFinite(target.r+target.lo+target.hi)&&target.r>0&&target.hi>target.lo))throw Error('Invalid original source geometry envelope '+formKey);
  const parts=downloadedForest.fitted(donor.name,donor.lod,target,'regional');
  const mapped=parts.map((part,i)=>{
   const g=part.g.clone();g.computeBoundingBox();g.computeBoundingSphere();geometries.push(g);
   const m=part.material.clone(),id='downloaded-source:'+formKey+':'+i;
   configureDownloadedFoliage(m);materials[id]=m;forestRegistry?.registerReceiver?.(m);
   const b=sourceGeometryEnvelope(g),radial=b.r,below=Math.max(0,-b.lo),above=Math.max(0,b.hi);
   if(b.r>target.r+4e-6||b.lo<target.lo-4e-6||b.hi>target.hi+4e-6||!Number.isFinite(g.boundingSphere.radius))throw Error('Source geometry exceeds original native bounds '+formKey);
   sourceStats.sourceNativeEnvelopeFits++;return {g,mat:id,radial,below,above};
  });
  sourceStats.sourceFormCount++;forms.set(formKey,mapped);return mapped;
 }

 function batch(p,lod){
  const model=loc(p.kind,p.variant),formKey=model+':'+lod,key=lod===2?sectorKey(p,model):formKey;
  if(batches.has(key))return batches.get(key);
  sourceFormData(p,lod);
  const a=lod===2?farCells.get(key):null;
  const meshes=forms.get(formKey).map(({g,mat,radial,below,above})=>{
   const mesh=new T.Instanced(g,materials[mat],a?a.n:localCap.get(model));mesh.name=SPECIES[p.kind]+' '+p.variant+' L'+lod+' '+mat;
   mesh.count=0;mesh.visible=false;mesh.frustumCulled=!!a;mesh.receiveShadow=true;mesh.castShadow=p.kind<3&&lod===0;
   // Native visual ecology forms have no vertex displacement. Do not tag a new species or later wind-deformed form without its proven bound.
   mesh.userData.harunaStaticViewCull=lod<2&&p.kind>=0&&p.kind<=4;
   if(a){
    // T's stock material has no wind displacement on L2. Horizontal radial
    // bound is invariant under every yaw. Static bounds cover EVERY member
    // ever assigned here, including one cycling back into this LOD later.
    const pad=a.mr*radial,lo=a.ly-a.mh*below,hi=a.hy+a.mh*above;
    const ball=g.boundingSphere.clone();ball.center.set((a.lx+a.hx)*.5,(lo+hi)*.5,(a.lz+a.hz)*.5);
    // Outward 1cm also covers position/matrix quantisation across this 4km map.
    ball.radius=Math.hypot(.5*(a.hx-a.lx)+pad,.5*(hi-lo),.5*(a.hz-a.lz)+pad)+.01;
    mesh.boundingSphere=ball;
    // Exact conservative world AABB for EVERY possible member. No cull
    // buffer mutation or camera callback; same geometry and LOD transitions
    // as the existing 384m batches. L2 has no vertex displacement.
    mesh.userData.harunaStaticCullBox=[a.lx-pad-.01,lo-.01,a.lz-pad-.01,a.hx+pad+.01,hi+.01,a.hz+pad+.01];
   }
   group.add(mesh);return mesh
  });
  const b={meshes,members:[]};batches.set(key,b);return b
 }
 // Native form prefetch: create one future compatible bank per pump in the
 // driving direction, never change current membership/LOD or duplicate a tree.
 let prefetchQueue=[],prefetchX=Infinity,prefetchZ=Infinity,prefetchH=0;
 function prefetch(x,z,h=0,v=0){if(disposed||!Number.isFinite(x+z+h+v))return [];if(Math.hypot(x-prefetchX,z-prefetchZ)>56||Math.abs(Math.atan2(Math.sin(h-prefetchH),Math.cos(h-prefetchH)))>.35){prefetchX=x;prefetchZ=z;prefetchH=h;const sign=Math.sign(v||1),lead=Math.min(220,Math.max(80,Math.abs(v)*5)),fx=x+Math.sin(h)*lead*sign,fz=z-Math.cos(h)*lead*sign,seen=new Map();const cx=Math.floor(fx/28),cz=Math.floor(fz/28),r=15;for(let i=cx-r;i<=cx+r;i++)for(let j=cz-r;j<=cz+r;j++){const cell=cells.get(i+','+j);if(!cell)continue;const d=Math.min(Math.hypot(cell.x-x,cell.z-z),Math.hypot(cell.x-fx,cell.z-fz));if(d>400)continue;for(const ri of cell.ts.concat(d<120?cell.us:[])){const p=renderLayout[ri];for(const lod of p.kind>=3?[0]:d<210?[0,1,2]:[2]){const model=loc(p.kind,p.variant),k=lod===2?sectorKey(p,model):model+':'+lod;if(!batches.has(k)&&(!seen.has(k)||seen.get(k).d>d))seen.set(k,{p,lod,k,d})}}}prefetchQueue=[...seen.values()].sort((a,b)=>a.d-b.d)}while(prefetchQueue.length){const t=prefetchQueue.shift();if(!batches.has(t.k))return batch(t.p,t.lod).meshes}return []}
 function move(i,lod){if(alternatePlan?.blocked.has(i))return;const prev=levels[i],p=renderLayout[i];if(prev===lod)return;
  if(prev===3){impostors.remove(i);stats.active[3]--;}else if(prev>=0){const b=batch(p,prev),last=b.members.length-1,k=offset[i],other=b.members[last];if(k!==last){b.members[k]=other;offset[other]=k}
   b.members.pop();for(const m of b.meshes){if(k!==last){m.instanceMatrix.array.copyWithin(16*k,16*last,16*last+16);if(m.instanceColor)m.instanceColor.array.copyWithin(3*k,3*last,3*last+3)}m.count=last;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.visible=last>0}stats.active[prev]--;
  }
  levels[i]=lod;if(lod<0){offset[i]=-1;return}if(lod===3){offset[i]=-1;impostors.add(i);stats.active[3]++;return}
  const b=batch(p,lod),k=b.members.length;b.members.push(i);offset[i]=k;
  const c=Math.cos(p.rot)*p.r,s=Math.sin(p.rot)*p.r;M.set(c,0,s,p.x,0,p.h,0,p.y,-s,0,c,p.z,0,0,0,1);
  C.setRGB(p.tone,p.tone*(p.kind===2?1.015:1),p.tone*(.97+.01*p.stage));
  for(const m of b.meshes){if(k>=m.instanceMatrix.count)throw Error("Native near ecology capacity overflow");m.setMatrixAt(k,M);m.setColorAt(k,C);m.count=k+1;m.visible=true;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}stats.active[lod]++;
 }
 const stream=makeFarImpostorWindow(canopyWindow,cells,move,stats,renderLayout,levels);
 function update(x,z,h,v){if(!disposed){stream(x,z,h,v);impostors.flush?.();stats.farImpostors=impostors.stats();if(typeof window!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1')window.qaImpostorStats={...stats.farImpostors,active:[...stats.active],rows:renderLayout.length}}}
  const start=args.initialPose??{x:net.origin[0],z:net.origin[2]};update(start.x,start.z,start.heading??0,start.v??0);
 const willow=assets.residentSpecial?installResidentWillowShrubs(T,{token:assets.residentSpecial,layout,models:assets.willowModels,data:assets.willowData,material:materials.willow,group}):assets.willowData?installWillowShrubs(T,{...args,ground:args.reanchorGround||args.ground,layout,models:assets.willowModels,data:assets.willowData,material:materials.willow,group}):null;if(willow)stats.willow=willow.stats;
 const rightWoodland=assets.residentSpecial?installResidentRightWoodland(T,{token:assets.residentSpecial,layout,models:assets.larchModels,data:assets.rightWoodlandData,group,sharedForms:(kind,variant,lod)=>nativeFormData({kind,variant},lod).map(f=>({geometry:f.g,material:materials[f.mat]})),larchNear:materials.larchNear,larchFar:materials.larchFar}):assets.rightWoodlandData&&args.reanchorRoots&&args.reanchorGround?installRightWoodland(T,{...args,ground:args.reanchorGround,layout,models:assets.larchModels,data:assets.rightWoodlandData,group,sharedForms:(kind,variant,lod)=>nativeFormData({kind,variant},lod).map(f=>({geometry:f.g,material:materials[f.mat]})),larchNear:materials.larchNear,larchFar:materials.larchFar}):null;if(rightWoodland)stats.rightWoodland=rightWoodland.stats;
 // The existing source layout, native precompute and habitat guard stay
 // exactly unchanged; only the authored daylight caster input adds rows.
 const shadowLayout=rightWoodland?sourceRenderLayout.concat(rightWoodland.proxy):sourceRenderLayout;
 const shadowActiveLayout=alternatePlan?renderLayout.filter((p,i)=>!alternatePlan.blocked.has(i)).concat(rightWoodland?.proxy??[]):null;if(alternatePlan)verifyAlternateForestActive(alternatePlan,shadowLayout,shadowActiveLayout);
 function dispose(){if(disposed)return;disposed=true;impostors.dispose();assets.impostorAtlas?.release();rightWoodland?.dispose();willow?.dispose();for(const b of batches.values())for(const m of b.meshes)m.dispose?.();for(const g of geometries)g.dispose();for(const m of Object.values(materials))m.dispose();for(const t of Object.values(pins))t?.dispose?.();assets.pineAtlas?.release();assets.pineDetailAtlas?.release();assets.standAtlas?.release();assets.acerAtlas?.release();assets.acerBark?.release();assets.acerNormal?.release();assets.acerRough?.release();assets.matureNeedleAtlas?.release();assets.matureBroadAtlas?.release();assets.willowAtlas?.release();assets.larchAtlas?.release();group.clear()}
 return {group,layout,shadowLayout,shadowActiveLayout,stats,rightWoodland,publicForestToken,lakeBatterToken,update,prefetch,dispose,shadowForms:(kind,variant,lod)=>rightWoodland?.shadowForms(kind,variant)||sourceFormData({kind,variant},lod).map(x=>({geometry:x.g,material:materials[x.mat]}))};
}
