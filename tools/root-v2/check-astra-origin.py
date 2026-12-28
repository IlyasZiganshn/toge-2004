"""Verify same-origin storage after real launcher + Edge restarts, using a disposable profile.
Isolates persistence of the container; does not claim validation of every game save field."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import Popen, PIPE, STDOUT
import sys, time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

def open_server(mirror,port):
    proc=Popen([sys.executable,'-u',str(mirror/'launch_offline.py'),str(mirror),'root-v2-astra','--no-open','--port',str(port)],stdout=PIPE,stderr=STDOUT,text=True,errors='replace')
    try:
        for i in range(80):
            if proc.poll() is not None:raise RuntimeError('Dedicated test port unavailable: '+proc.stdout.read()[-850:])
            try:
                with urlopen(f'http://127.0.0.1:{port}/toge-2004/preview/root-v2-astra/',timeout=1) as r:
                    if b'game-foundation-' not in r.read():raise ValueError('Wrong entry')
                return proc
            except OSError:time.sleep(.1)
        raise RuntimeError('Launcher did not start')
    except BaseException:
        proc.terminate();proc.wait();raise

def main(mirror,port):
    with TemporaryDirectory(prefix='toge-origin-') as profile, sync_playwright() as pw:
        for attempt in range(2):
            proc=open_server(mirror,port)
            try:
                ctx=pw.chromium.launch_persistent_context(profile,channel='msedge',headless=True,args=['--disable-gpu'])
                try:
                    page=ctx.pages[0] if ctx.pages else ctx.new_page()
                    # A local text document on the game origin, no second WebGL workload.
                    page.goto(f'http://127.0.0.1:{port}/toge-2004/preview/root-v2-11/LICENSES.md')
                    result=page.evaluate("""async (write)=>{
                        const db=await new Promise((res,rej)=>{const req=indexedDB.open('__astra_launcher_probe',1);req.onupgradeneeded=()=>req.result.createObjectStore('state');req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error);});
                        if(write){localStorage.setItem('astra-probe','chainage321');await new Promise((res,rej)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(321,'chainage');tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
                        const value=await new Promise((res,rej)=>{const r=db.transaction('state').objectStore('state').get('chainage');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
                        db.close(); return [localStorage.getItem('astra-probe'),value,location.origin];
                    }""",attempt==0)
                    assert result==['chainage321',321,f'http://127.0.0.1:{port}'],result
                finally:ctx.close()
            finally:
                proc.terminate();proc.wait(timeout=8)
    print('PASS: fixed-origin localStorage and IndexedDB persisted across two launcher and browser restarts (disposable profile).')
if __name__=='__main__':
    main(Path(sys.argv[1]).resolve(),int(sys.argv[2]) if len(sys.argv)>2 else 19304)

