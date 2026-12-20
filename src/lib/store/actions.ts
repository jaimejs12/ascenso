"use client";

import { computeGame, diffGame, indexCompletions, type GameState } from "@/lib/game/engine";
import { CHECKIN_KEY, FREEZE_KEY, HUNT_KEY, TRIAL_KEY, type Completion, type CompletionValue, type Mission } from "@/lib/game/types";
import { playFx } from "@/lib/feedback/fx";
import { unlocksAt } from "@/lib/game/unlocks";
import { pushNotice, showLevelUp } from "@/lib/feedback/notices";
import { VOICE } from "@/lib/rank/voice";
import { EVENT_XP } from "@/lib/game/events";
import { standings } from "@/lib/game/rivals";
import { rememberPosition } from "@/lib/rank/position-memory";
import { moveKey, type Move, type MoveKind } from "@/lib/plan/moves";
import { BODY_KEY, type BodyValues } from "@/lib/body/body";
import { AVATAR_KEY } from "@/lib/game/panels";
import { asDayKey, formatDayEs, madridDay, type DayKey } from "@/lib/time/madrid";
import { cachedRecordHits } from "@/lib/training/logic";
import { getLogs } from "@/lib/training/store";
import { getState, setCompletion } from "./game-store";

function gameWith(extra: Completion | null): GameState | null {
  const s = getState();
  if (!s.profile) return null;
  const today = madridDay();
  const start = asDayKey(s.profile.startDay);
  const list = extra
    ? [...s.completions.filter((c) => !(c.day === extra.day && c.key === extra.key)), extra]
    : s.completions;
  return computeGame({
    plan: s.plan,
    habits: s.habits,
    completions: indexCompletions(list),
    start: start <= today ? start : today,
    today,
    recordHits: cachedRecordHits(getLogs().sets, s.plan),
  });
}

/** Registra una misión y da feedback inmediato (aviso, sonido, vibración, nivel). */
export async function recordMission(
  day: DayKey,
  mission: Pick<Mission, "key" | "title">,
  done: boolean,
  value: CompletionValue | null = null,
): Promise<void> {
  const before = gameWith(null);
  const next: Completion = { day, key: mission.key, done, value, updatedAt: new Date().toISOString() };
  const after = gameWith(next);
  await setCompletion(day, mission.key, done, value);
  if (!before || !after) return;

  const delta = diffGame(before, after);
  if (delta.rankUp) {
    // La ceremonia la muestra AscensionWatcher (también cubre récords y cambios de día).
    playFx("levelup");
  } else if (delta.levelUp) {
    playFx("levelup");
    showLevelUp({ level: delta.levelUp, rank: null, line: VOICE[after.rank].levelUp });
    const unlocked = [];
    for (let l = before.level + 1; l <= delta.levelUp; l++) unlocked.push(...unlocksAt(l));
    if (unlocked.length > 0) {
      pushNotice({ tone: "ether", title: "Desbloqueado", body: `${unlocked.join(" · ")}. Míralo en Personaje.` }, 5000);
    }
  } else if (delta.becamePerfect) {
    playFx("perfect");
  } else {
    playFx(delta.xp >= 0 ? "complete" : "undo");
  }

  if (!before.event.doneOn && after.event.doneOn) {
    pushNotice({ tone: "ok", title: "Mazmorra superada", body: `${after.event.def.name} · +${EVENT_XP} XP` }, 4200);
  }
  announceOvertakes(before, after);

  if (delta.becamePerfect) {
    pushNotice({ tone: "ether", title: VOICE[after.rank].perfect, body: `Bonus de día perfecto · +${after.today.boostXp} XP` }, 3400);
  }
  if (delta.xp > 0) {
    pushNotice({ tone: "arc", title: VOICE[after.rank].complete, body: `${mission.title} · +${delta.xp} XP` });
  } else if (delta.xp < 0) {
    pushNotice({ tone: "bad", title: "Misión desmarcada", body: `${mission.title} · ${delta.xp} XP` });
  } else if (done) {
    pushNotice({ tone: "arc", title: "Registro guardado", body: mission.title });
  }
}

/** Recompensa por entrar: se marca una vez al día al abrir la app. */
export async function ensureCheckin(today: DayKey): Promise<void> {
  const s = getState();
  if (!s.profile) return;
  if (s.completions.some((c) => c.day === today && c.key === CHECKIN_KEY && c.done)) return;
  await setCompletion(today, CHECKIN_KEY, true);
  const after = gameWith(null);
  if (after) {
    pushNotice({ tone: "arc", title: VOICE[after.rank].checkin, body: `Recompensa diaria · +${after.today.checkinXp} XP` }, 3000);
  }
}

/** Usa un congelador de racha para un día (hoy o ayer). */
export async function activateFreezer(day: DayKey): Promise<void> {
  await setCompletion(day, FREEZE_KEY, true);
  pushNotice({ tone: "ether", title: "Día de baja", body: "La racha queda protegida. Recupérate." }, 3400);
}

export async function cancelFreezer(day: DayKey): Promise<void> {
  await setCompletion(day, FREEZE_KEY, false);
}

/** Acepta la prueba de ascenso: empieza hoy y dura 7 días. */
export async function startTrial(day: DayKey): Promise<void> {
  await setCompletion(day, TRIAL_KEY, true);
  playFx("record");
  pushNotice({ tone: "ether", title: "Prueba de ascenso", body: "Ha comenzado. 7 días sin fallar." }, 3600);
}

/** Activa el Día de caza (XP base ×2 hoy). */
export async function activateHunt(day: DayKey): Promise<void> {
  await setCompletion(day, HUNT_KEY, true);
  playFx("perfect");
  pushNotice({ tone: "ether", title: "Día de caza", body: "Hoy tu XP base vale el doble. Ve a por el día perfecto." }, 3600);
}

/** Avisa si al sumar XP has adelantado a algún rival. */
function announceOvertakes(before: GameState, after: GameState) {
  const day = after.today.day;
  const a = standings(before.days, day);
  const b = standings(after.days, day);
  const posA = a.find((e) => e.isUser)!.position;
  const posB = b.find((e) => e.isUser)!.position;
  if (posB < posA) {
    const passed = a.slice(posB - 1, posA - 1).map((e) => e.name);
    pushNotice(
      { tone: "ok", title: `Puesto #${posB}`, body: `Has adelantado a ${passed.join(", ")}.` },
      4200,
    );
  }
  rememberPosition(day, posB);
}

/** Mueve (intercambia) el entreno o la carrera de un día a otro de la misma semana. */
export async function moveWorkout(kind: MoveKind, from: DayKey, to: DayKey): Promise<void> {
  await setCompletion(from, moveKey(kind, to), true);
  playFx("complete");
  pushNotice({ tone: "arc", title: "Entreno movido", body: `${kind === "gym" ? "Gimnasio" : "Carrera"}: ${formatDayEs(from)} → ${formatDayEs(to)}` }, 3200);
}

/** Deshace un cambio de día. */
export async function undoMove(m: Move): Promise<void> {
  await setCompletion(m.from, moveKey(m.kind, m.to), false);
  playFx("undo");
  pushNotice({ tone: "arc", title: "Cambio deshecho", body: "Vuelve el plan original de esos días." });
}

/** Guarda (o reemplaza) la revisión corporal de un día. Sin XP. */
export async function saveBody(day: DayKey, body: BodyValues): Promise<void> {
  await setCompletion(day, BODY_KEY, true, { body });
  playFx("complete");
  pushNotice({ tone: "ok", title: "Revisión guardada", body: `Medidas del ${formatDayEs(day)} registradas.` }, 3000);
}

export async function deleteBody(day: DayKey): Promise<void> {
  await setCompletion(day, BODY_KEY, false, null);
  playFx("undo");
}

/** Usa un panel como foto de perfil (null = volver al emblema). */
export async function setAvatar(day: DayKey, panelId: string | null): Promise<void> {
  await setCompletion(day, AVATAR_KEY, true, { avatar: panelId });
  playFx(panelId ? "complete" : "undo");
}
