/**
 * La voz del sistema cambia con tu rango: fría y despectiva en E,
 * respetuosa en A, reverente en S. Funciones puras.
 */
import type { RankId } from "@/lib/game/config";

interface Voice {
  /** Cómo te llama el sistema. */
  address: string;
  /** Línea fija bajo la cabecera de Hoy. */
  greeting: string;
  complete: string;
  perfect: string;
  levelUp: string;
  checkin: string;
}

export const VOICE: Record<RankId, Voice> = {
  E: {
    address: "Usuario de rango E",
    greeting: "Usuario de rango E. Prescindible. Demuestra que mereces seguir registrado.",
    complete: "Registro aceptado.",
    perfect: "Día completo. Sigue sin ser suficiente.",
    levelUp: "Nivel registrado.",
    checkin: "Has vuelto. Se toma nota.",
  },
  D: {
    address: "Aspirante",
    greeting: "Aspirante de rango D. El sistema empieza a tenerte en cuenta.",
    complete: "Misión registrada.",
    perfect: "Día completo. Aceptable.",
    levelUp: "Progreso confirmado.",
    checkin: "Has vuelto, aspirante.",
  },
  C: {
    address: "Cazador",
    greeting: "Cazador de rango C. Tus registros empiezan a pesar.",
    complete: "Misión cumplida, cazador.",
    perfect: "Día perfecto. Bien cazado.",
    levelUp: "Tu poder aumenta.",
    checkin: "Bienvenido, cazador.",
  },
  B: {
    address: "Cazador veterano",
    greeting: "Cazador veterano. El sistema confía en tus registros.",
    complete: "Misión cumplida. Impecable.",
    perfect: "Día perfecto. Digno de un veterano.",
    levelUp: "Tu poder se hace notar.",
    checkin: "Bienvenido de nuevo, veterano.",
  },
  A: {
    address: "Cazador de élite",
    greeting: "Cazador de élite. El sistema está a tu disposición.",
    complete: "Misión cumplida. El sistema lo celebra.",
    perfect: "Día perfecto. Pocos llegan hasta aquí.",
    levelUp: "Tu poder desborda el registro.",
    checkin: "El sistema te esperaba, élite.",
  },
  S: {
    address: "Monarca",
    greeting: "Monarca. El sistema se inclina ante ti.",
    complete: "Como ordenes, Monarca.",
    perfect: "Día perfecto. El sistema se inclina.",
    levelUp: "Ningún registro puede medirte ya.",
    checkin: "Monarca. Todo está listo.",
  },
};
