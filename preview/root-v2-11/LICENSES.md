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

## Toyota AE86 Sprinter Trueno Zenki: full exterior & cockpit

**Martin Trafas (Bexxie)**. [Original model](https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9), [author](https://sketchfab.com/Bexxie), [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Used under CC BY 4.0; no endorsement implied.

Original model also publicly archived in [Objaverse 1.0 (Allen Institute for AI)](https://huggingface.co/datasets/allenai/objaverse) as UID a5737bf3cc9b4179a6e5ebe173ff70d9. Original GLB SHA-256: 35cdd3bf6f094f14ef34a60b37f454931bc50e2a60e5984542c2e0bf862a4e6a. Database attribution: Objaverse: A Universe of Annotated 3D Objects, Deitke et al.; model retains its individual CC BY 4.0 license.

Changes for TŌGE 2004: the model was realigned, reorganized and optimized for the game's player vehicle. Interior and exterior are rendered as parts of one car; interactive steering, wheels, instruments, radio, switches and lighting are driven by the game rather than the original static model. The hidden stamped inner wheel wells were reshaped to clear steering and suspension travel at stock dimensions; original textures were repacked losslessly for delivery. The original artist's baked shadow is not used as a replacement for road contact. Source markings, rights and trademarks remain with their respective owners. The game is not affiliated with the vehicle manufacturer.

## Recorded vehicle and roadside effects

CC0 Freesound recordings are listed by clip, author and source in AUDIO_SOURCES.md.


## AE86 interior material profiles (private A/B)
Toyota AE86 Sprinter Trueno Zenki, Martin Trafas / TinoD2, CC BY 4.0, https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9 . Derived: original GLB geometry and all WebP texture bytes retained, added connected-surface physical trim profile and shader response. Original current-site Fabric Leather 02 scan by Rob Tuytel, Poly Haven CC0, https://polyhaven.com/a/fabric_leather_02 and https://polyhaven.com/license, retained for wheel normal and roughness. Separate normal-web-entry A/B; original portable Play.html untouched.

## Geographic Haruna landscape
Copernicus GLO-30 digital surface elevation: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
Adaptation: reprojected, clipped, registered the original fictional road profile, derived normals/horizon occlusion, authored optimized 3D geometry and shaders. Modern landform data do not establish the road alignment in 2004.
© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Ref: Zanaga et al., ESA WorldCover 10 m 2021 v200, https://doi.org/10.5281/zenodo.7254221 . https://esa-worldcover.org/en/data-access ; https://creativecommons.org/licenses/by/4.0/ . Adaptation: used open class IDs to reject water/built-up land in geographic site selection, no aerial photographs used in the game.


## Roadside terrain in this checkpoint

Scanned sources and individual credits: [Haruna terrain material manifest](./credits/haruna-ground-geology.json). Exact sources are licensed CC0; the scans are not represented as collected on this actual pass.

Other inherited credits and their original relative links: [complete immutable baseline credits](../root-v2-10/LICENSES.md).
