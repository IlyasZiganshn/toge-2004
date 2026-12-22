# ASSET_REGISTRY

Авторские процедурные и Blender-ресурсы проекта (сжаты Meshoptimizer через models/optimize.mjs и встроены через Vite ?url&inline):
- models/interior.py -> Cabin.blend / Cabin.glb -> models/packed/Cabin.glb (197,696 байт) - салон, кресла, тоннель, селектор КПП, ручник и педали.
- models/cockpit.py -> Cockpit.blend / Cockpit.glb -> models/packed/Cockpit.glb (443,428 байт) - скульптурное торпедо, козырек приборки, центральная консоль, воздуховоды, передние стойки, кожух колонки с рычажками и 3-спицевый руль (`Wheel`) с квантованными `[0, 1]` `TEXCOORD_0` UV под PBR-микрофактуры.
- models/driver.py -> Driver.blend / Driver.glb -> models/packed/Driver.glb (60,676 байт) - скульптурные гоночные перчатки (`Glove`) с защитой костяшек, замшевым хватом, красным ремнем и рукава куртки (`Sleeve`) с UV.
- models/drinks.py -> Drinks.blend / Drinks.glb -> models/packed/Drinks.glb (252,700 байт) - японский автомат Aozora с текстурным атласом этикеток (Pillow).
- models/ramen.py -> Ramen.blend / Ramen.glb -> models/packed/Ramen.glb (141,752 байт) - придорожная закусочная с норен, фонарями и вертексной окраской; вывеска рисуется на канвасе.
- models/house.py -> House.blend / House.glb -> models/packed/House.glb (41,860 байт) - двухэтажный жилой дом Гуммы с цоколем, черепичной крышей, балконом и водостоками.
- models/konbini.py -> Konbini.blend / Konbini.glb -> models/packed/Konbini.glb (14,532 байт) - круглосуточный магазин с подсветкой витрин и вывеской на канвасе.
- models/coupe.py -> Coupe.blend / Coupe.glb -> models/packed/Coupe.glb (46,948 байт) - встречное спортивное купе начала 2000-х.
- models/kei.py -> Kei.blend / Kei.glb -> models/packed/Kei.glb (29,836 байт) - встречный японский кей-кар с жёлтыми номерами.
- models/trees.py -> Cedar.blend / Cedar.glb -> models/packed/Cedar.glb (9,856 байт) - 3D японский кедр (суги): ствол с AO и 9 ярусов горизонтальных ветвей под alpha-cutout хвою 512 x 512.
- models/trees.py -> Broadleaf.blend / Broadleaf.glb -> models/packed/Broadleaf.glb (9,832 байт) - 3D лиственное дерево с разветвлённым стволом и 25 картами кроны под alpha-cutout листву 512 x 512.
- models/trees.py -> Shrub3D.blend / Shrub3D.glb -> models/packed/Shrub3D.glb (3,216 байт) - 3D придорожный кустарник/папоротник из 6 изогнутых карт.

Процедурные подсистемы: приборы и руль в cockpit.ts, руки водителя в driver.ts, дорога в road.ts, окружение и текстуры в world.ts, панорама в sky.ts, звук и музыка в audio.ts.

Шрифты без правок из npm Fontsource: Zen Kaku Gothic New 700 (The Zen Project Authors, https://github.com/googlefonts/zen-kakugothic) и Barlow Condensed 600 / 800 italic (The Barlow Project Authors, https://github.com/jpt/barlow). Оба SIL OFL 1.1, полные тексты в public/zen.txt и public/barlow.txt.

Музыка - оригинальный синтез After Rain, Lake Mist и Redline в audio.ts. Пользовательские аудиофайлы в архив не включены.


## 1.3.2

TŌGE 2004 - engine audio credits

Honda S2000 - engine and exhaust sound
Y Racing (YouTube), HONDA S2000 VTEC フル加速サウンド
https://www.youtube.com/watch?v=aTd8viYxxnU
https://commons.wikimedia.org/wiki/File:Honda_S2000_-_engine_and_exhaust_sound_(YouTube_aTd8viYxxnU).opus
Creative Commons Attribution 3.0 Unported
https://creativecommons.org/licenses/by/3.0/
Changes - extracted segments, converted to mono, pitch stabilised, resampled, normalised, looped and mixed with synthesised harmonics.
Redistribution requires credit, source and licence link and identification of modifications. No endorsement implied.

Racing car engine sound loops - domasx2
https://opengameart.org/content/racing-car-engine-sound-loops
CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/
Original field recording via PDSounds. Used loop_0.wav only, normalised and crossfaded for low RPM. No attribution required.


## Asphalt 02
Rob Tuytel, Poly Haven. https://polyhaven.com/a/asphalt_02
CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/ per https://polyhaven.com/license
Reuse, adaptation and redistribution permitted without attribution. Diffuse and OpenGL normals encoded as WebP. Occlusion, roughness and displacement repacked at 512 px. Source checksums, download and conversion in scripts/pavement.py. Acquisition method not confirmed by catalogue.


Woodland - original generated Blender trees, bamboo, grass and fern. models/woodland.py and botany.py -> Woodland.blend, GLB and Meshopt packed GLB. Twig alpha maps generated in world.ts.


Village - four original residences in models/Village.blend, exported to Village.glb and packed with Meshoptimizer. models/joinery.py and models/village.py build the geometry and bake vertex occlusion. scripts/residence_maps.py generates cedar, masonry and render detail maps using NumPy and Pillow.


Guardrail - original indexed W section, swept in src/barrier.ts. Revolved galvanized fasteners, posts and amber markers with two detail levels. The zinc sheet map is painted at runtime in src/road.ts. No external assets.
