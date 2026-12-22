from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
from PIL import Image
out=Path('qa')/sys.argv[1]
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 t=b.new_page(viewport={'width':1280,'height':720})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 t.add_init_script('localStorage.toge=JSON.stringify({hud:false,mirrorsOn:true,radio:false,optics:false,motion:0,fov:64,seat:0,seatZ:0})')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=201#route=2004&weather=1')
 t.click('[data-mode=free]')
 t.evaluate('qaCar.toggleEngine()')
 sheet=Image.new('RGB',(800,900))
 for i,(name,x) in enumerate([('front',640),('right',927),('left',182),('rain',927)]):
  if i==3:
   t.keyboard.press('Escape')
   for _ in range(4):t.click('#weather')
   t.click('#resume')
  t.mouse.move(640,360)
  t.mouse.down()
  t.mouse.move(x,360)
  t.evaluate('()=>new Promise(resolve=>{let i=0;function f(){if(++i>16)resolve();else requestAnimationFrame(f)}f()})')
  t.screenshot(path=str(out/(name+'.jpg')),quality=95)
  sheet.paste(Image.open(out/(name+'.jpg')).resize((400,225)),(i%2*400,i//2*225))
  t.mouse.up()
  print(name,t.evaluate('qaDrive.weather'),flush=True)
 sheet.crop((0,0,800,450)).save(out/'sheet.jpg',quality=95)
 if not errors:
  stats=t.evaluate("""async()=>{let times=[];for(const mirrors of [false,true]){
   document.querySelector('#mirrorsOn').checked=mirrors;
   const next=()=>new Promise(r=>requestAnimationFrame(r));
   await next();let start=await next(),end=start;
   for(let j=0;j<40;j++)end=await next();
   times.push({mirrors,ms:(end-start)/40});
  }return times}""")
  (out/'timing.json').write_text(json.dumps(stats))
  print(stats)
 print(errors[:2]);assert not errors
 b.close()
