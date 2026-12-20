"use client";

import { useEffect } from "react";
import { SystemLayer } from "@/components/feedback/SystemLayer";
import { BottomNav } from "@/components/nav/BottomNav";
import { RestTimerBar } from "@/components/training/RestTimerBar";
import { ThemeApplier } from "@/components/character/ThemeApplier";
import { ThemeFx } from "@/components/character/ThemeFx";
import { AscensionWatcher } from "@/components/rank/AscensionWatcher";
import { PanelWatcherHost } from "@/components/panels/Panels";
import { RankingWatcher } from "@/components/ranking/RankingWatcher";
import { DemoBadge } from "@/components/dev/DemoBadge";
import { Icon } from "@/components/ui/Icon";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { loadContract, openIntro } from "@/lib/onboarding";
import { initStore, useStore } from "@/lib/store/game-store";

/** Carga los datos (locales primero), muestra el estado de sincronización y la navegación. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const status = useStore((s) => s.status);
  const error = useStore((s) => s.error);
  const online = useStore((s) => s.online);
  const pending = useStore((s) => s.pending);

  useEffect(() => {
    void initStore();
  }, []);

  // Primera vez en este dispositivo: introducción y contrato.
  useEffect(() => {
    if (status === "ready" && !loadContract()) openIntro("first");
  }, [status]);

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 pb-[calc(env(safe-area-inset-bottom)+96px)]">
      {status === "loading" && (
        <div className="grid min-h-dvh place-items-center">
          <p className="sys-tag animate-pulse">[SISTEMA] Cargando…</p>
        </div>
      )}
      {status === "error" && (
        <div className="grid min-h-dvh place-items-center">
          <div className="sys-panel p-6">
            <p className="sys-tag">[SISTEMA] Error</p>
            <p className="mt-2">{error}</p>
          </div>
        </div>
      )}
      {status === "ready" && <ThemeFx />}
      {status === "ready" && <div className="relative z-[1]">{children}</div>}

      {(!online || pending > 0) && status === "ready" && (
        <p className="fixed bottom-[calc(env(safe-area-inset-bottom)+72px)] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-deep/95 px-3 py-1 text-xs text-dim">
          <Icon name="cloud-off" className="size-3.5" />
          {online ? `Sincronizando ${pending}…` : `Sin conexión · ${pending} pendientes`}
        </p>
      )}

      {status === "ready" && <RestTimerBar />}
      {status === "ready" && <ThemeApplier />}
      {status === "ready" && <AscensionWatcher />}
      {status === "ready" && <PanelWatcherHost />}
      {status === "ready" && <RankingWatcher />}
      {status === "ready" && <DemoBadge />}
      <SystemLayer />
      <BottomNav />
      {status === "ready" && <Onboarding />}
    </div>
  );
}
