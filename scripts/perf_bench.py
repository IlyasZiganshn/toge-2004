"""Measure live frame timing and WebGL stats in Edge (PERF-008..010)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, sys, numpy as np

out = Path("qa") / (sys.argv[1] if len(sys.argv) > 1 else "perf-next")
out.mkdir(parents=True, exist_ok=True)
build = Path(sys.argv[2] if len(sys.argv) > 2 else "dist/Play.html").resolve()
seconds = float(sys.argv[3]) if len(sys.argv) > 3 else 15.0

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", args=["--autoplay-policy=no-user-gesture-required"])
    page = b.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
    page.add_init_script(
        'localStorage.toge=JSON.stringify({radio:false,hud:false,mirrorsOn:true,quality:"1",optics:false,touringAssist:true});'
    )
    page.goto(build.as_uri() + "?qa=1&s=65#route=2004&weather=1")
    page.click("[data-mode=free]")
    page.wait_for_function("document.body.dataset.ready==='1'", timeout=15000)
    page.wait_for_timeout(1200)
    page.evaluate(
        """() => {
        window.__ft = [];
        window.__last = performance.now();
        function tick(now){
          window.__ft.push(now - window.__last);
          window.__last = now;
          if(window.__run) requestAnimationFrame(tick);
        }
        window.__run = true;
        requestAnimationFrame(tick);
      }"""
    )
    # Test driving, opening driver window (G), horn (B), and weather transition mid-run.
    page.keyboard.down("w")
    page.wait_for_timeout(int(seconds * 350))
    page.keyboard.press("g")
    page.keyboard.down("b")
    page.wait_for_timeout(400)
    page.keyboard.up("b")
    page.wait_for_timeout(int(seconds * 650))
    page.keyboard.up("w")
    info = page.evaluate(
        """() => {
        window.__run = false;
        return {
          frames: window.__ft.slice(5),
          tel: qaTelemetry,
          s: qaCar.s,
          kmh: Math.hypot(qaCar.v, qaCar.lateral) * 3.6,
        };
      }"""
    )
    ft = np.array(info["frames"], dtype=np.float64)
    p50, p95, p99 = np.percentile(ft, [50, 95, 99])
    worst1 = float(np.mean(np.sort(ft)[-max(1, len(ft) // 100):]))
    stats = {
        "frames": int(len(ft)),
        "avg_fps": round(float(1000.0 / np.mean(ft)), 2),
        "p50_ms": round(float(p50), 2),
        "p95_ms": round(float(p95), 2),
        "p99_ms": round(float(p99), 2),
        "low1_fps": round(1000.0 / worst1, 2),
        "gt50ms": int((ft > 50).sum()),
        "gt100ms": int((ft > 100).sum()),
        "calls": info["tel"]["calls"],
        "triangles": info["tel"]["triangles"],
        "textures": info["tel"]["textures"],
        "geometries": info["tel"]["geometries"],
        "distance_m": round(float(info["s"] - 65.0), 1),
        "end_kmh": round(float(info["kmh"]), 1),
        "errors": errors,
    }
    (out / "perf.json").write_text(json.dumps(stats, indent=2))
    print(json.dumps(stats, indent=2))
    assert not errors
    b.close()
