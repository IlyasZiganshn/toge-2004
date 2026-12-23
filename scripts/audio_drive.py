"""Record the actual game mixer after its limiter, with the stereo off."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import numpy as np,sys,base64,json,wave
out=Path('qa')/sys.argv[1]
out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--autoplay-policy=no-user-gesture-required'])
 t=b.new_page(viewport={'width':1280,'height':720})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
 t.add_init_script("""localStorage.toge=JSON.stringify({radio:false,hud:true,mirrorsOn:false,quality:'.65',optics:false,touringAssist:true});
 window.chunks=[];window.log=[];
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(target,...args){
  if(target instanceof AudioDestinationNode && this instanceof DynamicsCompressorNode && !window.tap){
    const c=this.context;window.rate=c.sampleRate;window.tap=c.createScriptProcessor(4096,2,2);
    tap.onaudioprocess=e=>{
      const data=new Float32Array(8192);
      for(let ch=0;ch<2;ch++){const input=e.inputBuffer.getChannelData(ch);for(let i=0;i<4096;i++)data[i*2+ch]=input[i]}
      chunks.push(btoa(String.fromCharCode(...new Uint8Array(data.buffer))));
    };
    connect.call(this,tap);connect.call(tap,target);
  }
  return connect.call(this,target,...args);
 };
 """)
 t.goto(Path(sys.argv[2] if len(sys.argv)>2 else 'dist/Play.html').resolve().as_uri()+'?qa=1&s=335#route=2004&weather=1')
 t.click('[data-mode=free]')
 t.wait_for_function('window.chunks.length>4',timeout=12000)
 t.evaluate("""setInterval(()=>{let c=qaCar;log.push([chunks.length*4096/rate,c.rpm,c.v,c.gear,c.throttle,c.engine,c.ignition?.phase,c.engineTorque,c.boost,c.hits,qaTelemetry.time])},100)""")
 def wait(n):t.wait_for_timeout(n)
 wait(1200)
 t.keyboard.press('i')
 wait(1500)
 t.keyboard.press('i')
 wait(2800)
 if 'manual' in sys.argv:
  t.keyboard.press('n')
  t.wait_for_function('qaCar.displayedGear===-1')
  t.keyboard.down('w')
  t.wait_for_function('qaCar.rpm>5200')
  assert t.evaluate('Math.abs(qaCar.v)<.2 && qaCar.clutchTorque===0')
  t.screenshot(path=str(out/'neutral.jpg'))
  t.keyboard.up('w')
  wait(1400)
  t.keyboard.down('Shift')
  wait(300)
  t.keyboard.press('e')
  t.wait_for_function('qaCar.gear===1 && qaCar.shiftTime===0')
  t.keyboard.up('Shift')
  wait(400)
 t.keyboard.down('w')
 wait(6500)
 t.keyboard.up('w')
 wait(1200)
 t.keyboard.down('s')
 wait(1500)
 t.keyboard.up('s')
 t.evaluate('tap.onaudioprocess=null')
 rate,log,total=t.evaluate('[rate,log,chunks.length]')
 raw=b''.join(base64.b64decode(c) for start in range(0,total,32) for c in t.evaluate('n=>chunks.slice(n,n+32)',start))
 x=np.frombuffer(raw,dtype=np.float32).reshape((-1,2))
 assert np.isfinite(x).all()
 with wave.open(str(out/'drive.wav'),'wb') as w:
  w.setparams((2,2,rate,0,'NONE','NONE'))
  w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
 stats=dict(rate=rate,seconds=len(x)/rate,peak=float(abs(x).max()),clipped=int((abs(x)>=1).sum()),rms=float(np.sqrt(np.mean(x*x))),stereo=float(np.std(x[:,0]-x[:,1])),rpm=max(a[1] for a in log),kmh=max(a[2] for a in log)*3.6,errors=errors)
 print(stats)
 (out/'metrics.json').write_text(json.dumps(stats,indent=2))
 (out/'trace.json').write_text(json.dumps(log))
 assert stats["clipped"]==0 and stats["rms"]>0.002
 assert not errors
 b.close()
