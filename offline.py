from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport=dict(width=1280,height=720),offline=True)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1')
 t.wait_for_timeout(2000)
 print(errors,flush=True)
 assert not errors
 t.click('[data-mode=endless]',timeout=8000)
 t.keyboard.down('w')
 t.wait_for_function('qaCar.s>5',timeout=10000)
 t.keyboard.up('w')
 t.keyboard.press('Escape')
 t.reload()
 t.click('#resume',timeout=8000)
 assert t.evaluate('qaCar.s')>=5
 t.screenshot(path='qa/offline.jpg')
 print('offline reload',t.evaluate('qaCar.s'),errors)
 assert not errors
 b.close()
