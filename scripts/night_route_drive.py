"""Drive the real portable build via virtual gamepad. No changes to vehicle state."""
import argparse, json, statistics, time
from pathlib import Path
from playwright.sync_api import sync_playwright

p = argparse.ArgumentParser()
p.add_argument("entry")
p.add_argument("--web", required=True)
p.add_argument("--out", required=True)
p.add_argument("--max-wall", type=int, default=450)
p.add_argument("--finish", type=int, default=2000)
p.add_argument("--route-only", action="store_true", help="Minimal software-render profile for end-to-end flow")
o = p.parse_args()
out=Path(o.out);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=o.web,args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=b.new_page(viewport={'width':640,'height':360})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' and 'favicon' not in m.text else None)
    page.add_init_script("""(() => {
      try { localStorage.toge=JSON.stringify({quality:'.85',optics:true,mirrorsOn:false,hud:true,motion:0,radio:false,fov:64}); } catch {}
      const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
      const buttons=Array.from({length: 8},()=>({value:0,pressed:false,touched:false}));
      const pad={axes:[0,0,0,0], buttons};
      navigator.getGamepads=()=>{
        const c=window.qaCar, a=window.qaAngle;
        if (!c || !window.qaTestDriving) return [];
        const k=(a(c.s+6.5)-a(Math.max(0,c.s-1.5)))/8;
        const lean=Math.atan(2.62*k)*(1+0.017*c.v*c.v);
        const correction=(c.x+1.87)*(window.qaRouteOnly?0.24:0.15)+c.yaw*(window.qaRouteOnly?1.55:1.31)+c.lateral*0.065;
        const steering=clamp((lean-correction)/(0.026+0.31/(1+0.018*c.v*c.v)),-1,1);
        const dz=(+document.querySelector('#padDeadzone').value||0)*0.01;
        const curve=(+document.querySelector('#padCurve').value||120)*0.01;
        pad.axes[0]=Math.sign(steering)*(dz+(1-dz)*Math.pow(Math.abs(steering),1/curve));
        const target=clamp(Math.sqrt(3.8/Math.max(0.007,Math.abs(k))),10.5,window.qaRouteOnly?16:18);
        buttons[7].value=clamp((target-c.v)*0.4,0,1);
        buttons[6].value=clamp((c.v-target-0.7)*0.22,0,0.8);
        return [pad];
      };
    })();""")
    if o.route_only:
        page.add_init_script("window.qaRouteOnly=true")
    page.goto(Path(o.entry).resolve().as_uri()+"?qa=1#route=2004&weather=0",wait_until="domcontentloaded",timeout=85000)
    page.wait_for_selector("body[data-ready]",state="attached",timeout=90000)
    if o.route_only:
        page.evaluate("""(() => {
          const quality = document.querySelector('#quality');
          quality.value='.65'; quality.dispatchEvent(new Event('change'));
          document.querySelector('#optics').checked=false;
        })()""")
    assert float(page.locator('#quality').input_value())==(0.65 if o.route_only else 0.85)
    assert page.locator('#optics').is_checked() != o.route_only
    page.locator('[data-mode="sprint"]').click(timeout=35000)
    page.wait_for_function('!qaTelemetry.paused && qaDrive.weather===0 && qaDrive.mode==="sprint"',timeout=20000)
    if o.route_only:
        page.set_viewport_size({"width":240,"height":135})
    page.evaluate("""(() => {
      window.qaTestDriving=true; window.qaRouteSamples=[];
      let prev=performance.now(), lastS=-1;
      requestAnimationFrame(function tick(now){
        const c=qaCar,t=qaTelemetry;
        if(!t.paused&&t.time>=0&&c.s!==lastS){
          qaRouteSamples.push([Math.round(c.s*10)/10,Math.round(c.v*36)/10,c.hits,now-prev,c.x,c.yaw]);
          lastS=c.s;
        }
        prev=now;
        requestAnimationFrame(tick);
      });
    })()""")
    marks=[12,35,150,500,1000,1500,1990]
    deadline=time.monotonic()+o.max_wall
    while time.monotonic()<deadline:
        data=page.evaluate('({s:qaCar.s, speed:qaCar.v*3.6, time:qaTelemetry.time,hits:qaCar.hits,paused:qaTelemetry.paused,mode:qaDrive.mode,seed:qaDrive.seed})')
        if marks and data['s']>=marks[0]:
            first=marks.pop(0)
            page.screenshot(path=str(out/f"at-{first:04d}.png"),timeout=45000)
            print(json.dumps(data),flush=True)
        if data['s']>=o.finish or (data['paused'] and data['time']>0):
            if data['paused']:
                page.screenshot(path=str(out/'result.png'),timeout=45000)
            break
        time.sleep(0.6)
    rows=page.evaluate('qaRouteSamples')
    tr=sorted(row[3] for row in rows)
    result = page.locator('#record').text_content() if data['paused'] else None
    report={'profile': 'route-only' if o.route_only else '85%+optics','result': result,'final': data,'errors': errors,'renderFramesWithMovement':len(tr),'frameMsP50':round(statistics.median(tr),1) if tr else None,'frameMsP95':round(tr[int(len(tr)*0.95)],1) if tr else None,'trace':rows}
    (out/'drive.json').write_text(json.dumps(report))
    print(json.dumps({k:v for k,v in report.items() if k!='trace'}),flush=True)
    assert data['s']>=o.finish and not errors,report['final']
    if o.finish==2000:
        assert data['paused'] and data['mode']=='',data
    b.close()
