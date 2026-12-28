"""Exercise the real portable HTTP entrypoint and the imported module/GLB paths.

Verifies the complete origin manifest from bytes served by the shipping handler.
This is an HTTP/asset/dependency check, not a browser or rendering test.
"""
import argparse
from functools import partial
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from threading import Thread
from http.server import ThreadingHTTPServer
from urllib.request import urlopen
from urllib.parse import urljoin, urlsplit

from build_world import DEFAULT_NAME, Modules, blob
from launch_astra import entry, GameHandler

class Quiet(GameHandler):
    def log_message(self,*args):pass

class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if tag=='a' and 'href' in d:self.links.append(d['href'])

def check(mirror,name):
    route=entry(mirror,name)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(mirror))) as server:
        worker=Thread(target=server.serve_forever,daemon=True);worker.start()
        origin='http://127.0.0.1:'+str(server.server_port)
        def fetch(path):
            if urlsplit(path).netloc or urlsplit(path).scheme or not path.startswith('/toge-2004/preview/'):
                raise ValueError('Not an in-project resource: '+path)
            with urlopen(origin+path,timeout=12) as r:
                if r.status!=200:raise ValueError(str(r.status)+': '+path)
                return (r.read(),r.headers.get_content_type())
        try:
            html,ct=fetch(route)
            assert ct=='text/html'
            parsed=Modules();parsed.feed(html.decode('utf-8'));links=Links();links.feed(html.decode('utf-8'))
            assert len(parsed.src)==1 and parsed.src[0].startswith(route+'assets/game-part2-')
            src=parsed.src[0]
            manifest=json.loads(fetch(route+'asset-origins.json')[0])
            resources=manifest['resources'];seen={}
            for item in resources.values():
                path=item['url']
                if path in seen:
                    if seen[path]!=item['gitBlob']:raise ValueError('Conflicting manifests: '+path)
                    continue
                b,_=fetch(path)
                if len(b)!=item['bytes'] or blob(b)!=item['gitBlob']:raise ValueError('HTTP asset mismatch: '+path)
                seen[path]=item['gitBlob']
            source,c=fetch(src)
            assert c in ('text/javascript','application/javascript') and blob(source)[:16] in src
            subprocess.run(['node','--input-type=module','--check','-'],input=source,check=True)
            modules=re.findall(rb'\bfrom\s*["\'](\./[^"\']+\.mjs)["\']',source)
            assert len(set(modules))==13,modules
            for module in set(modules):
                path=urljoin(src,module.decode())
                assert path in seen
                text,c=fetch(path)
                assert c in ('text/javascript','application/javascript')
                subprocess.run(['node','--input-type=module','--check','-'],input=text,check=True)
            glb=urljoin(src,'./astra-kuwadai-shelter.glb')
            assert glb in seen and fetch(glb)[0][:4]==b'glTF'
            notice=route+'credits/COPERNICUS-NOTICE.txt'
            assert notice in links.links and notice in seen
            legal=fetch(notice)[0].decode('utf-8')
            assert all(x in legal for x in ['Article 6(b)','Article 6(c)','не несут ответственности'])
            return {'entryBlob':blob(source),'indexedUniqueHTTP200':len(seen),
                    'parsedESMImports':len(set(modules)),'realHTMLRoute':route,
                    'verifiedShelterAsset':True,'noticeLinkedAndServed':True,
                    'browserRenderTest':False}
        finally:
            server.shutdown();worker.join(timeout=4)

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('mirror',type=Path)
    cli.add_argument('--name',default=DEFAULT_NAME);a=cli.parse_args()
    print(json.dumps(check(a.mirror.resolve(),a.name),ensure_ascii=False,sort_keys=True))
