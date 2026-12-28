"""Serve only the bundled local game. The fixed loopback origin preserves browser saves."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import webbrowser

DEFAULT_PORT=19304

class GameHandler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'application/javascript'}
    def list_directory(self,path):
        self.send_error(403,'Directory listing is disabled')
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-cache')
        super().end_headers()

def entry(www,preview):
    if not re.fullmatch('[a-z0-9-]+',preview):raise ValueError('Invalid preview name')
    rel=f'toge-2004/preview/{preview}'
    if not (www/rel/'index.html').is_file():raise ValueError('No local index; extract the entire archive first.')
    return '/'+rel+'/'

def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('www',type=Path,nargs='?',default=Path(__file__).resolve().parent)
    p.add_argument('preview',nargs='?',default='root-v2-astra')
    p.add_argument('--port',type=int,default=DEFAULT_PORT)
    p.add_argument('--no-open',action='store_true')
    a=p.parse_args()
    if not 1024<=a.port<=65535:p.error('Choose a non-privileged fixed port from 1024 to 65535.')
    try:route=entry(a.www.resolve(),a.preview)
    except ValueError as e:p.error(str(e))
    try:server=ThreadingHTTPServer(('127.0.0.1',a.port),partial(GameHandler,directory=str(a.www.resolve())))
    except OSError:
        p.exit(1,f'Port {a.port} is busy. Close the previous local game server and retry. Do not change ports if you want previous saves.\n')
    with server:
        url=f'http://127.0.0.1:{a.port}{route}'
        print('TOGE 2004: '+url,flush=True)
        if not a.no_open:webbrowser.open(url)
        try:server.serve_forever()
        except KeyboardInterrupt:pass

if __name__=='__main__':main()

