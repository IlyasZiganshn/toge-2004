from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse, json, time

ap=argparse.ArgumentParser()
ap.add_argument("play_html")
ap.add_argument("--output",default="qa/gunma-review")
ap.add_argument("--web",help="Optional path to Chrome/Chromium executable")
o=ap.parse_args()
out=Path(o.output);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=o.web,args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':896,'height':504})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' and 'favicon' not in m.text else None)
 t.add_init_script("try{localStorage.toge=JSON.stringify({quality:0.65,optics:false,mirrorsOn:false,radio:false,hud:false,motion:0})}catch{}")
 t.goto(Path(o.play_html).resolve().as_uri()+"?qa=1&s=185#route=2004",wait_until="domcontentloaded",timeout=85000)
 t.wait_for_selector("body[data-ready]",state="attached",timeout=90000)
 assert t.locator('#quality').input_value()=='.65'
 t.locator('[data-mode="free"]').click(timeout=35000)
 t.wait_for_function('!window.qaTelemetry.paused',timeout=18000)
 before=t.evaluate('qaCar.s')
 t.screenshot(path=str(out/'Gunma-night-rain.png'),timeout=35000)
 t.keyboard.down('w')
 start=time.monotonic()
 try:
  t.wait_for_function("s=>qaCar.s>s+0.45 && qaCar.v>0.1",arg=before,timeout=35000)
 finally: t.keyboard.up('w')
 after=t.evaluate('({s:qaCar.s,v:qaCar.v,time:qaTelemetry.time,tris:qaTelemetry.triangles,calls:qaTelemetry.calls})')
 print(json.dumps({'route':2004,'start':before,'after':after,'input_seconds':round(time.monotonic()-start,2),'browser':'Chromium '+b.version,'profile':'896x504, 65%, software SwiftShader, mirrors and optics off','errors':errors},ensure_ascii=False),flush=True)
 t.keyboard.press('Escape')
 t.locator('#weather').click(timeout=35000)
 t.locator('#resume').click(timeout=35000)
 t.screenshot(path=str(out/'Gunma-day.png'),timeout=35000)
 assert not errors,errors
 b.close()
