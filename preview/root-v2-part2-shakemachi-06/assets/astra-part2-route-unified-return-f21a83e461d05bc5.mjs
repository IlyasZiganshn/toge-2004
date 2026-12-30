// A connected atlas of the existing authored Gunma control course.
// Geometry and bounds come from the actual fA/CC/l6 production functions;
// no coordinates are claimed to be a surveyed public road or a 2004 map.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const roadX=-1.9, bayX=-5.35, BAY_ENTRY=207, BAY_EXIT=241, BAY_PARK=224;
const length=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2]);
const placeRows=[
  ["entrance",0,["Начало участка","Course entrance","区間の起点"]],
  ["miyagawa",119,["Миягава · дорожная точка","Miyagawa · waypoint","宮川・通過点"]],
  ["park",BAY_PARK,["Левый остановочный карман","Left lay-by · parking","左側の退避帯"]],
  ["tunnel-in",448,["Вход в тоннель","Tunnel entrance","トンネル入口"]],
  ["tunnel-out",576,["Выход из тоннеля","Tunnel exit","トンネル出口"]],
  ["kuwadai",767,["Кувадаи · дорожная точка","Kuwadai · waypoint","桑台・通過点"]],
  ["hoshimi",1458,["Хосими · дорожная точка","Hoshimi · waypoint","星見・通過点"]],
  ["gallery",1728,["Начало крытой галереи","Gallery entrance","覆道入口"]],
  ["end",2048,["Конец контрольного участка","Control-course end","基準区間の終点"]]
];
export const destinations=Object.freeze(placeRows.map(([id,s,labels])=>
  Object.freeze({id,s,labels:Object.freeze(labels),parking:id==="park"})));
export function laybyOffset(s){
  return roadX+(bayX-roadX)*smooth((s-BAY_ENTRY)/13)*smooth((BAY_EXIT-s)/12);
}

export function createCourseGraph(point,rail,surface){
  if(typeof point!=="function"||typeof rail!=="function"||typeof surface!=="function")
    throw Error("Native route geometry is required");
  const graph={vertices:[],edges:[],adj:[],destinations:Object.create(null),main:[],branch:[],total:0,accessLength:0};
  const add=(s,x,kind)=>{
    const p=point(s,x), xyz=[p.x,p.y,p.z];
    if(!xyz.every(Number.isFinite))throw Error("Invalid native course coordinate");
    if(!(rail(s,Math.sign(x))-Math.abs(x)>=1.12))
      throw Error("Course point does not fit AE86 road envelope: "+s+"/"+x);
    if(!["asphalt","paint"].includes(surface(s,x)))throw Error("Course point is not paved: "+s+"/"+x);
    const id=graph.vertices.length;graph.vertices.push({id,s,x,kind,p:xyz});graph.adj.push([]);
    return id;
  };
  const link=(a,b,kind)=>{
    const m=length(graph.vertices[a],graph.vertices[b]);
    if(!Number.isFinite(m)||m<=0||m>4.75)throw Error("Invalid course edge: "+m);
    const e={a,b,length:m,kind};graph.edges.push(e);
    graph.adj[a].push({to:b,length:m,kind});graph.adj[b].push({to:a,length:m,kind});
    if(kind==="main")graph.total+=m;else graph.accessLength+=m;
  };
  const stations=new Set([BAY_ENTRY,BAY_EXIT,...destinations.filter(d=>!d.parking).map(d=>d.s)]);
  for(let s=0;s<=2048;s+=4)stations.add(s);
  const byStation=new Map();
  for(const s of Array.from(stations).sort((a,b)=>a-b)){
    const id=add(s,roadX,"main");byStation.set(s,id);
    if(graph.main.length)link(graph.main.at(-1),id,"main");
    graph.main.push(id);
  }
  graph.branch.push(byStation.get(BAY_ENTRY));
  for(let s=BAY_ENTRY+1;s<BAY_EXIT;s++){
    const id=add(s,laybyOffset(s),"layby");
    link(graph.branch.at(-1),id,"layby");graph.branch.push(id);
    if(s===BAY_PARK)graph.destinations.park=id;
  }
  graph.branch.push(byStation.get(BAY_EXIT));link(graph.branch.at(-2),graph.branch.at(-1),"layby");
  for(const d of destinations)if(!d.parking)graph.destinations[d.id]=byStation.get(d.s);
  return graph;
}

export function graphSummary(g){
  return {vertices:g.vertices.length,edges:g.edges.length,mainMetres:g.total,
    accessMetres:g.accessLength,junctions:g.branch.length?[g.vertices[g.branch[0]].s,g.vertices[g.branch.at(-1)].s]:[],
    destinations:destinations.map(d=>({...d,node:g.destinations[d.id]})),
    model:"authored 0–2048m course; native pre-existing lay-by, not a public-road survey"};
}

export function shortestPath(graph,from,to){
  const n=graph.vertices.length;
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=n||to>=n)return null;
  // The bounded course atlas is small enough for a deterministic O(V²)
  // Dijkstra. Edge weights are metres measured on the native point() output.
  const d=new Float64Array(n);d.fill(Infinity);d[from]=0;
  const done=new Uint8Array(n),prev=new Int32Array(n);prev.fill(-1);
  for(let step=0;step<n;step++){
    let v=-1,best=Infinity;
    for(let i=0;i<n;i++)if(!done[i]&&d[i]<best){best=d[i];v=i}
    if(v<0)break;
    if(v===to)break;
    done[v]=1;
    for(const e of graph.adj[v]){
      const m=d[v]+e.length;
      if(m<d[e.to]){d[e.to]=m;prev[e.to]=v}
    }
  }
  if(!Number.isFinite(d[to]))return null;
  const path=[];
  for(let p=to;p>=0;p=prev[p]){path.push(p);if(p===from)break}
  path.reverse();
  return {path,metres:d[to]};
}

export function planRoute(graph,car,dest){
  if(!graph||!car||![car.s,car.x].every(Number.isFinite)||car.s<0||car.s>2048||
     !Object.hasOwn(graph.destinations,dest))return null;
  let nearest=-1,best=Infinity;
  // Both coordinates are native metres. The graph has no teleport edges.
  for(const v of graph.vertices){
    const dist=Math.hypot(v.s-car.s,v.x-car.x);
    if(dist<best){nearest=v.id;best=dist}
  }
  const target=graph.vertices[graph.destinations[dest]],path=shortestPath(graph,nearest,target.id);
  if(!path)return null;
  const parking=dest==="park",speed=Math.hypot(car.v??0,car.lateral??0);
  const reached=Math.abs(car.s-target.s)<=(parking?2.4:3.5)&&Math.abs(car.x-target.x)<=(parking?.95:2.2);
  const arrived=reached&&(!parking||speed<=.3);
  const next=graph.vertices[path.path[Math.min(2,path.path.length-1)]];
  let instruction=next.s<car.s-.3?"behind":"ahead";
  if(parkedTransition(graph,car,path.path,parking))instruction="pull-left";
  else if(car.x<-3.5&&next.x>car.x+.2)instruction="merge-right";
  if(reached&&parking&&!arrived)instruction="stop";
  if(arrived)instruction="arrived";
  const distance=arrived?0:path.metres+best;
  return {from:nearest,to:target.id,ids:path.path,metres:distance,instruction,arrived,
    target:{s:target.s,x:target.x,kind:target.kind},position:{s:car.s,x:car.x,speed}};
}
function parkedTransition(graph,car,path,parking){
  if(!parking||car.s<BAY_ENTRY-4||car.s>BAY_EXIT+4)return false;
  const upcoming=path.slice(0,5).map(i=>graph.vertices[i]);
  return upcoming.some(p=>p.kind==="layby"&&p.x<car.x-.25);
}

const lines={
 ru:{atlas:"Карта участка",guide:"Выбрать путь",back:"Назад",clear:"Без маршрута",dest:"Цель поездки",title:"Контрольный участок · авторская дорога",subtitle:"Схема родной геометрии; не карта реальных дорог 2004 г.",credits:"Рельеф Haruna: Copernicus DSM 2011–18; ESA WorldCover 2021 — контекст. Новых геоданных нет.",ahead:"Продолжайте вперёд",behind:"Цель позади · возврат задним ходом", "pull-left":"Сверните в левый карман","merge-right":"Выйдите из кармана вправо",stop:"Остановитесь в кармане",arrived:"Цель достигнута",park:"Карман · схема въезда",no:"Выберите цель",m:"м"},
 en:{atlas:"Course map",guide:"Set route",back:"Back",clear:"Clear route",dest:"Destination",title:"Authored control course",subtitle:"Native game geometry, not a map of public roads in 2004.",credits:"Haruna terrain: Copernicus DSM 2011–18; ESA WorldCover 2021 context. No new geodata.",ahead:"Continue ahead",behind:"Destination behind · reverse to return","pull-left":"Enter left lay-by","merge-right":"Merge right from lay-by",stop:"Stop inside the lay-by",arrived:"Destination reached",park:"Lay-by access detail",no:"Select a destination",m:"m"},
 ja:{atlas:"区間地図",guide:"経路を設定",back:"戻る",clear:"経路を解除",dest:"目的地",title:"制作された基準区間",subtitle:"ゲーム内形状。2004年の実在道路地図ではありません。",credits:"榛名の地形：Copernicus DSM 2011–18、ESA WorldCover 2021。新規の地理資料なし。",ahead:"前進",behind:"目的地は後方・後退して戻る","pull-left":"左の退避帯へ","merge-right":"右に合流",stop:"退避帯で停車",arrived:"目的地に到着",park:"退避帯の進入路",no:"目的地を選択",m:"m"}
};
const SVG="http://www.w3.org/2000/svg";
function element(tag,parent,text,id){
  const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(id)e.id=id;if(parent)parent.append(e);return e;
}
function svg(tag,parent,attrs){
  const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,String(v));if(parent)parent.append(e);return e;
}
function projection(points,w,h,pad=12){
  const xx=points.map(p=>p[0]),yy=points.map(p=>p[1]),xmin=Math.min(...xx),xmax=Math.max(...xx),ymin=Math.min(...yy),ymax=Math.max(...yy),
    scale=Math.min((w-pad*2)/Math.max(1,xmax-xmin),(h-pad*2)/Math.max(1,ymax-ymin));
  return p=>[w/2+(p[0]-(xmin+xmax)/2)*scale,h/2+(p[1]-(ymin+ymax)/2)*scale];
}
function mapLine(parent,points,stroke,width){
  if(points.length<2)return;
  svg("polyline",parent,{points:points.map(p=>p.map(v=>v.toFixed(2)).join(",")).join(" "),fill:"none",stroke,"stroke-width":width,"stroke-linecap":"round","stroke-linejoin":"round"});
}
function drawMap(g,host,plan,car,inset){
  host.replaceChildren();if(!g)return;
  const vertices=g.vertices,project=inset?
    projection(g.branch.map(i=>[vertices[i].s,-vertices[i].x]),380,125,15):
    projection(vertices.map(v=>[v.p[0],v.p[2]]),380,250,14);
  const coords=id=>{const v=vertices[id];return project(inset?[v.s,-v.x]:[v.p[0],v.p[2]])};
  const branch=g.branch;
  if(inset){
    const s0=vertices[branch[0]].s,s1=vertices[branch.at(-1)].s;
    const main=g.main.filter(i=>vertices[i].s>=s0&&vertices[i].s<=s1);
    mapLine(host,main.map(coords),"#648087",3.5);
  }else mapLine(host,g.main.map(coords),"#648087",3.5);
  mapLine(host,branch.map(coords),"#d1a562",3.3);
  if(plan){
    const ids=inset?plan.ids.filter(i=>vertices[i].s>=BAY_ENTRY&&vertices[i].s<=BAY_EXIT):plan.ids;
    mapLine(host,ids.map(coords),"#9ce4cd",2.6);
  }
  for(const d of destinations){
    if(inset&&!d.parking)continue;
    const [x,y]=coords(g.destinations[d.id]);svg("circle",host,{cx:x,cy:y,r:d.parking?4.3:2.7,fill:d.parking?"#edbd78":"#dddacb"});
  }
  if(plan&&car){
    const [x,y]=coords(plan.from);
    if(!inset||car.s>=BAY_ENTRY-2&&car.s<=BAY_EXIT+2)
      svg("circle",host,{cx:x,cy:y,r:4.8,fill:"#fcf7e1",stroke:"#17262c","stroke-width":1});
  }
}
// Unified overview and south-ring guidance are a map of the existing native
// contact geometry only. User steers; no waypoint teleports or chosen drives.
import {MIKAGE_RETURN_MAP as returnMap} from './mikage-return-map-5b7aa336c7705184.mjs';
import {UNIFIED_ATLAS_DATA as worldMap} from './unified-atlas-data-13eb468c85aff0c8.mjs';
import {MIKAGE_SOUTH_FRAME,MIKAGE_CONNECTOR_PORT} from './mikage-south-connector.mjs';
const uniLabels={
 ru:{returnLoop:'Северный разворот Микагэ',slowReturn:'Снизьте скорость до 9–12 км/ч. По стрелкам объезжайте островок по часовой стрелке.',atlas:'Карта единого мира',title:'Микагэ — Харуна',subtitle:'Единая игровая дорога: Микагэ, соединительный участок 320 м, Харуна и кольцо озера.',end:'Выезд из Микагэ к Харуне',haruna:'Харуна · трасса 33',ring:'Схема въезда на Харуну',aheadHaruna:'Продолжайте по главной дороге к Харуне',connectorAhead:'Впереди продолжение дороги и съезд к Харуне',slowRing:'Снизьте скорость до 9–12 км/ч; въезжайте на кольцо левее',enterRing:'Въезжайте левее: объезжайте островок по часовой стрелке',circleRing:'Следуйте по кольцу; выезд на трассу 33 правее по схеме',exitRing:'По дуге к выезду на трассу 33; не срезайте внутренний край',onHaruna:'Вы на трассе 33. Дорога ведёт к озеру и развилкам',backMikage:'Цель в Микагэ: обратный путь через южное кольцо',mapSource:'Схема фактических игровых дорог. Северный разворот Микагэ — авторская модель; не навигатор реальных дорог.',mikage:'Микагэ',south:'Выезд к Харуне',junction:'Развилка R33 / R126',lake:'Озеро Харуна',shrine:'Святилище',north:'R28',connector:'Связка 320 м',approach:'Въезд',out:'К R33',m:'м'},
 en:{returnLoop:'Mikage northern turnaround',slowReturn:'Slow to 9–12 km/h. Follow the arrows clockwise around the island.',atlas:'Connected world map',title:'Mikage — Haruna',subtitle:'One game road: Mikage, the 320 m connection, Haruna and the lake circuit.',end:'Mikage exit toward Haruna',haruna:'Haruna · Route 33',ring:'Haruna entry diagram',aheadHaruna:'Continue along the main road toward Haruna',connectorAhead:'Road continues ahead toward Haruna',slowRing:'Slow to 9–12 km/h; enter the roundabout on the left',enterRing:'Enter left and circle the island clockwise',circleRing:'Follow the roundabout; the Route 33 exit is to the right on the diagram',exitRing:'Follow the curve to Route 33; do not cut the inner edge',onHaruna:'You are on Route 33 toward the lake and junctions',backMikage:'Mikage is back via the southern roundabout',mapSource:'Actual game roads; Mikage northern turnaround is fictional/authored, not real-road navigation.',mikage:'Mikage',south:'Haruna exit',junction:'R33 / R126 junction',lake:'Lake Haruna',shrine:'Shrine',north:'R28',connector:'320 m link',approach:'Entry',out:'To R33',m:'m'},
 ja:{returnLoop:'御影・北側転回路',slowReturn:'時速9〜12kmに減速し、矢印に沿って中央島を時計回りに進む。',atlas:'一体型ワールド地図',title:'御影 — 榛名',subtitle:'御影、320m連絡路、榛名、湖畔周回路がつながるゲーム内道路。',end:'御影から榛名への出口',haruna:'榛名・県道33号',ring:'榛名進入図',aheadHaruna:'本道を榛名方面へ進む',connectorAhead:'前方に榛名への連絡路',slowRing:'時速9〜12kmに減速し、環状路へ左側から進入',enterRing:'左側から入り、中央島を時計回りに進む',circleRing:'環状路を進み、図の右側にある県道33号出口へ',exitRing:'カーブに沿って県道33号へ。内側をショートカットしない',onHaruna:'県道33号に入りました。湖と分岐へ続きます',backMikage:'御影へは南側の環状交差点を経由して戻る',mapSource:'ゲーム内道路の図。御影北側の転回路は架空のモデルです。実際の道路案内ではありません。',mikage:'御影',south:'榛名出口',junction:'33号・126号分岐',lake:'榛名湖',shrine:'神社',north:'県道28号',connector:'連絡路320m',approach:'入口',out:'33号へ',m:'m'}
};
const frameXZ=p=>{const {translation:t,yaw:h}=MIKAGE_SOUTH_FRAME,c=Math.cos(h),s=Math.sin(h);return[t[0]+c*p[0]-s*p[2],t[2]+s*p[0]+c*p[2]]};
const ringLocal=p=>{const [x,z]=MIKAGE_CONNECTOR_PORT.regionalCenter,h=MIKAGE_CONNECTOR_PORT.regionalInHeading,dx=p[0]-x,dz=p[1]-z;return [dx*Math.cos(h)+dz*Math.sin(h),-(dx*Math.sin(h)-dz*Math.cos(h))]};
export function unifiedGuideState({car,source,pose,arm,target='haruna'}){
 if(source==='mikage-return')return {instruction:'slowReturn',metres:null,arrived:false};
 if(target!=='haruna'&&target!=='end')return source&&source!=='mikage'?{instruction:'backMikage',metres:null,arrived:false}:null;
 const s=car?.s??0;
 if(!source||source==='mikage')return {instruction:s>=1900?'connectorAhead':'aheadHaruna',metres:Math.max(0,2048-s)+320,arrived:false};
 if(!pose)return null;const [l,negA]=ringLocal([pose.x,pose.z]),a=-negA;
 if(source==='connector')return {instruction:a>=-52?'slowRing':'aheadHaruna',metres:Math.max(0,-11.7-a),arrived:false};
 if(arm==='south-turn')return {instruction:a<-3||a<0&&l<0?'enterRing':a<11?'circleRing':'exitRing',metres:null,arrived:false};
 return {instruction:'onHaruna',metres:null,arrived:true};
}
function labelAt(host,project,p,text,dx=3,dy=-4){const q=project(p),e=svg('text',host,{x:q[0]+dx,y:q[1]+dy,fill:'#e4e9d8','font-size':9,'paint-order':'stroke','stroke':'#102124','stroke-width':2,'stroke-linejoin':'round','text-anchor':dx<0?'end':'start'});e.textContent=text}
function markerAt(host,project,p){const q=project(p);svg('circle',host,{cx:q[0],cy:q[1],r:3.7,fill:'#fcf7e1',stroke:'#12252b','stroke-width':1.3})}
function drawUnifiedWorld(g,host,car,pose,target,w){host.replaceChildren();if(!g)return;const legacy=g.main.map(i=>frameXZ(g.vertices[i].p)),branch=g.branch.map(i=>frameXZ(g.vertices[i].p)),paths={...worldMap.paths,...returnMap.paths},all=Object.values(paths).flat(2),project=projection([...legacy,...branch,...all],380,250,16);mapLine(host,legacy.map(project),'#83a2a9',2.5);mapLine(host,branch.map(project),'#ad9160',1.6);
 const guide=target==='haruna'||target==='end';
 for(const [id,ps] of Object.entries(paths))for(const line of ps)mapLine(host,line.map(project),guide&&['mikage-south-connector','south-turn','inbound'].includes(id)?'#a2dfc9':id==='shore-circuit'?'#c2a376':'#688891',id==='mikage-south-connector'?2.4:1.2);
 labelAt(host,project,legacy[0],w.mikage,3,-4);labelAt(host,project,returnMap.centre,w.returnLoop,-3,10);labelAt(host,project,MIKAGE_CONNECTOR_PORT.regionalCenter,w.south,5,9);const mid=MIKAGE_CONNECTOR_PORT.legacyAnchor.map((v,i)=>(v+MIKAGE_CONNECTOR_PORT.regionalPort[i])/2);labelAt(host,project,[mid[0],mid[2]],w.connector,-5,-4);labelAt(host,project,worldMap.centres.junction,w.junction,5,-3);labelAt(host,project,worldMap.centres['shore-west'],w.lake,4,-8);labelAt(host,project,worldMap.centres.junction28,w.north,5,5);
 const shrine=paths.shrine?.flat(1);if(shrine?.length){const p=shrine.reduce((best,q)=>Math.hypot(...q)>Math.hypot(...best)?q:best,shrine[0]);labelAt(host,project,p,w.shrine,5,-3)}
 const at=pose?[pose.x,pose.z]:frameXZ(g.vertices[g.main.reduce((best,i)=>Math.abs(g.vertices[i].s-(car?.s??0))<Math.abs(g.vertices[best].s-(car?.s??0))?i:best,g.main[0])].p);markerAt(host,project,at);
}
function ringClip(a,b){const dx=b[0]-a[0],dy=b[1]-a[1];let lo=0,hi=1;for(const [p,q]of [[-dx,a[0]+19],[dx,19-a[0]],[-dy,a[1]+38],[dy,26-a[1]]]){if(!p){if(q<0)return null;continue}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null}return [[a[0]+dx*lo,a[1]+dy*lo],[a[0]+dx*hi,a[1]+dy*hi]];}
function drawUnifiedRing(host,pose,w){host.replaceChildren();host.setAttribute('viewBox','0 0 380 190');host.style.maxHeight='25vh';const boundary=[];for(const id of ['mikage-south-connector','south-turn','inbound'])for(const line of worldMap.paths[id]??[]){for(let i=1;i<line.length;i++){const clipped=ringClip(ringLocal(line[i-1]),ringLocal(line[i]));if(clipped)boundary.push(clipped)}}
 const path=worldMap.ring.map(([l,a])=>[l,-a]),project=projection([...path,...boundary.flat(1)],380,190,12);
 for(const p of boundary)mapLine(host,p.map(project),'#71888a',1.55);
 mapLine(host,path.map(project),'#9ce4cd',2.6);
 for(const idx of [15,38,65,88])if(idx+1<path.length){const a=project(path[idx]),b=project(path[idx+1]),ang=Math.atan2(b[1]-a[1],b[0]-a[0]),r=4;svg('path',host,{d:'M'+a[0]+','+a[1]+' L'+(a[0]-r*Math.cos(ang-.55))+','+(a[1]-r*Math.sin(ang-.55))+' L'+(a[0]-r*Math.cos(ang+.55))+','+(a[1]-r*Math.sin(ang+.55))+' Z',fill:'#d7ffef'})}
 labelAt(host,project,[-2,23],w.approach,5,2);labelAt(host,project,[-1.8,-34],w.out,5,3);
 if(pose){const q=ringLocal([pose.x,pose.z]);if(q[0]>-19&&q[0]<19&&q[1]>-38&&q[1]<26)markerAt(host,project,q);}
}

function drawMikageReturn(host,pose,w){host.replaceChildren();host.setAttribute('viewBox','0 0 380 190');host.style.maxHeight='25vh';const project=projection([...returnMap.guide,...returnMap.localLines.flat(1)],380,190,12);for(const p of returnMap.localLines)mapLine(host,p.map(project),'#71888a',1.55);mapLine(host,returnMap.guide.map(project),'#9ce4cd',2.6);for(const f of [.15,.4,.65,.85]){const i=Math.floor(f*(returnMap.guide.length-2)),a=project(returnMap.guide[i]),b=project(returnMap.guide[i+1]),ang=Math.atan2(b[1]-a[1],b[0]-a[0]),r=5;svg('path',host,{d:'M'+a[0]+','+a[1]+' L'+(a[0]-r*Math.cos(ang-.55))+','+(a[1]-r*Math.sin(ang-.55))+' L'+(a[0]-r*Math.cos(ang+.55))+','+(a[1]-r*Math.sin(ang+.55))+' Z',fill:'#d7ffef'})}if(pose&&Math.hypot(pose.x-returnMap.centre[0],pose.z-returnMap.centre[1])<45)markerAt(host,project,[pose.x,pose.z])}

export function createCourseAtlas({menu,language,getCar,available,paused,hudVisible,point,rail,surface,store=localStorage,unified=null}){
  const button=element("button",menu,"","astraCourseOpen");button.type="button";
  const panel=element("nav",menu.parentElement,undefined,"astraCourseAtlas");panel.hidden=true;
  panel.style.cssText="box-sizing:border-box;max-height:70vh;overflow:auto;gap:7px";
  const title=element("strong",panel),subtitle=element("small",panel),overview=svg("svg",panel,{viewBox:"0 0 380 250",role:"img","aria-label":"Authored course line"});
  overview.style.cssText="width:100%;max-height:30vh;background:#102124;border-radius:5px";
  const detailTitle=element("small",panel),detail=svg("svg",panel,{viewBox:"0 0 380 125",role:"img","aria-label":"Lay-by access connector"});
  detail.style.cssText="width:100%;max-height:15vh;background:#102124;border-radius:5px";
  const label=element("label",panel);const text=element("span",label),select=element("select",label,undefined,"astraCourseTarget");select.style.cssText="width:100%;margin-top:.2rem";
  const route=element("button",panel,"","astraCourseGuide");route.type="button";
  const clear=element("button",panel,"","astraCourseClear");clear.type="button";
  const hint=element("small",panel);hint.setAttribute("role","status");
  const credits=element("small",panel);credits.style.cssText="opacity:.76;font-size:.72rem;line-height:1.35";
  const back=element("button",panel,"","astraCourseBack");back.type="button";
  const status=element("div",document.body,"","astraCourseHud");status.hidden=true;
  status.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:11vh;max-width:min(88vw,360px);padding:.55em .8em;border:1px solid #71928e;border-radius:4px;background:#102124e8;color:#eef2df;font:13px system-ui,sans-serif;line-height:1.5;pointer-events:none;z-index:6;text-align:center";
  const hideStyle=element("style",document.head,"#astraCourseAtlas[hidden],#astraCourseHud[hidden],#astraCourseOpen[hidden]{display:none!important}");
  let graph=null,error="",target=null,plan=null,lastTick=-Infinity;
  const supported=()=>available()===true;const unifiedOn=unified?.enabled===true;const choices=unifiedOn?[...destinations,{id:"haruna",labels:[uniLabels.ru.haruna,uniLabels.en.haruna,uniLabels.ja.haruna]}]:destinations;const worldState=()=>unifiedOn?{pose:unified.getPose?.()??null,source:unified.getSource?.()??null,arm:unified.getArm?.()??null}:{};
  const locale=()=>["ru","en","ja"].includes(language.value)?language.value:"ru";
  const words=()=>unifiedOn?{...lines[locale()],...uniLabels[locale()]}:lines[locale()];
  const titleFor=id=>unifiedOn&&id==="end"?words().end:choices.find(d=>d.id===id)?.labels[["ru","en","ja"].indexOf(locale())]??"";
  try{const saved=store.getItem("toge.course.target.2004");if(choices.some(d=>d.id===saved))target=saved}catch{}
  const persist=()=>{try{target?store.setItem("toge.course.target.2004",target):store.removeItem("toge.course.target.2004")}catch{}};
  const make=()=>{
    if(graph||error)return graph;
    try{graph=createCourseGraph(point,rail,surface)}catch(e){error=String(e)}
    return graph;
  };
  const layout=()=>{
    const w=words(),prior=select.value;
    button.textContent=w.atlas;title.textContent=w.title;subtitle.textContent=w.subtitle;detailTitle.textContent=unifiedOn?w.ring:w.park;text.textContent=w.dest;
    route.textContent=w.guide;clear.textContent=w.clear;back.textContent=w.back;credits.textContent=unifiedOn?w.mapSource:w.credits;
    select.replaceChildren(...choices.map(d=>{let o=document.createElement("option");o.value=d.id;o.textContent=titleFor(d.id);return o}));
    select.value=target||prior||(unifiedOn?"haruna":"park");
  };
  function refresh(force=false){
    const allowed=supported();
    button.hidden=!allowed;
    if(!allowed){status.hidden=true;panel.hidden=true;plan=null;return}
    const car=getCar(),ws=worldState(),nearReturn=unifiedOn&&(ws.source==='mikage-return'||(!ws.source||ws.source==='mikage')&&(car?.s??0)<-160),near=unifiedOn&&(nearReturn||ws.source==="connector"||ws.arm==="south-turn"||(!ws.source||ws.source==="mikage")&&(car?.s??0)>=1900),guideTarget=target??(near?"haruna":null);
    if((!panel.hidden||guideTarget)&&make()){
      const special=nearReturn?{instruction:'slowReturn',metres:null,arrived:false}:unifiedOn&&guideTarget?unifiedGuideState({car,...ws,target:guideTarget}):null;
      plan=special??(guideTarget?planRoute(graph,car,guideTarget):null);
      const w=words(),distance=plan&&Number.isFinite(plan.metres)?" · "+Math.round(plan.metres)+" "+w.m:"";
      hint.textContent=plan?titleFor(guideTarget)+" · "+w[plan.instruction]+distance:w.no;
      if(!panel.hidden&&(force||paused())){
       if(unifiedOn){drawUnifiedWorld(graph,overview,car,ws.pose,guideTarget,w);if(nearReturn){detailTitle.textContent=w.returnLoop;drawMikageReturn(detail,ws.pose,w)}else if(guideTarget==="haruna"||guideTarget==="end"||ws.source&&ws.source!=="mikage"||!guideTarget){detailTitle.textContent=w.ring;drawUnifiedRing(detail,ws.pose,w)}else{detailTitle.textContent=w.park;detail.setAttribute("viewBox","0 0 380 125");detail.style.maxHeight="15vh";drawMap(graph,detail,plan,car,true)}}
       else{drawMap(graph,overview,plan,car,false);drawMap(graph,detail,plan,car,true)}
      }
    }else if(error&&!panel.hidden)hint.textContent=error;
    else plan=null;
    status.hidden=!plan||paused()||!hudVisible();
    if(plan&&!status.hidden)status.textContent=titleFor(guideTarget)+(Number.isFinite(plan.metres)?" · "+Math.round(plan.metres)+" "+words().m:"")+" · "+words()[plan.instruction];
  }
  const close=(showMenu=false)=>{panel.hidden=true;if(showMenu){menu.hidden=false;button.focus()}};
  button.onclick=()=>{if(!supported())return;menu.hidden=true;panel.hidden=false;layout();refresh(true);select.focus()};
  route.onclick=()=>{if(!make()||!(unifiedOn&&select.value==="haruna")&&!Object.hasOwn(graph.destinations,select.value))return;target=select.value;persist();refresh(true)};
  clear.onclick=()=>{target=null;plan=null;persist();refresh(true)};
  back.onclick=()=>close(true);
  language.addEventListener("change",()=>{layout();refresh(true)});
  layout();
  return {refresh,close,tick(time){if(time-lastTick<250)return;lastTick=time;if(!panel.hidden)return;refresh()},
    get snapshot(){return {available:supported(),panelOpen:!panel.hidden,selected:target,summary:graph?graphSummary(graph):null,plan,error}}};
}
