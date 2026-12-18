"use client";

/** Sonido (WebAudio sintetizado, sin archivos) y vibración, ambos opcionales. */

export interface FxPrefs {
  sound: boolean;
  haptics: boolean;
}

const PREFS_KEY = "ascenso:fx";

export function loadFxPrefs(): FxPrefs {
  if (typeof localStorage === "undefined") return { sound: true, haptics: true };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { sound: true, haptics: true, ...(JSON.parse(raw) as Partial<FxPrefs>) };
  } catch {
    /* valores por defecto */
  }
  return { sound: true, haptics: true };
}

export function saveFxPrefs(p: FxPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(p));
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.08, glide = 1) {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime + start);
  if (glide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * glide, a.currentTime + start + dur);
  g.gain.setValueAtTime(0, a.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, a.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(a.currentTime + start);
  osc.stop(a.currentTime + start + dur + 0.05);
}

export type FxKind = "complete" | "undo" | "perfect" | "levelup" | "penalty" | "rest" | "record";

const PATTERNS: Record<FxKind, { notes: Array<[number, number, number]>; vibrate: number[] }> = {
  complete: { notes: [[880, 0, 0.12], [1320, 0.07, 0.18]], vibrate: [18] },
  undo: { notes: [[440, 0, 0.12]], vibrate: [10] },
  perfect: { notes: [[660, 0, 0.15], [880, 0.1, 0.15], [1320, 0.2, 0.3]], vibrate: [20, 40, 20] },
  levelup: {
    notes: [[523, 0, 0.18], [659, 0.12, 0.18], [784, 0.24, 0.18], [1046, 0.36, 0.5]],
    vibrate: [30, 50, 30, 50, 80],
  },
  penalty: { notes: [[330, 0, 0.2], [247, 0.15, 0.3]], vibrate: [60] },
  rest: { notes: [[988, 0, 0.14], [988, 0.22, 0.14], [1318, 0.44, 0.3]], vibrate: [200, 120, 200, 120, 400] },
  record: {
    notes: [[784, 0, 0.14], [988, 0.1, 0.14], [1175, 0.2, 0.14], [1568, 0.3, 0.45]],
    vibrate: [30, 40, 30, 40, 120],
  },
};

/**
 * Timbre por tema: misma melodía, distinto instrumento. Brasa grave y áspera,
 * Escarcha aguda y cristalina, Tormenta con chasquido eléctrico, Sombra grave
 * y descendente, Monarca brillante con quinta añadida.
 */
interface Voice {
  type: OscillatorType;
  pitch: number;
  glide: number;
  gain: number;
  /** Nota extra a este intervalo (p. ej. 1.5 = quinta). */
  harmony?: number;
  /** Chasquido inicial (ruido simulado con onda cuadrada muy corta). */
  crack?: boolean;
}

const VOICES: Record<string, Voice> = {
  arco: { type: "sine", pitch: 1, glide: 1, gain: 0.08 },
  brasa: { type: "sawtooth", pitch: 0.75, glide: 1.03, gain: 0.04 },
  escarcha: { type: "sine", pitch: 2, glide: 1, gain: 0.06, harmony: 2.01 },
  tormenta: { type: "square", pitch: 1, glide: 0.97, gain: 0.035, crack: true },
  sombra: { type: "triangle", pitch: 0.5, glide: 0.92, gain: 0.1 },
  monarca: { type: "triangle", pitch: 1, glide: 1, gain: 0.07, harmony: 1.5 },
};

let voice: Voice = VOICES.arco;
/** 0 = E … 5 = S. En E todo suena seco y barato; en A/S, con un grave debajo. */
let rankLevel = 0;

export function setFxRank(rank: string) {
  rankLevel = Math.max(0, ["E", "D", "C", "B", "A", "S"].indexOf(rank));
}

/** Lo llama ThemeApplier al cambiar de tema. */
export function setFxTheme(theme: string) {
  voice = VOICES[theme] ?? VOICES.arco;
}

export function playFx(kind: FxKind, prefs: FxPrefs = loadFxPrefs()) {
  const p = PATTERNS[kind];
  if (prefs.sound) {
    try {
      if (rankLevel === 0) {
        // Rango E: un pitido seco, sin melodía.
        const [f] = p.notes[p.notes.length - 1];
        tone(f * 0.5, 0, 0.07, "square", 0.025);
      } else {
        const v = voice;
        const type = v === VOICES.arco && kind === "levelup" ? "triangle" : v.type;
        if (v.crack && kind !== "undo") tone(3200, 0, 0.04, "square", 0.03, 0.2);
        // En D solo la primera mitad de la melodía.
        const notes = rankLevel === 1 ? p.notes.slice(0, Math.ceil(p.notes.length / 2)) : p.notes;
        for (const [f, s, d] of notes) {
          tone(f * v.pitch, s, d, type, v.gain, v.glide);
          if (v.harmony) tone(f * v.pitch * v.harmony, s, d, "sine", v.gain * 0.4);
          // A/S: un grave que da peso.
          if (rankLevel >= 4) tone(f * v.pitch * 0.25, s, d * 1.6, "sine", v.gain * 1.2);
        }
      }
    } catch {
      /* sin audio */
    }
  }
  if (prefs.haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(p.vibrate);
  }
}
