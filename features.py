from playwright.sync_api import sync_playwright
from pathlib import Path
from io import BytesIO
from math import sin
import wave
from PIL import Image
buf=BytesIO()
with wave.open(buf,"wb") as wav:
 wav.setparams((1,1,8000,0,'NONE','NONE'))
 wav.writeframes(bytes(int(128+12*sin(i*.17)) for i in range(80000)))
driver=Path('sprint.py').read_text('utf-8-sig').split('driver = """')[1].split('"""')[0]
driver=driver.replace("x+1.65)+", "x+1.65+3.5*Math.max(0,Math.min(1,(s-193)/16)))+").replace("12.5-v","6-v").replace(".28*(v-13)","s>219?1:.35*(v-6)")
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge",args=["--enable-unsafe-swiftshader"])
 t=b.new_page(viewport=dict(width=1280,height=720))
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.add_init_script(driver)
 t.goto('http://localhost:4173/?qa=1&s=180')
 t.click('#music')
 for name in ['LAKE MIST','REDLINE']:
  t.click('#next')
  assert name in t.inner_text('#track')
 t.set_input_files('#files',dict(name='test.wav',mimeType='audio/wav',buffer=buf.getvalue()))
 assert 'test' in t.inner_text('#track')
 t.reload()
 t.click('#music')
 assert 'test' in t.inner_text('#track')
 t.click('#previous')
 t.screenshot(path='qa/radio.jpg')
 t.keyboard.press('Escape')
 t.click('#weather')
 t.evaluate("window.pilotActive=true")
 t.click('[data-mode=free]')
 t.wait_for_function('qaCar.s>219 && qaCar.v<0.2',timeout=14000)
 t.keyboard.press('i')
 print(t.evaluate("({s:qaCar.s,x:qaCar.x,hits:qaCar.hits,rpm:qaCar.rpm})"))
 assert t.evaluate("!qaCar.engine && qaCar.x < -4 && qaCar.hits===0")
 t.screenshot(path='qa/park.jpg')
 t.keyboard.press('Escape')
 t.click('#history')
 t.wait_for_selector('#rows span')
 t.screenshot(path='qa/journal.jpg')
 t.reload()
 t.click('#resume')
 assert t.evaluate("!qaCar.engine && qaCar.x < -4")
 t.keyboard.press('i')
 assert t.evaluate("qaCar.engine")
 t.keyboard.press('Escape')
 t.click('[data-mode=sprint]')
 t.keyboard.down('w')
 t.wait_for_function("qaCar.hits>0 && qaCar.v===0")
 assert t.evaluate("qaCar.s < 40")
 t.keyboard.down('d')
 t.wait_for_function("qaCar.s>28 && !qaCar.rail")
 print('recovered',t.evaluate('qaCar.s'))
 assert not errors,errors
 b.close()
sheet=Image.new("RGB",(480,810))
for i,n in enumerate(['radio','park','journal']):
 sheet.paste(Image.open('qa/'+n+'.jpg').resize((480,270)),(0,i*270))
sheet.save('qa/features.jpg',quality=95)
