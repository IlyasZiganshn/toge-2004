## 1.4.0 - Gunma

Для повторения проверки запустить npm ci, npm test, npm run build, затем python scripts/handling.py, для публикации передать URL сайта аргументом. Ключ настроек touringAssist заменяет assist, чтобы сбросить старую автоматическую помощь. Исходники находятся в release/gunma-131.

## 1.3.3 - AOZORA

Для воспроизведения проверки магнитолы запустить python scripts/release_smoke.py после npm run build, второй раз с адресом сайта. Результаты в qa/release133. В scripts/ride.py необязательный второй аргумент задает URL, первый аргумент задает имя файла.

## 1.3.2 - Gunma

Версия 1.3.2 находится в release/gunma-131. Сборка через npm ci и npm run build. Семплы уже подготовлены. Для повторной обработки см. scripts/motor.py и public/motor.txt. Команда python scripts/ride.py run записывает в qa/release132 проверку с выключенной магнитолой. Последние три кадра используют остановленную симуляцию для проверки поз.

## 1.3.1 - Gunma

Ветка release/gunma-131 основана на development/reference-quality @ 4b5b2d5. Сборка gh-pages @ dc8b161. Перед объединением сравнить изменения main в магнитоле. После npm ci, npm test и npm run build запустить python scripts/release_smoke.py с Playwright, Pillow и установленным Edge. Для проверки публикации передать URL первым аргументом.

# TŌGE 2004 — handover: Gunma Review

- Цель: законченная самостоятельная браузерная поездка по Японии 2004 года. Первый регион — Гумма.
- Игровой вход: распаковать комплект и запустить `Start.cmd` на Windows или открыть `dist/Play.html` в Chrome/Edge. Для хостинга раздавать содержимое `dist/` статически.
- База: `7828f1fdab63e3c36434617f5932f0c9245f444a`, исправление FM и локальных файлов в `development/reference-quality`. Эта review-сборка отдельна от текущих GitHub Pages.
- В наборе: исходники, Blender и GLB, оригинальные процедурные материалы, документация, сборка Vite и отсутствие новых сторонних ассетов в этом проходе.
- Сборка: Node 24, `npm ci`, `npm test`, `npm run build`. `npm run models` нужно только при пересборке packed GLB. Проверка маршрута: `python scripts/gunma_smoke.py dist/Play.html` (Python Playwright и Chromium; для установленного браузера передать `--web PATH`).
- Референс −34° v92 Pioneer остаётся обязательным. Два меню открывались в облачном браузере, но 3D в референсе не запустился. Сопоставление полноценных заездов и паритет качества не подтверждены.
- Следующий продуктовый рубеж: аппаратный тест обычного 2-километрового маршрута в день и дождь на одном профиле, сравнение с референсом на доступной GPU-среде и только после этого расширение регионов. Цель 1080p/60 FPS и стабильность ≥30 мин — критерии приёмки, не результат этой сборки.

## Предыдущие проверки (история)

# Проверка 0.3

Требования: Node 24, Python 3.13 с playwright и pillow в .venv (для пересборки моделей также bpy 5.3), Edge.

Команды из корня проекта:
- npm ci
- npm run models - пересборка packed GLB (models/packed/*.glb) через Meshoptimizer.
- npm test - тесты Vitest (14 тестов: climate, road, events, vehicle).
- npm run build - проверка типов, сборка Vite и упаковка dist/Play.html.
- python endurance.py - 30-минутный заезд в реальном времени в Edge на 1920 x 1080 с записью qa/endurance.json.
- python sprint.py - ускоренный спринт с виртуальным геймпадом, восстановление записи и таблица рекордов.
- python features.py - аудио, парковка, журнал, зажигание, контакт с отбойником.
- python conditions.py - четыре фазы цикла через сохранённые состояния.
- python package_game.py - упаковка после сборки и коммита.

## Curved wiper review
Current goal is the complete visual overhaul specified by D:/projects/personal/FreeRide/промпт.txt. Local release/gunma-131 advances 1.4.0, not yet published. The earlier public 1.4.0 remains the baseline.
Section 13 in progress. Cylinder fitted through both mounts, eight edge segments and phase subdivisions shared with drop removal. Vitest 35 passed, Vite built, Edge scripts/wiper_smoke.py at 800x450, route 2004 s=185. See qa/glass-before and qa/glass-final. qa/glass-after documents the rejected streak repetition. Mirrors disabled in this smoke test. This does not prove the full windscreen optics or 1080p performance. Next integrate curved optics, inspect mechanical attachment across free look, address distinct mirror views, road PBR, lighting, vegetation, Cycles comparison and full section 21 matrix. Audit all 23 sections against the original file.

## Mirror review
Section 10, local build after 0afe904. Replaced single cropped panorama with independent rear cameras, convex side geometry and directional projection. Added passenger mirror, raised housing and adjusted centre glass after review. Outer drops are shader approximations, without surface flow. Rear views have a 2.05 m near clip to avoid cabin obstruction, so very close vehicles may clip. One visible mirror updates per frame. Verify fast movement, different seats and near traffic before acceptance.
Run python scripts/mirror_check.py mirror-final after npm run build. Compare qa/mirror-before, qa/mirror-after and qa/mirror-final. Edge, 1280x720, HUD and decorative optics off, road 2004 at 201 m. Short 40-frame averages 11.27 ms disabled and 15.09 ms enabled. Not a Full HD benchmark. 35 tests and build passed. Full visual goal remains open.

## Pavement review
Section 16 in progress after 3be870a. Three local maps embedded for offline use, crest 47 mm, ruts up to 11 mm and folded gutter leaves. New cross section is visual only. Material acquisition method not verified as photogrammetry. Actual forest reflections and glare control remain open. Review GPU cost and chunk generation. Edge 1920x1080 route 2004 s=40 m, no HUD or optics, scripts/road_check.py road-final. Compare qa/road-before and qa/road-final. Dry and wet transition images plus full saturation after restarting in rain. Transition timing and traffic are not frame locked. All 35 tests and build passed. Local work only.


## Wet road lighting review
After 707b1aa. Local reflection work. Real scene clipped about a tangent plane over the next 9 m, mipmapped HDR target and roughness-dependent Fresnel weighting. Updated for motion, cached at rest. Approximate on hills. Two dipped traffic lamps replace central emitter. Section 16.1 still needs dense forest cases, hill transitions, performance. Goal in ../FreeRide/промпт.txt remains active.


Local Woodland and control changes. Build then run scripts/forest_check.py forest-culled and scripts/drive_check.py handling using Python with Playwright, Edge and Pillow. 37 tests passed. Reverse now waits for clutch, touring yields during slips, speed filter 24/s. Check manual shifts under load and forest LOD transitions next. Pages unchanged.


Village rebuild order from repo root - run scripts/residence_maps.py and models/village.py with the project bpy Python, node models/optimize.mjs Village.glb, npm run build, then scripts/village_check.py village-checked with Playwright Edge. Compare qa/village-before and qa/village-checked. House.glb is legacy. The four new houses repeat after 640 m.


Run scripts/rail_check.py rail-verified after build using Playwright Edge. qaHeadlights and qaTrafficFrozen are available only with qa=1. Guardrail posts reuse two BufferGeometry instances and stream with the 64 m road chunks. src/roadside.ts defines the shared physical and visual traffic face.
