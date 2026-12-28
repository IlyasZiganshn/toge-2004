# Shakemachi road earthworks

This mesh is an original graded cut/fill reconstruction along the existing approach and lake-road control section. It uses the existing derived road/terrain coordinates in this project. It is not a claim of an engineering survey or the precise appearance in 2004. The source elevation grids, route, bridge, shoreline, and every road-contact triangle were left intact. See `../DATA-LICENCES.md`, `../COPERNICUS-NOTICE.txt` and the original World 06 source notices for OpenStreetMap and terrain attribution.

`corridor-batters.mjs` is the editable offline construction algorithm (metres); it is NOT run while driving. The shipped bytes are in `corridor-batters.bin.gz` (SHA-256 575d144312882c6ca036cea0e6204a5635b40ef7db0eb864c6547543461e8585), with an uncompressed fallback (SHA-256 7645b15c1856a65c84e25b96f9c276b817867444b911e75aff0b5ad99aff308f). `corridor-resource.mjs` verifies and decodes these buffers, uses the current world-space PBR ground material, and grounds vegetation on the same triangles.

Regression checks on the released Float32 coordinates: 48,078 indexed triangles (48,015 with nonzero area); any tiny overlap in plan with road-contact triangles is at least 32.6 mm below the road in 3D. Existing road collision and bridge/water geometry are unchanged. These are geometry checks, not claims of hardware frame rate or physical road survey accuracy.
