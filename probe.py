from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
 for name,source in [('full',''),('lighting','scene.traverse(o=>{if(o.isSpotLight)o.visible=false})'),('glass','rain=null'),('interior','rig.children.filter(o=>!o.isCamera&&!o.isSpotLight).forEach(o=>o.visible=false)'),('full2','')]:
  t=b.new_page(viewport=dict(width=1920,height=1080))
  t.on('pageerror',lambda e:print(str(e)[:150],flush=True))
  def edit(r):
   a=r.fetch()
   s=a.text().replace('renderer.render(scene, camera);',('' if name=='glass' else source)+';renderer.render(scene, camera);')
   if name=='glass':s=s.replace('rain(dt,','false&&rain(dt,')
   r.fulfill(response=a,body=s)
  t.route('**/src/main.ts*',edit)
  t.goto('http://localhost:5173/')
  t.click('[data-mode=free]',timeout=15000)
  t.wait_for_timeout(800)
  print(name,t.evaluate("""()=>new Promise(resolve=>{let a=[];function f(t){a.push(t);if(t-a[0]>2200)resolve((a.length-1)*1000/(t-a[0]));else requestAnimationFrame(f)}requestAnimationFrame(f)})"""),flush=True)
  t.close()
 b.close()
