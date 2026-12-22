# ASSET_REGISTRY

Авторские процедурные и Blender-ресурсы проекта (сжаты Meshoptimizer через models/optimize.mjs и встроены через Vite ?url&inline):
- models/interior.py -> Cabin.blend / Cabin.glb -> models/packed/Cabin.glb (197,696 байт) - салон, кресла, тоннель, селектор КПП, ручник и педали.
- models/cockpit.py -> Cockpit.blend / Cockpit.glb -> models/packed/Cockpit.glb (443,428 байт) - скульптурное торпедо, козырек приборки, центральная консоль, воздуховоды, передние стойки, кожух колонки с рычажками и 3-спицевый руль (`Wheel`) с квантованными `[0, 1]` `TEXCOORD_0` UV под PBR-микрофактуры.
- models/driver.py -> Driver.blend / Driver.glb -> models/packed/Driver.glb (60,676 байт) - скульптурные гоночные перчатки (`Glove`) с защитой костяшек, замшевым хватом, красным ремнем и рукава куртки (`Sleeve`) с UV.
- models/drinks.py -> Drinks.blend / Drinks.glb -> models/packed/Drinks.glb (252,700 байт) - японский автомат Aozora с текстурным атласом этикеток (Pillow).
- models/ramen.py -> Ramen.blend / Ramen.glb -> models/packed/Ramen.glb (141,752 байт) - придорожная закусочная с норен, фонарями и вертексной окраской; вывеска рисуется на канвасе.
- models/house.py -> House.blend / House.glb -> models/packed/House.glb (45,168 байт) - двухэтажный жилой дом Гуммы с цоколем, черепичной крышей, балконом, ставнями тобукуро, кронштейнами свесов, электрощитком, забором, фонарем крыльца и водостоками.
- models/konbini.py -> Konbini.blend / Konbini.glb -> models/packed/Konbini.glb (17,824 байт) - круглосуточный магазин с козырьком входа, колоннами, колесоотбойниками, постерами, ATM, венткоробом, подсветкой витрин и вывеской на канвасе.
- models/coupe.py -> Coupe.blend / Coupe.glb -> models/packed/Coupe.glb (46,948 байт) - встречное спортивное купе начала 2000-х.
- models/kei.py -> Kei.blend / Kei.glb -> models/packed/Kei.glb (29,836 байт) - встречный японский кей-кар с жёлтыми номерами.
- models/trees.py -> Cedar.blend / Cedar.glb -> models/packed/Cedar.glb (9,856 байт) - 3D японский кедр (суги): ствол с AO и 9 ярусов горизонтальных ветвей под alpha-cutout хвою 512 x 512.
- models/trees.py -> Broadleaf.blend / Broadleaf.glb -> models/packed/Broadleaf.glb (9,832 байт) - 3D лиственное дерево с разветвлённым стволом и 25 картами кроны под alpha-cutout листву 512 x 512.
- models/trees.py -> Shrub3D.blend / Shrub3D.glb -> models/packed/Shrub3D.glb (3,216 байт) - 3D придорожный кустарник/папоротник из 6 изогнутых карт.

Процедурные подсистемы: приборы и руль в cockpit.ts, руки водителя в driver.ts, дорога в road.ts, окружение и текстуры в world.ts, панорама в sky.ts, звук и музыка в audio.ts.

Шрифты без правок из npm Fontsource: Zen Kaku Gothic New 700 (The Zen Project Authors, https://github.com/googlefonts/zen-kakugothic) и Barlow Condensed 600 / 800 italic (The Barlow Project Authors, https://github.com/jpt/barlow). Оба SIL OFL 1.1, полные тексты в public/zen.txt и public/barlow.txt.

Сторонние фотограмметрические PBR-материалы (CC0 1.0 Public Domain, Poly Haven, https://polyhaven.com/, оптимизированы в `public/textures/` с сохранением Diffuse/Normal/Roughness/AO):
- `asphalt_02` (Asphalt 02) - автор Rob Tuytel, https://polyhaven.com/a/asphalt_02 - CC0 1.0 (`asphalt_*.jpg`, 1024 px, ресайз + mozjpeg q80/86).
- `chinese_cedar_bark` (Chinese Cedar Bark) - автор Charlotte Baglioni, https://polyhaven.com/a/chinese_cedar_bark - CC0 1.0 (`bark_*.jpg`, 512 px, ресайз + mozjpeg q80/86).
- `concrete_moss` (Concrete Moss) - автор Rob Tuytel, https://polyhaven.com/a/concrete_moss - CC0 1.0 (`concrete_*.jpg`, 512 px, ресайз + mozjpeg q80/86).
- `forest_ground_04` (Forest Ground 04) - авторы Rob Tuytel, Rico Cilliers, https://polyhaven.com/a/forest_ground_04 - CC0 1.0 (`ground_*.jpg`, 1024 px, ресайз + mozjpeg q80/86).
- `fabric_leather_02` (Fabric Leather 02) - автор Rob Tuytel, https://polyhaven.com/a/fabric_leather_02 - CC0 1.0 (`leather_*.jpg`, 512 px, ресайз + mozjpeg q80/86).

Музыка - оригинальный синтез After Rain, Lake Mist и Redline в audio.ts. Пользовательские аудиофайлы в архив не включены.

Private optics & road review: models/sugi_grove.py → models/SugiGrove.blend → models/packed/SugiGrove.glb. Three original editable Cryptomeria crown/trunk structures; no downloaded tree mesh. Materials reuse the registered bark scan and authored branchlet alpha atlas. Mirror lenses, weep outlets and guardrail delineators are original parametric mesh parts.

Botanical pass (private). models/botany/SugiNeedleStudy.blend and bake_canopy.py: original physical awl-like needles, stems and side sprays; transparent Cycles renders baked into two cropped WebP RGBA atlases. models/botany/BroadleafStudy.blend and bake_broadleaf.py: original structural twigs and individually folded, serrated summer leaves. The real-time cedars use folded bough strips; high-detail branch source is baked, not instanced 56k faces per spray. Fern 02 by Rico Cilliers (modeling) and Rob Tuytel (scanning), Poly Haven, CC0 1.0: https://polyhaven.com/a/fern_02 ; license https://polyhaven.com/license . The four supplied specimens are used as licensed fern morphology, not claimed to be species determined in Gunma. Original 1K diffuse + alpha combined to WebP; normal map reduced to 512. Four reduced geometries (180, 180, 180, 179 triangles); editable FernBank.blend, preparation script and packed GLB included. No live Poly Haven API or image CDN calls required when playing.

## Gunma Coupé ’99 (private visual build)
- Original work: asymmetric right-hand-drive instrument-panel moulding, twin-shell instrument visor, four recessed gauge barrels, stock-style three-spoke 356 mm wheel with split lower fork and individually modelled saddle seams, door-card stampings and woven inserts, door-release cups, seals, grilles, lower knee cover and revised pedal caps. Authored in Blender; editable objects are preserved in models/Cockpit.blend and models/Cabin.blend. Generator: models/cockpit.py, models/coupe99_cabin.py and models/interior.py.
- Gauge graduations, scales, markings and climate-control print are original. Neutral daylight faces and amber night faces share one scale with the moving needles. No scanned logos or manufacturer trade dress.
- Materials retain previously licensed Poly Haven grain where used; new textile micro-weave generated locally. Traffic beam falloff and localized tree-canopy sky visibility are original code. No Pioneer assets were embedded.

Mikage Pass: original route-streamed ravine geometry, three procedural tree recovery shapes, interlocking crown geometry, gabled valley homes with paired inhabited windows; src/ridgeline.ts. Ground uses the existing bundled CC0 soil scan. Herbarium / cockpit / optics assets are retained. No model, texture, recording or code from the Pioneer comparison has been imported.

Distant cluster masters: `models/botany/bake_mikage.py` creates two original metre-scale multi-tree stands from individually bent terminal sprays and forked wood. Their `mikage-{cedar,mixed}.webp` transparent orthographic Cycles bakes populate three-axis stable folded meshes beyond the full-resolution roadside trees. Both the generator and source textures are included. No external tree art used in these assets.

## Driver Studio — original garment / gloves
Source: models/studio_driver.py, editable models/Driver.blend; runtime models/packed/Driver.glb. Original geometry, exposed fingertips with release shape keys, palm/hand patterns, asymmetric garment folds and sleeve seams. Materials authored in Blender and the original runtime weave. No imported third-party character mesh, texture or recording.

### Ishi Cut
- Mossy Stone Wall, photogrammetry by Amal Kumar for [Poly Haven](https://polyhaven.com/a/mossy_stone_wall), [CC0](https://polyhaven.com/license). Measured scan area 2 m. Albedo, tangent-space normal, ambient occlusion/roughness/metallic and displacement derivatives authored from the original maps. Download provenance, original hashes, derivatives and conversion recipe in `models/surface/`. Original retaining profiles, geometry LOD, drainage cut, welded grates and weather response are authored for TŌGE. This asset is not represented as a scan of Japan.

### Gunma Driver Dynamics
The driver's full body, coupe interior, front bonnet, wheels, tail optics, glove and new thumb articulation are original Blender work, not extracted from another game. Geometric era reference: [Nissan's original 1999 Silvia launch documentation, exterior/interior specifications and press photograph](https://global.nissannews.com/en/releases/release-9cd833c24c8642e8989dd682777da687-19990119-e_presskit). The centrally weighted cluster, five round shutter registers and right-side 52 mm/250° pressure instrument inform this fictional Gunma car. No manufacturer photos, logos, sounds, or third-party game assets are distributed.

### Original coupe coachwork
`models/coachwork.py` authors actual wheel apertures, near fender returns and wheel buckets, independent laminated panes, soft curvature, seats and headrests, open lower apertures, reflector headlamps, the boot panel and exhaust surrounding geometry. `models/coach-lod.mjs` generates the low-poly distance/ghost variant from this same author-owned geometry (not redistributed third-party files). The 2.55 m rendered axle spacing agrees with the driving simulation. All prior cockpit, driver and scan notices remain valid.

Tenohira: models/tenohira.py and models/tenohira_wheel.py are original procedural Blender sculpts encoded in metres, independent of Pioneer art. Skin folds and per-vertex pigment/ambient occlusion are authored locally. Nails conform by ray projection to the final skin, with their own Release shapes. models/Driver.blend and Cockpit.blend remain editable. The knitted flexing cuff uses actual three-dimensional wrist and elbow tangents. Only the previously documented CC0 leather normal is reused on the wheel.

Gunma Soundfield: all new acquisitions are generated internally. The continuous inline-four, discharge/valve and exhaust-runner network, original stereo roof/glass drop impulses, road tread, cabin control foley, tyres/shoulder and tunnel paths are original DSP. The FM compositions are the game's own 3 stations; import does not upload or redistribute music. No recordings, code or music from the reference game enter the product. The separated reference captures used for private comparison are deliberately excluded from source and build.

Kasumi uses authored geometry/optics and existing licensed scenery; no external recording, reference art, texture or model added. All optical before/after captures are from TŌGE.

## Kaidō roadside precincts
Original master: models/kaido/Kaido.blend plus its modelling source build.py, author-painted enamel atlas (paint.py; physical sizes in metres). Independent buildings, authored sign designs, fitted gas dispensers/hoses, yokura-style rooftop vent, shelter, pavilion, map and 8m open gallery. Original three-dimensional mulberry leaves/canes in src/kaido.ts. Scanned timber maps: Poly Haven Wood Planks by Amal Kumar, CC0.

## Tanigawa field studies
- Six original Blender canopy studies, Cycles-baked to a 3×2 UV plate; source models/tanigawa/bake_trees.py.
- [Rock Face 04](https://polyhaven.com/a/rock_face_04), Dimitrios Savva, CC0: albedo, normal, roughness and displacement for local geology, not painted panorama.
- [Rock Face 02](https://polyhaven.com/a/rock_face_02), Dario Barresi and Rico Cilliers, CC0: mesh with its own textures, reduced near/far geometry; both included in the same packed GLB. Procedural landscape placement and drainage are original.
