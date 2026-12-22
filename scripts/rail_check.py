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
 t.add_init_script('localStorage.toge=JSON.stringify({hud:false,mirrorsOn:true,radio:false,optics:false,motion:0,fov:64,seat:0,seatZ:0})')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=93#route=2004&weather=1')
 t.click('[data-mode=free]')
 t.evaluate('qaCar.toggleEngine()')
 sheet=Image.new('RGB',(960,660))
 for i,(name,s,x,y) in enumerate([('bend',93,960,540),('left',65,440,635),('bay',210,430,570),('night',93,960,540)]):
  if i==3:
   t.evaluate('qaTrafficFrozen=true')
   t.keyboard.press('Escape')
   for _ in range(2):t.click('#weather')
   t.click('#resume')
  t.evaluate('s=>qaCar.s=s',s)
  t.mouse.move(960,540)
  t.mouse.down()
  t.mouse.move(x,y)
  t.wait_for_timeout(1500)
  t.screenshot(path=str(out/(name+'.jpg')),quality=95)
  im=Image.open(out/(name+'.jpg'))
  sheet.paste(im.crop((0,240,1920,900)).resize((480,165)),(i%2*480,i//2*165))
  t.mouse.up()
  print(name,t.evaluate('[qaCar.s,qaDrive.weather,qaTelemetry.triangles]'),flush=True)
 sheet.crop((0,0,960,330)).save(out/'sheet.jpg',quality=96)
 Image.open(out/'left.jpg').crop((890,235,1920,580)).save(out/'detail.jpg',quality=96)
 for state in ('high','off'):
  if state=='high':t.keyboard.press('l')
  else:t.evaluate('qaHeadlights=false')
  t.wait_for_timeout(1000)
  t.screenshot(path=str(out/(state+'.jpg')),quality=95)
 lights=Image.new('RGB',(800,540))
 for i,state in enumerate(('off','night','high')):
  lights.paste(Image.open(out/(state+'.jpg')).crop((0,390,1600,750)).resize((800,180)),(0,i*180))
 lights.save(out/'lights.jpg',quality=96)
 peaks=[Image.open(out/(state+'.jpg')).crop((738,418,758,435)).convert('L').getextrema()[1] for state in ('off','night','high')]
 print('Left reflector peak luma',peaks)
 assert peaks[0]<peaks[1]<peaks[2]
 print(errors[:2]);assert not errors
 b.close()
