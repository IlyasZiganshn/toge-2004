import * as T from "three";
import { PASS_NODES, type BranchSide, type JunctionRecord, type PassNetwork } from "./network";

const SPUR_LEN = 112;
const SPUR_SEG = 28;
const HALF_ROAD = 3.55;

function makeGantryTexture(leftId: keyof typeof PASS_NODES, rightId: keyof typeof PASS_NODES, chosen: BranchSide): T.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Classic Japanese national/prefectural highway guide sign blue (#0b4b8c).
  ctx.fillStyle = "#0b4b8c";
  ctx.fillRect(0, 0, w, h);

  // Crisp retroreflective outer white border.
  ctx.strokeStyle = "#f4f6f8";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Center vertical divider.
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillRect(w / 2 - 2, 26, 4, h - 52);

  const left = PASS_NODES[leftId];
  const right = PASS_NODES[rightId];

  const drawSide = (
    node: typeof left,
    side: BranchSide,
    cx: number,
    active: boolean,
  ) => {
    if (active) {
      ctx.fillStyle = "rgba(255, 150, 66, 0.22)";
      ctx.fillRect(side === "left" ? 20 : w / 2 + 8, 20, w / 2 - 28, h - 40);
      ctx.strokeStyle = "#ffaa52";
      ctx.lineWidth = 4;
      ctx.strokeRect(side === "left" ? 22 : w / 2 + 10, 22, w / 2 - 32, h - 44);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Large arrow
    ctx.fillStyle = active ? "#ffbe6b" : "#f4f6f8";
    ctx.font = "700 68px sans-serif";
    ctx.fillText(side === "left" ? "↖" : "↗", side === "left" ? 88 : w - 88, h / 2 - 6);

    // Japanese kanji destination
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 64px 'Zen Kaku Gothic New', 'Noto Sans JP', sans-serif";
    ctx.fillText(node.jp, cx + (side === "left" ? 26 : -26), 92);

    // Romaji / English subtitle
    ctx.fillStyle = "rgba(240,245,252,0.92)";
    ctx.font = "600 30px 'Barlow Condensed', sans-serif";
    ctx.fillText(node.en.toUpperCase(), cx + (side === "left" ? 26 : -26), 162);

    // Subtle elevation grade badge
    const tag = node.grade > 0.015 ? "▲ CLIMB" : node.grade < -0.015 ? "▼ DESCENT" : "— PASS";
    ctx.fillStyle = active ? "#ffbe6b" : "#c7dff7";
    ctx.font = "700 22px 'Barlow Condensed', sans-serif";
    ctx.fillText(tag, cx + (side === "left" ? 26 : -26), 204);
  };

  drawSide(left, "left", w * 0.25, chosen === "left");
  drawSide(right, "right", w * 0.75, chosen === "right");

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeChevronTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#16181a";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#f2b824";
  // Double diverging V chevrons pointing left and right.
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(128, 64);
    ctx.scale(dir, 1);
    for (let x = 22; x < 120; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, -46);
      ctx.lineTo(x + 22, -46);
      ctx.lineTo(x + 42, 0);
      ctx.lineTo(x + 22, 46);
      ctx.lineTo(x, 46);
      ctx.lineTo(x + 20, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSpurRoadTex(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1c1f22";
  ctx.fillRect(0, 0, 256, 512);
  // Subtle wheel-track wear & aggregate speckle.
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 151) % 512;
    const g = 24 + (i % 16);
    ctx.fillStyle = `rgb(${g},${g + 1},${g + 2})`;
    ctx.fillRect(x, y, 2, 3);
  }
  // White outer edge lines.
  ctx.fillStyle = "rgba(232,232,226,0.88)";
  ctx.fillRect(14, 0, 7, 512);
  ctx.fillRect(235, 0, 7, 512);
  // Amber center line.
  ctx.fillStyle = "rgba(235,172,42,0.92)";
  ctx.fillRect(124, 0, 8, 512);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the physical 3D Y-fork diverging spur road, yellow/black gore chevron splitter island,
 * reflective orange hazard bollards, and overhead blue Japanese highway guide gantry.
 */
export function createJunctionRenderer(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
  angle: (s: number) => number,
  net: PassNetwork,
) {
  const root = new T.Group();
  root.name = "OpenPassJunction";
  root.visible = false;
  scene.add(root);

  const spurTex = makeSpurRoadTex();
  const chevronTex = makeChevronTexture();

  const spurMat = new T.MeshStandardMaterial({
    map: spurTex,
    roughness: 0.56,
    metalness: 0.08,
    vertexColors: true,
    transparent: true,
    opacity: 0.98,
  });
  const railMat = new T.MeshStandardMaterial({
    color: 0xc8ccd0,
    roughness: 0.45,
    metalness: 0.55,
  });
  const gantrySteel = new T.MeshStandardMaterial({
    color: 0x3b4248,
    roughness: 0.62,
    metalness: 0.48,
  });
  const chevronMat = new T.MeshStandardMaterial({
    map: chevronTex,
    emissive: 0x453008,
    emissiveMap: chevronTex,
    emissiveIntensity: 0.85,
    roughness: 0.42,
    metalness: 0.1,
  });
  const bollardMat = new T.MeshStandardMaterial({
    color: 0xff6e1e,
    emissive: 0xff5a12,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const goreCurbMat = new T.MeshStandardMaterial({
    color: 0x909498,
    roughness: 0.86,
  });

  let signTex: T.CanvasTexture | null = null;
  let lastKey = "";
  let dynamicMeshes: T.Object3D[] = [];

  function clearDynamic() {
    for (const obj of dynamicMeshes) {
      root.remove(obj);
      obj.traverse((child) => {
        if (child instanceof T.Mesh) {
          child.geometry.dispose();
          if (child.material instanceof T.MeshStandardMaterial && child.material.userData.perJunction) {
            child.material.dispose();
          }
        }
      });
    }
    dynamicMeshes = [];
    if (signTex) {
      signTex.dispose();
      signTex = null;
    }
  }

  function buildFor(j: JunctionRecord, night: boolean) {
    clearDynamic();
    const spurSide: BranchSide = j.chosen === "left" ? "right" : "left";
    const origin = point(j.s, 0);
    const originY = origin.y;

    // 1. Diverging asphalt spur ribbon starting seamlessly from (origin, j.baseAngle).
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const railPos: number[] = [];
    const railIdx: number[] = [];

    const pts: T.Vector3[] = [];
    const cur = new T.Vector3(origin.x, 0, origin.z);
    for (let i = 0; i <= SPUR_SEG; i++) {
      const u = (i / SPUR_SEG) * SPUR_LEN;
      const ss = j.s + u;
      const a = net.branchAngle(j, spurSide, ss);
      const h = net.branchHeight(j, spurSide, ss);
      if (i > 0) {
        const du = SPUR_LEN / SPUR_SEG;
        const aMid = net.branchAngle(j, spurSide, j.s + u - du * 0.5);
        cur.x += Math.sin(aMid) * du;
        cur.z -= Math.cos(aMid) * du;
      }
      pts.push(new T.Vector3(cur.x, h + 0.025, cur.z));
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const fade = i < SPUR_SEG - 5 ? 1 : Math.max(0.18, (SPUR_SEG - i) / 5);
      // Slight elevation lift at mouth avoided; keep exact flush match at i = 0.
      const yLift = i === 0 ? 0.02 : 0.03;
      const lx = cur.x - HALF_ROAD * nx;
      const lz = cur.z - HALF_ROAD * nz;
      const rx = cur.x + HALF_ROAD * nx;
      const rz = cur.z + HALF_ROAD * nz;
      pos.push(lx, h + yLift, lz, rx, h + yLift, rz);
      uv.push(0, i / SPUR_SEG, 1, i / SPUR_SEG);
      col.push(fade, fade, fade, fade, fade, fade);

      // Outer guardrail along the diverging edge of the spur road.
      const outSign = spurSide === "left" ? -1 : 1;
      const gx = cur.x + outSign * (HALF_ROAD + 0.72) * nx;
      const gz = cur.z + outSign * (HALF_ROAD + 0.72) * nz;
      railPos.push(gx, h + 0.42, gz, gx, h + 0.74, gz);

      if (i < SPUR_SEG) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        railIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }

    const spurGeo = new T.BufferGeometry();
    spurGeo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    spurGeo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    spurGeo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    spurGeo.setIndex(idx);
    spurGeo.computeVertexNormals();
    const spurMesh = new T.Mesh(spurGeo, spurMat);
    spurMesh.receiveShadow = true;
    root.add(spurMesh);
    dynamicMeshes.push(spurMesh);

    const railGeo = new T.BufferGeometry();
    railGeo.setAttribute("position", new T.Float32BufferAttribute(railPos, 3));
    railGeo.setIndex(railIdx);
    railGeo.computeVertexNormals();
    const railMesh = new T.Mesh(railGeo, railMat);
    root.add(railMesh);
    dynamicMeshes.push(railMesh);

    // 2. Gore chevron splitter island & reflective hazard bollards at V-split.
    const goreS = j.s + 18;
    const pMain = point(goreS, 0);
    const pSpur = pts[Math.min(SPUR_SEG, Math.round((18 / SPUR_LEN) * SPUR_SEG))];
    const gorePos = pMain.clone().lerp(pSpur, 0.5);
    gorePos.y = (pMain.y + pSpur.y) * 0.5;
    const goreHeading = angle(goreS);

    const islandGeo = new T.CylinderGeometry(0.95, 1.35, 0.24, 3);
    islandGeo.scale(1.15, 1, 2.2);
    const island = new T.Mesh(islandGeo, goreCurbMat);
    island.position.set(gorePos.x, gorePos.y + 0.12, gorePos.z);
    island.rotation.y = -goreHeading + Math.PI;
    root.add(island);
    dynamicMeshes.push(island);

    // Reflective yellow/black double-chevron sign at gore nose.
    const signBoard = new T.Mesh(new T.BoxGeometry(1.9, 0.92, 0.1), chevronMat);
    signBoard.position.set(gorePos.x, gorePos.y + 1.15, gorePos.z);
    signBoard.rotation.y = -goreHeading;
    root.add(signBoard);
    dynamicMeshes.push(signBoard);

    const bollardGeo = new T.CylinderGeometry(0.065, 0.08, 0.78, 8);
    for (let k = -1; k <= 1; k++) {
      const b = new T.Mesh(bollardGeo, bollardMat);
      const nx = Math.cos(goreHeading);
      const nz = Math.sin(goreHeading);
      // Offset 1.6 m back toward the approaching driver along (-sin(a), 0, +cos(a)).
      b.position.set(
        gorePos.x + nx * k * 0.56 - Math.sin(goreHeading) * 1.6,
        gorePos.y + 0.39,
        gorePos.z + nz * k * 0.56 + Math.cos(goreHeading) * 1.6,
      );
      root.add(b);
      dynamicMeshes.push(b);
    }

    // 3. Overhead blue Japanese highway guide gantry 52 m ahead of the fork.
    const gS = j.s - 52;
    const gCenter = point(gS, 0);
    const gAng = angle(gS);
    const gantry = new T.Group();
    gantry.position.copy(gCenter);
    gantry.rotation.y = -gAng;

    const pillarGeo = new T.BoxGeometry(0.28, 6.2, 0.28);
    for (const side of [-1, 1]) {
      const pillar = new T.Mesh(pillarGeo, gantrySteel);
      pillar.position.set(side * 5.25, 3.1, 0);
      gantry.add(pillar);
    }
    const beam = new T.Mesh(new T.BoxGeometry(10.8, 0.36, 0.34), gantrySteel);
    beam.position.set(0, 5.75, 0);
    gantry.add(beam);

    signTex = makeGantryTexture(j.left, j.right, j.chosen);
    const plateMat = new T.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new T.Color(night ? 0x9abbe0 : 0x1e2c3c),
      emissiveIntensity: night ? 1.18 : 0.25,
      roughness: 0.34,
      metalness: 0.12,
    });
    plateMat.userData.perJunction = true;
    const plate = new T.Mesh(new T.PlaneGeometry(7.2, 1.8), plateMat);
    plate.position.set(0, 5.55, 0.22);
    gantry.add(plate);
    const plateBack = new T.Mesh(new T.BoxGeometry(7.26, 1.86, 0.08), gantrySteel);
    plateBack.position.set(0, 5.55, 0.16);
    gantry.add(plateBack);
    // Subtle overhead LED sign light hood above the gantry plate.
    const hoodMat = new T.MeshStandardMaterial({
      color: 0xeef5ff,
      emissive: 0xdceeff,
      emissiveIntensity: night ? 1.4 : 0.05,
      roughness: 0.3,
    });
    hoodMat.userData.perJunction = true;
    const hood = new T.Mesh(new T.BoxGeometry(6.6, 0.08, 0.16), hoodMat);
    hood.position.set(0, 6.52, 0.42);
    gantry.add(hood);

    root.add(gantry);
    dynamicMeshes.push(gantry);

    // Keep reference to originY unused-warning clean.
    void originY;
  }

  return {
    update(s: number, night: boolean, forceRebuild = false) {
      if (!net.enabled) {
        root.visible = false;
        return;
      }
      const j = net.activeJunction(s, 260);
      if (!j) {
        root.visible = false;
        return;
      }
      const key = `${net.seed}:${j.index}:${j.chosen}:${j.from}:${night ? 1 : 0}`;
      if (forceRebuild || key !== lastKey) {
        buildFor(j, night);
        lastKey = key;
      }
      root.visible = true;
    },
    clear() {
      clearDynamic();
      lastKey = "";
      root.visible = false;
    },
  };
}
