"""Mirror a pinned, self-contained preview directory for local browser QA."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit
from urllib.request import Request, urlopen
import argparse
import json
import time

from build_preview import blob

ORIGIN="https://ilyasziganshn.github.io"
PREFIX="/toge-2004/preview/"

def mirror(manifest_path,out,overlay=None):
    manifest=json.loads(manifest_path.read_bytes())
    entries={}
    for entry in manifest["resources"].values():
        url=entry["url"]
        parsed=urlsplit(url)
        decoded=unquote(parsed.path)
        relative=decoded.lstrip("/")
        if (parsed.scheme or parsed.netloc or parsed.query or parsed.fragment
            or not decoded.startswith(PREFIX) or "\\" in decoded or ":" in relative
            or any(piece in ("",".","..") for piece in relative.split("/"))):
            raise ValueError(f"Unsupported asset path: {url}")
        old=entries.setdefault(relative,entry)
        if old["gitBlob"]!=entry["gitBlob"]:
            raise ValueError(f"Conflicting blobs for {relative}")

    def copy(item):
        relative,entry=item
        target=out/relative
        if target.exists() and blob(target.read_bytes())==entry["gitBlob"]:
            return
        if not entry["bytes"]:
            data=b""
        else:
            local_prefix=f"{PREFIX.lstrip('/')}{manifest['logicalSnapshot']}/"
            local=overlay/relative.removeprefix(local_prefix) if overlay and relative.startswith(local_prefix) else None
            if local and local.is_file():
                data=local.read_bytes()
            else:
                url=ORIGIN+"/"+quote(relative,safe="/")
                for attempt in range(3):
                    try:
                        request=Request(url,headers={"Accept-Encoding":"identity","User-Agent":"TOGE-preview-QA/1"})
                        with urlopen(request,timeout=25) as response:
                            data=response.read()
                        break
                    except OSError:
                        if attempt==2:raise
                        time.sleep(.4*(attempt+1))
        if len(data)!=entry["bytes"] or blob(data)!=entry["gitBlob"]:
            raise ValueError(f"Asset bytes differ from manifest: {relative}")
        target.parent.mkdir(parents=True,exist_ok=True)
        temporary=target.with_suffix(target.suffix+".partial")
        temporary.write_bytes(data)
        temporary.replace(target)
    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(copy,entries.items()))
    index=out/PREFIX.lstrip("/")/manifest["logicalSnapshot"]/"index.html"
    if not index.is_file():
        raise ValueError(f"Missing preview entry: {index}")
    print(f"Verified {len(entries)} files, {sum(e['bytes'] for e in entries.values())} bytes",flush=True)
    print("/"+index.relative_to(out).as_posix(),flush=True)

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("manifest",type=Path)
    cli.add_argument("output",type=Path)
    cli.add_argument("--overlay",type=Path)
    args=cli.parse_args()
    mirror(args.manifest,args.output,args.overlay)
