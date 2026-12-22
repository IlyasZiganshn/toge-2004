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
