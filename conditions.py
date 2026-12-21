"""Capture fixed time samples via an isolated saved Endless trip."""
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge",args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport=dict(width=1280,height=720))
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://localhost:4173/?s=185')
 t.click('#options')
 for name,value in [('seat',4),('motion',0),('steering',85),('fov',64)]:
  t.fill('#'+name,str(value))
 t.click('#back')
 t.click('[data-mode=endless]')
 t.keyboard.press('h')
 assert t.is_hidden('#hud')
 t.keyboard.press('Escape')
 # Leave the game before editing the fixture to prevent pagehide from overwriting it.
 t.goto('http://localhost:4173/three.txt')
 sheet=Image.new('RGB',(960,540))
 for i,(n,stamp) in enumerate([('rain',0),('dawn',373),('noon',745),('sunset',1138)]):
  t.evaluate("""stamp=>new Promise((resolve,reject)=>{
   const req=indexedDB.open('keyval-store')
   req.onsuccess=()=>{
     const db=req.result
     const tx=db.transaction('keyval','readwrite')
     const store=tx.objectStore('keyval')
     const r=store.get('drive2004')
     r.onsuccess=()=>store.put({...r.result,time:stamp,wet:stamp===0?1:0},'drive2004')
     tx.oncomplete=()=>{db.close();resolve()}
     tx.onabort=reject
   }
  })""",stamp)
  t.goto('http://localhost:4173/')
  t.click('#resume')
  for name,val in [('seat','4'),('motion','0'),('steering','85')]:
   assert t.input_value('#'+name)==val
  assert t.is_hidden('#hud')
  t.wait_for_timeout(450)
  path='qa/'+n+'.jpg'
  t.screenshot(path=path,quality=94)
  sheet.paste(Image.open(path).resize((480,270)),(i%2*480,i//2*270))
  t.goto('http://localhost:4173/three.txt')
 sheet.save('qa/conditions.jpg',quality=95)
 b.close()
 assert not errors,errors
