"""Derive the World 04 runtime from the *shipped* World 03 modules.
Source transformations are fail-closed. No mutation of inputs or of old saves.
"""
import hashlib
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _check(source, blob_id):
    raw = source.encode()
    got = hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest()
    if got != blob_id:
        raise ValueError(f'Wrong World 03 input {got}, expected {blob_id}')


def _one(source, original, replacement):
    if source.count(original) != 1:
        raise ValueError(f'World 03 boundary not unique: {original[:70]}')
    return source.replace(original, replacement, 1)


def patch_network(source):
    _check(source, 'ef7e2ad910d0fc3dc75ccf805fa02ba5086c1ab8')
    # For s <= seam, the capped +8m tangent is calculated EXACTLY as on the
    # old truncated arm. Across the new side of the seam, grow the forward
    # tangent window continuously to avoid an abrupt cross-section twist.
    source = _one(source, 'const frame=s=>{const o=pt(s),a=pt(s-8),b=pt(s+8),m=H(a,b);',
        """const seamIndex=e.id==='lake'?p.findIndex(v=>v[0]===-29.422&&v[1]===67.725&&v[2]===-530.935):-1;
 if(e.id==='lake'&&(seamIndex!==134||p.length<=seamIndex+1))throw Error('Missing immutable World 03 endpoint / continuation');
 const seam=seamIndex>=0?d[seamIndex]:null;
 const frame=s=>{let ahead=s+8;
 if(seam!==null){if(s<=seam)ahead=Math.min(ahead,seam);else if(s<seam+8){const u=(s-seam)/8;ahead=s+8*u*u*(3-2*u)}}
 const o=pt(s),a=pt(s-8),b=pt(ahead),m=H(a,b);""")
    source = _one(source, 'length,d,p,pt,frame};', 'length,d,p,pt,frame,seam};')
    # Share all five cap indices; the former cap is NOT an end wall. New
    # stations are spaced relative to the seam, not rounded onto an old row.
    source = _one(source, 'let ds=[cut];for(let s=cut+2;s<a.length-.02;s+=2)ds.push(s);ds.push(a.length);',
        """let ds=[cut];const end=a.seam===null?a.length:a.seam;
 for(let s=cut+2;s<end-.02;s+=2)ds.push(s);ds.push(end);
 if(a.seam!==null)for(const finish of a.d){const start=ds.at(-1);if(finish<=start)continue;
 // A 2m mesh can diagonally clip a mapped corner, shedding up to 0.4m
 // of gravel. Retain each surveyed XY knot in the new side of the weld.
 const steps=Math.ceil((finish-start)/1.5);for(let k=1;k<steps;k++)ds.push(start+(finish-start)*k/steps);ds.push(finish)}""")
    # Keep historical paint even at the cap. Fill the previously unpainted
    # final metre and continue phase; do not overlap endpoints' paint.
    source = _one(source, 'for(let s=cut+1;s<a.length-1;s+=2){const t=Math.min(a.length-1,s+2);',
        """const paint=(lo,hi)=>{for(let s=lo;s<hi;s+=2){const t=Math.min(hi,s+2);""")
    source = _one(source, "addMark(s,t,0,.055,[.78,.60,.23])}", """addMark(s,t,0,.055,[.78,.60,.23])}};
 if(a.seam===null)paint(cut+1,a.length-1);else{paint(cut+1,a.seam-1);paint(a.seam-1,a.length-1)}""")
    return source


def patch_runtime(source):
    _check(source, 'bb2f071feea8aa6acf6907bf5c87ab5151e38b81')
    source = _one(source, 'const clip=(v,a,b)', """import {buildExtensionGround} from './world04-ground.mjs';
const clip=(v,a,b)""")
    source = _one(source, 'const h=terrainSample(grid,x,z);',
                  'const h=grid.sourceAt?grid.sourceAt(x,z):terrainSample(grid,x,z);')
    source = _one(source, "const ground=bridge.reshapeGround(buildGround(net,grid),grid);mesh(triGeo(T,ground.pos,ground.idx,ground.uv,ground.col),earth,'Shakemachi survey DSM / road-adjusted cut and fill');",
        """const ground=buildExtensionGround(net,grid,bridge,buildGround,terrainSample);
 for(const tile of ground.tiles){const g=tile.ground;mesh(triGeo(T,g.pos,g.idx,g.uv,g.col),earth,'Shakemachi survey DSM / road-adjusted cut and fill'+(tile.id==='legacy'?'':' '+tile.id))}""")
    source = _one(source, 'bridge.addToScene(T,scene,ground);', 'bridge.addToScene(T,scene,ground.bridgeGround);')
    return source


def additional_assets():
    return {'assets/world04-ground.mjs': HERE / 'world04-ground.mjs'}


def patch_layout(source):
    _check(source, '8a8ade6ce07097a963fb8430999b6cc69a24bacd')
    # Keep the same stand and age decisions in old woods. The native full
    # triangle mask still clears any crowns in the path of the extended road.
    source = _one(source, 'const tag=(i,j)=>', """const oldArea=(x,z)=>x>=-600&&x<=350&&z>=-700&&z<=1175;
const oldRim=(x,z,r)=>x-r< -600||x+r>350||z-r< -700||z+r>1175;
const tag=(i,j)=>""")
    source = _one(source, 'const bins=new Map(),width=18,segments=[];', 'const bins=new Map(),width=18,segments=[],original=[];')
    source = _one(source, 'segments.push([a.p[i-1][0],a.p[i-1][2],a.p[i][0],a.p[i][2],a.half+.85]);',
        """{const seg=[a.p[i-1][0],a.p[i-1][2],a.p[i][0],a.p[i][2],a.half+.85];segments.push(seg);if(a.seam==null||a.d[i]<=a.seam)original.push(seg)}""")
    source = _one(source, 'for(const s of segments)d=', 'for(const s of (oldArea(x,z)?original:segments))d=')
    source = _one(source, 'const plant=(x,z,rnd,id,kind,h,r,stage,variant,road)=>{if(mask.blocked', """const plant=(x,z,rnd,id,kind,h,r,stage,variant,road,legacyBank=false)=>{if(((kind<3&&oldArea(x,z))||legacyBank)&&oldRim(x,z,r))return;
  if(mask.blocked""")
    source = _one(source, 'away-a.half);', 'away-a.half,a.seam==null||s<a.seam-1);')
    return source
