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

## Native Pinus replacement candidate

The dominant visible species around the initial Route 33 spawn is the red-pine-like study (kind 1). Its previous opaque mass-lobes are replaced by three original Blender 4.3.2 models; each uses the same authored primary/secondary branch framework and spray sockets across LOD. Foliage uses a texture of modeled twig geometry and paired long tapering needles, not a photographed tree or the reference photographs. The master needle source, UV meshes and three LODs are editable in PinusNeedleStudy.blend and PinusGrove.blend (engineering source archive). LOD0 uses the unchanged project's registered scanned bark material; medium/far levels combine the same bark diffuse image into the original atlas, so their woody support remains textured. That exact reused bark diffuse source is /preview/root-v2-10/textures/bark_diff.jpg, Git blob 3767243f659fa66020fe256a79584f10c1c084. The donor is [Chinese Cedar Bark](https://polyhaven.com/a/chinese_cedar_bark), Charlotte Baglioni / Poly Haven, CC0 1.0. It is a game-art bark donor, not a botanical specimen of Japanese red pine. The diffuse is reused unchanged (resampled in the atlas). Needle geometry, original needle atlas regions and authored Pinus meshes are new work for this project, with no borrowed photography or proprietary vegetation asset. No spruce/cedar/maple species positions or terrain/ecology masks change. This is a visual model study created for a historical setting, not a photographic reconstruction of an individual pine.

### Pine LOD0 refinement (V2)

The trunk and bough network remains authored. Each broad branch support now has a tapered twig and several smaller terminal fascicle cards anchored on that twig, representing physical paired long pine needles rather than a single metre-scale feather. The original Blender terminal-needle source is PinusTerminalNeedles.blend; all UV, meshes and per-vertex 3D aggregate crown normals are editable in PinusGroveV2.blend. The near atlas is separately baked from our own terminal branchlets (no photography), with exact-alpha WebP encoding. Near cutout threshold 0.37 limits opaque expansion under automatic mip averaging; intermediate/far boughs use 0.34. Three's sample alpha-to-coverage is enabled only on a confirmed multisampled existing game color framebuffer. The near foliage shader preserves the authored outward local crown normals independent of the support card front/back orientation. New needles are separate from the earlier medium/far atlas; the Chinese Cedar Bark CC0 donor and all other species remain untouched.

### V3: preserve needle mass at real camera distance

V3 keeps the exact V2 near needle atlas RGB and alpha, the original bough atlas, PBR roughness and the same near .37/mid-far .34 cutout limits. It corrects double suppression of already minified alpha in native alpha-to-coverage: medium/far use hard cutout; near large leaf edges keep native multisample smoothing, gradually returning to exact hard sample coverage for minified terminal sprays. This is texture footprint based, not distance fog, opacity tint or changing leaf color. The same original branch architecture has additional physically attached tapered secondary twig forks and small terminal needle groups at two depths; each remains in the same normalized finite tree envelope. The editable model is PinusGroveV3.blend. The modeled terminal-needle source and both atlases are the same V2 sources.

### Sugi / local 1.5 km Haruna approach visual pilot

This designed local layer covers the existing inbound road (1,150.155 m)
and the first 350 m of the lake approach, not the remainder of World06.
The original historical OSM road snapshot is 2017 and contains no forest-stand
polygons; the later Copernicus DSM is not a land-cover map or bare-earth survey.
The [Gunma Prefecture Haruna trail description](https://www.pref.gunma.jp/page/1189.html)
documents cedar and broadleaf woods around Haruna Shrine and sugi/hinoki
plantations on lower mountainsides. [Takasaki local history](https://www.city.takasaki.gunma.jp/uploaded/attachment/5987.pdf#page=2)
describes the southern Haruna slopes predominantly as secondary forest and
managed stands, and notes the preserved cypress forest in the shrine environs.
These support locally layered conifers, not the exact 2004 species, stand or
installation coordinates. The existing pine, maple, understory, stream, roads,
buildings and open windows are preserved. No new tree is an assertion of a
particular historical stem.

Three editable original model variants (SugiApproach.blend) have irregular
vertical trunks, layered drooping branchlets and common LOD sockets. Their alpha
needle source is the exact project's own previously modeled sugi-droop.webp
(see original asset chain above), with unchanged alpha in the new atlas.
The bark tile is the exact existing game's Chinese Cedar Bark diffuse (Charlotte
Baglioni / Poly Haven, CC0; [source](https://polyhaven.com/a/chinese_cedar_bark)),
used as a game-art donor, not a verified Cryptomeria bark specimen. No
reference photographs or proprietary assets are imported.

The static overlay haruna-approach-stand.json selects only the local model
variants on existing cedar placements and small author-designed infill groups.
All new stems were evaluated offline against the current native road triangles,
actual terrain/batter mesh, slope, river, bridge, property and shore exclusions,
with a canopy buffer to the road and local stem-spacing limits. The loader
validates the small authored table once before entering the region; no
new seed, geometry generation or map streaming while driving. This candidate
is enabled by default in the local daylight candidate. The internal QA rollback
parameter ?sugi=0 restores the exact prior regional forest. Other game regions remain unchanged.

#### Road-edge R2 binding
The local stand table is rebound to the exact final Route33 road-edge exclusion (SHA-256 6854d8f760d193e1265af211c5d4c78ae6a2a5abdd58b59cc1328652d4921db3). Existing terrain/road-edge masks remove 27 original vegetation IDs, and the base algorithm has four newly valid/11 shifted vegetation records under these masks: current pre-stand layout is 114,199. The three rejected sugi variant replacement IDs remain absent (1,096 replacements remain); all 289 original new grove stems still independently clear the final mask, so their positions are preserved without any extra replenishment. No original removed pine/maple/understory records are restored. Model art and Blender source are unchanged.


### Local Acer summer broadleaf model reconstruction, R7 basis

Existing `kind=2` maples in the first 1,150.155 m inbound and the first 350 m
of the lake approach, with a bounded 280 metre crown-scene corridor selected
against exact R7 roads, are artistically replaced by three original editable
Acer canopy variants 3–5. The 1302 model selections preserve EVERY stem ID,
world coordinate, height, radius, rotation, age stage and tone. No layout seed,
land-cover decision, terrain field, existing Pinus/Cryptomeria art, clearing,
river, road, or ground cover is altered. Legacy models outside this geographic
sector remain unchanged. The static table is validated against the actual
R7/R2 layout before scene creation. Internal QA `?acer=0` restores the exact
prior models; default is on. The prior `?sugi=0` remains independent.

Botanical visual reference: [RHS Acer palmatum var. amoenum](https://www.rhs.org.uk/plants/232427/acer-palmatum-thunb-var-amoenum/details)
and [NCSU Extension Acer palmatum](https://plants.ces.ncsu.edu/plants/acer-palmatum/)
for mature rounded branching form, paired leaves and the deeply palmately
lobed, 5–10 cm blade. These are botanical morphology sources ONLY, not
photographs used as textures; not a confirmation of individual species or
stems around Haruna in 2004. All new leaf blade geometry, venation, twigs,
branchlet bake, tree geometry, UVs and LODs are original project assets,
provided CC0-1.0 in the editable `AcerTerminalLeafStudies.blend` and
`AcerApproach.blend` source archive. They are summer green, with no invented
autumn tint or generic opaque sphere crown.

The realistic trunk material uses **Bark005** by ambientCG / Lennart Demes,
[CC0 1.0 source](https://ambientcg.com/view?id=Bark005), downloaded 1K JPG
ZIP (`https://ambientcg.com/get?file=Bark005_1K-JPG.zip`, SHA-256
`3a6181f9b1f056d4807532ce456518d81ccd63d44532bd31320136bd9012ec84`).
It is a smooth light hardwood-like scanned game-art surrogate, **not a
verified Acer bark sample**. Near material uses resampled diffuse, OpenGL
normal and roughness maps (512x256); normal/roughness use lossless linear
encoding, map and roughness response are physical not a painted highlight.
Medium/far reuse the same donor color in the atlas alongside the actual
modeled twig leaflets. All source asset bytes and generation steps are retained.

The three LODs use one woody architecture and normalized common height/radius,
with many small curved leaf-bearing groups anchored to specific fork sockets,
rendered via exact alpha and local 3D canopy normals. No camera-facing tree,
solid crown ball, fog mask or runtime scattering is used. New model resources
are completely read and image-decoded before scene construction. Shadow forms
use the same actual model geometry and materials, including selected variants.

#### Acer crown volume normal correction (V2)

The actual daytime F1 comparison at inbound 645 m showed excessive even
upper illumination on the previous newly reconstructed leafy tree forms.
This revision changes **only foliage normal data** in the GLB. It is not
an albedo, opacity, ambient multiplier or colour grade adjustment. Within
each actual original L0 leafy branchlet cluster, deterministic triangular
quadrature samples the parts of the original support mesh that survive the
unchanged foliage texture's alpha threshold. The resulting physical metre
centroid and regularized 3D covariance define an outward ellipsoid field;
22% of the normalized field uses the same whole-crown geometric outward
normal for continuity between neighbouring boughs. Matching L1/L2 derive
from those identical L0 cluster/whole-crown reference volumes. The former
fixed +Z term is removed. Wood surface normals remain unchanged. No
geometry, UV, index, color, texture, position or material byte changes.
Existing double-side shader cancellation only prevents reversing this
3D crown field when observing the reverse face of a support triangle.

Native CPU checks confirmed identical GLB JSON and bytes outside the
foliage normal accessors, identical vertex indices/positions/UVs, unchanged
alpha, exact current layout/ground field and all geometry budgets. At the
R7 actual 11:30 solar direction, deterministic alpha-bearing triangle
samples give ~53–54% upward normals for near and ~46–51% for mid/far, versus
~94% near and ~90–93% mid/far in the prior version. Both the direct dot
product and integrated sky irradiance are reduced according to the
physically derived outward normal distribution, not through a global
brightness control. The source archive includes the complete editable
Blender geometry and deterministic normal fitting script. This numerical
unoccluded irradiance proxy does not claim a measured leaf BRDF, actual
frame acceptance or full self-shadowing.


### Bounded mature upper-ridge landscape composition (R9 source)

This authored composition is limited to four explicit canopy zones inferred
from true running F1 terrain gaps at stations 55 and 645 m. The original
12.02 km regional map does not expand. Only 321 new physically rooted stems
in 4 upper forest zones, with minimum full crown clearance
18.52 m beyond actual road, and source/terrain checks.
Existing 114488 vegetation records retain their coordinates, radii,
heights, age, rotation and all other attributes. 3083 older cone-like
sugi form IDs within a 400m visual collar of the original 1150m inbound and
first 350m lake approach, plus 109 old local Sugi model
IDs only within the four zones, replace **model variant only**. No low willow
regrowth, 1979–98/2013 settlement, clearcut, shore, real road cut, bridge,
river, garden, building approach or current roadway is populated. Exact site
masks guard roots, spacing, canopy clearance and real slope, once at build.
No forest is regenerated while driving. `?groves=0` is an internal QA rollback
to R9; disabling earlier `sugi` or `acer` QA overlays also disables this
strictly dependent layer. The older regional kind 2 label 'maple' is the
existing broadleaf runtime bucket; new variants 6..8 model mature oak/chestnut
form studies and are not inferred Acer stems.

**Habitat provenance:** Ministry of the Environment / Biodiversity Center
Japan (環境省 自然環境局 生物多様性センター), historical actual vegetation map
1:50,000 Gunma 1979–1998 (`veg50000_10gunma`, item `2093b85e5b72475aa1da1edc5aaeb62e`),
[official FeatureServer](https://svr-moej.gisservice.jp/arcgis/rest/services/Hosted/veg50000_10gunma/FeatureServer);
modern 1:25,000 actual vegetation map 2024, Kanto layer, local records surveyed
2013 (`veg2024bk3`, item `490a48eaae6d464f8feacc50ad5bf6e5`),
[official FeatureServer](https://svr-moej.gisservice.jp/arcgis/rest/services/Hosted/veg2024bk3/FeatureServer).
Both item terms explicitly permit CC BY4.0 ([Biodiversity Center terms / PDL1.0](https://www.biodic.go.jp/copyright/terms_of_service.html)).
Historical query SHA-256 `284f639ff8bf5d6673beaf3ca30e03c34e0319455323c9aa4d9d99c1b93247cc`, modern query SHA-256
`ce89660e3f59609ddef27df67feb2624745ab3cc09fc0489f78578312b4b4281`. Derived/edited by the TŌGE 2004 developers;
not an official map of individual stems and **not exact 2004 land cover**.
Both mapped layers must describe forest at every source candidate centre and
full crown boundary sample; an additional conservative 8m overlap interior
margin on the design grid excludes mapped settlement and low willow/shrub.
Contradictory forest type between dates is a deliberately uncertain mixed
period-appropriate conifer/broadleaf artistic reconstruction, not a claim
that a particular 2004 vegetation type was surveyed. Historic aerial imagery
served only as a visual check, not texture or game artwork.

New mature Broad (oak/chestnut-informed) and Conifer (local tall layered
needle-bearing forest type, species uncertainty explicitly retained) original
editable Blender 3D models use three distinct branching forms and common
LOD sockets, actual UV alpha foliage, density-bearing multiple small sprays
around physically rooted woody branch geometry, and local/whole 3D outward
volume normals estimated from their real alpha-bearing original near canopy.
No opaque sphere crown or whole camera-facing tree. Original broadleaf leaves
are individual modeled alternate elliptical shallow-lobed or serrate blades,
venation and twigs, baked in Blender. Conifer compact branchlet atlas derives
from the project's exact original modeled sugi-droop source (multiple attached
sprays); no borrowed vegetation photograph or reference photo is sampled.
The same CC0 Chinese Cedar Bark (Charlotte Baglioni / Poly Haven,
https://polyhaven.com/a/chinese_cedar_bark) is the reused project art donor for
wood surfaces, not a verified Quercus/Castanea/Larix or Cryptomeria specimen.
The new original models/author scripts are supplied CC0-1.0; derived vector
habitat selection retains source CC BY4.0 attribution. All resources load and
decode prior to scene construction, no late geometry spawn. The real shadow
selector uses the new models' own actual forms and placements.
Original ground canopy attribute field Tree SHA changes from `389f6c5b528aa6a37de3e0342e60e9eb834662a151c95b63a7b765dce8f35132`
to `fba985214c4e5c1855b7af9f87527150f2c26d42e71d33833f5c183323775675`; precomputed ground/understory resources MUST be revalidated
and recomputed against this exact final tree input before combined release.


### R11 lower Salix-habitat fringe study, upright terminal shoots V2

33 low, multi-stem, native-rooted shrubs (0.57–1.42m authored heights) in three bounded, noncontinuous lower left shelf pockets at native inbound station 593–636m. 13/14/11 irregular crooked basal stems and 183–286 actual leaf-bearing narrow shoots per form; separate model-derived dorsal and lighter abaxial leaf materials, measured source shoot atlas physical aspect, ascending median ~64 degree growth. V2 replaces the rejected V1 wide horizontal blade-like support plates with independent up-growing twig silhouettes. Fixed geographic L0/L1/L2 uses the same source forms/UVs and physical roots; no movement-time rebuilding, distant billboard or global fog. No changes to the exact 114,809 native plant placements (93,651 trees), the accepted 728 clump rows, soil mask/materials, houses, route or mature canopy field. Lower shelf remains open between groups.

Habitat reference, not individual 2004 vegetation survey: Japan Ministry of Environment Biodiversity Center, 5th vegetation survey 1:50,000 Gunma (1979–1998), object 25522 Cryptomeria/Chamaecyparis plantation, `https://svr-moej.gisservice.jp/arcgis/rest/services/Hosted/veg50000_10gunma/FeatureServer`, downloaded selection SHA256 `284f639ff8bf5d6673beaf3ca30e03c34e0319455323c9aa4d9d99c1b93247cc`; 6th/7th vegetation survey Kanto 1:25,000, 2013 feature 2157312 ヤナギ低木群落 (VI Willow shrub community), `https://svr-moej.gisservice.jp/arcgis/rest/services/Hosted/veg2024bk3/FeatureServer`, selection SHA256 `ce89660e3f59609ddef27df67feb2624745ab3cc09fc0489f78578312b4b4281`. Public Data License attribution, CC BY 4.0 compatible; provider terms `https://www.biodic.go.jp/copyright/terms_of_service.html`. Contrasting survey dates cannot establish the exact 2004 transition date or plant positions. The original small-scale low fringe is a conservative game reconstruction in this supported transition zone, not a claim of historic horticultural precision.

Morphology studies: RHS Salix gracilistyla `https://www.rhs.org.uk/plants/57012/salix-gracilistyla/details` (a deciduous willow shrub, slender lanceolate leaves); Gunma Prefecture river management `https://www.pref.gunma.jp/page/11166.html` (willow colonization in newly exposed alluvial settings). These are reference facts only; no photos incorporated as game art. Exact local species or hydrologic history is not claimed.

All three shrub variants, 9 GLB LOD meshes, modeled roots/stems, leaf shapes, alpha-bearing branchlet studies and texture bakes are original game art, CC0-1.0. Smooth bark color uses AmbientCG Bark005 (CC0, https://ambientcg.com/view?id=Bark005), previously obtained legally in the Acer source work; it is a generic bark surrogate, not a botanical willow sample. No photographic terrain or tree texture from the vegetation surveys. Sources: `WillowLeafStudies.blend`, `WillowShrubBank.blend`, bakes, model and layout scripts and pinned official data extracts in the private source archive.


### Bounded right woodland / R15 physical GSI terrain
The actual deployed right slope was reconstructed with official GSI FY2023 elevation terrain; this separate 0.3348ha native-grounded forest bank addresses a physically documented existing woodland gap, not a new map expansion. Source-grounded 49 original fixed author placements: 27 mixed Quercus-type broadleaf, 16 Larix kaempferi-informed larch, 6 original Cryptomeria/conifer forms. Existing source ecology.layout 114,809 and 93,651 original trees unchanged, no houses/drainage/roads/terrain or old shrubs removed. Additional 49 exact native directional light proxy rows use the identical visible GLB sources, fixed geographic LODs. No full-screen or terrain billboard, no runtime tree reseed, no dynamic forest expansion.

Habitat reference (not 2004 individual-tree measurement): Japan Ministry of Environment Biodiversity Center 5th vegetation survey 1:50,000 Gunma (historical feature 25997 カラマツ植林, larch plantation, `https://svr-moej.gisservice.jp/arcgis/rest/services/Hosted/veg50000_10gunma/FeatureServer`), 6th/7th Kanto survey 1:25,000 2013 features 2155997 フクオウソウ－ミズナラ群集 (mixed oak woodland) and 2157289 スギ・ヒノキ・サワラ植林 (mixed conifer plantation), `https://svr-moej.gisservice.jp/arcgis/rest/services/Hosted/veg2024bk3/FeatureServer`. Exact selection SHA256 `284f639ff8bf5d6673beaf3ca30e03c34e0319455323c9aa4d9d99c1b93247cc` and `ce89660e3f59609ddef27df67feb2624745ab3cc09fc0489f78578312b4b4281`, PDL/CC BY 4.0 compatible; provider terms `https://www.biodic.go.jp/copyright/terms_of_service.html`. GSI old 1974–78 nationwide orthophoto (gazo1), modern photo mosaic (seamlessphoto), georeferenced z17 research tiles and actual GSI old/new native terrain only as factual reference; source `https://maps.gsi.go.jp/development/ichiran.html`, GSI terms `https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html`. No photo pixels are used as model texture/background. Distinct survey dates establish persistent wooded character, not specific 2004 species composition or exact stems.

Botanical references: Forestry and Forest Products Research Institute Karama-tsu, `https://www.ffpri.go.jp/kys/business/jumokuen/jumoku/zukan/karamatu.html`; Japanese larch deciduous habits, short spur rosettes, Hokkaido forest research `https://www.hro.or.jp/forest/research/fpri/koho/default/doumoku-index/karamatu.html`; Quercus crispula woodland morphology `https://www.ffpri.go.jp/kys/business/jumokuen/jumoku/zukan/mizunara.html`, `https://www.hro.or.jp/forest/research/fri/database/zukanf/kitanoki/b40mizunara.html`. Comparative Japanese field density research `https://www.hro.or.jp/forest/research/fri/koho/kanko/kenpo61/kenpo29.html` and `https://www.ffpri.go.jp/pubs/seikasenshu/dai2ki/documents/aua.pdf` and `https://www.jstage.jst.go.jp/article/jjfs/104/7/104_374/_article/-char/ja/` establish broad plausible stand-scale ranges, not local Haruna counts; design here is a constrained artistic reconstruction of heterogeneous stands (~245 prior+new stems/ha in the selected author patch, not official density).

Larix art: two original complete Blender tree studies with crooked irregular boughs, slender tapered trunks/true roots, exact normalized three LOD models and individual leaf-bearing chart UVs, `LarixKaempferiSpurStudies.blend`, `JapaneseLarchBank.blend`, actual modeled 24–38 needles per short spur, 24–38mm needle lengths, original shader-neutral texture bakes in `larch-spur-shoots.webp`; authored by the project and released CC0-1.0. Generic conifer bark atlas tile uses existing lawful project bark diffuse donor (Chinese Cedar Bark, Charlotte Baglioni, Poly Haven CC0, `https://polyhaven.com/a/chinese_cedar_bark`), no claim of a scanned Larix specimen. Existing original mature broadleaf and Cryptomeria model art reused intact; see prior original donor/source attribution above.
