# Shakemachi — roadside lodging/shop frontage

One original, fictional, two-storey lodging-house and small storefront for the Haruna Shrine approach. The shop/inn combination is grounded in the settlement’s activities, **not** a reconstruction of a named building, a dated parcel footprint or a geolocated landmark.

## Historical scope and rights

- Takashi Todokoro’s [2007 local field study](https://dl.ndl.go.jp/view/prepareDownload?contentNo=1&itemId=info%3Andljp%2Fpid%2F8557773#page=3), printed pp. 37–38, describes 46 buildings and 24 households in 2003 and a settlement with inns, several of them running shops. Its maps and photos are not redistributed or traced. This supports the **building use**, not our dimensions, materials or façade. It does not establish that a shop stood beside the fork.
- The [Takasaki municipal address crosswalk](https://www.city.takasaki.gunma.jp/page/4635.html) records the 1 October 2006 merger and distinguishes former 榛名町大字榛名山 from its present municipal address. Period context for 2004: 群馬郡榛名町, 社家町. The mesh has no modern municipal sign, heritage designation, logo or invented historical inscription. Nothing from the later junction reconstruction is traced.
- Dimensions, carpentry, awning, rail, noren, roof seams, analogue utility box and details are author-created interpretations. No survey, scan, protected map geometry, municipal emblem, photograph, font, commercial signage, or externally sourced texture appears in the GLBs. Four deterministic original microtexture tiles simulate grain, plaster, woven cotton and weathered metal. Glazing and paper are opaque visual materials, not transmitted light or an interior.

## Game placement

Standard glTF 2.0, metres, +Y up, entry faces +Z; all three files share the same origin, foundation contact at y=0, AABB x=[−4.680,4.680], y=[0,6.829], z=[−3.256,3.740]. Use a graded roadside plot, orient the front toward the street and leave a safe apron beyond the travel lane. Evaluate corners against terrain, not just the centre. Do not label an invented placement as surveyed. Exterior-only prop; not a drivable surface, enterable building or gameplay mechanic.

| Asset | Triangles | Export vertices | Materials | Intended use |
|---|---:|---:|---:|---|
| `shakemachi-frontage-lod0.glb` | 4,296 | 8,334 | 13 | Close to the façade: 3D timber frame, seams and rafter tails, battery of wood/paper screens, hanging cloth, bench and service fixtures |
| `shakemachi-frontage-lod1.glb` | 2,596 | 5,022 | 11 | Midrange: thinner detail reduced, shutters, faces and overall shape retained |
| `shakemachi-frontage-lod2.glb` | 1,180 | 2,190 | 11 | Far: simplified mullions, sash and fittings, continuous gable, awning and cloth silhouette |

Use one at a time. LOD switching and any visual transitions are the responsibility of the consuming runtime. No hardware or browser FPS claim. The QA image is a neutral asset render, not a screenshot of the complete game.

## Reproduce and inspect

```sh
python author_frontage.py
python inspect_frontage.py > mesh-audit.json
blender -b -t 3 --python render_frontage.py
```

Geometry generation and validation require Python 3 only. `inspect_frontage.py` re-opens each GLB independently and checks binary layouts, index ranges, finite attributes, outward-facing normal consistency with the emitted winding, nonzero triangle areas, material use, embedded PNG signatures and identical LOD bounds. `render_frontage.py` imports the actual LOD0 GLB into Blender and renders on the CPU. Neither tool requires Internet access.
