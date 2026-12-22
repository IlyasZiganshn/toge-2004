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
 t.add_init_script('localStorage.toge=JSON.stringify({hud:true,mirrorsOn:true,radio:false,optics:false,motion:0})')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=93#route=2004&weather=1')
 t.click('[data-mode=free]')
 def log():
  print(t.evaluate('[qaCar.s,qaCar.v,qaCar.indicatedSpeed,qaCar.displayedGear,qaCar.steer,qaCar.hits]'),flush=True)
 t.keyboard.down("s")
 t.wait_for_function("qaCar.v < -1",timeout=15000)
 log()
 t.keyboard.up("s")
 t.keyboard.down("w")
 t.wait_for_function("qaCar.v > 12",timeout=20000)
 log()
 t.keyboard.down("d")
 t.wait_for_function("qaCar.steer > .25",timeout=5000)
 log()
 t.keyboard.up("d")
 t.screenshot(path=str(out/"moving.jpg"))
 Image.open(out/"moving.jpg").resize((640,360)).save(out/"preview.jpg")
 t.keyboard.up("w")
 assert not errors,errors
 b.close()
