from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
from PIL import Image
out=Path('qa')/sys.argv[1]
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 t=b.new_page(viewport={'width':1920,'height':1080})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 t.add_init_script('localStorage.toge=JSON.stringify({hud:false,mirrorsOn:true,radio:false,optics:false,motion:0,fov:64,seat:0,seatZ:0})')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=40#route=2004&weather=1')
 t.click('[data-mode=free]')
 t.evaluate('qaCar.toggleEngine()')
 for name in ['dry','wet','saturated']:
  if name=='wet':
   t.keyboard.press('Escape')
   for _ in range(4): t.click('#weather')
   t.click('#resume')
  if name=='saturated':
   t.keyboard.press('Escape')
   t.click('[data-mode=free]')
   t.evaluate('qaCar.toggleEngine()')
  t.wait_for_timeout(2200)
  t.screenshot(path=str(out/(name+'.png')))
  print(name,t.evaluate('[qaCar.s,qaDrive.weather]'))
  Image.open(out/(name+'.png')).crop((440,445,1480,710)).save(out/(name+'-road.png'))
 print(errors[:2]);assert not errors
 b.close()
