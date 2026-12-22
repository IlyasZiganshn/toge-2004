## 1.4.0 - Gunma

GitHub Pages b502e11. Проверено 35 тестами и в Edge на сайте и локально. Занос в сценарии scripts/handling.py достиг 18,49 градуса на контрольном кадре и 0,11 на выходе без контакта. См. qa/release140/live.json.

## 1.3.3 - AOZORA

GitHub Pages d384a50. 30 тестов, автономный и сетевой сценарии Edge пройдены. Первый запрос при сетевой проверке оборвался, повторная загрузка и проверка контрольной суммы скрипта успешны. Отчёты в qa/release133.

## 1.3.2 - Gunma

Пройдено 30 тестов. В том числе 2 км на мокрой трассе 2004, проверка сцепления и ручного торможения. См. src/assist.test.ts и qa/release132.

## 1.3.1 - Gunma

Опубликован gh-pages dc8b161. 27 тестов прошли. Проверены локальный Play.html без сети и сайт в Edge, FM, WAV, пауза, перемотка, плейлист, восстановление, движение, дворники и смена погоды. Отчёты в qa/release131.

# Версия 0.3

## Gunma Review

Собрана интегрированная версия на базе рабочего FM/импорта музыки. Доработаны Гумма, мокрая дорога, приборная зона и динамика торможения в повороте. В работе над первыми километрами важнее качество и устойчивость, чем добавление регионов.

## Архив

Регион Gunma собран в автономном браузерном проекте (dist/Play.html). В сборке 7 моделей Blender, сжатых Meshoptimizer (салон Cabin.glb, автомат Drinks.glb, закусочная Ramen.glb с японской вывеской и цоколем, магазин Konbini.glb с вывеской `榛名マート 24時間営業`, жилой дом House.glb, встречные автомобили Coupe.glb и Kei.glb). Добавлены анимированные руки водителя, ближний/дальний свет, ПТФ, поворотники, локализация ru/en/ja, справка по управлению, испытания Подъём (+134 м), Спуск (-134 м) и Заезд дня (JST) с системой оценок, озеленение склона за деревней.

Проверки:
- tsc --noEmit: 0 ошибок.
- npm test: 4 файла / 14 тестов Vitest пройдены.
- npm run build: успешная production-сборка с 5 файлами лицензий в dist/.
- Визуальная проверка в Edge: все 15 сценариев в VISUAL_QA.md проверены, 0 ошибок консоли.
- 30-минутный заезд endurance.py (на сборке 0.3 до последних 6 GLB): 22,70 км, 72,35 FPS (1920 x 1080, Intel UHD Graphics), 0 ударов, 0 ошибок, стабильная память (38,6 -> 50,9 МБ, 32 текстуры).

Открытые цели для следующих версий см. в ROADMAP.md и KNOWN_ISSUES.md.


Edge reverse to forward and right turn passed. At 12.06 m/s display measured 42.53 km/h. Two 12 s Vitest launches verify speed error below 1.5 km/h at each step on dry and wet straights.


Local Village.glb validated after Meshopt compression for all four roots, glazing, UVs and vertex colors. 38 tests passed. Six Edge screenshots reviewed.


40 Vitest cases passed including parking-edge agreement over two loops and shared post geometry ownership. Rail Playwright run completed without page or console errors.
