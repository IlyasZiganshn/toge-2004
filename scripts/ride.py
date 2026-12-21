from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
out=Path('qa/release132')
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 t=b.new_page(viewport=dict(width=1280,height=720))
 t.on('console',lambda m:print(m.text[:100]) if 'Motor' in m.text else None)
 t.on('pageerror',lambda e:print(str(e)))
 t.add_init_script("""const orig=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(d,...args){
 if(d instanceof AudioDestinationNode){
 const capture=this.context.createScriptProcessor(4096,2,2);
 window.chunks=[];window.rate=this.context.sampleRate;
 capture.onaudioprocess=e=>{if(window.chunks.length<105)window.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)))};
 orig.call(this,capture);orig.call(capture,d);
 const a=this.context.createAnalyser();a.fftSize=8192;orig.call(this,a)
 window.level=()=>{const x=new Float32Array(8192);a.getFloatTimeDomainData(x);
 const f=new Float32Array(4096);a.getFloatFrequencyData(f);
 return [Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length),Math.max(...f.slice(15,140)),Math.max(...x)]}}
 return orig.call(this,d,...args)};localStorage.toge=JSON.stringify({radio:false});localStorage.togeAudio=JSON.stringify({rain:0,ambience:0,tires:0})""")
 t.goto((sys.argv[2] if len(sys.argv)>2 else Path("dist/Play.html").resolve().as_uri())+'?qa=1#route=2004&weather=0')
 t.click('[data-mode="free"]')
 def sample():
  return t.evaluate('''()=>[...level(),qaCar.s,qaCar.x,qaCar.v*3.6,qaCar.hits,qaCar.rpm].map(n=>+n.toFixed(4))''')
 t.wait_for_timeout(1100)
 data=[sample()]
 t.keyboard.press('i');t.wait_for_timeout(900);data.append(sample())
 t.keyboard.press('i');t.wait_for_timeout(600)
 t.keyboard.down('w')
 for i in range(16):
  if i in [3,7]:t.keyboard.down('a' if i==3 else 'd');t.wait_for_timeout(125);t.keyboard.up('a' if i==3 else 'd')
  t.wait_for_timeout(875 if i in [3,7] else 1000)
  data.append(sample())
  if i==5:t.screenshot(path=str(out/(sys.argv[1]+'.jpg')))
 import wave,base64
 with wave.open(str(out/(sys.argv[1]+'.wav')),'wb') as w:
  w.setparams((1,2,t.evaluate('rate'),0,'NONE','NONE'))
  for i in range(t.evaluate('chunks.length')):
   w.writeframes(base64.b64decode(t.evaluate('''i=>btoa(String.fromCharCode(...new Uint8Array(Int16Array.from(chunks[i],x=>x*32767).buffer)))''',i)))
 t.keyboard.up("w")
 t.evaluate("qaCar.step = () => {}")
 for i,phase in enumerate([0,.23,.46]):
  t.evaluate('''phase=>{qaCar.auto=false;qaCar.v=0;qaCar.steer=.13;qaCar.gear=2;qaCar.previousGear=1;qaCar.shiftTime=phase}''',phase)
  t.wait_for_timeout(35)
  t.screenshot(path=str(out/(sys.argv[1]+str(i)+'.jpg')))
 print(data[:5],data[-1])
 (out/(sys.argv[1]+'.json')).write_text(json.dumps(data))
 b.close()
