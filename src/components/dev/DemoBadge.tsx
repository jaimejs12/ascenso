"use client";

import Link from "next/link";
import { demoToday } from "@/lib/dev/load-demo";
import { asDayKey, formatDayEs } from "@/lib/time/madrid";

/** Aviso fijo cuando se usan datos de prueba (solo local). */
export function DemoBadge() {
  const d = demoToday();
  if (!d) return null;
  return (
    <Link
      href="/ajustes#lab"
      className="fixed right-2 top-[calc(env(safe-area-inset-top)+4px)] z-50 border border-warn/60 bg-void/90 px-2 py-0.5 font-display text-[9px] tracking-[0.12em] text-warn"
    >
      DEMO · {formatDayEs(asDayKey(d)).toUpperCase()}
    </Link>
  );
}
