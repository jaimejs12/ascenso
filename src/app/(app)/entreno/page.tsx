import { Suspense } from "react";
import { WorkoutScreen } from "@/components/training/WorkoutScreen";

// Pantalla 100 % cliente (datos locales en IndexedDB): no hay HTML que
// prerenderizar para la navegación instantánea, así que no se valida.
export const instant = false;

export default function WorkoutPage() {
  return (
    <Suspense fallback={<p className="sys-tag mt-10 animate-pulse">[SISTEMA] Cargando…</p>}>
      <WorkoutScreen />
    </Suspense>
  );
}
