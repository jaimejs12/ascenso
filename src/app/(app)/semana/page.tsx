import { WeekScreen } from "@/components/screens/WeekScreen";

// Pantalla 100 % cliente (datos locales en IndexedDB): no hay HTML que
// prerenderizar para la navegación instantánea, así que no se valida.
export const instant = false;

export default function WeekPage() {
  return <WeekScreen />;
}
