"""Offline integrity/attribution review of the selected shipped Shakemachi mirror."""
from pathlib import Path
from urllib.parse import urlparse
import hashlib, json, re, sys, subprocess

NAME = "root-v2-part2-shakemachi-02"
ROOT = Path(__file__).resolve().parents[2]
GEO = ROOT / "tools/root-v2/part2/haruna-geodata"
MODEL = ROOT / "tools/root-v2/part2/haruna-assets"

def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main(mirror):
    url_root = "/toge-2004/preview/" + NAME + "/"
    folder = mirror / url_root.lstrip("/")
    manifest_path = folder / "asset-origins.json"
    manifest = json.loads(manifest_path.read_bytes())
    assert manifest["logicalSnapshot"] == NAME
    resources = manifest["resources"]
    locations = set()
    for key, record in resources.items():
        url = record["url"]
        assert url.startswith("/toge-2004/preview/") and not set([".",".."]).intersection(url.split("/")), key
        assert not (urlparse(url).netloc or urlparse(url).scheme), key
        assert url not in locations, url
        locations.add(url)
        item = mirror / url.lstrip("/")
        data = item.read_bytes()
        assert record["bytes"] == len(data), key
        assert record["gitBlob"] == hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest(), key
    html = (folder / "index.html").read_text()
    entry = re.findall(r'<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"', html)
    assert len(entry) == 1 and entry[0].startswith(url_root + "assets/game-")
    geo = ["COPERNICUS-NOTICE.txt","DATA-LICENCES.md","cop-dem-crop.json","derive.py","haruna-road.json","osm-snapshot.json","terrain-grid.json"]
    assets = folder / "assets"
    for name in geo:
        assert (GEO/name).read_bytes() == (assets/name).read_bytes(), name
    runtime = (assets/"haruna-runtime.mjs").read_text()
    assert "https://www.openstreetmap.org/copyright" in runtime
    for name in ["haruna-road.json","DATA-LICENCES.md","COPERNICUS-NOTICE.txt"]:
        assert "url('" + name + "')" in runtime and (assets/name).is_file(), name
    notice = (assets/"DATA-LICENCES.md").read_text()
    assert all(n in notice for n in ["osm-snapshot.json","ODbL 1.0","Copernicus","COPERNICUS-NOTICE.txt"])
    checked = json.loads(subprocess.check_output([sys.executable, str(MODEL / "inspect_frontage.py"), str(assets)]))
    assert checked == json.loads((MODEL / "mesh-audit.json").read_bytes())
    return {"mirrorSnapshot":NAME,"manifestSHA256":sha256(manifest_path),"manifestURLCount":len(locations),
            "sizeAndBlobVerifiedForAll":True,"entryBlob":resources[entry[0][len(url_root):]]["gitBlob"],
            "runtimeSceneBlob":resources["assets/haruna-runtime.mjs"]["gitBlob"],"geoFilesComparedToSource":geo,
            "regionalAttributionLinkTargetsVerified":True,"modelSHA256":[x["sha256"] for x in checked],
            "modelTriangles":[x["triangles"] for x in checked],"result":"PASS"}

if __name__ == "__main__":
    print(json.dumps(main(Path(sys.argv[1])), indent=2))
