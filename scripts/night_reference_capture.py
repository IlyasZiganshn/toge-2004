import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
name,entry=sys.argv[1:]
out=Path(os.environ.get('TOGE_QA_OUTPUT','qa/night-review')); out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('TOGE_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':800,'height':450})
 errs=[]
 t.on('pageerror',lambda e: errs.append(str(e)))
 t.on('console',lambda m: errs.append(m.text[:600]) if m.type=='error' and 'favicon' not in m.text else None)
 t.add_init_script("""try{localStorage.toge=JSON.stringify({quality:'1',optics:true,mirrorsOn:false,hud:false,motion:0,weather:0,radio:false,fov:64});}catch{}""")
 t.goto(Path(entry).resolve().as_uri()+'?qa=1&s=22#route=2004&weather=0',wait_until='domcontentloaded',timeout=85000)
 t.wait_for_selector('body[data-ready]',state='attached',timeout=90000)
 t.locator('[data-mode=free]').click(timeout=32000)
 t.wait_for_function("!qaTelemetry.paused && qaDrive.weather===0",timeout=24000)
 # Park the blades out of the road comparison; normal input and the real game renderer.
 t.keyboard.press('v');t.keyboard.press('v')
 t.wait_for_function("qaWipers.mode===0 && qaWipers.phase===0",timeout=46000)
 before=t.evaluate('qaCar.s')
 t.screenshot(path=str(out/(name+'.png')),timeout=65000)
 info=t.evaluate('({s:qaCar.s,v:qaCar.v,weather:qaDrive.weather,seed:qaDrive.seed,dpr:devicePixelRatio,calls:qaTelemetry.calls,triangles:qaTelemetry.triangles})')
 print(json.dumps({'build':name,'before':before,'state':info,'errors':errs}),flush=True)
 (out/(name+'.json')).write_text(json.dumps(dict(build=name,before=before,state=info,errors=errs),indent=2))
 assert not errs,errs
 b.close()
