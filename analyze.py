"""Summarize the measurements captured by endurance.py, without a browser."""
import json
import math
import time
from html import escape
from pathlib import Path
from statistics import median

QA = Path(__file__).resolve().parent / "qa"
MIB = 1024**2


def read_log(path):
    # The running collector rewrites the file after every window.
    for attempt in range(4):
        try:
            return json.loads(path.read_text("utf-8-sig"))
        except (json.JSONDecodeError, PermissionError):
            if attempt == 3:
                raise
            time.sleep(.1)


def graph(rows):
    """Each marker is positioned at the actual end of a sampling window."""
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 482" width="820" height="482" role="img" aria-labelledby="title">',
        '<title id="title">Частота кадров, P95 интервалов и память JavaScript по окнам</title>',
        '<rect width="820" height="482" rx="8" fill="#111c27"/>',
        '<g font-family="Segoe UI,Arial,sans-serif" fill="#e2edf5" font-size="14">',
    ]

    def label(x, y, text, anchor="start"):
        out.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}">{escape(text)}</text>')

    tmax = rows[-1]["elapsed"]
    panels = [
        ("Частота кадров, FPS", [rate(r) for r in rows], "#66e6ce", 60),
        ("P95 интервала между кадрами, мс", [r["p95"] for r in rows], "#ffc277", 1000/60),
        ("Занятая память JavaScript, МиБ", [r["heap"]/MIB for r in rows], "#93bcff", None),
    ]
    for i, (name, values, color, target) in enumerate(panels):
        top = 38+i*145
        high = max(max(values), target or 0)
        ceiling = max(10, math.ceil(high*1.08/10)*10)
        label(65, top-14, name)
        label(786, top-14, f"Медиана  {median(values):.2f}", "end")
        for f in (0, .5, 1):
            y = top+100*(1-f)
            label(52, y+5, f"{ceiling*f:g}", "end")
            out.append(f'<path d="M65 {y}H786" stroke="#334352"/>')
        if target is not None:
            y = top+100*(1-target/ceiling)
            out.append(f'<path d="M65 {y:.1f}H786" stroke="#ea8a8a" stroke-dasharray="5 4"/>')
        pts = [f'{65+721*r["elapsed"]/tmax:.1f},{top+100*(1-v/ceiling):.1f}'
               for r, v in zip(rows, values)]
        out.append(f'<polyline points="{" ".join(pts)}" stroke="{color}" stroke-width="2" fill="none"/>')
        for pt in pts:
            x, y = pt.split(",")
            out.append(f'<circle cx="{x}" cy="{y}" r="2.4" fill="{color}"/>')
    for i in range(6):
        label(65+721*i/5, 450, f"{tmax*i/300:.2f}", "middle")
    label(65, 473, "Время с начала поездки, мин")
    label(786, 473, "Пунктир - 60 FPS и 16,67 мс", "end")
    return "\n".join(out+["</g></svg>"])


def rate(r):
    return 1000*r["frames"]/r["frameTime"]


def report(data, baseline=None):
    rows = data["rows"]
    if not rows:
        raise ValueError("Измерения ещё не записаны")
    end = rows[-1]
    duration = end["elapsed"]
    target = data.get("target", 1800)
    errors = data.get("errors", [])
    paused, stopped, alerts = [], [], []
    previous = distance = 0
    for i, r in enumerate(rows, 1):
        dt = r["elapsed"] - previous
        if dt <= 0 or r["frames"] <= 0 or r["frameTime"] <= 0:
            raise ValueError(f"Неверное время или число кадров в окне {i}")
        if abs(dt-r["frameTime"]/1000) > .5:
            alerts.append(f"В окне {i} расхождение часов превышает 0,5 с.")
        if dt > 31 or (i < len(rows) and dt < 29):
            alerts.append(f"Длительность окна {i} составила {dt:.2f} с.")
        if r["paused"]:
            paused.append(str(i))
        if r["dist"] <= distance:
            stopped.append(str(i))
        previous, distance = r["elapsed"], r["dist"]

    frames = sum(r["frames"] for r in rows)
    ms = sum(r["frameTime"] for r in rows)
    fps = 1000*frames/ms
    if "fps" in data and abs(data["fps"]-fps) > .01:
        alerts.append("Итоговый FPS в исходном журнале расходится с расчётом по окнам.")
    renderer, width, height = data["device"]
    finished = duration >= target-.05 and "fps" in data
    state = "Журнал закрыт" if finished else "Промежуточные данные"
    worst = max(rows, key=lambda r:r["worst"])
    p95 = [r["p95"] for r in rows]
    rates = [rate(r) for r in rows]
    lines = [
        "# TŌGE 2004 - длительная поездка",
        "",
        f"**{state}.** Измерено {duration:.2f} с из запланированных {target} с. "
        f"Пройдено {distance/1000:.2f} км. Получено окон по ~30 с - {len(rows)}.",
        "",
        f"Edge {data['edge']}, {width} x {height}. {renderer}.",
        "",
        "Endless, seed 2004. Виртуальный геймпад, реальное время, локальная сборка Play.html. "
        "Время между вызовами requestAnimationFrame включает задержки браузера. "
        "Фактическое число показанных монитором кадров и время GPU отдельно не измерялись.",
        "",
        "![Показатели по окнам](long-run.svg)",
        "",
        "## Частота и задержки",
        "",
        f"- Средняя частота **{fps:.2f} FPS** по {frames} интервалам общей длительностью {ms/1000:.3f} с. "
        f"Средний интервал {ms/frames:.2f} мс.",
        f"- FPS по окнам от {min(rates):.2f} до {max(rates):.2f}, медиана {median(rates):.2f}. "
        f"Уровень 60 FPS достигнут в {sum(v >= 60 for v in rates)} из {len(rows)} окон.",
        f"- Медиана оконных P95 равна {median(p95):.2f} мс. Разброс от {min(p95):.2f} до {max(p95):.2f} мс. "
        f"В {sum(v > 1000/60 for v in p95)} окнах P95 превышал бюджет кадра 16,67 мс.",
        f"- Максимальный интервал {worst['worst']:.2f} мс в окне {rows.index(worst)+1}. "
        f"Окон с задержками свыше 50 мс - {sum(r['worst']>50 for r in rows)}, "
        f"свыше 100 мс - {sum(r['worst']>100 for r in rows)}.",
        "",
        "Последнее окно может быть короче. Средний FPS равен сумме интервалов в штуках, делённой на их общую длительность в секундах. "
        "Медианы рассчитаны с одинаковым весом окон. Сырые интервалы не сохранены, поэтому общий P95 и точное число скачков неизвестны.",
        "",
        "## Память и ресурсы сцены",
        "",
    ]
    heaps = [r["heap"]/MIB for r in rows]
    n = len(rows)//4
    if n:
        first, last = median(heaps[:n]), median(heaps[-n:])
        lines.append(f"Медиана занятой памяти JS в первой четверти составила {first:.2f} МиБ, "
                     f"в последней {last:.2f} МиБ, изменение {last-first:+.2f} МиБ. "
                     f"В каждой выборке по {n} снимков с соответствующего края журнала.")
    else:
        lines.append("Для сравнения четвертей нужны хотя бы четыре окна.")
    lines += [
        f"Диапазон снимков JS от {min(heaps):.2f} до {max(heaps):.2f} МиБ. "
        "Сборка мусора не синхронизирована с замерами. Вывод об отсутствии утечек по этим данным сделать нельзя.",
        "",
        "Счётчики Three.js охватывают всю сцену, включая дорогу и окружение. Это снимки в конце окон. "
        "Расход видеопамяти и ресурсы отдельного дорожного сегмента не измерялись.",
        "",
        "| Показатель | Начало | Мин. | Медиана | Макс. | Конец |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for key, name in [("textures","Текстуры"),("geometries","Геометрии"),
                      ("calls","Вызовы отрисовки"),("triangles","Треугольники")]:
        v = [r[key] for r in rows]
        lines.append(f"| {name} | {v[0]} | {min(v)} | {median(v):g} | {max(v)} | {v[-1]} |")
    lines += [
        "",
        "## Непрерывность поездки",
        "",
        f"- Игровые часы {end['time']:.2f} с, реальное время {duration:.2f} с.",
        f"- Столкновения по счётчику игры - {end['hits']}. Максимальное отклонение от центра выбранной полосы - {max(r['deviation'] for r in rows):.2f} м.",
        f"- Пауза в конце окна отмечена в окнах {', '.join(paused) or '0 из '+str(len(rows))}.",
        f"- Окна без роста дистанции - {', '.join(stopped) or 'нет'}.",
        f"- Ошибки страницы и консоли - {len(errors)}. Краткие паузы между замерами могли остаться незамеченными.",
    ]
    lines.extend("- "+escape(str(msg)) for msg in errors+alerts)
    if baseline and baseline.get("motion"):
        motion = baseline["motion"]
        dev = baseline.get("device") or {}
        same = dev.get("renderer")==renderer and dev.get("drawingBuffer")==[width,height] and baseline.get("browser")==data["edge"]
        lines += [
            "",
            "## Короткий замер из session.json",
            "",
            f"За {motion['elapsed_ms']/1000:.2f} с получено {motion['raf_fps']:.2f} FPS, "
            f"медиана интервала {motion['median_frame_ms']:.2f} мс. "
            + ("Рендерер, буфер и версия браузера совпали." if same else "Сведения об окружении различаются или неполны."),
            "Маршруты и длительность замеров отличаются. Этот результат служит ориентиром и не определяет регрессию между сборками.",
        ]
    lines += [
        "",
        "## Измерения по окнам",
        "",
        "| № | Конец, с | Путь, м | Кадры | FPS | P95, мс | Макс., мс | JS, МиБ | Геометрии | Текстуры | Вызовы |",
        "|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for i, r in enumerate(rows,1):
        lines.append(f"| {i} | {r['elapsed']:.2f} | {r['dist']:.0f} | {r['frames']} | {rate(r):.2f} | "
                     f"{r['p95']:.2f} | {r['worst']:.2f} | {r['heap']/MIB:.2f} | "
                     f"{r['geometries']} | {r['textures']} | {r['calls']} |")
    lines += ["", "Источник - [endurance.json](endurance.json). Повторный расчёт из корня проекта командой `python analyze.py`.", ""]
    return "\n".join(lines), graph(rows)


if __name__ == "__main__":
    session = QA/"session.json"
    markdown, svg = report(read_log(QA/"endurance.json"), read_log(session) if session.exists() else None)
    (QA/"long-run.svg").write_text(svg,encoding="utf-8")
    (QA/"long-run.md").write_text(markdown,encoding="utf-8")
