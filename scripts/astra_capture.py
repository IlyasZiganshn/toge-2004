"""Capture the actual game with the same route, viewport, control settings and weather. No synthetic scene."""
import argparse,json,threading,functools,os,base64
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
a=argparse.ArgumentParser();a.add_argument('dist');a.add_argument('out');a.add_argument('--browser',required=True);a.add_argument('--portable',action='store_true');a.add_argument('--only');o=a.parse_args()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
p=Path(o.dist).resolve();dest=Path(o.out);dest.mkdir(parents=True,exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=p));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=o.browser,args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for name,s,weather in ([('portable',32,1)] if o.portable else [('sugi-day',32,1),('sugi-rain',32,0),('rest-stop',183,2)]):
  if o.only and name!=o.only:continue
  page=b.new_page(viewport={'width':896,'height':504});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
  page.add_init_script("""localStorage.toge=JSON.stringify({quality:'.85',mirrorsOn:true,optics:true,radio:false,hud:false,motion:0,fov:64});window._seed=731;Math.random=()=>((_seed=(Math.imul(_seed,1664525)+1013904223)>>>0)/4294967296);""")
  base=(p/'Play.html').as_uri() if o.portable else 'http://127.0.0.1:'+str(server.server_port)+'/'
  page.goto(base+f'?qa=1&s={s}#route=2004&weather={weather}',wait_until='domcontentloaded',timeout=95000)
  page.wait_for_selector('body[data-ready]',state='attached',timeout=95000);page.locator('[data-mode="free"]').click(timeout=60000)
  page.wait_for_function('!qaTelemetry.paused',timeout=40000)
  page.wait_for_timeout(500)
  cdp=page.context.new_cdp_session(page)
  shot=cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':94,'captureBeyondViewport':False})
  (dest/(name+'.jpg')).write_bytes(base64.b64decode(shot['data']))
  info=page.evaluate('({s:qaCar.s,speed:qaCar.v,renderer:qaTelemetry, frame:document.querySelector("#game").width, count:qaScene.children.length, cameras:qaScene.children.flatMap(x=>x.children||[]).filter(x=>x.isPerspectiveCamera).map(x=>({name:x.name,p:x.position.toArray(),q:x.quaternion.toArray()})),models:qaScene.children.filter(x=>x.name.startsWith("Sugi")).map(x=>[x.name,x.count])})')
  print(name,info,errors,flush=True)
  if name in ('portable','sugi-rain'):
   page.keyboard.down('w');page.wait_for_function('s=>qaCar.s>s+1&&qaCar.v>.2',arg=s,timeout=75000);page.keyboard.up('w')
   info['driven']=page.evaluate('({s:qaCar.s,speed:qaCar.v,paused:qaTelemetry.paused})')
  (dest/(name+'.json')).write_text(json.dumps({'state':info,'errors':errors},indent=2))
  page.close()
  assert not errors,errors
 b.close()
