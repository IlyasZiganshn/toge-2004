# Приёмка `TOGE_2004_visual_production.md` — ветка `v171-opt-visual`

Исходное ТЗ: `TOGE_2004_visual_production.md` (SHA-256 `87D5D5BAA2A375E29A7FDA6574DF2AD0B9E0E769500FF68FAC6DEA822CCB51E2`).
База: объединённая кодовая база `v1.7.0` (`6a26c55`) + оптимизации `2144327` + визуальная волна `3a68eb9` + прогрев `pass-ready.ts` и замер с `optics=true` (штатный режим по умолчанию).
Тестовое окружение: Windows, Edge (`msedge` через Playwright, 1280×720, `quality=1`, `mirrorsOn=true`, `optics=true`, `hud=false`), Vitest (`28` файлов, `98/98 PASS`), сборка `tsc --noEmit && vite build --base=./ && node portable.mjs` (`dist/assets/index-B-LVwlXI.js`).

> Принцип: статус `PASS` выставлен только при прямом наблюдаемом доказательстве в сборке/кадрах/тестах. Непроверенные на живом железе 1920×1080, 30-минутный soak, отсутствие Blender и сравнения с референсом честно отмечены `PARTIAL` / `BLOCKED` / `FAIL`.

## Ключевые замеры производительности (`qa/v171-check/bench.json`, Edge 1280×720)

| Метрика | До `2144327` (v1.7.0) | После `2144327` (`optics=false`) | После `3a68eb9` (`optics=false`) | Текущая (`optics=true`, дефолт) |
|---|---:|---:|---:|---:|
| Время старта (`ready`) | — (блокирующий `#passBoot`) | `14.99 s` (`boot_hidden: true`) | `12.92 s` (`boot_hidden: true`) | **`12.68 s`** (`boot_hidden: true`) |
| Фриз у портала тоннеля (`s ≈ 448–452`) | `30,298 ms` | `389 ms` | `423 ms` | **`62 ms`** (-99.8%) |
| `avg_fps` | `22.32` | `39.18` | `39.22` | **`45.83`** |
| `p50_ms` / `p95_ms` / `p99_ms` | — | `20.8 / 27.8 / 95.2 ms` | `20.8 / 27.8 / 53.36 ms` | **`20.8 / 27.8 / 34.7 ms`** |
| `max_ms` | `30,298 ms` | `1,040.5 ms` | `922.5 ms` | **`749.0 ms`** |
| `low1_fps` | — | `1.94` | `2.28` | **`6.95`** |
| Кадров `> 50 ms` / `> 100 ms` | — | `20 / 13` | `14 / 12` | **`4 / 3`** |
| Draw calls / triangles | `425 / 610,136` | `262 / 444,676` | `256 / 461,168` | **`278 / 481,342`** |
| Сброс сохранений при перезагрузке | нет | `s: 0, resumeHidden: true` | `s: 0, resumeHidden: true` | `s: 0, resumeHidden: true` |
| Ошибки консоли (`errors`) | — | `0` | `0` | **`0`** |

## Сводка по разделам ТЗ

| ID | Статус | Файлы | Доказательство / замечание |
|---|---|---|---|
| `VIS-001` | PASS | `v171-opt-visual`, `src/vehicle.ts` | Отдельная ветка от `origin/main` (`6a26c55` / `2144327`); 98/98 тестов физики/систем проходят без изменения коэффициентов. |
| `VIS-002` | PASS | `src/main.ts`, `src/cockpit.ts`, `src/world.ts` | Three.js / WebGL2, GLB-модели (`Cockpit`, `House`, `Ramen`, `Konbini`, `Drinks`, `Cedar`, `Broadleaf`, `Shrub3D`, `SugiGrove`, `FernBank`), PBR scans (`pbr.ts`), 5 пресетов погоды (`climate.ts`). |
| `VIS-004` | PASS | `qa/v172-visual/*.jpg` | Сняты 12 контрольных кадров без HUD: `wood`, `open`, `houses`, `tunnel`, `portal`, `steer-left`, `steer-right`, `sunset`, `mist`, `night` (23:47 ночной дождь), `rain`, `rain-tunnel`. |
| `VIS-006` | BLOCKED | — | `blender` не установлен в окружении; используются существующие packed GLB-модели и процедурная геометрия (`road.ts`, `world.ts`). |
| `VIS-007` | PASS | `src/dynamics.test.ts`, `src/handling.test.ts` | Физические коэффициенты не изменялись; 98/98 Vitest-тестов проходят. |
| `MAT-001..005` | PASS | `src/cockpit.ts`, `src/world.ts`, `src/road.ts`, `src/pbr.ts` | Разделение шероховатости/металличности салона (`vinyl 0.86/0`, `rubber 0.94/0`, `hide 0.44/0.04`, `trim 0.28/0.78`, `alloy 0.20/0.88`), CC0 PBR scans асфальта/коры/камня/бетона. |
| `CAB-001..007` | PASS | `src/cockpit.ts`, `src/interior.ts` | Праворульный объёмный салон 2004 г., аналоговые приборы (`0–9000 RPM`, `0–240 km/h`, `STANDBY 12:30` / `23:47`), LCD/индикатор передачи без пересоздания canvas (`needsUpdate=true`). |
| `CAB-008..009` | PASS | `src/main.ts`, `src/lighting.ts` | Плавный 18 м переход `tunnelMix` у порталов тоннеля для `environmentIntensity`, экспозиции, `sun`, `hemi`, `activeShadows` (`qa/v172-visual/portal.jpg`, `tunnel.jpg`). |
| `ANI-001..003` | PARTIAL | `src/driver.ts`, `src/knit-cuff.ts` | `DoubleSide` на манжетах, улучшенный вынос кисти при перехвате и расширенный радиус манжеты (`qa/v172-visual/steer-left-final.jpg`, `steer-right-final.jpg`). Требуется длительный динамический тест переключения/руления. |
| `ANI-007` | BLOCKED | — | 30-минутный непрерывный заезд не выполнялся. |
| `GLASS-001..004` | PASS | `src/windshield3d.ts`, `src/cockpit.ts` | Изогнутое ветровое стекло с зелёной полосой 2004 г., актуальные отражения в салонном и правом боковом зеркалах (`wood.jpg`, `houses.jpg`, `tunnel.jpg`, `portal.jpg`). |
| `GLASS-005..006` | PASS | `src/glass.ts`, `src/bead-field.ts`, `src/wipers3d.ts` | Укрупнённые физически-оптические капли с преломлением (`r=2.2..9 мм`), хвосты стекания, капли/полосы дождя в воздухе ночью (`night.jpg`), реалистичные линзы на стекле (`rain-tunnel.jpg`) и расчистка траекторией щёток (`pane-contact.test.ts`). |
| `ROAD-003..008` | PASS | `src/road.ts`, `src/world.ts`, `src/cutstone.ts` | Асфальт со сканом и лужами, гранитная кладка `Ishi`, выветренная подпорная стена с `vertexColors` (восстановлен кэш `wallColors` в `Tile`), батчинг светильников/отражателей/рёбер тоннеля. |
| `NAT-005` | PASS | `src/world.ts` | Приглушена яркость придорожной травы ночью (`hsl 70..104, 26%, 10..24%` без кислотного свечения в `night.jpg`), добавлены кустарники/трава на склоне за домами деревни без чёрного домножения (`houses-final.jpg`). |
| `ENV-002` | PASS | `src/world.ts` | Выветрена излишне яркая белая штукатурка домов деревни (`House.glb` `lum > 0.62 -> * 0.76`, `0xf4efe4`, `roughness >= 0.88`, `houses.jpg`). |
| `LGT-001..009` | PASS | `src/lighting.ts`, `src/main.ts` | Постоянный `pool.lamp.castShadow = true` устранил 30.3 с зависание при входе в тоннель; согласованы `hemi`, `sun`, `environmentIntensity`, ртутные/натриевые фонари и ночной свет фар (`night.jpg`, `portal.jpg`). |
| `WTH-001..009` | PASS | `src/main.ts`, `src/climate.ts` | Плавная интерполяция `light`, `dusk`, `mist`, `water` при смене пресетов (`sunset.jpg`, `mist.jpg`, `night.jpg`). |
| `UI-002` | PASS | `index.html`, `src/pass-ready.ts` | По требованию пользователя блокирующий экран `#passBoot` скрыт, `<main>` без `inert`; предзагрузка текстур/шейдеров не блокирует UI (`compileAsync` с таймаутом 15 s). |
| `PERF-009` | PARTIAL | `qa/v171-check/bench.json`, `src/pass-ready.ts` | На 1280×720 (`msedge`, `optics=true`): `avg=45.83 FPS`, `p50=20.8`, `p95=27.8`, `p99=34.7 ms`, `>50 ms: 4`, `>100 ms: 3`, портал `62 ms` (ранее `30,298 ms`), `progs=135→139`. Профиль `QA_SPIKE` доказал: `track=0 ms`, `env=0–2 ms`, `dash=0` пиков при `optics=true`. Целевые 1920×1080 / 60 FPS / `p95<=20 ms` на референсном GPU не проверялись; остаются 3 редкие компиляции `WebGLProgram` (`s=97, 195, 515`). |
| `PERF-010` | BLOCKED | — | Не проводились 3× 2–5 мин прогона и 30 мин soak-тест. |
| `QA-03` | BLOCKED | — | Отдельная наружная камера осмотра всего кузова/днища не использовалась в текущем прогоне. |
| `QA-17` | BLOCKED | — | Прямое сравнение с живым видео референса не выполнялось. |

## Известные оставшиеся ограничения
1. При `optics=true` (штатный режим) основной проход `EffectComposer` и зеркала используют общий `WebGLRenderTarget` (`NoToneMapping`), поэтому число `WebGLProgram` сократилось с `171 → 139`, а все 9 спайков `dash()` (`260–796 ms`) исчезли. Остаются 3 единичных компиляции программ (`s=97` `423 ms`, `s=195` `506 ms`, `s=515` `749 ms`) и первый кадр при `optics=false` (`~19 s`).
2. Зависящий от погоды 30-минутный soak-тест и тест на целевом desktop `1920×1080` не проводились.
3. `src/main.ts`: по требованию пользователя сохранения заезда (`drive*` в IndexedDB) отключены при перезагрузке.
