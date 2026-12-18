import type { DaySummary } from "./engine";

/**
 * Racha de una misión concreta: días seguidos en que se hizo, contando hacia
 * atrás desde hoy (hoy solo suma si ya está hecha). Los días congelados y
 * los días en que la misión no existía (p. ej. gimnasio en domingo) no la rompen.
 */
export function missionStreak(days: readonly DaySummary[], key: string): number {
  let n = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i]!;
    const m = d.missions.find((x) => x.mission.key === key);
    const isToday = i === days.length - 1;
    if (d.frozen || !m || !m.mission.required) continue;
    if (m.done) n++;
    else if (!isToday) break;
  }
  return n;
}
