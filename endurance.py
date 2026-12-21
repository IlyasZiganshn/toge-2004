"""Real-time Edge endurance test. The virtual gamepad does not alter time."""
from pathlib import Path
import sys,json,time,statistics,math
from playwright.sync_api import sync_playwright
duration=int(sys.argv[1]) if len(sys.argv)>1 else 1800
js=Path("sprint.py").read_text("utf-8-sig").split('driver = """')[1].split('"""')[0]
js=js[:js.index('const raf=')]+js[js.index('window.pilotActive='):]
assert 'requestAnimationFrame' not in js
file=Path("qa/endurance.json" if duration>=1800 else "qa/short-run.json")
report=dict(target=duration,rows=[],errors=[])
with sync_playwright() as p:
 b=p.chromium.launch(channel="msedge",args=['--enable-unsafe-swiftshader','--enable-precise-memory-info'])
 t=b.new_page(viewport=dict(width=1920,height=1080))
 t.on("pageerror",lambda e:report['errors'].append(str(e)))
 t.on("console",lambda m:report['errors'].append(m.text) if m.type=='error' else None)
 t.add_init_script(js)
 t.goto(Path("dist/Play.html").resolve().as_uri()+'?qa=1&seed=2004')
 t.wait_for_selector("body[data-ready]",state="attached")
 report['edge']=b.version
 report['device']=t.evaluate("""()=>{let gl=document.querySelector('#game').getContext('webgl2')
 return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),gl.drawingBufferWidth,gl.drawingBufferHeight]}""")
 t.evaluate('window.pilotActive=true')
 t.click('[data-mode=endless]')
 t.evaluate("""()=>{window.framesMs=[];let last=0;function tick(t){
 if(last)window.framesMs.push(t-last);last=t;requestAnimationFrame(tick)}requestAnimationFrame(tick)}""")
 start=time.monotonic()
 while True:
  remaining=duration-(time.monotonic()-start)
  if remaining<=0:break
  t.wait_for_timeout(max(1,min(30000,math.ceil(remaining*1000))))
  sample=t.evaluate("""()=>({...qaTelemetry,heap:performance.memory.usedJSHeapSize,dist:qaCar.s,hits:qaCar.hits,deviation:window.deviation,ms:framesMs.splice(0)})""")
  ms=sample.pop('ms')
  sample.update(elapsed=round(time.monotonic()-start,2),frames=len(ms),frameTime=sum(ms),fps=round(len(ms)*1000/sum(ms),2),p95=round(sorted(ms)[int(.95*len(ms))],2),worst=max(ms))
  report['rows'].append(sample)
  file.write_text(json.dumps(report,indent=2))
  print(sample['elapsed'],round(sample['dist']),sample['fps'],sample['hits'],flush=True)
  if sample["paused"] or report["errors"]:raise RuntimeError(report["errors"])
  if duration-sample['elapsed']<.05:break
 report['fps']=round(1000*sum(r["frames"] for r in report["rows"])/sum(r["frameTime"] for r in report["rows"]),2)
 file.write_text(json.dumps(report,indent=2))
 t.screenshot(path=str(file.with_suffix(".jpg")))
 b.close()
 assert not report["errors"] and sample['dist']>duration*10 and sample['hits']==0
