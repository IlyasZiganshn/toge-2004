"""Original, fictional 2004-era roadside enamel, timetable and trail map. No logos copied."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path as P
import numpy as np
D=P(__file__).resolve().parent
REGIONS={'fuel':(12,12,1212,232),'workshop':(12,246,1036,467),'silk':(12,482,1036,728),'lookout':(12,746,1134,996),'gallery':(12,1013,1036,1253),'meter':(12,1267,520,1661),'guide':(12,1681,1020,2020),'pylon':(1240,12,1598,1095),'stop':(1618,12,2030,767),'time':(1440,1115,2030,2020),'map':(1042,1270,1418,2020),'oil':(550,1270,1020,1658)}
def make():
 a=Image.new('RGB',(2048,2048),(84,82,71));im=ImageDraw.Draw(a);sans='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc';serif='/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
 def panel(k,bg):x,y,X,Y=REGIONS[k];im.rectangle((x,y,X,Y),fill=bg);return x,y,X-x,Y-y
 def word(t,x,y,size,col,maxw=1600,font=None):
  font=font or sans
  while size>7:
   f=ImageFont.truetype(font,size,index=0);bb=im.textbbox((0,0),t,font=f)
   if bb[2]-bb[0]<=maxw:break
   size-=2
  im.text((x,y-bb[1]),t,font=f,fill=col)
 def mark(x,y,w): # Independent bent-mountain seal.
  im.polygon([(x,y+w*.64),(x+w*.28,y+w*.18),(x+w*.45,y+w*.44),(x+w*.69,y+w*.1),(x+w,y+w*.62),(x+w*.81,y+w*.62),(x+w*.66,y+w*.36),(x+w*.49,y+w*.64),(x+w*.30,y+w*.43),(x+w*.17,y+w*.64)],fill='#e6cf9c')
 def strip(k,bg,fg,main,eng):
  x,y,w,h=panel(k,bg);im.rectangle((x,y+h*.84,x+w,y+h),fill=fg);word(main,x+w*.045,y+h*.13,int(h*.51),fg,int(w*.90));word(eng,x+w*.049,y+h*.68,int(h*.10),fg,int(w*.90))
 strip('fuel','#e2dac2','#963d30','宮 川 石 油','M I Y A G A W A     |     S E R V I C E    S T A T I O N')
 strip('workshop','#35504b','#dfdabf','整備工場　オイル・タイヤ','SERVICE  /  TIRE  /  OIL CHANGE')
 strip('silk','#514635','#d8c5a0','桑台　共同蚕室','KUWADAI    SILK    COOPERATIVE')
 strip('lookout','#384b40','#e3d6b4','星見峠　展望休憩所','HOSHIMI PASS   /   VALLEY OVERLOOK')
 strip('gallery','#acaea6','#403f37','黒瀬覆道','KUROSE  ROCK  GALLERY      昭和 58 年')
 x,y,w,h=panel('pylon','#d1c9af');im.rectangle((x,y,x+w,y+h*.29),fill='#98382c');mark(x+68,y+20,223);word('MIYAGAWA',x+27,y+227,42,'#eee2c4',w-52)
 word('宮川石油',x+26,y+348,64,'#713529',w-52);word('営業中',x+54,y+472,76,'#303c36',w-96);im.rectangle((x+20,y+626,x+w-20,y+931),fill='#252e2b')
 word('レギュラー',x+35,y+648,39,'#d6bc7e',w-70);word('118',x+35,y+730,126,'#dbc47c',w-66);word('円 / L',x+118,y+871,28,'#e4d8b8');word('7:00 – 19:00',x+24,y+984,40,'#373c35',w-42)
 x,y,w,h=panel('stop','#e4dec0');im.rounded_rectangle((x+8,y+8,x+w-8,y+h-8),24,outline='#355952',width=13);im.rectangle((x+14,y+16,x+w-14,y+171),fill='#3b6860');word('町営バス',x+42,y+48,61,'#f1e4c0',w-78);word('桑 台',x+40,y+240,112,'#383f35',w-83);word('くわだい',x+64,y+412,54,'#525849',w-108);word('KUWADAI',x+49,y+542,52,'#29615b',w-90);im.line((x+38,y+647,x+w-38,y+647),fill='#7f8d73',width=7)
 x,y,w,h=panel('time','#e6ddbb');word('バス時刻表',x+25,y+24,67,'#314f48',w-50);word('平成16年4月改正',x+30,y+117,32,'#4a4e40');im.rectangle((x+23,y+174,x+w-23,y+226),fill='#37605a');word('時　　上り　　　　　下り',x+35,y+183,29,'#ebddbb',w-60)
 for j in range(9):
  yy=y+252+j*65;im.line((x+24,yy+45,x+w-25,yy+45),fill='#a39778',width=3);word(str(6+j),x+42,yy,32,'#3b4540');word(['12　42','05　48','22','04　35'][j%4],x+140,yy,30,'#3c413b');word(['26','15　57','31'][j%3],x+365,yy,28,'#3c413b')
 x,y,w,h=panel('map','#d4d1ae');word('峠案内',x+20,y+26,68,'#3c4c3b',w-40)
 for i in range(9):im.arc((x-112+i*16,y+110+i*29,x+w+27,y+700-i*14),12,297,fill='#929e76',width=3)
 routes=[(x+30,y+550),(x+143,y+476),(x+176,y+394),(x+309,y+369),(x+221,y+260),(x+324,y+184)];im.line(routes,fill='#8c4936',width=13,joint='curve');[im.ellipse((xx-8,yy-8,xx+8,yy+8),fill='#ddbd76')for xx,yy in routes];word('現在地',x+30,y+589,38,'#79513d');word('HOSHIMI · 1406',x+18,y+684,28,'#404a3b',w-32)
 x,y,w,h=panel('meter','#d1cfc3');im.rounded_rectangle((x+22,y+21,x+w-22,y+h-25),12,fill='#252d2a');word('給油量',x+48,y+52,46,'#bdb99c');word('23.46 L',x+48,y+135,82,'#cecbae',w-95);word('単価　　118 円',x+49,y+284,43,'#d8ccb2',w-96)
 x,y,w,h=panel('guide','#305648');word('この先　展望台',x+42,y+36,82,'#e5e1cb',w-80);word('HOSHIMI    300 m     ↗',x+44,y+194,56,'#e7dfca',w-82)
 strip('oil','#8a5d36','#e3d1a4','油・整備','M I Y A G A W A')
 ar=np.asarray(a).astype(float);ii,jj=np.indices(ar.shape[:2]);r=np.random.default_rng(2004);g=r.normal(0,2,(2048,2048))+1.1*np.sin(ii*.027)+1.2*np.sin(jj*.021+ii*.0004);ar+=g[...,None];Image.fromarray(np.clip(ar,0,255).astype('uint8')).save(D/'enamel.jpg',quality=93,subsampling=0,optimize=True)
if __name__=='__main__':make()
