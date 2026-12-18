/**
 * Clasificación de la temporada contra cazadores ficticios y clanes.
 *
 * Cada rival i tiene, el día t de la temporada:
 *   XP = Kᵢ · P(t) · (1 + Sᵢ · (1 − (t+1)/T))
 * P(t) = XP acumulado de una temporada perfecta (tabla fija) + las mazmorras
 * (150 XP/semana repartidos por día). Kᵢ = parte de una temporada perfecta que
 * hace el rival al final; Sᵢ = estilo (>0 arranca fuerte, <0 remonta).
 * Calibrado para que el nº 1 solo se alcance con una temporada perfecta y el
 * top 3 a partir de ~95 % de cumplimiento (ver docs/formulas.md).
 * Todo determinista: no depende de lo que hagas tú ni de la red.
 */
import { diffDays, type DayKey } from "@/lib/time/madrid";
import type { DaySummary } from "./engine";
import { EVENT_XP } from "./events";
import { levelForXp, rankForLevel } from "./levels";
import type { RankId } from "./config";
import { PERFECT_DAILY_XP } from "./season-curve";

export const SEASON = {
  name: "Temporada 1",
  start: "2026-12-18" as DayKey,
  end: "2027-06-24" as DayKey,
};
const T = PERFECT_DAILY_XP.length;

const PERFECT_CUM: number[] = (() => {
  let acc = 0;
  return PERFECT_DAILY_XP.map((x) => Math.round((acc += x + EVENT_XP / 7)));
})();

export interface Clan {
  id: string;
  name: string;
  motto: string;
}

export const CLANS: readonly Clan[] = [
  { id: "ceniza", name: "Lobos de Ceniza", motto: "Lo que no se rinde, arde." },
  { id: "alba", name: "Orden del Alba", motto: "Antes que el sol." },
  { id: "garra", name: "Garra Helada", motto: "Frío, paciente, exacto." },
  { id: "trueno", name: "Vigías del Trueno", motto: "Nadie nos ve llegar." },
  { id: "cuervo", name: "Cuervos Grises", motto: "Siempre hay uno más arriba." },
];
export const USER_CLAN = CLANS[0];

interface RivalDef {
  id: string;
  name: string;
  k: number;
  style: number;
  clan: string;
}

const NAMES = [
  "Varga Ilinca", "Teo Albarrán", "Nerea Valls", "Dario Montes", "Kenji Arrieta",
  "Lucía Ferrer", "Bruno Salazar", "Irene Castell", "Mateo Ruidoso", "Aitana Lobo",
  "Hugo Berenguer", "Sara Quintana", "Nico Ardiles", "Vera Montalbán", "Álex Ibarra",
  "Carla Duarte", "Iván Soler", "Lola Prieto", "Marco Vidal", "Elsa Navarro",
  "Pablo Ruiz", "Noa Benítez", "Diego Alarcón", "Inés Roca", "Rubén Mora",
  "Julia Sanz", "Óscar Lema", "Paula Gil", "Leo Campos",
];
const K = [0.955, 0.9, 0.81, 0.78, 0.75, 0.72, 0.69, 0.66, 0.63, 0.6, 0.57, 0.54, 0.51, 0.48, 0.45, 0.42, 0.39, 0.36, 0.33, 0.3, 0.27, 0.24, 0.21, 0.18, 0.15, 0.12, 0.1, 0.08, 0.06];
const STYLES = [0.5, -0.25, 0.35, 0.1, 0.6, -0.2, 0.25, 0, 0.45, -0.3];

/**
 * Tus 5 compañeros de clan son de media tabla: el clan solo gana si tú tiras
 * de él. El resto se reparte en "serpiente" entre los otros 4 clanes.
 */
const USER_MATES = new Set([10, 11, 15, 20, 21]);
const clanOf = (() => {
  const map = new Map<number, string>();
  let j = 0;
  for (let i = 0; i < K.length; i++) {
    if (USER_MATES.has(i)) {
      map.set(i, USER_CLAN.id);
      continue;
    }
    const others = CLANS.length - 1;
    const r = Math.floor(j / others);
    const pos = j % others;
    map.set(i, CLANS[1 + (r % 2 === 0 ? pos : others - 1 - pos)].id);
    j++;
  }
  return (i: number) => map.get(i)!;
})();

export const RIVALS: readonly RivalDef[] = K.map((k, i) => ({
  id: `r${i + 1}`,
  name: NAMES[i],
  k,
  style: STYLES[i % STYLES.length],
  clan: clanOf(i),
}));

/** Índice del día dentro de la temporada (0 = primer día), limitado a [−1, T−1]. */
export function seasonIndex(day: DayKey): number {
  return Math.min(T - 1, Math.max(-1, diffDays(SEASON.start, day)));
}

export function rivalXp(r: Pick<RivalDef, "k" | "style">, t: number): number {
  if (t < 0) return 0;
  return Math.round(r.k * PERFECT_CUM[t] * (1 + r.style * (1 - (t + 1) / T)));
}

/** XP de temporada del usuario hasta `day` (incluido) a partir de los días del juego. */
export function userSeasonXp(days: readonly DaySummary[], day: DayKey): number {
  let xp = 0;
  for (const d of days) {
    if (d.day < SEASON.start || d.day > SEASON.end || d.day > day) continue;
    xp += d.gainedXp - d.penaltyXp;
  }
  return xp;
}

export interface Entry {
  id: string;
  name: string;
  clan: string;
  xp: number;
  level: number;
  rank: RankId;
  isUser: boolean;
  position: number;
}

export function standings(days: readonly DaySummary[], day: DayKey, userName = "Tú"): Entry[] {
  const t = seasonIndex(day);
  const rows = [
    ...RIVALS.map((r) => ({ id: r.id, name: r.name, clan: r.clan, xp: rivalXp(r, t), isUser: false })),
    { id: "me", name: userName, clan: USER_CLAN.id, xp: userSeasonXp(days, day), isUser: true },
  ];
  // Empates: el usuario delante (se lo ha ganado igual).
  rows.sort((a, b) => b.xp - a.xp || Number(b.isUser) - Number(a.isUser));
  return rows.map((r, i) => {
    const level = levelForXp(r.xp);
    return { ...r, level, rank: rankForLevel(level), position: i + 1 };
  });
}

export interface ClanEntry {
  clan: Clan;
  avgXp: number;
  members: Entry[];
  position: number;
}

export function clanStandings(entries: readonly Entry[]): ClanEntry[] {
  const out = CLANS.map((clan) => {
    const members = entries.filter((e) => e.clan === clan.id);
    const avgXp = Math.round(members.reduce((a, m) => a + m.xp, 0) / Math.max(1, members.length));
    return { clan, avgXp, members, position: 0 };
  }).sort((a, b) => b.avgXp - a.avgXp);
  return out.map((c, i) => ({ ...c, position: i + 1 }));
}

export function userPosition(days: readonly DaySummary[], day: DayKey): number {
  return standings(days, day).find((e) => e.isUser)!.position;
}

/** Tu puesto al final de cada mes ya cerrado de la temporada, y hoy. */
export function positionHistory(days: readonly DaySummary[], today: DayKey): Array<{ label: string; position: number }> {
  const out: Array<{ label: string; position: number }> = [];
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  let cursor = SEASON.start;
  while (cursor < today && cursor <= SEASON.end) {
    const [y, m] = cursor.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) as DayKey;
    const end = last < today ? last : null;
    if (!end) break;
    out.push({ label: months[m - 1], position: userPosition(days, end > SEASON.end ? SEASON.end : end) });
    cursor = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10) as DayKey;
  }
  out.push({ label: "hoy", position: userPosition(days, today) });
  return out;
}

export const daysLeftInSeason = (today: DayKey) => Math.max(0, diffDays(today, SEASON.end));
