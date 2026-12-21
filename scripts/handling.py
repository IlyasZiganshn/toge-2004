from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
root=Path("qa/release140")
root.mkdir(parents=True,exist_ok=True)
mode="live" if len(sys.argv)>1 else "offline"
url=sys.argv[1] if mode=="live" else Path("dist/Play.html").resolve().as_uri()
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge")
 t=b.new_page(viewport=dict(width=1440,height=810),offline=mode=="offline")
 errors=[]
 t.on("pageerror",lambda e:errors.append(str(e)))
 t.on("requestfailed",lambda r:print(r.failure,r.url[:120]))
 t.goto(url+"?qa=1&v=140#route=2004&weather=0",timeout=65000)
 t.wait_for_selector('body[data-ready]',state="attached",timeout=35000)
 results=dict(entry=t.locator('script[src]').first.get_attribute('src'),errors=errors)
 assert not t.is_checked('#assist')
 def capture(name):
  results[name]=t.evaluate("""()=>({s:qaCar.s,kmh:Math.hypot(qaCar.v,qaCar.lateral)*3.6,display: Number(document.querySelector('#hudSpeed').textContent),gear:qaCar.displayedGear,hud:document.querySelector('#hudGear').textContent,rpm:qaCar.rpm,hits:qaCar.hits,steer:qaCar.steer})""")
  t.screenshot(path=str(root/(mode+'-'+name+'.jpg')),quality=91)
 t.click('[data-mode=free]')
 t.keyboard.down('s')
 t.wait_for_function('qaCar.s< -1')
 capture('reverse')
 t.keyboard.up('s')
 assert results['reverse']['hud']=='R' and 0<results['reverse']['display']<14
 t.keyboard.down('w')
 t.wait_for_function('qaCar.v>4')
 t.keyboard.press('t')
 t.keyboard.down('d')
 t.wait_for_function('qaCar.steer>.45')
 t.keyboard.up('d')
 t.keyboard.press('e')
 t.wait_for_function('qaCar.displayedGear===2 && qaCar.shiftTime===0')
 capture('shift')
 t.keyboard.up('w')
 assert results['shift']['hud']=='2'
 assert abs(results['shift']['display']-results['shift']['kmh'])<4
 # Replay a repeatable entry into a wet right bend at 54 km/h, on a real segment with similar curvature.
 t.evaluate("""()=>{
 const c=qaCar;
 let s=0;
 for(let k=100;k<1900;k++){
  const curve=(qaAngle(k+16)-qaAngle(k))/16;
  if(Math.abs(curve-.018)<.00065){s=k;break}
 }
 const step=c.step.bind(c);
 Object.assign(c,{s,v:15,x:-2,gear:2,auto:false,yaw:0,yawRate:0,lateral:0,steer:0,throttle:0,rpm:3750,ax:0,ay:0,rail:0,hits:0,shiftTime:0,brakePressure:0});
 c.wheels.forEach(w=>w.omega=15/.318);
 window.phase=0;window.stopAt=120;
 c.step=(dt,g,b,r,h,wet,k,grade)=>{
  if(phase>=stopAt)return;
  const i=phase++;
  step(dt,i<76?.08:i<126?.88:.34,0,i<82?.94:i<153?-.72:.4,i>=20&&i<76,wet,k,grade);
 };
 }""")
 t.wait_for_function('phase===120')
 capture('slide')
 results['angle']=t.evaluate('Math.atan2(qaCar.lateral,qaCar.v)*180/Math.PI')
 t.evaluate('window.stopAt=210')
 t.wait_for_function('phase===210')
 capture('recover')
 results['exit']=t.evaluate('Math.atan2(qaCar.lateral,qaCar.v)*180/Math.PI')
 print(results)
 assert not errors and abs(results['angle'])>10 and abs(results['exit'])<5 and not results['recover']['hits']
 (root/(mode+'.json')).write_text(json.dumps(results,indent=2))
 b.close()
