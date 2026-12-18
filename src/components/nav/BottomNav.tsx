"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";

const ITEMS: Array<{ href: string; label: string; icon: IconName }> = [
  { href: "/", label: "Hoy", icon: "today" },
  { href: "/semana", label: "Semana", icon: "calendar" },
  { href: "/ranking", label: "Ranking", icon: "trophy" },
  { href: "/progreso", label: "Progreso", icon: "chart" },
  { href: "/personaje", label: "Personaje", icon: "user" },
  { href: "/ajustes", label: "Ajustes", icon: "settings" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className="mx-auto flex max-w-lg">
        {ITEMS.map((it) => {
          const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
          return (
            <li key={it.href} className="flex-1">
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${
                  active ? "text-arc" : "text-faint"
                }`}
              >
                <Icon name={it.icon} className="size-6" />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
