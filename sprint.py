from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport=dict(width=960,height=540))
 t.on('pageerror',lambda e: print(e))
 # Accelerate simulation only. Never use for frame measurements.
 t.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
 let sim=performance.now();
 window.requestAnimationFrame=f=>raf(()=>f(sim+=145));""")
 t.goto('http://localhost:4173/')
 t.click('[data-mode=sprint]')
 t.keyboard.down('w')
 t.wait_for_function("document.querySelector('#record').textContent.includes('FINISH')",timeout=150000)
 t.keyboard.up('w')
 print(t.locator('#record').inner_text())
 t.screenshot(path='qa/finish.jpg')
 t.reload()
 t.wait_for_selector('body[data-ready]',state='attached')
 assert 'BEST' in t.locator('#record').inner_text()
 t.click('[data-mode=sprint]')
 t.wait_for_function("parseFloat(document.querySelector('#hud').textContent.split('KM')[1])>3.3")
 t.screenshot(path='qa/ghost.jpg')
 b.close()

