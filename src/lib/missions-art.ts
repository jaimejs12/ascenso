import type { Mission } from "@/lib/game/types";

export interface MissionArt {
  src: string;
  /** object-position: encuadre del personaje dentro de la tarjeta. */
  position: string;
}

/** Ilustraciones propias (public/missions, generadas con scripts/optimize_mission_art.mjs). */
const BY_KIND: Partial<Record<Mission["kind"], MissionArt>> = {
  gym: { src: "/missions/gimnasio.webp", position: "50% 22%" },
  run: { src: "/missions/running.webp", position: "50% 28%" },
};

const BY_HABIT: Record<string, MissionArt> = {
  sueno: { src: "/missions/dormir.webp", position: "45% 30%" },
  agua: { src: "/missions/agua.webp", position: "62% 24%" },
  lectura: { src: "/missions/lectura.webp", position: "60% 30%" },
  flexiones: { src: "/missions/flexiones.webp", position: "30% 42%" },
  movilidad: { src: "/missions/estiramientos.webp", position: "55% 32%" },
  postura: { src: "/missions/postura.webp", position: "45% 34%" },
};

export function missionArt(m: Mission): MissionArt | null {
  if (m.habit) return BY_HABIT[m.habit.id] ?? null;
  return BY_KIND[m.kind] ?? null;
}

export const MISSION_ART_URLS = [...Object.values(BY_KIND), ...Object.values(BY_HABIT)].map((a) => a.src);
