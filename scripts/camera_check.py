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
 t.add_init_script("if(!localStorage.toge)localStorage.toge=JSON.stringify({hud:false,mirrorsOn:true,radio:false,optics:false,motion:0})")
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=93#route=2004&weather=1')
 t.click('[data-mode=free]')
 t.evaluate('qaCar.toggleEngine()')
 t.evaluate("qaTrafficFrozen=true")
 sheet=Image.new("RGB",(1088,918))
 poses=[("default",{},0,0),("lens",{"fov":58,"seatZ":5,"lookPitch":-1},0,0),("turn",{"seatZ":8,"lookPitch":0},.45,0),("lock",{},1,0),("shift",{},0,.23),("brake",{},-.65,0)]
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
  reading=t.evaluate("""()=>{
    const find=name=>qaScene.getObjectByName(name);
    const left=find("DriverLeftGrip"),right=find("DriverRightGrip");
    const position=o=>o.getWorldPosition(o.position.clone());
    const grip=(name,y,z)=>{const o=find(name);return o.localToWorld(o.position.clone().set(0,y,z))};
    const wheel=find("Wheel");
    const rim=hand=>{
      const p=wheel.worldToLocal(position(hand));
      return Math.hypot(p.z,Math.hypot(p.x,p.y)-.178)*1000;
    };
    return [rim(left),rim(right),position(left).distanceTo(grip("Selector",.213,0))*1000,
      position(left).distanceTo(grip("Handbrake",.073,-.18))*1000,find("DriverSeat").position.z];
  }""")
  print(name,reading,flush=True)
  if i in [0,1,2,3]:assert max(reading[:2])<1
  if i==4:assert reading[2]<10 and reading[1]<1
  if i==5:assert reading[3]<3 and reading[1]<1
  assert abs(reading[4]-(.05 if i==1 else .08))<.001
 t.keyboard.up("Space")
 t.mouse.up()
 sheet.save(out/"sheet.jpg",quality=96)
 t.evaluate("""()=>{const e=document.querySelector('#speedZoom');e.value=0;e.dispatchEvent(new Event('input'))}""")
 t.reload()
 t.wait_for_selector('[data-mode=free]')
 assert t.input_value('#speedZoom')=='0'
 print(errors[:2]);assert not errors
 b.close()
