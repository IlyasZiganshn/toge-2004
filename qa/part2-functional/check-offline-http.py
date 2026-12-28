"""Serve the isolated assembled Pages mirror on loopback; verify the HTML entry and exact response bytes. Does not execute WebGL."""
import argparse
from functools import partial
from hashlib import sha1
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from threading import Thread
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener


class Entry(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "script" and a.get("type") == "module" and a.get("src"):
            self.scripts.append(a["src"])
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test(root, snapshot):
    prefix = "/toge-2004/preview/"
    base = prefix + snapshot + "/"
    local = build_opener(ProxyHandler({}))
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root))) as web:
        web.daemon_threads = True
        server = Thread(target=web.serve_forever, daemon=True)
        server.start()
        origin = "http://127.0.0.1:" + str(web.server_port)
        def get(path):
            p = urlsplit(path)
            assert not p.netloc and not p.scheme and p.path.startswith(prefix), path
            assert ".." not in p.path.split("/"), path
            with local.open(origin + path, timeout=5) as res:
                assert res.status == 200 and res.url == origin + path, path
                return res.read(), res.headers.get_content_type()
        try:
            html, media = get(base)
            assert media == "text/html"
            tags = Entry()
            tags.feed(html.decode())
            assert len(tags.scripts) == 1 and tags.scripts[0].startswith(base + "assets/game-part2-")
            manifest = json.loads(get(base + "asset-origins.json")[0])
            assert manifest["logicalSnapshot"] == snapshot
            seen, total = {}, 0
            for key, r in manifest["resources"].items():
                data, media = get(r["url"])
                assert len(data) == r["bytes"], key
                digest = sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
                assert digest == r["gitBlob"], key
                if key.endswith((".js", ".mjs")):
                    assert media in ("text/javascript", "application/javascript"), (key, media)
                seen[r["url"]] = (digest, media, len(data))
                total += len(data)
            entry = tags.scripts[0]
            digest, media, n = seen[entry]
            assert digest.startswith(re.search(r"game-part2-([0-9a-f]+)\.js$", entry).group(1))
            assert base + "credits/COPERNICUS-NOTICE.txt" in tags.links and base + "credits/COPERNICUS-NOTICE.txt" in seen
            return {"entry": entry, "entryBlob": digest, "entryMIME": media, "entryBytes": n,
                    "checkedRecords": len(manifest["resources"]), "uniqueURLs": len(seen), "totalReferenceBytes": total,
                    "result": "PASS", "scope": "HTML and HTTP response integrity over loopback, all pinned resources. Not a browser."}
        finally:
            web.shutdown()
            server.join(3)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("root", type=Path)
    cli.add_argument("--name", default="root-v2-part2-world-01")
    args = cli.parse_args()
    print(json.dumps(test(args.root.resolve(), args.name), indent=2, ensure_ascii=False))
