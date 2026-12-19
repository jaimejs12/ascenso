/**
 * Recordatorio de la noche: solo si el día aún no cuenta para la racha.
 * Puro: recibe el estado del juego de hoy y devuelve el mensaje (o null).
 */
import type { GameState } from "@/lib/game/engine";
import { VOICE } from "@/lib/rank/voice";
import { REVIEW_DAYS } from "@/lib/body/body";
import { addDays, type DayKey } from "@/lib/time/madrid";

export interface Reminder {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export function buildReminder(game: GameState): Reminder | null {
  const t = game.today;
  if (t.frozen || t.qualifies) return null;
  const pending = t.missions.filter((m) => !m.done && m.mission.required && !m.mission.auto).map((m) => m.mission.title);
  const streak = game.streak;
  const title =
    streak > 0
      ? `Tu racha de ${streak} ${streak === 1 ? "día" : "días"} cae a las 4:00`
      : "Misiones pendientes";
  const parts: string[] = [];
  if (pending.length > 0) {
    const list = pending.slice(0, 3).join(", ") + (pending.length > 3 ? ` y ${pending.length - 3} más` : "");
    parts.push(`Te falta: ${list}.`);
  }
  if (game.trial?.status === "active") parts.push(`Y la prueba de rango ${game.trial.target} se rompe.`);
  parts.push(VOICE[game.rank].address + ", aún estás a tiempo.");
  return { title: `[SISTEMA] ${title}`, body: parts.join(" "), url: "/", tag: `reminder-${t.day}` };
}

/** La noche antes del día de revisión mensual: aviso para medirse por la mañana en ayunas. */
export function buildBodyReminder(today: DayKey): Reminder | null {
  const tomorrow = addDays(today, 1);
  if (!REVIEW_DAYS.includes(tomorrow)) return null;
  return {
    title: "[SISTEMA] Mañana: revisión del mes",
    body: "Al levantarte, antes de desayunar: báscula y cinta métrica. Lo apuntas en Hoy en 5 minutos.",
    url: "/",
    tag: `body-${tomorrow}`,
  };
}
