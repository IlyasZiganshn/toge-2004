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
 t.add_init_script('localStorage.toge=JSON.stringify({quality:1,hud:false,mirrorsOn:true,radio:false,optics:false,motion:0,fov:64,seat:0,seatZ:0})')
 t.add_init_script('''const raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>f.toString().includes("pacenote")&&window.lock?window.advance=f:raf(f);
 window.go=n=>{while(n-->0)advance(sim+=1000/15)}''')
 t.goto(Path('dist/Play.html').resolve().as_uri()+'?qa=1&s=40#route=2004&weather=0')
 t.wait_for_selector('body[data-ready]',state='attached')
 t.evaluate('window.lock=true')
 t.wait_for_function('!!window.advance',timeout=4500)
 t.evaluate('''()=>{document.querySelector('[data-mode=free]').click();qaCar.toggleEngine();window.sim=performance.now()}''')
 for label,n in [('far',10),('approach',82),('near',17)]:
  t.evaluate('n=>go(n)',n)
  t.screenshot(path=str(out/(label+'.png')))
  Image.open(out/(label+'.png')).crop((420,330,1500,660)).save(out/(label+'-road.png'))
  print(label,t.evaluate('[qaCar.s,qaTelemetry.time,document.querySelector("#game").width]'),flush=True)
 t.keyboard.press('Escape')
 t.locator('#weather').click()
 t.locator('#resume').click()
 t.evaluate("sim=performance.now();go(5)")
 t.screenshot(path=str(out/'damp.png'))
 Image.open(out/'damp.png').crop((420,330,1500,660)).save(out/'damp-road.png')
 t.evaluate("qaProbe=false;go(1)")
 t.screenshot(path=str(out/'no-probe.png'))
 t.evaluate("window.lock=false;advance(performance.now())")
 for enabled in [False,True]:
  t.evaluate("x=>window.qaProbe=x",enabled)
  stats=t.evaluate("""async()=>{
  const next=()=>new Promise(r=>requestAnimationFrame(r));
  await next();const samples=[];
  let prev=await next();
  for(let i=0;i<60;i++){const now=await next();samples.push(now-prev);prev=now}
  const ctx=document.getElementById("game").getContext("webgl2");
  const ext=ctx.getExtension("WEBGL_debug_renderer_info");
  return {samples,device:ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown",mean:samples.reduce((a,b)=>a+b,0)/samples.length};
 }""")
  print(enabled,stats['device'],stats['mean'])
  (out/('timings-'+str(enabled)+'.json')).write_text(json.dumps(stats))
 print(errors[:2]);assert not errors
 b.close()
