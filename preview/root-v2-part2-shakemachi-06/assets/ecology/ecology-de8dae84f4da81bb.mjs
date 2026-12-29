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
export function growBanks(args,layout,stats,mask=makeMask(args.net,args.grid,args.house,args.exclude)){
 const bank=lakeBanks(args,layout,mask,rng(20040829));
 stats.bankCount=bank.length;
 return layout.concat(bank);
}

export function canopyWindow(cells,move,stats){
  // Initialize every distant tree once. Keep distant crowns visible.
  const nearby=[],side=28;
  let ix=Infinity,iz=Infinity;
  let initial=true;
  const order=new Map();
  for(const c of cells.values())order.set(c,order.size);
  const sequence={cells:cells.size,visited:0,rebuilds:0,lead:0};
  stats.streaming=sequence;
  function classify(c,x,z){
    const dx=Math.max(0,Math.abs(x-c.x)-14),dz=Math.max(0,Math.abs(z-c.z)-14);
    const d=dx*dx+dz*dz;
    const near=c.tree===0?70:61,mid=c.tree===1?196:178,under=c.low===0?52:44;
    const tree=d<near*near?0:d<mid*mid?1:2,low=d<under*under?0:-1;
    if(c.tree!==tree){c.tree=tree;for(const i of c.ts)move(i,tree)}
    if(c.low!==low){c.low=low;for(const i of c.us)move(i,low)}
  }
  return function stream(x,z,heading=0,v=0){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    const lead=Number.isFinite(v)&&Number.isFinite(heading)?Math.max(-18,Math.min(18,v*.65)):0;
    const fx=lead?x+Math.sin(heading)*lead:x,fz=lead?z-Math.cos(heading)*lead:z;
    const a=Math.floor(fx/side),b=Math.floor(fz/side);
    // A cell nine indices away starts at least 224 m away, beyond 196+18.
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
export async function loadEcologyAssets(read=async href=>{const r=await fetch(href);if(!r.ok)throw Error(href+' HTTP '+r.status);return r.arrayBuffer()},approach=typeof location==='undefined'||new URLSearchParams(location.search).get('sugi')!=='0',acer=typeof location==='undefined'||new URLSearchParams(location.search).get('acer')!=='0',mature=approach&&acer&&(typeof location==='undefined'||new URLSearchParams(location.search).get('groves')!=='0')){
 const willows=mature&&(typeof location==='undefined'||new URLSearchParams(location.search).get('willow')!=='0');
 const rightWoodland=mature&&(typeof location==='undefined'||new URLSearchParams(location.search).get('rightwood')!=='0');
 const [cedar,fern,pine,pineAtlas,pineDetailAtlas,standModels,standAtlas,standData,acerModels,acerAtlas,acerBark,acerNormal,acerRough,acerData,matureConifer,matureBroad,matureNeedleAtlas,matureBroadAtlas,matureData,willowModels,willowAtlas,willowData,larchModels,larchAtlas,rightWoodlandData]=await Promise.all([...['SugiGrove.glb','FernBank.glb','PinusGrove.glb'].map(async n=>decodeGlb(await read(file(n)))),loadPinusAtlas(read,'pinus-branchlets.webp'),loadPinusAtlas(read,'pinus-terminal.webp'),...(approach?[read(file('SugiApproach.glb')).then(decodeGlb),loadPinusAtlas(read,'sugi-stand.webp'),read(file('haruna-approach-stand.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null]),...(acer?[read(file('AcerApproach.glb')).then(decodeGlb),loadPinusAtlas(read,'acer-branchlets.webp'),...['acer-bark.webp','acer-bark-normal.webp','acer-bark-rough.webp'].map(n=>loadPinusAtlas(read,n,512,256)),read(file('haruna-acer-models.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null,null,null,null]),...(mature?[read(file('MatureConifer.glb')).then(decodeGlb),read(file('MatureBroad.glb')).then(decodeGlb),loadPinusAtlas(read,'mature-needle-clusters.webp'),loadPinusAtlas(read,'mature-broadleaf.webp'),read(file('haruna-mature-groves.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null,null,null]),...(willows?[read(file('WillowShrubBank.glb')).then(decodeGlb),loadPinusAtlas(read,'willow-branchlets.webp'),read(file('haruna-willow-shrubland.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null]),...(rightWoodland?[read(file('JapaneseLarchBank.glb')).then(decodeGlb),loadPinusAtlas(read,'larch-spur-shoots.webp'),read(file('haruna-right-woodland.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null])]);return {cedar,fern,pine,pineAtlas,pineDetailAtlas,standModels,standAtlas,standData,acerModels,acerAtlas,acerBark,acerNormal,acerRough,acerData,matureConifer,matureBroad,matureNeedleAtlas,matureBroadAtlas,matureData,willowModels,willowAtlas,willowData,larchModels,larchAtlas,rightWoodlandData};
}
function metrics(layout){
 const counts=Object.fromEntries(SPECIES.map(k=>[k,0])),stages=[0,0,0];for(const p of layout){counts[SPECIES[p.kind]]++;if(p.kind<3)stages[p.stage]++}
 return {total:layout.length,trees:counts.sugi+counts.pine+counts.maple,understory:counts.fern+counts.sedge,species:counts,canopyStages:stages,placement:'designed / native road-adjusted terrain',active:[0,0,0]};
}
export function buildEcology(T,args){
 const {assets,net}=args;if(!(assets?.cedar?.Trunk0&&assets?.fern?.FernA&&assets?.pine?.PineNeedles0L0))throw Error('Ecology GLBs not ready');
 if(!T.Instanced||!T.Matrix||!T.ecologyTexture)throw Error('Incomplete native ecology adapter');
 const layout=applyMatureGroves(applyApproachAcer(applyApproachStand(planEcology(args),args,assets.standData),assets.acerData),args,assets.matureData);const rooted=args.reanchorRoots?.(layout),stats=metrics(layout),group=new T.Group();if(rooted)stats.terrainReanchor=rooted;group.name='Shakemachi / summer forest and graded verge';
 const pins={sugi:T.ecologyTexture(file('sugi-droop.webp')),fern:T.ecologyTexture(file('fern-scan.webp'))};
 function readyPin(atlas,name,linear=false){
  if(!atlas)return T.ecologyTexture(file(name)); // no DOM in numerical fixture
  const source=pins.sugi;if(!source?.isTexture)throw Error('Missing native Three texture sampler');
  const pin=new source.constructor(atlas.image);for(const k of ['colorSpace','wrapS','wrapT','anisotropy','minFilter','magFilter','flipY','generateMipmaps'])pin[k]=source[k];pin.repeat.copy(source.repeat);if(linear)pin.colorSpace='';pin.needsUpdate=true;return pin
 }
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
 const bankMask=makeMask(args.net,args.grid,args.house,args.exclude);
 const renderLayout=growBanks(args,layout,stats,bankMask);
 // Fit Y only after ALL deterministic native ecological selections and before
 // creating LOD bounds, visual instance matrices and sunlight caster records.
 if(args.fitLakeBendRoots)stats.lakeBendRoots=args.fitLakeBendRoots(renderLayout);
 stats.lakeBankForms=assignLakeBankForms(renderLayout,layout.length,assets);
 stats.lakeWoodland=installLakeWoodland(renderLayout,args,bankMask);
 const SECTOR=320,farCells=new Map(),forms=new Map(),count=new Map(),cells=new Map(),batches=new Map(),levels=new Int8Array(renderLayout.length).fill(-1),offset=new Int32Array(renderLayout.length).fill(-1);
 const loc=(kind,variant)=>kind+':'+variant;
 const sectorKey=(p,model)=>model+'@'+Math.floor(p.x/SECTOR)+','+Math.floor(p.z/SECTOR);
 renderLayout.forEach((p,i)=>{const key=loc(p.kind,p.variant);count.set(key,(count.get(key)||0)+1);
  if(p.kind<3){
   const k=sectorKey(p,key);let a=farCells.get(k);
   if(!a){a={n:0,lx:Infinity,ly:Infinity,lz:Infinity,hx:-Infinity,hy:-Infinity,hz:-Infinity,mr:0,mh:0};farCells.set(k,a)}
   a.n++;a.lx=Math.min(a.lx,p.x);a.hx=Math.max(a.hx,p.x);a.ly=Math.min(a.ly,p.y);a.hy=Math.max(a.hy,p.y);a.lz=Math.min(a.lz,p.z);a.hz=Math.max(a.hz,p.z);
   a.mr=Math.max(a.mr,Math.abs(p.r));a.mh=Math.max(a.mh,Math.abs(p.h));
  }
  const x=Math.floor(p.x/28),z=Math.floor(p.z/28),ck=x+','+z;if(!cells.has(ck))cells.set(ck,{x:x*28+14,z:z*28+14,tree:99,low:99,ts:[],us:[]});cells.get(ck)[p.kind<3?'ts':'us'].push(i)});
 let disposed=false;const geometries=[],M=new T.Matrix(),C=new T.Color();
 function sourceFormData(p,lod){
  const formKey=loc(p.kind,p.variant)+':'+lod;
  if(!forms.has(formKey))forms.set(formKey,form(p.kind,p.variant,lod,assets).map(f=>{
   const g=new T.Geometry();g.setAttribute('position',new T.Attr(f.p,3));g.setAttribute('uv',new T.Attr(f.uv,2));g.setAttribute('color',new T.Attr(f.c,3));g.setIndex(f.idx);if(f.n)g.setAttribute('normal',new T.Attr(f.n,3));else g.computeVertexNormals();g.computeBoundingSphere();geometries.push(g);
   // Bounds from the actual float vertex data (including roots below y=0).
   let radial=0,below=0,above=0;
   if(lod===2){const xyz=g.attributes.position.array;for(let j=0;j<xyz.length;j+=3){radial=Math.max(radial,Math.hypot(xyz[j],xyz[j+2]));below=Math.max(below,-xyz[j+1]);above=Math.max(above,xyz[j+1])}}
   return {g,mat:f.mat,radial,below,above}
  }));
  return forms.get(formKey);
 }
 function batch(p,lod){
  const model=loc(p.kind,p.variant),formKey=model+':'+lod,key=lod===2?sectorKey(p,model):formKey;
  if(batches.has(key))return batches.get(key);
  sourceFormData(p,lod);
  const a=lod===2?farCells.get(key):null;
  const meshes=forms.get(formKey).map(({g,mat,radial,below,above})=>{
   const mesh=new T.Instanced(g,materials[mat],a?a.n:count.get(model));mesh.name=SPECIES[p.kind]+' '+p.variant+' L'+lod+' '+mat;
   mesh.count=0;mesh.frustumCulled=!!a;mesh.receiveShadow=true;mesh.castShadow=p.kind<3&&lod===0;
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
 function move(i,lod){const prev=levels[i],p=renderLayout[i];if(prev===lod)return;
  if(prev>=0){const b=batch(p,prev),last=b.members.length-1,k=offset[i],other=b.members[last];if(k!==last){b.members[k]=other;offset[other]=k}
   b.members.pop();for(const m of b.meshes){if(k!==last){m.instanceMatrix.array.copyWithin(16*k,16*last,16*last+16);if(m.instanceColor)m.instanceColor.array.copyWithin(3*k,3*last,3*last+3)}m.count=last;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.visible=last>0}stats.active[prev]--;
  }
  levels[i]=lod;if(lod<0){offset[i]=-1;return}
  const b=batch(p,lod),k=b.members.length;b.members.push(i);offset[i]=k;
  const c=Math.cos(p.rot)*p.r,s=Math.sin(p.rot)*p.r;M.set(c,0,s,p.x,0,p.h,0,p.y,-s,0,c,p.z,0,0,0,1);
  C.setRGB(p.tone,p.tone*(p.kind===2?1.015:1),p.tone*(.97+.01*p.stage));
  for(const m of b.meshes){m.setMatrixAt(k,M);m.setColorAt(k,C);m.count=k+1;m.visible=true;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}stats.active[lod]++;
 }
 const stream=canopyWindow(cells,move,stats);
 function update(x,z,h,v){if(!disposed)stream(x,z,h,v)}
  update(net.origin[0],net.origin[2]);
 const willow=assets.willowData?installWillowShrubs(T,{...args,ground:args.reanchorGround||args.ground,layout,models:assets.willowModels,data:assets.willowData,material:materials.willow,group}):null;if(willow)stats.willow=willow.stats;
 const rightWoodland=assets.rightWoodlandData&&args.reanchorRoots&&args.reanchorGround?installRightWoodland(T,{...args,ground:args.reanchorGround,layout,models:assets.larchModels,data:assets.rightWoodlandData,group,sharedForms:(kind,variant,lod)=>sourceFormData({kind,variant},lod).map(f=>({geometry:f.g,material:materials[f.mat]})),larchNear:materials.larchNear,larchFar:materials.larchFar}):null;if(rightWoodland)stats.rightWoodland=rightWoodland.stats;
 // The existing source layout, native precompute and habitat guard stay
 // exactly unchanged; only the authored daylight caster input adds rows.
 const shadowLayout=rightWoodland?renderLayout.concat(rightWoodland.proxy):renderLayout;
 function dispose(){if(disposed)return;disposed=true;rightWoodland?.dispose();willow?.dispose();for(const b of batches.values())for(const m of b.meshes)m.dispose?.();for(const g of geometries)g.dispose();for(const m of Object.values(materials))m.dispose();for(const t of Object.values(pins))t?.dispose?.();assets.pineAtlas?.release();assets.pineDetailAtlas?.release();assets.standAtlas?.release();assets.acerAtlas?.release();assets.acerBark?.release();assets.acerNormal?.release();assets.acerRough?.release();assets.matureNeedleAtlas?.release();assets.matureBroadAtlas?.release();assets.willowAtlas?.release();assets.larchAtlas?.release();group.clear()}
 return {group,layout,shadowLayout,stats,rightWoodland,update,dispose,shadowForms:(kind,variant,lod)=>rightWoodland?.shadowForms(kind,variant)||sourceFormData({kind,variant},lod).map(x=>({geometry:x.g,material:materials[x.mat]}))};
}
