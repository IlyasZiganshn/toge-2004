"""Aozora Beverage, 1997. Rebuild from project root with .venv/Scripts/python models/drinks.py.
Requires bpy and Pillow. The artwork is drawn locally and packed into the scene.
World units are metres; glTF local +Z is the customer-facing direction.
"""
import io, json, struct
from math import sin, cos, pi
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import bpy as b

out=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0

def mat(name,rgb,rough=.68,metal=0,light=0):
    m=b.data.materials.new(name)
    m.diffuse_color=(*[(i/255)**2.2 for i in rgb],1)
    m.roughness=rough;m.metallic=metal;m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=m.diffuse_color
    node.inputs['Roughness'].default_value=rough
    node.inputs['Metallic'].default_value=metal
    if light:
        node.inputs['Emission Color'].default_value=m.diffuse_color
        node.inputs['Emission Strength'].default_value=light
    return m

red=mat('Scarlet enamel',(193,33,34),.32,.18,.1)
dark=mat('Graphite rubber',(30,31,35),.73)
alu=mat('Aluminium',(177,177,170),.33,.58,.12)
milk=mat('Warm ABS',(232,229,214),.43,.03,.34)
lamp=mat('Fluorescent ballast',(231,251,255),.39,0,1.5)
led=mat('Selection LEDs',(28,211,219),.27,0,2)
amber=mat('Return lamp',(255,125,38),.34,0,1.7)
printed=mat('Aozora offset print',(255,255,255),.41,.04,.73)

# Product strips are full-wrap labels with editorial lettering, colour bands and badges.
atlas=Image.new('RGB',(1024,1024),'#ede7d9')
draw=ImageDraw.Draw(atlas)
def text(x,y,string,size,colour,font='YuGothB.ttc'):
    f=ImageFont.truetype('C:/Windows/Fonts/'+font,size)
    draw.text((x,y),string,colour,font=f,anchor='mm')
def stripe(x,y,w,h,tint):
    draw.rectangle((x,y,x+w-1,y+h-1),tint)

products=[
 ('#15724c','#eed786','煎茶','GREEN TEA'),
 ('#25232c','#cb9457','KIRI','BLACK'),
 ('#e04618','#ffe553','みかん','ORANGE'),
 ('#ebede1','#0457aa','高原水','HARUNA'),
 ('#2341a3','#c0f0fc','WAVE','SPORTS'),
 ('#b62027','#ffdba6','COLA','SPARKLING'),
 ('#eac286','#633630','珈琲','MILK'),
 ('#65ad3d','#fffed4','メロン','SODA')]
for i,(bg,ink,main,sub) in enumerate(products):
    x=(i%4)*256;y=(i//4)*304
    stripe(x,y,256,304,bg)
    stripe(x,y+8,256,6,ink)
    stripe(x,y+283,256,10,ink)
    draw.polygon([(x,y+220),(x+256,y+243),(x+256,y+268),(x,y+239)],ink)
    text(x+128,y+40,'A O Z O R A',17,ink,'arialbd.ttf')
    text(x+128,y+102,main,54 if len(main)>2 else 72,'#ffffff' if i not in [3,6] else ink,
         'arialbi.ttf' if main.isascii() else 'YuGothB.ttc')
    text(x+128,y+165,sub,23,ink,'arialbd.ttf')
    text(x+128,y+201,'新発売',20,ink)
    for a in [x+13,x+222]:
        for j in range(14):stripe(a,y+50+11*j,19,3 if j%3 else 6,ink)

stripe(0,608,1024,124,'#ca1c24')
for i in range(3):
    x=35+i*37
    draw.polygon([(x,702),(x+40,635),(x+70,635),(x+30,702)],'#fff2ce')
text(405,660,'Aozora',112,'#fff6dd','arialbi.ttf')
text(821,658,'青空飲料',65,'#fff4d9')
stripe(0,728,1024,4,'#f7daa5')
for i,(c,s,p) in enumerate([('#1862b6','つめた〜い','150'),('#1862b6','つめた〜い','120'),
                            ('#c32923','あったか〜い','120'),('#202123','売切','120')]):
    x=i*256
    stripe(x,736,256,78,c)
    text(x+128,757,s,32,'white')
    stripe(x+5,778,246,32,'#fffadd')
    text(x+128,792,p+' 円',29,'#181b21')
stripe(0,820,582,201,'#efcc42')
text(291,886,'100',134,'#c91d1b','arialbi.ttf')
text(291,970,'円商品あります',45,'#14152b')
stripe(590,820,434,76,'#252328')
text(805,858,'おつり・返却',46,'#fbd343')
stripe(590,905,434,46,'#202327')
text(805,928,'千円札    1000',36,'#f0ebd5')
stripe(590,956,434,66,'#24252a')
text(805,989,'取出口',47,'#ece8da')

# Promotional plaque features the fictional company's mountain motif.
stripe(0,820,582,201,'#102a66')
for x,y,w,col in [(180,844,198,'#2973af'),(346,858,212,'#53abc3'),(63,894,183,'#165093')]:
    draw.polygon([(max(0,x-w),1018),(x,y),(min(x+w,581),1018)],col)
draw.ellipse((459,842,530,913),fill='#f9ad45')
text(287,904,'榛名高原の水',69,'white')
text(292,978,'H A R U N A   S P R I N G',26,'#e3f6ff','arialbd.ttf')

# Pack image bytes in memory; neither the fonts nor loose textures are distributed.
buf=io.BytesIO();atlas.save(buf,format='PNG')
im=b.data.images.new('Product labels.png',width=1024,height=1024,alpha=False)
im.pack(data=buf.getvalue(),data_len=len(buf.getvalue()))
im.source='FILE';im.filepath='//Product labels.png'
tree=printed.node_tree
tex=tree.nodes.new('ShaderNodeTexImage');tex.image=im
for key in ['Base Color','Emission Color']:
    tree.links.new(tex.outputs['Color'],tree.nodes['Principled BSDF'].inputs[key])

def mesh(name,m,verts,faces,uv=None,smooth=False):
    data=b.data.meshes.new(name)
    data.from_pydata([(x,-z,y) for x,y,z in verts],[],faces)
    data.update();assert not data.validate(),name
    data.materials.append(m)
    if smooth:
        for f in data.polygons:f.use_smooth=True
    if uv:
        layer=data.uv_layers.new(name='Print')
        for loop in data.loops:
            u,v=uv[loop.vertex_index]
            layer.data[loop.index].uv=(u/1024,1-v/1024)
    o=b.data.objects.new(name,data)
    b.context.collection.objects.link(o)
    return o

def box(name,m,x,y,z,w,h,d,bevel=0):
    verts=[(x+a*w/2,y+k*h/2,z+c*d/2) for c in [-1,1] for a,k in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    faces=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    o=mesh(name,m,verts,faces)
    if bevel:
        mod=o.modifiers.new('Formed edges','BEVEL')
        mod.segments=2;mod.width=bevel;mod.harden_normals=True
    return o

def label(name,x,y,z,w,h,region,side=0):
    l,t,r,bottom=region
    vs=[(x+(0 if side else a*w/2),y+k*h/2,z-side*a*w/2)
        for a,k in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    mesh(name,printed,vs,[(0,1,2,3)],[(l,bottom),(r,bottom),(r,t),(l,t)])

def turned(name,m,x,y,z,profile,n=10,front=False):
    vs=[];fs=[]
    for j,(h,r) in enumerate(profile):
        for i in range(n):
            a=2*pi*i/n
            vs.append((x+r*sin(a),y-r*cos(a),z+h) if front else (x+r*sin(a),y+h,z+r*cos(a)))
            p=j*n+i;q=j*n+(i+1)%n
            if j:fs.append((p-n,q-n,q,p))
    fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))])
    mesh(name,m,vs,fs,smooth=True)

for sign in (-1,1):
    box('Levelling rail',dark,sign*.426,.028,-.024,.106,.056,.626,.008)
    box('Toe trim',alu,sign*.426,.027,.291,.09,.028,.004)
box('Refrigerator',red,0,.97,-.101,1.12,1.84,.558,.025)
box('Access seam',dark,0,.476,.24,1.103,.828,.154,.007)
box('Service door',red,0,.478,.273,1.098,.803,.119,.013)
for s in [-1,1]:
    box('Fascia upright',red,s*.526,1.385,.254,.063,1.01,.202,.013)
    box('Reveal',alu,s*.49,1.339,.346,.012,.886,.012)
    label('Cabinet logo',s*.561,1.484,-.10,.523,.088,(4,610,1020,730),s)
    for j in range(11):
        box('Condenser slot',dark,s*.56,.192+j*.018,-.099,.386,.006,.006)
box('Canopy',red,0,1.835,.242,1.12,.13,.234,.019)
label('Illuminated marquee',0,1.835,.36,.936,.108,(4,610,1020,730))
box('Diffuser',lamp,0,1.328,.179,1,.9,.014)
box('Upper tube',lamp,0,1.765,.294,.959,.013,.067)

def drink(x,y,p):
    z=.249
    bottle=p in [0,2,3,4,7]
    h=.182 if bottle else (.124 if p in [1,6] else .152)
    shell=h-.046 if bottle else h-.012
    # Curved lithographed body and separate cold-formed ends.
    x0=(p%4)*256;y0=(p//4)*304
    vs=[];uv=[];faces=[]
    for j in range(13):
        a=(j/12-.5)*pi*2
        for k in [0,1]:
            vs.append((x+.034*sin(a),y+.006+shell*k,z+.034*cos(a)))
            uv.append((x0+2+252*j/12,y0+301-298*k))
        if j:
            i=2*j
            faces.append((i-2,i,i+1,i-1))
    mesh('Wrap '+products[p][2],printed,vs,faces,uv,True)
    m=milk if bottle else alu
    turned('Base',m,x,y,z,[(0,.028),(.007,.034)])
    if bottle:
        turned('Shoulder',milk,x,y,z,[(shell+.006,.034),(shell+.017,.032),(h-.014,.014)])
        turned('Cap',red if p==2 else milk,x,y,z,[(h-.016,.016),(h,.016)])
    else:
        turned('Rolled lid',alu,x,y,z,[(h-.006,.034),(h-.002,.029),(h,.03)])

for row,items in enumerate([[1,1,6,6,0,5,4,7,2,3],[5,5,4,4,2,2,7,7,0,0],[3,3,0,0,4,4,2,2,5,5]]):
    y=.931+row*.295
    box('Display shelf',milk,0,y,.257,.988,.084,.196,.006)
    box('Selector rail',dark,0,y-.016,.354,.969,.044,.018,.004)
    box('Price rail',alu,0,y+.031,.354,.969,.032,.018)
    for j,p in enumerate(items):
        x=(j-4.5)*.096
        drink(x,y+.043,p)
        idx=3 if row==1 and j==4 else 2 if row==0 and j<4 else 1 if p in [1,5,6] else 0
        label('Price',x,y+.031,.364,.084,.03,(idx*256+1,737,idx*256+254,812))
        box('Push key',alu,x,y-.016,.366,.071,.023,.016,.005)
        box('Availability',dark if idx==3 else amber if idx==2 else led,x,y-.016,.374,.044,.006,.002)
box('Inset poster frame',alu,-.184,.727,.34,.608,.239,.021,.01)
label('Spring water',-.184,.727,.352,.585,.211,(1,821,580,1018))
box('Payment block',alu,.315,.693,.343,.343,.333,.033,.012)
box('LED window',dark,.234,.782,.363,.14,.073,.015,.006)
for i in range(3):
    box('Price segment',amber,.202+i*.031,.783,.371,.019,.004,.002)
turned('Coin collar',dark,.391,.78,.358,[(0,.058),(.009,.056)],20,True)
turned('Coin face',alu,.391,.78,.367,[(0,.046),(.008,.043)],20,True)
box('Coin slit',dark,.391,.78,.376,.007,.058,.003)
box('Bill acceptor',dark,.247,.646,.364,.169,.082,.024,.005)
box('Bill guide',alu,.247,.631,.376,.134,.005,.008)
label('Banknotes',.247,.665,.377,.158,.023,(591,906,1022,949))
label('Change',.398,.686,.361,.134,.028,(592,822,1022,893))
turned('Return axle',dark,.398,.638,.358,[(0,.03),(.011,.03)],16,True)
box('Return handle',amber,.417,.638,.372,.068,.015,.014,.004)
box('Change tray',dark,.395,.473,.343,.166,.114,.028,.012)
box('Hinged flap',alu,.395,.491,.357,.137,.058,.006,.003)
box('Pickup gasket',dark,-.067,.352,.337,.68,.221,.031,.014)
box('Pickup flap',alu,-.067,.374,.352,.616,.129,.012,.005)
label('Collection',-.067,.375,.359,.247,.048,(591,957,1022,1020))
box('Lip',milk,-.067,.246,.359,.68,.026,.041,.005)
for i in range(6):
    box('Air grille',dark,.383,.156+i*.018,.333,.207,.006,.003)
b.ops.wm.save_as_mainfile(filepath=str(out/'Drinks.blend'))
b.ops.object.select_all(action='SELECT')
b.ops.object.convert(target='MESH')
for m in b.data.materials:
    objs=[o for o in b.context.scene.objects if o.type=='MESH' and o.active_material==m]
    if len(objs)<2:continue
    b.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    b.context.view_layer.objects.active=objs[0]
    b.ops.object.join()
b.ops.export_scene.gltf(filepath=str(out/'Drinks.glb'),export_format='GLB',export_texcoords=True,export_animations=False,export_yup=True)
raw=(out/'Drinks.glb').read_bytes()
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
assert doc['images'] and doc['textures']
for m in doc['materials']:
    source=b.data.materials[m['name']]
    assert all(abs(a-b)<.001 for a,b in zip(source.diffuse_color,m['pbrMetallicRoughness'].get('baseColorFactor',[1]*4)))
print('Runtime triangles',sum(len(f.vertices)-2 for o in b.context.scene.objects if o.type=='MESH' for f in o.data.polygons),len(raw),'bytes')
