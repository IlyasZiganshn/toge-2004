"""Browser acceptance smoke. Requires Playwright; set TOGE_CHROMIUM to a Chrome executable if needed."""
import os
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,json
browser=os.environ.get('TOGE_CHROMIUM')
artifact=Path(sys.argv[1]).resolve().as_uri()+'?qa=1&s=185#route=2004&weather=0'
out=Path(os.environ.get('TOGE_QA_OUTPUT','qa/wiper-review'));out.mkdir(parents=True,exist_ok=True)
def state(t): return t.evaluate('({drive:qaDrive,wipers:qaWipers,s:qaCar.s,speed:qaCar.v,paused:qaTelemetry.paused})')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=browser,args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':800,'height':450})
 errors=[]; records=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.add_init_script("try{if(!localStorage.toge)localStorage.toge=JSON.stringify({quality:'.65',optics:false,mirrorsOn:false,hud:false,motion:0,radio:false});}catch{}")
 t.goto(artifact,wait_until='domcontentloaded',timeout=85000)
 t.wait_for_selector("body[data-ready]",state="attached",timeout=95000)
 t.locator('[data-mode=free]').click(timeout=35000)
 t.wait_for_function("qaWipers.phase>0.9 && qaWipers.phase<2.7",timeout=32000)
 t.screenshot(path=str(out/'wipers-mounted.png'),timeout=42000)
 records.append({'name':'Rain: moving blades','state':state(t)})
 print(json.dumps(records[-1]),flush=True)
 t.keyboard.press('v'); t.wait_for_function("qaWipers.mode===2",timeout=18000)
 t.keyboard.press('v'); t.wait_for_function("qaWipers.mode===0 && qaWipers.phase===0",timeout=43000)
 t.screenshot(path=str(out/'wipers-parked.png'),timeout=42000)
 records.append({'name':'Manual high and off, park','state':state(t)})
 print(json.dumps(records[-1]),flush=True)
 t.keyboard.press('Escape');t.wait_for_function("qaTelemetry.paused",timeout=18000)
 t.locator('#weather').click(timeout=20000);t.locator('#resume').click(timeout=24000)
 t.wait_for_function("qaDrive.weather === 1 && qaWipers.mode===0 && qaWipers.phase===0",timeout=18000)
 records.append({'name':'Clear day stays parked','state':state(t)})
 print(json.dumps(records[-1]),flush=True)
 (out/'wipers.json').write_text(json.dumps({'records':records,'errors':errors},indent=2))
 assert not errors,errors
 b.close()
