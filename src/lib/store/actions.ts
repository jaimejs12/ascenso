"use client";

import { RANKS } from "@/lib/game/config";
import { computeGame, diffGame, indexCompletions, type GameState } from "@/lib/game/engine";
import { CHECKIN_KEY, FREEZE_KEY, type Completion, type CompletionValue, type Mission } from "@/lib/game/types";
import { playFx } from "@/lib/feedback/fx";
import { pushNotice, showLevelUp } from "@/lib/feedback/notices";
import { asDayKey, madridDay, type DayKey } from "@/lib/time/madrid";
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
  if (delta.levelUp) {
    playFx("levelup");
    const rank = delta.rankUp ? RANKS.find((r) => r.id === delta.rankUp) : null;
    showLevelUp({ level: delta.levelUp, rank: rank ? `${rank.id} · ${rank.title}` : null });
  } else if (delta.becamePerfect) {
    playFx("perfect");
  } else {
    playFx(delta.xp >= 0 ? "complete" : "undo");
  }

  if (delta.becamePerfect) {
    pushNotice({ tone: "ether", title: "Día perfecto", body: `Bonus de día completo · +${after.today.boostXp} XP` }, 3400);
  }
  if (delta.xp > 0) {
    pushNotice({ tone: "arc", title: "Misión completada", body: `${mission.title} · +${delta.xp} XP` });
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
    pushNotice({ tone: "arc", title: "Has vuelto", body: `Recompensa diaria · +${after.today.checkinXp} XP` }, 3000);
  }
}

/** Usa un congelador de racha para un día (hoy o ayer). */
export async function activateFreezer(day: DayKey): Promise<void> {
  await setCompletion(day, FREEZE_KEY, true);
  pushNotice({ tone: "ether", title: "Congelador activado", body: "La racha queda protegida ese día. Recupérate." }, 3400);
}

export async function cancelFreezer(day: DayKey): Promise<void> {
  await setCompletion(day, FREEZE_KEY, false);
}
