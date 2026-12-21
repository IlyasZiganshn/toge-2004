"""Capture a real Edge session from the local game server."""
from pathlib import Path
from statistics import median
import json
import sys
from playwright.sync_api import sync_playwright
from PIL import Image

root = Path(__file__).resolve().parent / 'qa'
root.mkdir(exist_ok=True)
url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:5173/?s=0'
report = {'url': url, 'errors': [], 'screenshots': []}

def capture(name):
    path = root / (name+'.jpg')
    page.screenshot(path=path,quality=94,timeout=30000)
    report['screenshots'].append(name)

def finish():
    images = report['screenshots']
    if images:
        sheet = Image.new('RGB',(480,len(images)*270))
        for idx,name in enumerate(images):
            with Image.open(root/(name+'.jpg')) as img:
                sheet.paste(img.resize((480,270),Image.Resampling.LANCZOS),(0,idx*270))
        sheet.save(root/'check.jpg',quality=95)
    data=json.dumps(report,ensure_ascii=True,indent=2)
    print(data)
    (root/'session.json').write_text(data,encoding='utf8')

with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    page=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
    report['browser']=b.version
    page.on('response',lambda r: print(r.status,r.url) if r.status>=400 else None)
    page.on('pageerror' ,lambda e: report['errors'].append(str(e)))
    page.on('console',lambda msg: report['errors'].append(msg.text) if msg.type=='error' else None)
    try:
        page.goto(url,wait_until='domcontentloaded',timeout=60000)
        page.wait_for_selector('body[data-ready]',state='attached',timeout=60000)
        page.wait_for_timeout(900)
        report['device']=page.evaluate("""()=>{
          const canvas=document.querySelector('#game')
          const gl=canvas?.getContext('webgl2')
          if(!gl)return null
          const ext=gl.getExtension('WEBGL_debug_renderer_info')
          return {renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
            vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),
            drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
        }""")
        capture('menu')
        page.click('[data-mode=free]')
        page.wait_for_timeout(350)
        page.keyboard.down('w')
        page.evaluate("""()=>{
          window.samples=[]
          function record(t){
             if(!window.samples)return
             window.samples.push(t)
             requestAnimationFrame(record)
          }
          requestAnimationFrame(record)
        }""")
        page.wait_for_timeout(2000)
        page.keyboard.up('w')
        times=page.evaluate("""()=>{ const times=window.samples;window.samples=null;return times }""")
        if len(times)>1 and times[-1]>times[0]:
            report['motion']={'intervals':len(times)-1,'elapsed_ms':times[-1]-times[0],
              'raf_fps':round(1000*(len(times)-1)/(times[-1]-times[0]),2),
              'median_frame_ms':round(median(b-a for a,b in zip(times,times[1:])),2)}
        capture('motion')
        page.keyboard.press('Escape')
        page.click('#weather')
        page.click('#resume')
        page.wait_for_timeout(1400)
        capture('day')
    except Exception as exc:
        report['errors'].append(str(exc))
        capture('failure')
        raise
    finally:
        finish()
        b.close()
if report['errors']:
    sys.exit(1)
