"""Prove audio samples reach the main WebAudio output after a normal click."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, sys

with sync_playwright() as w:
    b=w.chromium.launch(executable_path=sys.argv[2],args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=b.new_page(viewport={'width':640,'height':360})
    page.on('pageerror',lambda e:print('pageerror:',e,flush=True))
    page.add_init_script("""(() => {
      localStorage.toge=JSON.stringify({quality:'.65',optics:false,mirrorsOn:false,radio:true});
      localStorage.station='0';
      localStorage.volume='.75';
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(dest,...args){
        if (dest instanceof AudioDestinationNode) {
          const a=this.context.createAnalyser(); a.fftSize=2048;
          connect.call(this,a);
          window.qaAudio=()=> {
            const buf=new Float32Array(a.fftSize); a.getFloatTimeDomainData(buf);
            return {state:this.context.state, rms:Math.sqrt(buf.reduce((n,v)=>n+v*v,0)/buf.length)};
          };
        }
        return connect.call(this,dest,...args);
      };
    })()""")
    page.goto(Path(sys.argv[1]).resolve().as_uri()+"?qa=1#route=2004&weather=0",wait_until="domcontentloaded",timeout=85000)
    page.wait_for_selector("body[data-ready]",state="attached",timeout=90000)
    page.locator('#music').click(timeout=35000)
    page.wait_for_function("window.qaAudio && qaAudio().state==='running' && qaAudio().rms>0.008",timeout=55000)
    on=page.evaluate("qaAudio()")
    page.locator('#playPause').click(timeout=35000)
    page.wait_for_function("qaAudio().rms<0.0015",timeout=30000)
    off=page.evaluate("qaAudio()")
    print(json.dumps({'fm':on,'paused':off}),flush=True)
    b.close()
