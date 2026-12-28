# Shakemachi: the first three-arm road network

This real-location, period-informed test scene is independent of the fictional World 01 course. Right-handed local data uses [east, relative height, north]; Three.js uses [east, height, -north]. The words lake/shrine name directions, not endpoints at the actual lake or inside the shrine grounds.

| Edge | Direction in data | Unique horizontal length | OSM way versions |
|---|---|---:|---|
| inbound | Takasaki side to junction | 1150.155 m | 215296699 v6, reversed |
| lake | junction left toward Haruna Lake | 584.354 m | 198364674 v4, 198364672 v4, 198364673 v4, reversed |
| shrine | junction right along shrine approach | 221.284 m | 197005594 v4, reversed |

Total 1955.793 unique metres, not doubled for two-way travel. 83 distinct source nodes; 435 samples include every horizontal vertex and collinear subdivisions ≤5 m. Junction [922090491 v4](https://api.openstreetmap.org/api/0.6/node/922090491/4) lies at 36.4530577° N, 138.8479745° E. The 2016 way 198364672 is tagged as a bridge (about 19 m); the source does not establish its exact deck height. The extract does not prove particular 2004 restrictions, widths, markings or speeds.

## Dating and provenance

- The [shrine's own account](https://www.haruna.or.jp/?p=1170) records a later reconstruction and identifies both approaches. [Takasaki City](https://www.city.takasaki.gunma.jp/site/cultural-assets/4235.html) records later bus-stop and surfacing changes. Do not reproduce those later details as historic fact.
- The [field study in Japan's National Diet Library](https://dl.ndl.go.jp/view/prepareDownload?contentNo=1&itemId=info%3Andljp%2Fpid%2F8557773#page=3) describes the two routes and the 2003 settlement including shops, lodgings, post office and museum. No map artwork from the study was copied. The city's [historic address crosswalk](https://www.city.takasaki.gunma.jp/page/4635.html) establishes the period municipal label 群馬郡榛名町大字榛名山 for 社家町, before incorporation in Takasaki in 2006.
- The OSM data record as at 2017-01-01T00:00Z predates the documented reconstruction. All five way records were last edited in January 2016. Each node version is the latest at or prior to the cut. The old junction uses a different node than today's. The complete small ODbL source extract has all nodes, ways, coordinates, tags used, version IDs and dates; no contributor personal metadata is necessary. Pinned records were independently checked by versioned OSM API multi-fetch, 83 nodes and 5 ways on 2026-12-28 UTC. This is database dating, not a claim of 2004 survey. No exact 2004 aerial photograph has been verified. The [GSI photo archive](https://service.gsi.go.jp/map-photos/app/map) distinguishes dated photos from a generic 2004-onward layer.
- Horizontal uses OSM only; the source is separate from the Copernicus elevation records. No historical MLIT road shapefile was incorporated. See [DATA-LICENCES.md](DATA-LICENCES.md), including how to offer machine-readable source and visible game attribution.

## Heights and limitations

The [Copernicus public GLO-30 2021 DSM](https://registry.opendata.aws/copernicus-dem/) includes buildings and vegetation; it is not surveyed pavement. The compact crop contains original 30 m source samples rounded to 0.0001 m for storage, not accuracy. The 39 × 76 terrain grid has 25 m spacing and ≥150 m margin; oversampling creates no new topographic detail. Junction elevation = 821.993 m. The engineering profile combines bilinear DSM heights, a 19 m Gaussian smoother with fixed endpoints, and a 15% maximum longitudinal design-grade envelope. The prescribed cap is not a measured historical grade. Peak differences against raw DSM are 3.916 m inbound, 8.402 m lake, 0.473 m shrine. See [Copernicus notice](COPERNICUS-NOTICE.txt).

Independent internal-only check on 2026-12-28 used [official GSI DEM5A and DEM10B](https://maps.gsi.go.jp/development/ichiran.html), decoded with the [GSI PNG specification](https://maps.gsi.go.jp/development/demtile.html). Junction samples = 820.40 m (5A) and 822.25 m (10B). DEM5A left gaps on the lake arm; DEM10B covered all arms. Comparing heights relative to each source's own junction, the peak game vs 10B differences are 21.28 m inbound, 23.49 m lake, and 4.50 m shrine. Steep terrain, bridges, tree/building returns, realigned roads, dissimilar resolution and vertical datums preclude a road-level accuracy claim. GSI tiles are not used or distributed in the game; [GSI explains use procedures](https://www.gsi.go.jp/LAW/2930-index.html).

## Reproduce (from this directory)

Normal offline rebuild needs only Python 3:

    python3 derive.py --out /tmp/shakemachi-rebuild
    python3 test_geodata.py

Optional online verification: python3 fetch_sources.py --verify-osm. Optional recreation from full original: download N36E138 public tile from URL held in cop-dem-crop.json, then run python3 derive.py --tile /path/to/tile.tif --out /tmp/shakemachi-original. GDAL Python + numpy are required only for this last step. The tile content MD5 is checked before reading. Five tests cover shared endpoints and turn direction, historical record identity and uniqueness, lengths/grades vs independent great-circle formula, terrain bounds, and byte-for-byte offline regeneration. This verifies the data model only. Native road/physics checks, browser driving and historical visual signoff are separate.

### Air-photo index check

The [GSI individual-photo index](https://maps.gsi.go.jp/development/ichiran.html) in the junction’s zoom-14 tile and eight adjacent tiles returned 78 camera-centre records. No 2004-dated record was found in this bounded search. Candidate pre/post-period photographs to inspect: ID 623045, 2001-10-27, centre about 909 m away (1:30,000); ID 258858, 2006-10-12, about 978 m away (1:30,000); ID 87388, 2000-11-19, about 622 m away (1:40,000). Camera-centre distance is not a footprint, proof of visibility, or permission to reproduce imagery. No pixel geometry was taken from these images.
