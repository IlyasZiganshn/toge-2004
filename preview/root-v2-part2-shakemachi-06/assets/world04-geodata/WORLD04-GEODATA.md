# World04 · six historical highway ways, from the old cut to the Haruna Lake area

**3,091.281 m of new, connected Route 33 centreline.** The old junction-to-lake-direction arm measured 584.354 m. It now measures 3,675.635 m and ends at the historical Route 33/28 road junction in the Haruna Lake area (36.4700565° N, 138.8639675° E). Across all three arms that gives **5,047.074 m**. Distances are horizontal, counted once, not doubled for the return trip. All 135 old lake samples, including height, and both other arms are unchanged. The endpoint is a road intersection, not the water’s edge, and this dataset does not include Route 28, a shoreline loop, a lake surface or a route to the inside of the shrine.

## Chainage, measured from the original Shakemachi junction

| Historical OSM way | Start–end (m) | New horizontal metres | Source evidence |
|---|---:|---:|---|
| [198364671 v3](https://api.openstreetmap.org/api/0.6/way/198364671/3) | 584.354–593.797 | 9.443 | Bridge tag; no as-built dimensions |
| [215296701 v4](https://api.openstreetmap.org/api/0.6/way/215296701/4) | 593.797–844.565 | 250.768 | Route 33 |
| [215296696 v3](https://api.openstreetmap.org/api/0.6/way/215296696/3) | 844.565–852.579 | 8.014 | Bridge tag; no as-built dimensions |
| [215296695 v3](https://api.openstreetmap.org/api/0.6/way/215296695/3) | 852.579–3,169.596 | 2,317.017 | Mountain switchbacks |
| [214327008 v4](https://api.openstreetmap.org/api/0.6/way/214327008/4) | 3,169.596–3,322.513 | 152.918 | Historic split preserved |
| [78591988 v11](https://api.openstreetmap.org/api/0.6/way/78591988/11) | 3,322.513–3,675.635 | 353.122 | Historic junction with Route 28 |

Shown spans and cumulative chainages are independently rounded; sum unrounded segments when counting length. Each way is reversed to travel outward, neighbouring ways share the same end node, and the suffix has no repeated OSM nodes. The input is a dated OSM database snapshot (**2017-01-01T00:00:00Z**, six additional ways last edited 2014–2015). It is **not a 2004 survey**. The endpoint of way 78591988 changed in 2020; the way was then deleted and merged. Using its modern replacement would silently move the old junction. The selected [junction node 915594904 v3](https://api.openstreetmap.org/api/0.6/node/915594904/3) is independently shared by [77893072 v13](https://api.openstreetmap.org/api/0.6/way/77893072/13) and [215105525 v4](https://api.openstreetmap.org/api/0.6/way/215105525/4); these connecting roads are metadata evidence only. See `junction-evidence.json`. No period speed limits, markings, retaining-wall locations, actual widths or bridge decks have been established by this extract.

## Terrain and road formation

The 97 × 117 native-sample crop of public 2021 Copernicus GLO-30, N36 E138, is independently replaceable. The 89 × 131 lattice at 25 m spacing covers all new road points with at least 150 m margin; the old 39 × 76 lattice is contained on exactly the same coordinates and every overlapping height stays unchanged. Road/world coordinate convention and 821.993 m origin are unchanged: [east, relative height, north], engine Z = −north.

Height estimates start with bilinear sampling of the DSM (including roofs and trees) and a 19 m Gaussian fit. The extension is seeded with the existing last elevation and longitudinal slope, then follows a rate-limited profile: ≤14.98% design grade on straighter sections, lower near sharp vertices (10.8% in the tightest bends), with grade changing by at most 0.002 per metre before millimetre quantisation. These are modelling assumptions, not measured pavement; the resulting surface may differ materially from the underlying DSM. See `haruna-road.json: extension` for numerical extrema. Crossfall, shoulders, native full-width grade, physics, visual acceptance and traffic/road restrictions are **not** verified by these data checks.

## Reproduction

Python 3.10+, standard library for offline tests. In the repository, run within this directory:

    python3 -B derive.py --out /tmp/haruna-world04-rebuild
    python3 -B test_geodata.py

For a standalone bundle: put World03's unchanged `haruna-road.json`, `terrain-grid.json`, and `osm-snapshot.json` under `world03-geodata/`. Pass `--base /path/to/world03-geodata` to both commands. If scripts are stored separately from the four data files, also pass `--sources /path/to/new/data`. The offline test checks each old point/height, both other arms, all original OSM vertices, geodesic lengths, chainage, seams, local grades and slew, coverage and byte-identical regeneration.

Optional network origin verification:

    python3 -B fetch_sources.py --verify-pinned .
    python3 -B fetch_sources.py --base ../../haruna-geodata --out /tmp/haruna-world04-osm

The first command reads exact published versions from the public OSM API. The second selects the latest available version at/before the cutoff for the known corridor and combines it with the old 5-way parent extract. Neither command is needed by the game. To recrop the original 43 MiB TIFF, use the tileURL in `cop-dem-crop.json` and run `python3 -B derive.py --tile /path/to/N36E138.tif --out /tmp/haruna-world04-raw` with GDAL/Python installed. Original file MD5 must be 990c02e5fb403cfc6898f0fa936fbcdf. See [attribution and database notices](DATA-LICENCES.md).
