from pathlib import Path
import sys
from PIL import Image
from playwright.sync_api import sync_playwright
out=Path("qa")/sys.argv[1]
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge")
 t=b.new_page(viewport=dict(width=1600,height=900))
 errs=[]
 t.on("pageerror",lambda e:errs.append(str(e)))
 t.on("console",lambda m:errs.append(m.text[:200]) if m.type=="error" else None)
 t.add_init_script("localStorage.toge=JSON.stringify({motion:0,hud:false,optics:false,mirrorsOn:true,radio:false,quality:1,seatZ:8,seat:2,fov:58})")
 url=sys.argv[2]+"?qa=1&s=210#route=2004&weather=1"
 t.goto(url)
 t.wait_for_function('window.qaCar!==undefined')
 t.evaluate('qaTrafficFrozen=true')
 t.click('[data-mode=free]')
 t.evaluate('qaCar.toggleEngine()')
 sheet=Image.new("RGB",(980,530))
 for i,(name,s) in enumerate([('coupe',294),('coupe-side',298),('change',388),('kei',629),('kei-side',633)]):
  t.evaluate("s=>qaCar.s=s",s)
  if name=="change":
   t.wait_for_timeout(600)
   continue
  t.mouse.move(800,450)
  t.mouse.down()
  t.mouse.move(1260 if 'side' in name else 1100,459)
  t.wait_for_timeout(1550)
  t.screenshot(path=str(out/(name+".jpg")),quality=97)
  t.mouse.up()
  sheet.paste(Image.open(out/(name+".jpg")).crop((310,100,1290,630)).resize((490,265)),(490*("side" in name),265*name.startswith("kei")))
  print(name,t.evaluate("qaCar.s"),flush=True)
 if "before" not in sys.argv[1]:
  def wheel():
   return t.evaluate("""()=>{const wheels=[];qaScene.traverseVisible(o=>{if(/^Axle[0-3]$/.test(o.name))wheels.push([o.rotation.x,o.rotation.y,o.position.y])});return wheels}""")
  before=wheel()
  t.evaluate("qaTrafficFrozen=false")
  t.wait_for_timeout(450)
  after=wheel()
  print("wheels",before,after)
  assert len(before)==len(after)==4
  assert all(.26<y<.34 and abs(x-a[0])>.001 for (x,_,y),a in zip(before,after))
 sheet.save(out/"sheet.jpg",quality=95)
 assert not errs,errs
 b.close()
