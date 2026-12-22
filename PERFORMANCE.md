## 1.4.0 - Gunma

Физические тесты на ровной прямой с полным газом дают 0-100 км/ч за 8,38 с на сухом и 8,93 с на мокром покрытии. Время моделирования при шаге 1/120 с, не замер FPS. Длительный графический прогон версии 1.4.0 не проводился.

## 1.3.1 - Gunma

Продолжительный тест ранней версии 0.3 не подтверждает производительность 1.3.1. Для текущей версии нужен новый 30-минутный прогон в 1920x1080 с замерами времени кадра и памяти.

# PERFORMANCE - 0.3

## Gunma Review — область проверки

Смена настройки звука/камеры больше не меняет размер буферов без изменения окна/масштаба. В тестировании viewport приложены граничные случаи. Метрики ниже относятся к исторической 0.3 и не переносятся на современную сборку. Программный SwiftShader используется для проверки игрового пути, а не для обещания 60 FPS на компьютере игрока.

## Архив

## 30-минутный заезд в реальном времени (qa/endurance.json)
- Среда: Microsoft Edge 159.0.4402.72 headless, ANGLE (Intel, Intel(R) UHD Graphics (0x0000A7A8) Direct3D11 vs_5_0 ps_5_0, D3D11), 1920 x 1080.
- Сборка: dist/Play.html (сборка 0.3 до интеграции Drinks/Ramen/House/Konbini/Coupe/Kei; после добавления новых моделей стоит повторить замер при необходимости).
- Длительность: 1800,03 с (60 интервалов по ~30 с), 130 235 кадров, ускорение времени отключено.
- Средняя частота кадров: **72,35 FPS** (медиана по интервалам 74,32 FPS, максимум 93,57 FPS, финальный интервал 78,17 FPS; кратковременный минимум 45,84 FPS совпадал с параллельным запуском проверочных снимков в другом процессе Edge).
- Пройденная дистанция: **22,70 км** (22 698,56 м).
- Столкновения: **0**. Ошибки консоли/страницы: **0**.
- Память JS heap: старт 38,63 МБ, минимум 36,64 МБ, максимум 62,09 МБ, финал 50,89 МБ (без неконтролируемого роста).
- Ресурсы WebGL: текстуры 32 (без изменений с 30-й по 1800-ю с), геометрии 148 -> 128, финальный интервал: 100 вызовов отрисовки, 125 744 треугольника, p95 20,8 мс, худший кадр 41,5 мс.

## Бюджет ресурсов актуальной сборки (7 упакованных Blender GLB)
- models/packed/Cabin.glb: 197 696 байт
- models/packed/Coupe.glb: 46 948 байт
- models/packed/Drinks.glb: 252 700 байт
- models/packed/House.glb: 41 860 байт
- models/packed/Kei.glb: 29 836 байт
- models/packed/Konbini.glb: 14 532 байт
- models/packed/Ramen.glb: 141 752 байт
- Итоговый бандл dist/assets/index-*.js: 1 737,32 кБ (600,64 кБ gzip), dist/assets/index-*.css: 141,35 кБ (63,73 кБ gzip).
- Точка замера деревни в Edge 1280 x 720 (qa/ramen-day.jpg): 34 текстуры, 183 геометрии, 188 вызовов отрисовки, 169 738 треугольников.


## Wet road lighting review
Edge, Intel UHD 0xA7A8 D3D11, 1920x1080, High, HUD and decorative optics off, stopped on damp road. 60 successive frame intervals averaged 24.51 ms without and 23.47 ms with the planar pass. Changes in scene and scheduling noise prevent isolating GPU cost from this short pair. Neither reaches 16.67 ms. See qa/reflection-final/timings-*.json.


Forest sectors - Edge, route 2004, mirrors enabled. Before/after sector culling, triangles for bend 734604/631404, left 684536/657072, grove 761590/636018, night 620888/517688. Still heavier than legacy bend 574408. Counts do not establish FPS.


Village grating and slab optimization - at 369 m, 280004 triangles before removing buried surfaces, 245292 after. Legacy village 170680. At 310 m, 454974 before optimization, 426174 after, legacy 406992. These are single frame geometry counts with mirrors, not FPS.


Guardrail geometry at bend 93 m - 639994 triangles legacy, 688058 first W section, 663386 with shared simplified distant posts. Full HD Edge single frames, not FPS. Night 526278 legacy vs 549670 current.
