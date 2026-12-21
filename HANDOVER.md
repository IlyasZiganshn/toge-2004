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
