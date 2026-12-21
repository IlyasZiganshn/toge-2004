"""Browser acceptance smoke. Requires Playwright; set TOGE_CHROMIUM to a Chrome executable if needed."""
import os
import tempfile
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys, wave, math,struct
wav=str(Path(tempfile.gettempdir())/'toge-wiper-test.wav')
with wave.open(wav,'wb') as w:
 w.setparams((1,2,48000,0,'NONE','not compressed'))
 w.writeframes(b''.join(struct.pack('<h',int(13000*math.sin(i*2*math.pi*440/48000))) for i in range(48000*9)))
play=Path(sys.argv[1]).resolve().as_uri()+'?qa=1#route=2004'
out=Path(os.environ.get('TOGE_QA_OUTPUT','qa/wiper-review'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('TOGE_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':640,'height':360})
 errors=[];checks=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.add_init_script("""
 try{if(!localStorage.toge)localStorage.toge=JSON.stringify({quality:'.65',optics:false,mirrorsOn:false,hud:false,motion:0,radio:true});}catch{};
 const A=Audio;window.Audio=function(...a){return window.__player=new A(...a)};window.Audio.prototype=A.prototype;
 """)
 def ok(name,detail):
  checks.append({'check':name,'detail':detail})
  print(json.dumps(checks[-1]),flush=True)
  (out/'modes.json').write_text(json.dumps({'checks':checks,'errors':errors},indent=2))
 def pause():
  t.keyboard.press('Escape')
  t.wait_for_function('qaTelemetry.paused',timeout=22000)
 t.goto(play,wait_until='domcontentloaded',timeout=90000)
 t.wait_for_selector('body[data-ready]',state='attached',timeout=95000)
 def start(mode):
  if mode in ('daily','up','down'):t.locator('#races').click(timeout=30000)
  t.locator('[data-mode="'+mode+'"]').click(timeout=30000)
  t.wait_for_function('mode=>!qaTelemetry.paused&&qaDrive.mode===mode',arg=mode,timeout=25000)
  return t.evaluate('qaDrive')
 for mode in ('sprint','daily','up','down'):
  st=start(mode)
  assert mode in st['eventId'],st
  ok('start '+mode,st)
  pause()
 t.locator('#music').click(timeout=25000)
 t.locator('#playPause').click(timeout=25000)
 t.locator('#files').set_input_files(wav)
 t.wait_for_function("window.__player && !window.__player.paused && window.__player.currentTime>.15",timeout=25000)
 ok('pause FM then import a WAV',t.evaluate('({paused:__player.paused,position:__player.currentTime})'))
 t.locator('#stereo .close').click(timeout=25000)
 t.wait_for_function('__player.paused',timeout=22000)
 start('endless')
 t.keyboard.down('w')
 try:t.wait_for_function('qaCar.s>0.25',timeout=44000)
 finally:t.keyboard.up('w')
 pause()
 d=t.evaluate('qaCar.s')
 t.wait_for_function("""()=>new Promise(resolve=>{const r=indexedDB.open('keyval-store');r.onerror=()=>resolve(false);r.onsuccess=()=>{const q=r.result.transaction('keyval').objectStore('keyval').get('drive2004');q.onsuccess=()=>resolve(q.result?.mode==='endless'&&q.result?.car?.s>0.25);q.onerror=()=>resolve(false)}})""",timeout=22000)
 t.reload(wait_until='domcontentloaded',timeout=75000)
 t.wait_for_selector('body[data-ready]',state='attached',timeout=95000)
 t.locator('#resume').click(timeout=25000)
 t.wait_for_function('!qaTelemetry.paused&&qaDrive.mode==="endless"&&qaCar.s>0.25',timeout=22000)
 ok('Endless saved, reload and resume',{'before':d,'after':t.evaluate('qaCar.s')})
 assert not errors,errors
 b.close()
