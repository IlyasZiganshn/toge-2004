"""Generate the acceptance inventory from the three user-supplied originals."""
import argparse
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "acceptance"
SPECS = {
    "physics": ("vehicle_physics", "5721aa67a78eeb7f10fa8c28abb984dd758be519ee62d76dce56fa988434d9d8"),
    "visual": ("visual_production", "87d5d5baa2a375e29a7fda6574df2ad0b9e0e769500ff68fac6dea822ccb51e2"),
    "audio": ("MANDATORY_VEHICLE_AUDIO_SPEC", "603f46b6267523e8a469183d3e55ae92ef004cfd85f999af0d8b891667aa131c"),
}
ID = re.compile(r"^([A-Z]+-?\d+)(?:[.:]|$)")
# Historical evidence only. Never promote a requirement on a unit test alone.
OBSERVATIONS = {}
def record(keys, implementation, test, evidence):
    for key in keys.split():
        OBSERVATIONS[key] = (implementation, test, evidence)

record("physics/QA-02 physics/ENG-01","src/vehicle.ts Vehicle.step","src/handling.test.ts",
       "0-100 км/ч, сухо и мокро. До 8.383 и 8.925 с, после 8.383 и 9.000 с. Нет заводского эталона.")
record("physics/QA-03 physics/BRK-02","src/contact.ts contact","src/dynamics.test.ts",
       "Мокро, 100 км/ч до порога 0.05 м/с. ABS 50.59 м, без ABS 56.94 м. Блокировка только без ABS.")
record("physics/QA-07 physics/TIR-07","src/dynamics.ts surfaceAt","src/dynamics.test.ts",
       "Тестовые контакты слева на грязи, справа на асфальте. Меньший предел сил слева, модуль скорости рыскания выше 0.01 рад/с.")
record("physics/QA-08 physics/SUS-06 physics/PHY-02","src/vehicle.ts Vehicle.step","src/dynamics.test.ts",
       "Искусственный перепад -0.21 м. Силы шин в воздухе нулевые, первый шаг свободного падения -9.81/120 м/с, успокоение за 3 с.")
record("physics/SUS-01 physics/QA-01","src/vehicle.ts Vehicle.step","src/dynamics.test.ts",
       "Статика на ровной опоре 12949.2 Н. Полная проверка на уклоне отсутствует.")
record("physics/STR-01 physics/SUS-04","src/vehicle.ts Vehicle.step","src/dynamics.test.ts",
       "Подъём левого переднего колеса на 12 мм меняет крен и тангаж. Правый угол больше левого при правом повороте.")
record("physics/TIR-04","src/contact.ts contact","src/vehicle.test.ts",
       "В тесте совмещённого торможения и поворота результирующая сила не выше лимита каждой шины.")
record("visual/ENV-002","models/village.py","scripts/village_check.py","qa/village-checked/detail.jpg")
record("visual/ROAD-007 visual/LGT-009","src/barrier.ts","scripts/rail_check.py","qa/rail-verified/lights.jpg")
record("visual/ANI-004 visual/QA-04 physics/VIS-02","src/driver.ts","scripts/camera_check.py","qa/camera-verified/sheet.jpg")

def inventory(source):
    section = None
    for n, line in enumerate(source.splitlines(), 1):
        text = line.strip()
        if text.startswith("## "):
            section = int(text.split()[1].rstrip("."))
            continue
        if section is None or not text or text.startswith("#"):
            continue
        local = f"S{section:02}-L{n:03}"
        if text.startswith("|"):
            fields = [x.strip() for x in text.strip("|").split("|")]
            if fields[0] in ("ID", "Параметр") or fields[0].startswith("---"):
                continue
            if ID.fullmatch(fields[0]):
                local = fields[0]
            text = fields[1] if ID.fullmatch(fields[0]) else fields[0]
        else:
            text = re.sub(r"^(?:- |\d+\. )(?:\[ \] )?", "", text)
            match = ID.match(text)
            if match:
                local = match[1]
                text = text[match.end():].strip()
        label = re.sub("[–—−]", "-", text).replace("|", "/").replace(";", ",")
        yield local, n, label if len(label)<=55 else label[:55].rsplit(" ",1)[0]+"..."

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("folder", nargs="?", type=Path, default=Path.home()/"Downloads")
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    output={}
    seen=set()
    for ns,(name,digest) in SPECS.items():
        path=args.folder/f"TOGE_2004_{name}.md"
        raw=path.read_bytes()
        if hashlib.sha256(raw).hexdigest()!=digest:
            raise SystemExit(f"{path.name} has changed. Review coverage and invalidate stale evidence first.")
        lines=[]
        explicit=0
        for local,n,label in inventory(raw.decode("utf-8-sig")):
            key=f"{ns}/{local}"
            if key in seen:
                raise SystemExit("Duplicate key "+key)
            seen.add(key)
            explicit+=bool(ID.fullmatch(local))
            impl,test,proof=OBSERVATIONS.get(key,("-", "-", "Нет достаточных данных"))
            lines.append(f"| {key} | {n} | {label} | FAIL | {impl} | {test} | {proof} |")
        expected={"physics":69,"visual":143,"audio":149}
        if explicit!=expected[ns]:
            raise SystemExit(f"Missing IDs in {ns}: {explicit}/{expected[ns]}")
        print(ns,explicit,len(lines))
        output[ns+".md"]="\n".join([
            "# "+path.name, "", "SHA-256 `"+digest+"`", "",
            f"Исходных ID {explicit}. Всего строк контроля {len(lines)}.", "",
            "Статус FAIL означает, что полная приёмка не подтверждена. Частичные результаты не заменяют проверку в игре.",
            "Ключи Sxx-Lyyy указывают раздел и строку без исходного ID. Точный критерий см. в указанной строке оригинала.",
            "Данные физических тестов относятся к первому локальному изменению после 61140dc, шаг 120 Гц, вымышленное купе. Они не пересчитываются генератором.", "",
            "| Ключ | Строка | Ориентир | Статус | Реализация | Тест | Результат или материал |",
            "|---|---|---|---|---|---|---|",*lines,""])
    if OBSERVATIONS.keys()-seen:
        raise SystemExit("Unknown evidence key")
    OUT.mkdir(exist_ok=True,parents=True)
    for filename,content in output.items():
        path=OUT/filename
        if args.check:
            if not path.exists() or path.read_text(encoding="utf-8")!=content:
                raise SystemExit(f"Stale {path}")
        else:
            path.write_bytes(content.encode("utf-8"))

if __name__=="__main__":
    main()
