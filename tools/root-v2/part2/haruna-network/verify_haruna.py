"""Verify the assembled runnable mirror over real loopback HTTP (not WebGL QA)."""
import argparse
import hashlib
from functools import partial
from html.parser import HTMLParser
from http.server import ThreadingHTTPServer
import importlib.util
import json
from pathlib import Path
import re
import subprocess
from threading import Thread
from urllib.parse import urljoin, urlsplit
from urllib.request import ProxyHandler,build_opener

from build_haruna import NAME,BASE,ENTRY,PINS,blob

def require(condition, description):
    if not condition: raise ValueError(description)

class HTML(HTMLParser):
    def __init__(self):
        super().__init__();self.modules=[];self.links=[]
    def handle_starttag(self, tag, attrs):
        d=dict(attrs)
        if tag=='script' and d.get('type')=='module' and d.get('src'):self.modules.append(d['src'])
        if tag=='a' and d.get('href'):self.links.append(d['href'])

def tree_hash(folder):
    """SHA-256 of sorted relative file path NUL size NUL file SHA-256 LF."""
    digest=hashlib.sha256(); n=0
    for path in sorted(folder.rglob('*'),key=lambda p:p.relative_to(folder).as_posix()):
        if path.is_file():
            data=path.read_bytes(); rel=path.relative_to(folder).as_posix()
            digest.update((rel+'\0'+str(len(data))+'\0'+hashlib.sha256(data).hexdigest()+'\n').encode());n+=1
    return {'files':n,'sha256':digest.hexdigest()}

def audit(mirror):
    # Load the handler actually distributed in this build.
    path=mirror/'launch_offline.py'
    spec=importlib.util.spec_from_file_location('tested_launcher',path)
    launcher=importlib.util.module_from_spec(spec);spec.loader.exec_module(launcher)
    class Quiet(launcher.GameHandler):
        def log_message(self,*args):pass
    route=launcher.entry(mirror,NAME)
    require(NAME in (mirror/'Launch-TOGE.cmd').read_text(),'Windows launcher points to wrong snapshot')
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(mirror))) as server:
        worker=Thread(target=server.serve_forever,daemon=True);worker.start()
        http=build_opener(ProxyHandler({}))
        def fetch(p):
            u=urlsplit(p)
            require(not u.netloc and not u.scheme and p.startswith('/toge-2004/preview/'),'not a local game URL: '+p)
            with http.open('http://127.0.0.1:'+str(server.server_port)+p,timeout=12) as r:
                require(r.status==200,'bad response: '+p)
                return r.read(),r.headers.get_content_type()
        try:
            page,ct=fetch(route);require(ct=='text/html','unexpected page MIME')
            html=HTML();html.feed(page.decode())
            require(len(html.modules)==1 and html.modules[0].startswith(route+'assets/game-shakemachi-'),'wrong HTML bootstrap')
            entry=html.modules[0];idx,_=fetch(route+'asset-origins.json');meta=json.loads(idx)
            require((meta['logicalSnapshot'],meta['immutableBase'],meta['immutableEntryBlob'])==(NAME,BASE,PINS[ENTRY]),'wrong manifest parent')
            index={}
            for item in meta['resources'].values():
                url=item['url'];sig=(item['bytes'],item['gitBlob'])
                if url in index:require(index[url]==sig,'conflicting manifest: '+url);continue
                payload,_=fetch(url);require((len(payload),blob(payload))==sig,'asset mismatch: '+url)
                index[url]=sig
            require(entry in index and index[entry][1][:16] in entry,'wrong content-addressed entry')
            # All local .mjs static imports (including transitive ESM) of the actual bootstrap.
            todo=[entry];modules=set()
            while todo:
                url=todo.pop()
                if url in modules:continue
                require(url in index,'unindexed dependency: '+url)
                js,mime=fetch(url);require(mime in ['application/javascript','text/javascript'],'bad JS MIME: '+url)
                subprocess.run(['node','--input-type=module','--check','-'],input=js,check=True)
                modules.add(url)
                for ref in re.findall(rb'\b(?:from\s*|import\s*|import\s*\(\s*)["\'](\./[^"\'\n]*?\.mjs)["\']',js):
                    todo.append(urljoin(url,ref.decode()))
            for f in ['haruna-runtime.mjs','haruna-network.mjs','astra-part2-route.mjs','astra-fuel.mjs']:
                require(route+'assets/'+f in modules,'missing active dependency: '+f)
            need=['haruna-road.json','terrain-grid.json','osm-snapshot.json','cop-dem-crop.json','derive.py','DATA-LICENCES.md','COPERNICUS-NOTICE.txt']
            for f in need:
                require(route+'assets/'+f in index,'missing data/notice: '+f)
            license=fetch(route+'assets/DATA-LICENCES.md')[0].decode()
            require('opendatacommons.org/licenses/odbl/1-0' in license and 'OpenStreetMap contributors' in license,'missing ODbL notice')
            legal=route+'credits/COPERNICUS-NOTICE.txt';require(legal in html.links and legal in index,'missing credit link')
            for notice in [legal,route+'assets/COPERNICUS-NOTICE.txt']:
                content=fetch(notice)[0].decode()
                require(all(s in content for s in ['Article 6(b)','Article 6(c)','не несут ответственности']),'missing elevation terms: '+notice)
            for i in range(3):
                f=route+f'assets/shakemachi-frontage-lod{i}.glb';require(f in index,'missing frontage LOD');b,_=fetch(f)
                require(b[:8]==b'glTF\x02\x00\x00\x00' and len(b)==int.from_bytes(b[8:12],'little'),'bad GLB: '+f)
            return {'route':route,'inputPins':PINS,'candidateEntry':entry[len(route):],
                    'entryBlob':index[entry][1],'manifestBlob':blob(idx),'networkBlob':index[route+'assets/haruna-network.mjs'][1],
                    'runtimeBlob':index[route+'assets/haruna-runtime.mjs'][1],'indexedUniqueHTTP200':len(index),
                    'bootstrapAndLocalESMSyntaxChecks':len(modules),'threeValidGLBHeaders':True,
                    'attributionAndSourceFiles':True,'browserOrGPUSignoff':False}
        finally:server.shutdown();worker.join(timeout=5)

if __name__=='__main__':
    import sys
    sys.dont_write_bytecode=True  # do not create pycache in the shipped mirror
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('mirror',type=Path);cli.add_argument('overlay',type=Path)
    a=cli.parse_args();r=audit(a.mirror.resolve());r['overlayTree']=tree_hash(a.overlay);r['mirrorTree']=tree_hash(a.mirror)
    print(json.dumps(r,ensure_ascii=False,sort_keys=True,indent=2))
