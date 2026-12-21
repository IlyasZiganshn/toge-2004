from pathlib import Path
from io import BytesIO
from math import sin
import json,sys,wave
from playwright.sync_api import sync_playwright
from PIL import Image
root=Path('qa')/'release133'
root.mkdir(parents=True,exist_ok=True)
remote=len(sys.argv)>1
url=sys.argv[1] if remote else Path("dist/Play.html").resolve().as_uri()
prefix="live" if remote else "offline"
def track(name,hz):
    data=BytesIO()
    with wave.open(data,'wb') as w:
        w.setparams((1,1,8000,0,'NONE','NONE'))
        w.writeframes(bytes(int(128+30*sin(i*hz*6.283/8000)) for i in range(8000*28)))
    return {"name":name+".wav","mimeType":"audio/wav","buffer":data.getvalue()}
with sync_playwright() as p:
    b=p.chromium.launch(channel="msedge",args=["--enable-unsafe-swiftshader"])
    t=b.new_page(viewport={"width":1440,"height":810},offline=not remote)
    t.set_default_timeout(12000)
    report={"errors":[],"target":url if remote else "dist/Play.html","edge":b.version}
    t.on("requestfailed",lambda r: print(r.url[:110],r.failure))
    t.on("pageerror",lambda e:report['errors'].append(str(e)))
    t.on("console",lambda m:report['errors'].append(m.text[:180]) if m.type=="error" else None)
    t.add_init_script("""const original=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(dest,...args){
      if(dest instanceof AudioDestinationNode){
        const a=this.context.createAnalyser();a.fftSize=2048;original.call(this,a);
        window.rms=()=>{const x=new Float32Array(2048);a.getFloatTimeDomainData(x);return Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)}
      }
      return original.call(this,dest,...args)
    }""")
    def shot(name):
        t.screenshot(path=str(root/(prefix+'-'+name+'.jpg')),quality=92)
    try:
        t.goto(url+'?qa=1&release=133#route=2004&weather=0',timeout=55000)
        t.wait_for_selector("body[data-ready]",state="attached",timeout=30000)
        report['entry']=t.locator("script[src]").first.get_attribute("src")
        t.click("#music")
        t.wait_for_function('window.rms && rms()>.004')
        report["fm"]=t.evaluate("rms()")
        t.click("#playPause")
        t.wait_for_function("rms()<.0015")
        report['paused']=t.evaluate("rms()")
        assert 'OFF' in t.inner_text('#radio')
        t.click("#next")
        t.wait_for_function("rms()>.004")
        assert 'ON' in t.inner_text('#radio')
        t.set_input_files('#files',[track('Haruna',330),track('Akagi',440)])
        t.wait_for_function("rms()>.01 && !document.querySelector('#seekBar').disabled")
        report["file"]=t.evaluate("rms()")
        t.fill("#seekBar","470")
        t.wait_for_function("document.querySelector('#seekCur').textContent.startsWith('0:1')")
        t.click('#shuffle')
        t.click('#next')
        assert "Akagi" in t.inner_text('#track')
        t.click('#repeat')
        assert t.get_attribute('#repeat','aria-pressed')=='true'
        shot("stereo")
        t.set_viewport_size({"width":390,"height":844})
        t.wait_for_timeout(450)
        shot("phone")
        t.click('#tone summary')
        t.click('[data-preset=bass]')
        shot('eq')
        t.click('#tone summary')
        t.set_viewport_size({"width":1440,"height":810})
        t.click('#removeTrack')
        assert "Haruna" in t.inner_text('#track')
        t.reload()
        t.wait_for_selector("body[data-ready]",state="attached",timeout=30000)
        t.click("#music")
        assert "Akagi" not in t.inner_text("#playlistChips")
        assert "Haruna" in t.inner_text('#track')
        t.wait_for_function("rms()>.01")
        t.keyboard.press("Escape")
        t.wait_for_function("rms()<.002")
        t.click("[data-mode=free]")
        t.wait_for_function("qaWipers.phase>.5")
        t.keyboard.down("w")
        t.wait_for_function("qaCar.s>9")
        t.keyboard.up("w")
        report['drive']=t.evaluate('({s:qaCar.s,mode:qaDrive.mode,hits:qaCar.hits,phase:qaWipers.phase})')
        t.click('#miniToggle')
        t.click('#miniPlay')
        assert t.inner_text('#miniPlay')=='▶'
        t.click('#miniPlay')
        t.fill('#miniVol','55')
        assert t.input_value('#volume')=='55'
        t.click('#miniNext')
        assert 'AFTER RAIN' in t.inner_text('#miniTitle')
        t.click('#miniPrev')
        assert 'Haruna' in t.inner_text('#miniTitle')
        shot('road')
        t.click('#miniToggle')
        t.keyboard.press('v')
        t.keyboard.press('v')
        t.wait_for_function('qaWipers.phase===0 && qaWipers.mode===0')
        t.keyboard.press('Escape')
        t.click('#weather')
        t.click('#resume')
        t.wait_for_timeout(1750)
        shot('day')
        assert not report['errors'],report['errors']
        report["passed"]=True
    finally:
        print(report)
        if not report.get("passed"):shot("error")
        (root/(prefix+'.json')).write_text(json.dumps(report,indent=2))
        b.close()
    sheet=Image.new("RGB",(512,864))
    for i,name in enumerate(['stereo','road','day']):
        sheet.paste(Image.open(root/(prefix+'-'+name+'.jpg')).resize((512,288)),(0,288*i))
    sheet.save(root/(prefix+'.jpg'),quality=93)
