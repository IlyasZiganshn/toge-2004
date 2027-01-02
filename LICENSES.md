# LICENSES

Права на авторский код и 3D-модели не передаются по открытой лицензии автоматически. Для распространения сборки сохраняйте файлы уведомлений в dist.

- Three.js, Three.js Authors, https://github.com/mrdoob/three.js - MIT, public/three.txt.
- idb-keyval, Jake Archibald, https://github.com/jakearchibald/idb-keyval - Apache 2.0, public/idb.txt.
- meshoptimizer, Arseny Kapoulkine, https://github.com/zeux/meshoptimizer - MIT, public/meshoptimizer.txt.
- Шрифты - ASSET_REGISTRY.md, public/zen.txt и public/barlow.txt.
- Фотограмметрические PBR-текстуры (Poly Haven, CC0 1.0 Public Domain) - полный перечень авторов и правок в ASSET_REGISTRY.md и public/textures/manifest.json.
- Снимки референса предназначены только для локального анализа. Исключены из dist и архива.

Ishi Cut: Mossy Stone Wall by Amal Kumar (Poly Haven, CC0 1.0), https://polyhaven.com/a/mossy_stone_wall . Derivative albedo/normal/ORM/height textures; origin and conversion record: models/surface/ishi-provenance.json.

Kaidō timber base/normal/roughness: Wood Planks, Amal Kumar, Poly Haven, CC0. https://polyhaven.com/a/wood_planks — exact source files in models/kaido/wood-license.json. Shapes and signage were authored independently; no Pioneer assets used. Atlas kanji/Latin rendered from Noto Sans/Serif CJK (SIL Open Font License); fonts not newly embedded in the model.

### Tanigawa natural stone
Poly Haven Rock Face 04 (Dimitrios Savva) and Rock Face 02 (Dario Barresi, Rico Cilliers): CC0, https://polyhaven.com/license . Individual source links and credits are included under models/tanigawa/. Neither source is evidence that the scan was taken in Gunma.


## 2026-12-26 - Gunma night

Night pass introduces no new external assets. Existing sample attribution in AUDIO_SOURCES.md still applies.


## 2026-12-26 - Haruna woodland

Imported S61 woodland attribution, including CedarCypress3D CC BY 4.0 and the credited CC0 scan donors, is in public/credits/haruna-woodland.txt. The concrete textures and author credits are in public/credits/haruna-cast-wall.json.

## Vintage Car Stereo 1DIN Low Poly
Model by ijiklvn (Kelvin Carvalho), Creative Commons Attribution.
Source: https://sketchfab.com/3d-models/vintage-car-stereo-1din-low-poly-bdbb102cd30c4e69bf4905f59854de38
Adaptation: mounted in the cockpit with a live title display and scaled for the dashboard.

## First Person hands rigged
Model by David Fischer, Creative Commons Attribution.
Source: https://sketchfab.com/3d-models/first-person-hands-rigged-547a45535f0c4fe787948f7a7a6a88db
Adaptation: hands isolated from the original sleeves at runtime, resized and retargeted to the steering wheel, gear selector and handbrake.

## Toyota AE86 Sprinter Trueno Zenki cockpit

Martin Trafas (Bexxie), Creative Commons Attribution 4.0 International.
https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9
https://creativecommons.org/licenses/by/4.0/

Cockpit meshes and original textures extracted from the downloadable Sketchfab model. Adapted to the game driver's eye coordinates and scaled from centimetres. Textures resized to at most 1024 pixels per side and exported as WebP. Geometry packed with Meshoptimizer. The dashboard's live overlays and animated controls come from the game.

## Recorded vehicle and roadside effects

CC0 Freesound recordings are listed by clip, author and source in AUDIO_SOURCES.md.

## Native anatomical skin texture adaptation

Rigged hand by Elena FF, CC BY-SA 4.0 International.
https://sketchfab.com/3d-models/rigged-hand-eae97cc2a742413cb5338ab942b12c1e
https://creativecommons.org/licenses/by-sa/4.0/
The derived native UV skin texture maps are CC BY-SA 4.0. Credit and transformation details in models/cabins/LICENSE-elenaff-native-skin.txt.

## Old Japanese Store
Frid.blend, CC BY 4.0. https://sketchfab.com/3d-models/old-japanese-store-d3442a89f7ff43ed9867d305b8951be0
Adaptation and source notice: models/roadside/LICENSE-fridblend-old-japanese-store.txt


### Fern 02 (restored original source alpha)
- Source: https://polyhaven.com/a/fern_02 — Rob Tuytel (scanning), Rico Cilliers (modeling), CC0 https://polyhaven.com/license.
- Exact original mesh accessor bytes and source normal/ARM/color photographs; official alpha PNG included in lossless RGBA repack (16-bit to 8-bit). Existing native fern placement and material/shadow identity unchanged.
- Source and repack proof: preview/root-v2-part2-shakemachi-06/assets/public-north-art/fern02-source-alpha-receipt-18d486d03c901dcc.json

### Japanese concrete utility pole and official 40 km/h sign
- Japanese Traffic Assets, Erik Kinč, CC BY 4.0, https://sketchfab.com/3d-models/japanese-traffic-assets-1a4833770ace4df6aecfdabb76e36d60 . Exact source node133 geometry/UV and lossless source photo maps; fit existing native pole envelope and original placements only.
- Japan road sign 323 (40), Monaneko after official MLIT road sign regulation, PD-Japan-exempt, https://commons.wikimedia.org/wiki/File:Japan_road_sign_323_(40).svg . Exact source SVG rasterization replaces procedural face only. Original retroreflective material and places remain.
