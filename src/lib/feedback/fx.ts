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

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.08) {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime + start);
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

export function playFx(kind: FxKind, prefs: FxPrefs = loadFxPrefs()) {
  const p = PATTERNS[kind];
  if (prefs.sound) {
    try {
      for (const [f, s, d] of p.notes) tone(f, s, d, kind === "levelup" ? "triangle" : "sine");
    } catch {
      /* sin audio */
    }
  }
  if (prefs.haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(p.vibrate);
  }
}
