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
 curve="curve" in sys.argv
 t.add_init_script('localStorage.toge=JSON.stringify({touringAssist:'+json.dumps(curve)+',hud:true,mirrorsOn:true,radio:false,optics:false,motion:0})')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s='+('93' if curve else '335')+'#route=2004&weather=1')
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
 t.keyboard.up("w")
 t.keyboard.press("t")
 t.keyboard.press("e")
 t.wait_for_function("qaCar.displayedGear===2 && !qaCar.shiftTime",timeout=3000)
 log()
 t.evaluate("""window.trace=[]; window.record=function(){trace.push([qaCar.rpm,qaCar.engineLoad,qaCar.shiftTime]);if(trace.length<100)requestAnimationFrame(record)};record()""")
 t.keyboard.press("q")
 t.wait_for_function("qaCar.displayedGear===1 && !qaCar.shiftTime",timeout=3000)
 print(t.evaluate("[trace[0],Math.max(...trace.filter(a=>a[2]>0).map(a=>a[1])),qaCar.rpm]"))
 log()
 t.keyboard.down("d")
 t.wait_for_function("qaCar.steer > .25",timeout=5000)
 log()
 t.keyboard.up("d")
 t.screenshot(path=str(out/"moving.jpg"))
 Image.open(out/"moving.jpg").resize((640,360)).save(out/"preview.jpg")
 t.keyboard.up("w")
 assert t.evaluate('qaCar.hits===0')
 assert not errors,errors
 b.close()
