# World06 · Lake Haruna north shore and eastern plateau circuit

**Result:** 4,850.156 m of new, connected historical road centerline; **12,019.518 m unique** for the playable network. The circuit itself is **6,884.102 m**. These are horizontal lengths; the added engineered deck measures 4,857.296 m in 3-D. No return trip or duplicated mesh contributes to the unique-distance total.

## What connects to what?

The north and east *limits* of World05 were OSM 1931511185 and 1058377948. The historical lakeshore road **does not branch at the north limit**: it meets the interior of Route 28 at [node 915604003](https://www.openstreetmap.org/node/915604003/history), 997.783 m into the northern arm (sample 215). The surviving 88.342 m northern tail is drivable; it is not another lap leg. The east connection is exactly [1058377948](https://www.openstreetmap.org/node/1058377948/history), the old east endpoint. No fictional shortcut between the two old endpoints was added.

Driving clockwise from the new western junction, the route crosses the north shore, follows the east side, then turns out onto the eastern plateau. A mapped local road connects to the R33/R28 return to the original east arm. It is a loop *around* the lake, not 6.9 km of waterfront. We deliberately omitted the short southeastern connector [way 59839464 v5](https://www.openstreetmap.org/way/59839464/history/5), historically tagged `highway=service; service=driveway`: this is not evidence of public through access.

### Pinned ways in new-edge travel order

| Historical OSM way | From → to OSM node | Highway at cutoff | New length¹ |
|---|---|---|---:|
| [77894385 v5](https://www.openstreetmap.org/way/77894385/history/5) | 915604003 → 915604007 | tertiary, northern arc | 1,476.861 m |
| [263787566 v3](https://www.openstreetmap.org/way/263787566/history/3) | 915604007 → 915604068 | unclassified, eastern road; reverse source order | 1,537.877 m |
| [263787567 v3](https://www.openstreetmap.org/way/263787567/history/3) | 915604068 → 1497349410 | unclassified, eastern detour | 879.101 m |
| [197294652 v3](https://www.openstreetmap.org/way/197294652/history/3) | 1497349410 → 742653378 | primary R33, source indices 1–3 only | 269.677 m |
| [77893070 v10](https://www.openstreetmap.org/way/77893070/history/10) | 742653378 → 1750951967 | primary R28 | 501.595 m |
| [214327022 v6](https://www.openstreetmap.org/way/214327022/history/6) | 1750951967 → 1058377948 | primary R28 | 185.045 m |

¹ Per-span rounded millimetres may not sum exactly to the rounded whole. The whole is measured from the uninterrupted centerline. Only the third and fourth spans' shared junction reaches the far eastern plateau, so the new terrain grows east as well as one row north.

**Era and access limits.** This is an original 2004-set simulation reconstructed from **2017-01-01 00:00:00 UTC OSM** and a separately licensed, later DSM, not a 2004 road/access survey. Each retained historic way is tagged as an ordinary motor-road class, with no one-way/access prohibition or conditional tag on the selected way. No retained node carries a barrier/motor prohibition. The public OSM API's current relation-membership lookups for all six ways plus the two host arms listed no surviving restriction relations; that current lookup cannot establish a complete historical turn-restriction dataset. Two-way operation is a simulation choice from the available evidence, not legal driving guidance. Lane markings, widths, vintage traffic signs and the right to drive on any particular date are not certified.

## Geometry and vertical engineering

- `osm-snapshot.json` stores all six whole versioned way node lists, with **122 unique retained node coordinates**, timestamps and versions. At the cutoff each node may have a different version from the containing way. No present-day coordinates were substituted. OSM node/way IDs are stored as strings.
- The WGS84 local tangent scales, original origin and `[east_m,relative_height_m,north_m]` convention match World05. All historical vertices of the retained spans survive; intermediate vertices linearly densify to ≤5.002 m after millimetre rounding (1,037 new samples). Engine `z=-north_m`.
- All **1,592 old center samples** and **23,994 old terrain heights** are identical to World05. No old centerline was split/rewritten. Instead `world06.junctions[0]` marks old physical host `r28north`, index 215, as `shore-west`. The single new edge `shore-circuit` runs from this node to `r28east-limit`. Logical graph: **7 nodes, 7 links, connected, cycle rank 1**. Do not draw a duplicate road for the logical split.
- GLO-30 tile N36 E138, content MD5 `990c02e5fb403cfc6898f0fa936fbcdf`; source column/row/width/height `[3027,1854,166,157]`. Numeric pixel window provenance is in `cop-dem-crop.json`. Updated 25 m terrain grid: **161 columns × 187 rows**. Every old sample is reused; new grid pixels are interpolated outside the old boundary. The full dataset licensed notice is in `COPERNICUS-NOTICE.txt`.
- Both joins are exact 3-D centerline welds. A tangent-plane grade is fitted to the original roadway within 23 m of each join, with zero modeled cross slope and a 30 m **new-side-only** collar. Smoothed DSM estimates relax from each end with a 9% directional design limit and bounded slew; a differentiable smoothstep combines the solutions over the central 40% of the line. The final measured maximum grade is **9.927%** against a 10% final design cap. Maximum absolute designed-deck/DSM discrepancy: **8.072 m**. A DSM includes trees and slopes; deck/ground differences require cut/fill or a visible structure in the renderer. These elevations and the constant 6.0 m design width are not surveyed.
- The independently checked lower bound from every point of the new centerline to the inherited historical lake polygon is **13.577 m** (at least 10.577 m after subtracting the 3.0 m pavement half-width). This is a conservative geometric clearance, not a surveyed shore margin, collision guarantee or ecological setback.

## Rebuild, re-acquire, and verify

From this directory in the source tree (Python 3, standard library only; no network for the default build/test):

    python3 -B derive.py --out /tmp/haruna-world06-check
    python3 -B test_geodata.py

When running from an extracted preview, supply the five-edge World05 geodata as `--base /path/to/world05/geodata` (both scripts), and `--lake /path/to/world05/haruna-lake.json` (test only). All reconstruction inputs for the *added* road and heights are here. The test pins both previous input hashes, reconstructs spatial source spans and unique adjacency, verifies cutoff/source intersections and original terrain, and byte-compares both actual outputs against a clean build. The captured result is `acceptance.json`.

Optional maintenance only:

    python3 -B fetch_sources.py                # re-fetch official OSM and compare to the shipped snapshot
    python3 -B fetch_sources.py --out /tmp/osm # re-fetch into a separate directory
    /usr/bin/python3 -B derive.py --tile /path/to/Copernicus_DSM_COG_10_N36_00_E138_00_DEM.tif --out /tmp/new-crop

The optional TIFF extraction requires GDAL's Python bindings and verifies the pinned full-tile MD5; normal builds do not. The original TIFF URL is in the shipped source crop. Distribute [DATA-LICENCES.md](DATA-LICENCES.md), [COPERNICUS-NOTICE.txt](COPERNICUS-NOTICE.txt), all applicable World05 source notices, and the machine-readable databases with this reconstruction.
