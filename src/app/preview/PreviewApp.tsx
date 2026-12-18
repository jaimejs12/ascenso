"use client";

/* Solo para revisión visual: leer la URL y sembrar el estado una vez al montar es intencionado. */
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useState } from "react";
import { SystemLayer } from "@/components/feedback/SystemLayer";
import { SettingsScreen } from "@/components/screens/SettingsScreen";
import { TodayScreen } from "@/components/screens/TodayScreen";
import { WeekScreen } from "@/components/screens/WeekScreen";
import { DEFAULT_HABITS } from "@/lib/game/defaults";
import { buildMissions } from "@/lib/game/missions";
import { CHECKIN_KEY, FREEZE_KEY, type Completion } from "@/lib/game/types";
import { DEFAULT_PLAN } from "@/lib/plan";
import { enterPreview } from "@/lib/store/game-store";
import { addDays, madridDay, type DayKey } from "@/lib/time/madrid";

function demoCompletions(today: DayKey): Completion[] {
  const out: Completion[] = [];
  const at = (d: DayKey) => `${d}T19:00:00.000Z`;
  for (let i = 40; i >= 1; i--) {
    const day = addDays(today, -i);
    if (i === 12) continue; // un día fallado
    if (i === 6) {
      out.push({ day, key: FREEZE_KEY, done: true, value: null, updatedAt: at(day) });
      continue;
    }
    out.push({ day, key: CHECKIN_KEY, done: true, value: null, updatedAt: at(day) });
    for (const m of buildMissions(DEFAULT_PLAN, DEFAULT_HABITS, day)) {
      if (m.auto) continue;
      const h = m.habit;
      const value =
        h?.input === "count" ? { count: h.target ?? 1 } : h?.input === "sleep" ? { bedtime: "23:45", hoursSlept: 7.5 } : null;
      out.push({ day, key: m.key, done: true, value, updatedAt: at(day) });
    }
  }
  out.push({ day: today, key: "habit:sueno", done: true, value: { bedtime: "00:10", hoursSlept: 7 }, updatedAt: at(today) });
  out.push({ day: today, key: "habit:lectura", done: true, value: { count: 4 }, updatedAt: at(today) });
  return out;
}

export function PreviewApp() {
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<"hoy" | "semana" | "ajustes">("hoy");
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    const today = madridDay();
    enterPreview({
      userId: "preview",
      profile: { startDay: addDays(today, -40), displayName: "Preview" },
      plan: DEFAULT_PLAN,
      habits: DEFAULT_HABITS,
      completions: demoCompletions(today),
    });
    const s = new URLSearchParams(window.location.search).get("s");
    if (s === "semana" || s === "ajustes") setScreen(s);
    setWeekOffset(Number(new URLSearchParams(window.location.search).get("w") ?? 0) || 0);
    setReady(true);
  }, []);

  if (!ready) return null;
  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 pb-24">
      {screen === "hoy" && <TodayScreen />}
      {screen === "semana" && <WeekScreen initialOffset={weekOffset} />}
      {screen === "ajustes" && <SettingsScreen />}
      <SystemLayer />
    </div>
  );
}
