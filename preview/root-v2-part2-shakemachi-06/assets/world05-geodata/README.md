# Lake-area junction: two connected Route 28 branches

World04's lake approach ends at OSM node **915594904**, which is not a dead-end of the real road. This extract adds the two other mapped directions of travel at that node. It does not count return trips, driving missions or direction variants as new road.

| runtime edge | actual 2017 mapping | source order | outward end | added horizontal length |
|---|---|---|---|---:|
| `r28east` | way [77893072 v13](https://www.openstreetmap.org/way/77893072/history/13), tagged route **28;33** | reversed | 1058377948 | 1,036.163 m |
| `r28north` | way [215105525 v4](https://www.openstreetmap.org/way/215105525/history/4), tagged route **28** | forward | 1931511185 | 1,086.125 m |

**5,047.074 m retained + 2,122.288 m new = 7,169.362 m unique horizontal centreline.** The north arm starts northwest and then follows the western lakeside northward. The east arm follows the shared-numbered route toward the plateau. Both whole historical ways were used; neither endpoint proves a public turnaround or the physical end of a highway. No claim of a complete mountain route or lakeshore circuit.

## Coordinate and surface contract

- `haruna-road.json`: same schema as World04. Input origin is OSM 922090491, lat 36.4530577, lon 138.8479745. Local east/north are fixed ellipsoid scales evaluated **at the origin**; gravity axis is relative up, not a geocentric conversion. Every stored road sample is **[east, relative height, north]** in metres; Three-style world Z is **minus north**. New samples keep every source vertex in exact order, subdividing straight source segments at ≤5 m and rounding to mm; this does **not** confer mm real-world positioning accuracy.
- Each new edge is stored in outward order from `lake-limit` with a separate endpoint. `widthM: null` means no surveyed width. `designWidthM: 6.4` and bidirectional game topology are choices for a tagged two-lane road, not measurements or current traffic advice. No `oneway` or access restriction is tagged on these historical ways. Do not infer the 2004 traffic regime from this.
- The two new road edges meet the existing end position **[1433.695, 274.381, 1886.313]** with no snap, gap or relocation. All three old edge records and four node records are unchanged, including all 1,135 road samples. `extension` describes the inherited World04 work; `r28Extension` describes the added two branches, source stops and modeled junction plane.
- New branch deck heights start on a **common plane** fitted through the exact crossing and the last 35 m of the existing approach, start with at most 0.167 m difference from those old centreline heights, and adopt its profile at new sample vertices within 40 m. Beyond that collar, a distance-weighted Gaussian (σ=22 m; truncated at 66 m) follows the Copernicus *surface* profile with 10% nominal maximum grade and 0.0015/m grade slew. Grade checks on the rounded output accept 10.03%. Max absolute engineered-minus-raw-DSM differences along new arms are 11.003 m east and 5.469 m north. No survey heights or road design drawings supplied.
- The **outward tangent angle between the old approach and the north arm is only about 16°**. It is a shallow merge, not a perpendicular three-way plaza. Roads sharing plan space near this acute angle need a continuous physical mouth rather than three crossing independent rectangles. The source centrelines themselves have not been moved to manufacture a right angle.
- `terrain-grid.json`: same World04 25 m grid lattice, expanded to 129 × 186 to include a local lakeside landscape viewport; all 11,659 old sample values are preserved exactly. Axes run east in columns and north in rows. A 25 m bilinear output does not increase the resolution of the roughly 30 m-pixel source. This is **not** bare earth, a water depth survey, a historical contour map, or an unmodified physical road/collision mesh. Any water presentation or interpolation is separate.
- **Historical limits.** OSM snapshot 2017-01-01 UTC, verified against both way versions immediately bracketing that date; individual node versions also selected at the cut. Edited 2015-04-04 and 2015-09-22 respectively; next edits to both were in September 2017. This is suitable for a period-informed 2004 setting, **not evidence those exact alignments existed in August 2004**. Elevation is Copernicus GLO-30 public 2021 distribution, not 2004 heights.

## Rebuild, offline first

Runtime consumes the two output JSONs; all OSM and DEM access is an **optional developer action**, never an in-game request. Source baseline: World04 in the same repository at commit `79e9d630e250ca310eb2d4eea98531a4af930d3a`. From this directory:

```sh
python3 -B derive.py --out /tmp/haruna-world05-rebuild
python3 -B test_geodata.py
```

Both commands take `--base OLD_DIR` (must contain World04's `haruna-road.json` and `terrain-grid.json`) and `--sources THIS_SOURCE_DIR` if relocated. Archive example from an assets directory: `python3 -B world05-geodata/test_geodata.py --base world04-geodata`. The tests independently verify the source way directions/endpoints, date brackets, projected historical vertices and between-vertex approximation, unique undirected segments, graph degree/reachability, all retained heights, path grade/slew, complete lake viewport and deterministic byte-for-byte regeneration.

To renew the raw inputs, optionally (network only; Python 3 + GDAL for the TIFF):

```sh
python3 -B fetch_sources.py             # verifies the exact bundled OSM extract online
python3 -B fetch_sources.py --out /tmp/fresh-snapshot
# Supply the official TIFF named/linked in cop-dem-crop.json:
python3 -B derive.py --tile Copernicus_DSM_COG_10_N36_00_E138_00_DEM.tif --out /tmp/fresh-out
```

`fetch_sources.py` checks the two historical way versions against their immediate successors. Then it independently walks version history for **each** of their 56 unique nodes until a visible record at/before the cutoff; it does not attach current node positions to an older way version. The output omits editor identities. `osm-snapshot.json` here contains only the two added ways and their full historical node lists; prior source subsets remain in the World04/03 parent folders. One node is shared between both added ways and the incoming approach. No new road depends on a current tileserver or restricted historical shapefile.

The full official TIFF is identified by its HTTPS URL and published-content MD5 in the source extract. A native GDAL read makes the compact 134×156 source window (pixel indices col 3027, row 1855, 0-based); floats are rounded to 4 decimal metres for the supplied machine-readable input. The SHA-256 of that exact compact extract is `6696db3c884b77fdf6be1143b7081bb6b2cf32c2690861dc50deeaf2cee3132c`. Rebuilding from that source requires only Python's standard library. Source licences and user-facing credit requirements: [DATA-LICENCES.md](DATA-LICENCES.md).
