from playwright.sync_api import sync_playwright
from PIL import Image
from pathlib import Path
import sys
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge",args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport=dict(width=1280,height=720))
 errors=[]
 t.on("pageerror",lambda e:print(str(e)[:300],flush=True) or errors.append(str(e)))
 t.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
 t.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:4173/?qa=1')
 t.wait_for_timeout(2300)
 if errors:print(errors[0][:850]);raise RuntimeError('initialization')
 sheet=Image.new('RGB',(960,1080))
 def take(i,name):
  t.wait_for_timeout(330)
  path='qa/'+name+'.jpg'
  t.screenshot(path=path,quality=95)
  sheet.paste(Image.open(path).resize((480,270)),(i%2*480,i//2*270))
 t.click('[data-mode=free]',timeout=6000)
 t.keyboard.press('h')
 take(0,'low')
 t.keyboard.press('l')
 take(1,'beam')
 t.keyboard.press('l');t.keyboard.press('f')
 take(2,'foglights')
 t.keyboard.press('Escape')
 t.click('#weather')
 t.click('#resume')
 t.wait_for_timeout(1450)
 take(3,'hands')
 t.mouse.move(640,360);t.mouse.down();t.mouse.move(372,704)
 t.wait_for_timeout(600)
 take(4,'selector')
 t.keyboard.down('Space')
 take(5,'handbrake')
 t.keyboard.up('Space')
 t.mouse.move(80,532);t.wait_for_timeout(500)
 take(6,'seat')
 t.mouse.up()
 t.wait_for_timeout(600)
 t.keyboard.down('a')
 take(7,'turning')
 sheet.save('qa/cabin.jpg',quality=95)
 assert not errors,errors[:1]
 b.close()
