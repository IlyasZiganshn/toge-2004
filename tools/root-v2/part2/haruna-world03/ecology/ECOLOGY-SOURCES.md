# Shakemachi: authored summer forest, not a historical inventory

This layer is confined to the extra native Shakemachi region. All coordinates,
sizes, clearing boundaries, stand species, ages and roadside plant groups are
**designed for the game**, not a species map or stem-by-stem reconstruction in
2004. No cedar shown is a replica of a named natural monument. No LiDAR was
used to make this layer. The city of Takasaki records a Cryptomeria on the
Haruna Shrine approach; it supports the regional choice of sugi, not every
individual location or the composition of the present/past forest:
https://www.city.takasaki.gunma.jp/site/cultural-assets/4631.html and
https://kunishitei.bunka.go.jp/bsys/maindetails/401/539 .

## Asset chain

The four binary assets are **byte-identical** to the following paths in
IlyasZiganshn/toge-2004 at af24d9609bba9f8014be1d2b896759c8b529f211.
The project is not automatically open-licensed; original project art is reused
inside the same project. See repository LICENSES.md / ASSET_REGISTRY.md.

| Local file | Exact pinned source | SHA-256 |
|---|---|---|
| SugiGrove.glb | models/packed/SugiGrove.glb | bc3f11f98aa12072a488671c4463c01773927b3a5472e9c98a96122348a8f666 |
| sugi-droop.webp | models/botany/sugi-droop.webp | 51bb5721f00af6ac87f23c231cdd1656c73178bbd50583eecd3edc6e6fd3c53c |
| FernBank.glb | models/packed/FernBank.glb | 3c73a63906064365502481e9a1d31aa017562918cbf97f27b6b5607e98954b12 |
| fern-scan.webp | models/botany/fern-scan.webp | 75e02620ec9366f65427bb83c61e3cdeb0ca5c0a0065469273d4936b8a223d4f |

* Cedar: three manually authored Cryptomeria crown/trunk forms from
  models/sugi_grove.py / SugiGrove.blend; physical needle sprays made and
  baked in models/botany/bake_canopy.py / SugiNeedleStudy.blend. Retains
  folded branches, cylindrical wood UVs, AO, normalized taper and branch loss.
  Uses the base game's registered bark material.
* Four fern clumps: **Fern 02**, Rico Cilliers (modeling) and Rob Tuytel
  (scanning), Poly Haven, [CC0 1.0](https://polyhaven.com/license), original
  [asset](https://polyhaven.com/a/fern_02). Existing project retopology and
  RGBA conversion: models/botany/fern_prepare.py, FernBank.blend. Not a
  species determination or a scan made in Haruna.
* New original studies in forms.mjs: red-pine-like ascending crooked limbs
  with paired sprays and irregular flattened needle masses; a summer
  maple-like form with a forked crown and individual folded, palmately lobed
  leaves; low graminoid tufts with individually arched ridged blades. Summer
  foliage is green rather than a generic autumn foliage pack. No imported
  artwork for these shapes. These are morphology descriptions, not botanical
  field IDs. Three geometries per canopy study and position-dependent age,
  radius, height, rotation and shade variation.
* Tree LOD0 preserves branch and leaf structure; LOD1 has separate stems and
  three-dimensional subordinate crown masses; LOD2 has reduced solid crowns.
  All levels are fixed in world space, not camera-facing sprites. Ground cover
  is fully geometric in its visible near bank. LOD switches in 28 m patches
  with hysteresis; no frame-rate claim or optimization benchmark is made.

## Placement and constraints

Axis convention x east, y up, z south. Terrain supplied by World02 is the
road-adjusted triangulated Copernicus **DSM**, not bare-earth survey heights.
Stems sit at the rendered ground triangle, not independently sampled DEM.
The disk bounded by the **entire rotated crown** cannot cross any modeled road
triangle/shoulder, the extended oriented inn footprint, the terrain boundary
or additional exclusions supplied by the bridge/water layer. Steep slopes
and close trunks are rejected; low plants may overlap naturally in banks.
Coverage, crown forms and stage mixes are design assumptions; the local
terrain and road data retain their separate notices in the parent build.
