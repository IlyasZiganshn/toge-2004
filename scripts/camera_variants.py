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
 t.add_init_script('localStorage.toge=JSON.stringify({hud:false,mirrorsOn:true,radio:false,optics:false,motion:0})')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=93#route=2004&weather=1')
 t.click('[data-mode=free]')
 t.evaluate('qaCar.toggleEngine()')
 t.evaluate("qaTrafficFrozen=true")
 sheet=Image.new("RGB",(1088,918))
 poses=[("default",{"seatZ":8,"seat":2},0,0),("lens",{"seatZ":9,"seat":3,"lookPitch":0},0,0),("turn",{"seatZ":8,"seat":3,"lookPitch":1},.45,0),("lock",{"seatZ":7,"seat":1,"lookPitch":0},1,0),("shift",{},0,.23),("counter",{},-.65,.23)]
 for i,(name,settings,turn,shift) in enumerate(poses):
  t.evaluate("""([settings,turn,shift])=>{
    for(const [id,value] of Object.entries(settings)){
      const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input'));
    }
    Object.assign(qaCar,{steer:turn,shiftTime:shift,previousGear:1,gear:shift?2:1});
  }""",[settings,turn,shift])
  if i>=4:
   t.mouse.move(960,540)
   t.mouse.down()
   t.mouse.move(702,930 if i==4 else 1040)
  if i==5:t.keyboard.down("Space")
  t.wait_for_timeout(900)
  t.screenshot(path=str(out/(name+".jpg")),quality=96)
  sheet.paste(Image.open(out/(name+".jpg")).resize((544,306)),(i%2*544,i//2*306))
  print(name,t.evaluate("[qaCar.steer,qaCar.shiftTime]"),flush=True)
 t.keyboard.up("Space")
 t.mouse.up()
 sheet.save(out/"sheet.jpg",quality=96)
 print(errors[:2]);assert not errors
 b.close()
