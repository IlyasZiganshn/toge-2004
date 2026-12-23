"""Run from repository root with Edge, Playwright and Pillow. No source or asset extraction."""
import sys,json,hashlib,time
sys.stdout.reconfigure(encoding="utf8")
from pathlib import Path
build=Path(sys.argv[2] if len(sys.argv)>2 else "dist")
from playwright.sync_api import sync_playwright
from PIL import Image
ref="https://imperatoranton.github.io/severny-les/minus-34.html#rally=E1E0C212"
out=Path("qa/production-review") if len(sys.argv)<4 else Path(sys.argv[3])
out.mkdir(exist_ok=True,parents=True)
size=dict(width=1280,height=720)
mode=sys.argv[1]
remote=mode=="reference"
record=mode!="stills"
settings=dict(hud=mode=="hud",touringAssist=True,optics=False,fov=58,speedZoom=0,seatZ=8,seat=2,motion=100,mirrorsOn=True,radio=False,quality="1")
report=dict(mode=mode,settings=None if remote else settings,frames=[],errors=[])
if not remote:
 report["build"]=hashlib.sha256((build/"assets/portable.js").read_bytes()).hexdigest()
def capture(name):
 t.screenshot(path=str(out/(name+".jpg")),quality=94)
 state={} if remote else t.evaluate("({s:qaCar.s,x:qaCar.x,yaw:qaCar.yaw,v:qaCar.v,...qaDrive,time:qaTelemetry.time,weatherLabel:document.querySelector('#weather').textContent})")
 report["frames"].append(dict(file=name+".jpg",**state))
 (out/(mode+".json")).write_text(json.dumps(report,indent=2))
 print(name,state,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge")
 report["browser"]=b.version
 ctx=b.new_context(viewport=size,**(dict(record_video_dir=str(out/"raw"),record_video_size=size) if record else {}))
 t=ctx.new_page()
 t.on("pageerror",lambda e:report["errors"].append(str(e)))
 t.on("console",lambda m:report["errors"].append(m.text[:200]) if m.type=="error" else None)
 if remote:
  t.goto(ref,wait_until="commit",timeout=90000)
  t.get_by_text("Ехать без имени",exact=True).click(timeout=90000)
  t.wait_for_timeout(3500)
  print(t.locator("body").inner_text()[:900],flush=True)
  capture("ref-menu")
  t.get_by_text("Бесконечное ралли",exact=True).first.click(timeout=90000)
  t.wait_for_timeout(4500)
  print(t.locator("body").inner_text()[:700],flush=True)
  capture("ref-race")
  t.keyboard.press("h")
 else:
  t.add_init_script("localStorage.toge="+json.dumps(json.dumps(settings)))
  t.goto((build/"Play.html").resolve().as_uri()+"?qa=1&s=65#route=2004&weather=1")
  t.click("[data-mode=free]",timeout=60000)
  if not record:
   t.evaluate("qaCar.toggleEngine();qaTrafficFrozen=true")
   for name,s in [("wood",65),("open",210),("houses",350),("tunnel",505),("exit",592),("slope",690)]:
    t.evaluate("s=>qaCar.s=s",s)
    t.wait_for_timeout(1200)
    capture(name)
   for name in ["sunset","night","mist","rain"]:
    t.keyboard.press("Escape")
    t.click("#weather")
    t.click("#resume")
    t.wait_for_timeout(3800)
    capture(name)
 if record:
  capture(mode+"-start")
  t.keyboard.down("w")
  if remote:
   t.wait_for_timeout(2400)
   t.keyboard.up("w")
  for i in range(4):
   if remote and i:
    t.keyboard.down("w")
    t.wait_for_timeout(650)
    t.keyboard.up("w")
   t.wait_for_timeout(4450 if remote else 5100)
   capture(mode+"-"+str(i))
  t.keyboard.up("w")
 ctx.close()
 if record:
  t.video.save_as(str(out/(mode+".webm")))
  t.video.delete()
 b.close()
