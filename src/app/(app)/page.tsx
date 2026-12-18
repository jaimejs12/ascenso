import { TodayScreen } from "@/components/screens/TodayScreen";

// Pantalla 100 % cliente (datos locales en IndexedDB): no hay HTML que
// prerenderizar para la navegación instantánea, así que no se valida.
export const instant = false;

export default function TodayPage() {
  return <TodayScreen />;
}
