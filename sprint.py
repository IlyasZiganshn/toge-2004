"""Accelerated sprint smoke test. Synthetic frame clock, unsuitable for FPS tests."""
from playwright.sync_api import sync_playwright
import sys

driver = """
function pilot(car, angle){
 const {s,x,yaw,v,yawRate}=car
 const ahead=s+v*.38
 const curvature=angle(ahead+.5)-angle(ahead-.5)
 const maxAngle=.034+.48/(1+.032*v*v)
 const feed=(2.55+.003*v*v)*curvature
 const feedback= .065*(x+1.65)+.72*yaw+.105*(yawRate-v*curvature)
 const axis=Math.max(-1,Math.min(1,(feed-feedback)/maxAngle))
 const gas=Math.max(0,Math.min(1,.12+.4*(12.5-v)))
 const brake=Math.min(1,Math.max(0,.28*(v-13)))
 return {axes:[axis],buttons:{6:{value:brake},7:{value:gas}}}
}
const raf=window.requestAnimationFrame.bind(window);
let sim=performance.now();
window.requestAnimationFrame=f=>raf(()=>f(sim+=145));
window.pilotActive=false;
window.deviation=0;
Object.defineProperty(navigator,'getGamepads',{value:()=>{
 const c=typeof window.qaCar==='function'?window.qaCar():window.qaCar
 if(!window.pilotActive || !c || !window.qaAngle) return []
 window.deviation=Math.max(window.deviation,Math.abs(c.x+1.65))
 return [pilot(c,window.qaAngle)]
}})
"""

with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
    t=b.new_page(viewport=dict(width=960,height=540))
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.add_init_script(driver)
    t.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:4173/?qa=1&seed=2004')
    t.wait_for_selector('body[data-ready]',state='attached')
    assert t.evaluate("!!window.qaCar && typeof window.qaAngle==='function'"), 'Missing QA telemetry'
    t.evaluate("window.pilotActive=true")
    t.click('[data-mode=sprint]')
    event_id=t.evaluate("qaDrive.eventId")
    t.wait_for_function("document.querySelector('#record').dataset.finished==='1'",timeout=420000)
    report=t.evaluate("""()=>{
       const {hits,s}=typeof qaCar==='function'?qaCar():qaCar
       return {hits,s,deviation:window.deviation,record:document.querySelector('#record').textContent}
    }""")
    print(report,flush=True)
    t.screenshot(path='qa/finish.jpg')
    assert report['s']>=2000 and report['hits']==0 and report['deviation']<1.2
    t.click("#history")
    t.click("#ranking")
    t.wait_for_selector("#rows span")
    assert "#1" in t.inner_text("#rows")
    t.screenshot(path="qa/records.jpg")
    t.reload()
    t.wait_for_selector('body[data-ready]',state='attached')
    assert t.locator('#record').inner_text().strip()
    trace=t.evaluate("""eventId=>new Promise((resolve,reject)=>{
        const req=indexedDB.open('keyval-store')
        req.onerror=()=>reject(req.error)
        req.onsuccess=()=>{
          const db=req.result
          const read=db.transaction('keyval').objectStore('keyval').get('ghost'+eventId)
          read.onerror=()=>reject(read.error)
          read.onsuccess=()=>{
            const a=read.result||[]
            resolve({length:a.length,end:a.at(-1)?.[0]})
            db.close()
          }
        }
    })""",event_id)
    print(trace,flush=True)
    assert trace['length']>1000 and trace['end']>1997
    # Second start remains stationary so the best ghost moves into view.
    t.click('[data-mode=sprint]')
    t.wait_for_function("parseFloat(document.querySelector('#hud').textContent.split('KM')[1])>3.3")
    t.screenshot(path='qa/ghost.jpg')
    b.close()
    assert not errors,errors
