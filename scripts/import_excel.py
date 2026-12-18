"""Convierte el Excel de registro en SQL para Supabase.

Genera supabase/seed/excel_import.sql. Pégalo en el SQL Editor de Supabase
(o `supabase db execute`) DESPUÉS de haber iniciado sesión una vez en la app.
Es idempotente: borra lo importado antes (source = 'excel') y vuelve a insertar;
diario y medidas se actualizan por fecha.

Uso:  python scripts/import_excel.py [ruta_excel]
Se salta la fila de ejemplo ("borra esta fila") y las filas sin datos reales.
"""
from __future__ import annotations

import json
import re
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_XLSX = ROOT.parent / "plan" / "registro_entrenamiento.xlsx"
PLAN = ROOT / "src" / "lib" / "plan" / "plan.json"
OUT = ROOT / "supabase" / "seed" / "excel_import.sql"

USER = "(select id from auth.users order by created_at limit 1)"
SESSION_IDS = {
    "Torso A (lunes)": "torso-a", "Pierna A (martes)": "pierna-a", "Torso B (miércoles)": "torso-b",
    "Pierna B (jueves)": "pierna-b", "Brazos + hombros (viernes)": "brazos",
}
RUN_TYPES = {"Suave": "suave", "Calidad": "calidad", "Larga": "larga", "Test": "test"}


def q(v) -> str:
    if v is None or v == "":
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, (date, datetime)):
        return f"'{(v.date() if isinstance(v, datetime) else v).isoformat()}'"
    return "'" + str(v).replace("'", "''") + "'"


def num(v):
    if v is None or (isinstance(v, str) and (v.startswith("=") or not v.strip())):
        return None
    if isinstance(v, (int, float)):
        return v
    try:
        return float(str(v).replace(",", "."))
    except ValueError:
        return None


def seconds(v) -> int | None:
    if v is None or v == "":
        return None
    if isinstance(v, timedelta):
        return int(v.total_seconds())
    if isinstance(v, time):
        return v.hour * 3600 + v.minute * 60 + v.second
    if isinstance(v, datetime):
        return v.hour * 3600 + v.minute * 60 + v.second
    if isinstance(v, (int, float)):  # fracción de día de Excel
        return round(v * 86400)
    parts = [int(p) for p in re.findall(r"\d+", str(v))]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return None


def norm(name: str) -> str:
    return re.sub(r"\s*★|\s*\(superserie con \w+\)", "", name).strip().lower()


def rows(ws):
    header = [c.value for c in ws[1]]
    for r in ws.iter_rows(min_row=2, values_only=True):
        yield dict(zip(header, r))


def main(xlsx: Path) -> None:
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    ex_ids = {(s["id"], e["name"].lower()): e["id"] for s in plan["sessions"] for e in s["exercises"]}
    wb = openpyxl.load_workbook(xlsx, data_only=False)
    out = ["-- Generado por scripts/import_excel.py. Idempotente.", "begin;",
           "delete from public.workout_sets where source = 'excel';",
           "delete from public.runs where source = 'excel';"]
    counts = {"sets": 0, "runs": 0, "daily": 0, "measurements": 0}

    for r in rows(wb["Entrenos"]):
        d, name = r.get("Fecha"), r.get("Ejercicio")
        notes = r.get("Notas") or ""
        if not isinstance(d, datetime) or not name or "borra esta fila" in str(notes).lower():
            continue
        weight, reps = num(r.get("Peso (kg)")), num(r.get("Reps"))
        if weight is None and reps is None:
            continue
        sid = SESSION_IDS.get(r.get("Sesión") or "")
        exid = ex_ids.get((sid, norm(name))) if sid else None
        out.append(
            "insert into public.workout_sets (user_id, day, session_id, exercise_id, exercise_name, set_index,"
            " weight_kg, reps, rir, notes, source) values "
            f"({USER}, {q(d)}, {q(sid)}, {q(exid)}, {q(norm(name).capitalize() if not exid else name.replace(' ★', ''))},"
            f" {int(num(r.get('Serie nº')) or 1)}, {q(weight)}, {q(int(reps) if reps is not None else None)},"
            f" {q(num(r.get('RIR')))}, {q(notes or None)}, 'excel');"
        )
        counts["sets"] += 1

    for r in rows(wb["Running"]):
        d = r.get("Fecha")
        dist, dur = num(r.get("Distancia (km)")), seconds(r.get("Tiempo (h:mm:ss)"))
        if not isinstance(d, datetime) or (dist is None and dur is None):
            continue
        out.append(
            "insert into public.runs (user_id, day, type, planned, distance_km, duration_s, avg_hr, rpe, notes, source)"
            f" values ({USER}, {q(d)}, {q(RUN_TYPES.get(r.get('Tipo') or '', 'otra'))}, {q(r.get('Sesión planificada'))},"
            f" {q(dist)}, {q(dur)}, {q(num(r.get('FC media')))}, {q(num(r.get('RPE 1-10')))},"
            f" {q(r.get('Notas / molestias'))}, 'excel');"
        )
        counts["runs"] += 1

    daily_cols = {"weight_kg": "Peso (kg)", "sleep_hours": "Horas sueño", "sleep_quality": "Calidad sueño 1-5",
                  "energy": "Energía 1-5", "soreness": "Agujetas 1-5", "stress": "Estrés 1-5", "steps": "Pasos"}
    for r in rows(wb["Diario"]):
        d = r.get("Fecha")
        vals = {k: num(r.get(v)) for k, v in daily_cols.items()}
        if not isinstance(d, datetime) or all(v is None for v in vals.values()):
            continue
        cols = ", ".join(vals)
        out.append(
            f"insert into public.daily_metrics (user_id, day, {cols}, notes) values ({USER}, {q(d)}, "
            + ", ".join(q(v) for v in vals.values()) + f", {q(r.get('Notas'))}) on conflict (user_id, day) do update set "
            + ", ".join(f"{k} = excluded.{k}" for k in vals) + ", notes = excluded.notes, updated_at = now();"
        )
        counts["daily"] += 1

    meas_cols = {"weight_kg": "Peso (media 7 d)", "body_fat_pct": "% grasa BIA", "muscle_kg": "Masa musc. BIA",
                 "arm_relaxed_cm": "Brazo relajado", "arm_flexed_cm": "Brazo contraído", "chest_cm": "Pecho",
                 "waist_cm": "Cintura", "hip_cm": "Cadera", "thigh_cm": "Muslo", "neck_cm": "Cuello"}
    for r in rows(wb["Medidas"]):
        d = r.get("Fecha")
        vals = {k: num(r.get(v)) for k, v in meas_cols.items()}
        if not isinstance(d, datetime) or all(v is None for v in vals.values()):
            continue
        out.append(
            f"insert into public.measurements (user_id, day, {', '.join(vals)}, notes) values ({USER}, {q(d)}, "
            + ", ".join(q(v) for v in vals.values()) + f", {q(r.get('Notas'))}) on conflict (user_id, day) do update set "
            + ", ".join(f"{k} = excluded.{k}" for k in vals) + ", notes = excluded.notes, updated_at = now();"
        )
        counts["measurements"] += 1

    out.append("commit;")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"OK {OUT} · " + " · ".join(f"{k}: {v}" for k, v in counts.items()))


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX)
