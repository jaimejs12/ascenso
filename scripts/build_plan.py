"""Genera src/lib/plan/plan.json a partir del Excel del plan (hojas Plan y Running)
y de la estructura de bloques de plan/entrenamiento.md.

Uso:  python scripts/build_plan.py [ruta_excel]
"""
from __future__ import annotations

import json
import re
import sys
from datetime import date, timedelta
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_XLSX = ROOT.parent / "plan" / "registro_entrenamiento.xlsx"
OUT = ROOT / "src" / "lib" / "plan" / "plan.json"

START = date(2026, 12, 21)  # lunes, semana 1
WEEKS = 27
DELOADS = {7, 12, 17, 22}

# Bloques (entrenamiento.md 2.4)
BLOCKS = [
    {"id": 0, "name": "Introducción", "weeks": [1, 2], "repsBasicos": [8, 10],
     "note": "RIR 3-4. Aprender sentadilla y peso muerto. −1 serie en todo."},
    {"id": 1, "name": "Acumulación I", "weeks": [3, 4, 5, 6, 7], "repsBasicos": [6, 8],
     "note": "Base."},
    {"id": 2, "name": "Acumulación II", "weeks": [8, 9, 10, 11, 12], "repsBasicos": [6, 8],
     "note": "+1 serie en los ejercicios ★."},
    {"id": 3, "name": "Hipertrofia-fuerza", "weeks": [13, 14, 15, 16, 17], "repsBasicos": [5, 7],
     "note": "Volumen máximo."},
    {"id": 4, "name": "Hipertrofia-fuerza II", "weeks": [18, 19, 20, 21, 22], "repsBasicos": [4, 6],
     "note": "Cambia 1-2 accesorios por músculo."},
    {"id": 5, "name": "Fuerza / pico", "weeks": [23, 24, 25, 26], "repsBasicos": [3, 5],
     "note": "Accesorios a RIR 2. Volumen −25 %."},
    {"id": 6, "name": "Tests", "weeks": [27], "repsBasicos": [1, 3],
     "note": "Lunes banca y militar; martes sentadilla; jueves peso muerto y dominadas. 10 km el domingo 27."},
]

GYM_NOTES = {
    1: "−1 serie, RIR 3-4. Navidad: con 4 días basta.",
    2: "Igual, +carga si la técnica es buena.",
    3: "RIR 3 en básicos.", 4: "RIR 2.", 5: "+1 serie en ★, RIR 1-2.", 6: "RIR 1; aislamientos al fallo.",
    26: "Individuales al 85-90 %.",
}

SESSIONS = {
    "Torso A (lunes)": ("torso-a", "Torso A", 1, 70),
    "Pierna A (martes)": ("pierna-a", "Pierna A", 2, 70),
    "Torso B (miércoles)": ("torso-b", "Torso B", 3, 65),
    "Pierna B (jueves)": ("pierna-b", "Pierna B", 4, 65),
    "Brazos + hombros (viernes)": ("brazos", "Brazos + hombros", 5, 60),
}

BASICOS = ("press banca", "dominadas prono", "sentadilla barra", "press militar", "peso muerto convencional")
COMPUESTOS = ("press inclinado", "remo", "peso muerto rumano", "prensa", "jalón", "fondos", "búlgara",
              "hip thrust", "dominadas supinas")

RUN_TYPES = {"Suave": "suave", "Calidad": "calidad", "Larga": "larga", "Test": "test"}


def slug(text: str) -> str:
    text = text.lower()
    for a, b in zip("áéíóúñü", "aeiounu"):
        text = text.replace(a, b)
    text = re.sub(r"\(.*?\)|★", "", text)
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def parse_range(text: str) -> list[int]:
    nums = [int(n) for n in re.findall(r"\d+", text)]
    return [nums[0], nums[1] if len(nums) > 1 else nums[0]]


def parse_rest(text: str) -> list[int]:
    if not text or text.strip() in {"—", "-"}:
        return [0, 0]
    nums = [float(n.replace(",", ".")) for n in re.findall(r"\d+(?:,\d+)?", text)]
    secs = [round(n * 60) for n in nums]
    return [secs[0], secs[1] if len(secs) > 1 else secs[0]]


def kind_of(name: str) -> str:
    low = name.lower()
    if "gemelo" in low:
        return "aislamiento"
    if low.startswith(BASICOS):
        return "basico"
    if any(k in low for k in COMPUESTOS):
        return "compuesto"
    return "aislamiento"


def build(xlsx: Path) -> dict:
    wb = openpyxl.load_workbook(xlsx, data_only=False)

    sessions: dict[str, dict] = {}
    for row in wb["Plan"].iter_rows(min_row=2, values_only=True):
        session, name, sets, reps, rir, rest = (row + (None,) * 6)[:6]
        if session not in SESSIONS or not name:
            continue
        sid, sname, weekday, minutes = SESSIONS[session]
        s = sessions.setdefault(sid, {"id": sid, "name": sname, "weekday": weekday,
                                      "durationMin": minutes, "exercises": []})
        clean = re.sub(r"\s*★", "", name).strip()
        superset = None
        m = re.search(r"\(superserie con (\w+)\)", clean)
        if m:
            superset = m.group(1)
            clean = re.sub(r"\s*\(superserie con \w+\)", "", clean)
        reps_by_block = {}
        for blk, lo, hi in re.findall(r"B(\d):\s*(\d+)-(\d+)", reps):
            reps_by_block[blk] = [int(lo), int(hi)]
        base_reps = reps.split("(")[0]
        ex = {
            "id": f"{sid}-{slug(clean)}",
            "name": clean,
            "sets": int(sets),
            "reps": parse_range(base_reps),
            "perSide": "pierna" in reps,
            "rir": rir,
            "restSec": parse_rest(rest or ""),
            "star": "★" in name,
            "kind": kind_of(clean),
        }
        if reps_by_block:
            ex["repsByBlock"] = reps_by_block
        if superset:
            ex["supersetNote"] = f"Superserie con el siguiente ejercicio"
        if "superserie" in (rest or ""):
            ex["supersetNote"] = "Superserie con el siguiente ejercicio"
        s["exercises"].append(ex)

    runs = []
    for row in wb["Running"].iter_rows(min_row=2, values_only=True):
        d, week, rtype, desc = row[:4]
        if not hasattr(d, "date") or rtype not in RUN_TYPES:
            continue
        run = {"date": d.date().isoformat(), "week": int(week), "type": RUN_TYPES[rtype], "desc": str(desc)}
        if rtype == "Test":
            run["test"] = "10k" if "10 km" in str(desc) else "5k"
        runs.append(run)

    block_of = {w: b["id"] for b in BLOCKS for w in b["weeks"]}
    weeks = []
    for n in range(1, WEEKS + 1):
        start = START + timedelta(days=7 * (n - 1))
        blk = next(b for b in BLOCKS if b["id"] == block_of[n])
        non_deload = [w for w in blk["weeks"] if w not in DELOADS]
        weeks.append({
            "n": n,
            "start": start.isoformat(),
            "block": blk["id"],
            "blockWeek": non_deload.index(n) + 1 if n in non_deload else None,
            "deload": n in DELOADS,
            "gymNote": "Descarga: −50 % series, −10 % carga, RIR 4." if n in DELOADS else GYM_NOTES.get(n, ""),
        })

    return {
        "version": 1,
        "startDate": START.isoformat(),
        "endDate": (START + timedelta(days=7 * WEEKS - 1)).isoformat(),
        "blocks": BLOCKS,
        "weeks": weeks,
        "sessions": list(sessions.values()),
        # 1 = lunes … 7 = domingo
        "schedule": {
            "1": {"gym": "torso-a"},
            "2": {"gym": "pierna-a", "run": True},
            "3": {"gym": "torso-b"},
            "4": {"gym": "pierna-b", "run": True},
            "5": {"gym": "brazos"},
            "6": {"run": True},
            "7": {"rest": True},
        },
        "runs": runs,
        "rules": {
            "starExtraSetFromBlock": 2,
            "block0SetDelta": -1,
            "deloadSetFactor": 0.5,
            "deloadLoadFactor": 0.9,
            "progression": {"lowerBodyBarbellKg": 5, "upperBodyBarbellKg": 2.5},
        },
    }


if __name__ == "__main__":
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX
    plan = build(xlsx)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK {OUT} · {len(plan['sessions'])} sesiones · "
          f"{sum(len(s['exercises']) for s in plan['sessions'])} ejercicios · {len(plan['runs'])} carreras")
