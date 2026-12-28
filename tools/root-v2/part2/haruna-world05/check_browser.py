"""Optional, actual browser smoke on an isolated loopback server; uses private temporary profile.
Requires Playwright and an installed Chromium/Chrome. No remote resource fallback and no audio capture.
"""
import argparse, functools, hashlib, importlib.util, json, sys, threading
from pathlib import Path
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit
from build_world05 import NAME,prefix,require,tree_hash

def run(root,exe,out,timeout):
    from playwright.sync_api import sync_playwright
    require(not out.exists(),'Use fresh proof directory');out.mkdir(parents=True)
    spec=importlib.util.spec_from_file_location('game_launcher',root/'launch_offline.py')
    launcher=importlib.util.module_from_spec(spec);spec.loader.exec_module(launcher)
    class Quiet(launcher.GameHandler):
        def log_message(self,*a):pass
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        port=server.server_port;url='http://127.0.0.1:'+str(port)+prefix(NAME)+'?qa=1'
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=str(exe),headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--mute-audio'])
                try:
                    ctx=browser.new_context(viewport={'width':800,'height':450},device_scale_factor=1,service_workers='block')
                    pg=ctx.new_page();pg.set_default_timeout(timeout*1000)
                    errors=[];bad=[];external=[];delivered=[]
                    def guard(route):
                        u=urlsplit(route.request.url)
                        if u.scheme in ('data','blob') or u.hostname=='127.0.0.1' and u.port==port:return route.continue_()
                        external.append(route.request.url);return route.abort()
                    ctx.route('**/*',guard)
                    pg.on('pageerror',lambda e:errors.append(str(e)))
                    pg.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
                    pg.on('response',lambda r:bad.append((r.status,urlsplit(r.url).path)) if r.status>=400 else delivered.append(urlsplit(r.url).path))
                    pg.goto(url,wait_until='domcontentloaded',timeout=timeout*1000)
                    button=pg.locator('#astraShakemachi')
                    button.wait_for(state='visible',timeout=timeout*1000)
                    pg.screenshot(path=str(out/'01-menu.png'),timeout=timeout*1000)
                    button.click(timeout=timeout*1000)
                    pg.wait_for_function('window.qaShakemachi?.active === true',timeout=timeout*1000)
                    pg.wait_for_function('window.qaShakemachi?.geometry?.arms?.length === 5 && window.qaShakemachi.arm!=null',timeout=timeout*1000)
                    start=pg.evaluate('window.qaShakemachi')
                    pg.screenshot(path=str(out/'02-native-road.png'),timeout=timeout*1000)
                    gl=pg.evaluate("""() => { const c=document.querySelector('#game'),g=c.getContext('webgl2');if(!g)return null;
                        const ext=g.getExtension('WEBGL_debug_renderer_info');return {version:g.getParameter(g.VERSION),renderer:ext&&g.getParameter(ext.UNMASKED_RENDERER_WEBGL),size:[c.width,c.height],lost:g.isContextLost()}}""")
                    require(gl and not gl['lost'] and all(n>0 for n in gl['size']), 'No live WebGL2 surface')
                    pg.keyboard.press('Escape');pg.wait_for_function('window.qaShakemachi?.paused',timeout=timeout*1000)
                    pg.locator('#astraRegionPanel').get_by_role('button',name='В меню').click()
                    pg.wait_for_function('window.qaShakemachi?.active === false',timeout=timeout*1000)
                    saved=pg.evaluate("JSON.parse(localStorage.getItem('toge.shakemachi.checkpoint.1'))")
                    require(saved and saved.get('version')==1,'No saved checkpoint')
                    require(not errors and not bad, 'Console/HTTP failures '+str(errors+bad)[:800])
                    require(not external,'Attempted external requests '+str(external))
                    require(any(s.endswith('lake/haruna-lake.json') for s in delivered),'Lake not loaded')
                    proof={'browser':browser.version,'headless':True,'realBrowserWebGL':True,'softwareRenderer':gl,'menuOpened':True,'activeRegion':start,'pauseExitAndSave':True,'noAudioCaptured':True,'HTTPRequestsFulfilled':len(delivered),'pageErrors':errors,'failedHTTP':bad,'external':external,'mirrorTree':tree_hash(root),
                        'scope':'Actual menu selection, WebGL2 region activation, pause and exit on a synthetic private profile. Not human driving, hardware visual signoff, FPS, Windows or Android certification.',
                        'screenshots':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(out.glob('*.png'))}}
                    (out/'browser.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(json.dumps(proof,ensure_ascii=False))
                except Exception as e:
                    (out/'failure.txt').write_text(str(e)+'\n'+repr(locals().get('errors',[]))+'\n'+repr(locals().get('bad',[])))
                    raise
                finally:browser.close()
        finally:server.shutdown()
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    for name in ('mirror','chromium','out'):ap.add_argument(name,type=Path)
    ap.add_argument('--timeout',type=int,default=150);a=ap.parse_args();run(a.mirror.resolve(),a.chromium.resolve(),a.out.resolve(),a.timeout)
