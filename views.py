from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
 sheet=Image.new('RGB',(960,810))
 for i,(s,n) in enumerate([(185,'valley'),(322,'village'),(470,'tunnel'),(805,'turn'),(115,'high'),(0,'traffic')]):
  t=b.new_page(viewport=dict(width=1280,height=720))
  t.on('pageerror',lambda e:print(e))
  t.goto('http://localhost:5173/?s='+str(s))
  t.wait_for_selector('body[data-ready]',state='attached')
  if i<4:t.click('#weather')
  t.click('[data-mode=free]')
  if i==4:t.keyboard.press('l')
  t.wait_for_timeout(6700 if i==5 else 650)
  path='qa/'+n+'.jpg'
  t.screenshot(path=path,quality=95)
  sheet.paste(Image.open(path).resize((480,270)),(i%2*480,i//2*270))
  t.keyboard.press('Escape')
  t.reload()
  t.click('#resume',timeout=8000)
  assert t.locator('main').is_hidden()
  t.close()
 sheet.save('qa/views.jpg',quality=94)
 b.close()
