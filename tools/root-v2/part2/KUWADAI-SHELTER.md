# Kuwadai bus shelter (Part II, §§11–12)

The existing fictional Kuwadai stop at station 746 m is upgraded in situ.
Its printed timetable, two-sided stop sign, translucent lamp, closest-fixture
lighting and native placement `s=746, x=7.85, ry=-1.02, dy=.2` are retained
from the exact fuel-only release `c003c01f750f6ebb3630f9193b2a3dfa85002690`.

The old timber back panel ran to 1.535 m while the window began at 1.115 m,
so a large part of the bottom of its glass was physically occluded by the
panel. The new shell contains independent recessed window apertures, side
weather screens, gaskets, actual floor/boarding step, chamfered posts,
base plates and anchor heads, roof rafters, standing-seam steel sheets,
folded ridge/eaves, hollow sloping gutter and connected downpipe/spill dish.
The seat is separate slatted geometry supported by three brackets. Glass
is thin, transparent, and excluded from opaque shadow casting.

This is original, period-plausible architecture, not a survey of a real
bus stop or a representation that this fictional route actually existed in
2004. A 1999 landscape/roadside account for Gunma's Ueno village describes
an existing rural route marker beside a wall and a waiting clock
([historical roadside account](https://wellon.lomo.jp/tohge/tohge_7h/budou/budou.htm)).
Traditional modest waiting-room forms with timber seating are also
documented by the Japanese transport ministry
([Gunma Takasaki waiting-room case](https://wwwtb.mlit.go.jp/kanto/content/000166967.pdf#page=24));
that example is later and is a typology reference, not a date-specific
claim. No photograph, geometry, branding or design from those sources
was copied or packaged. No modern digital information display, LED board
or contactless terminal is introduced.

## Assets and method

- `author_kuwadai.py`: independent metric geometry; Blender 4.3 export.
- `astra-kuwadai-shelter.glb`: six PBR materials, original geometry only,
  no embedded artwork or external URI.
- Existing project colour/normal/roughness maps are reused at metre scale:
  Poly Haven Wood Planks (Amal Kumar, CC0, project `LICENSES.md`) and
  Concrete Moss (Rob Tuytel, CC0, project `ASSET_REGISTRY.md`); existing
  `haruna-rolled-coat/normal/arm` files from release v2-10 are reused with
  the same pinned hashes and 1.1 m repeat as the release W-beam. No new
  third-party texture bytes are introduced.
- The original project-authored route plate, timetable and lamp stay in
  the original model; the patch does not alter the sign art.
- The asset loader validates every replacement mesh before removing any
  old shell component. A loading or schema failure leaves the original
  entire shelter in place. The game clones/stream-positions the same
  original precinct group afterwards. No new ground, traffic, road or
  pedestrian physics.

## Verify

```sh
blender -b -t 1 --python tools/root-v2/part2/author_kuwadai.py
python -B tools/root-v2/part2/test_kuwadai.py qa/production/assets/game-fuel-c003c01f750f6ebb.js
```

Measured GLB: 207,476 bytes, six batches, 3,008 nondegenerate triangles,
5,706 export vertices (UV/normal splits). Glass-to-board vertical gap
75.5 mm. Nominal shelter lateral footprint 5.416–10.356 m remains outside
the existing vehicle rail envelope; this is not a new walkable collision
mesh. Transaction success plus missing/invalid/network-failure fixtures
pass; syntax of the complete patched production bundle passes. These
numbers are geometry and integration checks, not FPS, real-site accuracy
or final photorealism sign-off.
