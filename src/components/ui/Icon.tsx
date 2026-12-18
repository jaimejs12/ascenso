import type { SVGProps } from "react";

export type IconName =
  | "barbell"
  | "drop"
  | "user"
  | "chart"
  | "timer"
  | "trophy"
  | "run"
  | "moon"
  | "spine"
  | "stretch"
  | "book"
  | "pushup"
  | "bed"
  | "flame"
  | "snow"
  | "check"
  | "today"
  | "calendar"
  | "settings"
  | "spark"
  | "cloud-off"
  | "lock";

const PATHS: Record<IconName, string> = {
  barbell: "M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12",
  run: "M13 4a1.5 1.5 0 1 0 0 .01M8 21l3-6 3 2v4M6 12l3-4 4 1 2 3 3 1M11 15l-1-4",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  spine: "M12 3v18M9 6h6M8.5 10h7M9 14h6M9.5 18h5",
  stretch: "M12 4a1.5 1.5 0 1 0 0 .01M4 9l8 2 8-2M12 11v4l-4 6M12 15l4 6",
  book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15ZM4 20.5A2.5 2.5 0 0 0 6.5 23H20",
  pushup: "M4 18h16M6 14l6-3 6 1M18 12v6M6 14v4M7 10a1.5 1.5 0 1 0 0 .01",
  user: "M12 3l7 4v6c0 4-3 7-7 8-4-1-7-4-7-8V7l7-4ZM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM8 17c1-2 2.5-3 4-3s3 1 4 3",
  chart: "M4 20V4M4 20h16M8 16l4-5 3 3 5-7",
  timer: "M12 8v5l3 2M9 2h6M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v2a3 3 0 0 0 4 3M16 6h4v2a3 3 0 0 1-4 3M12 13v4M8 21h8M9 17h6",
  drop: "M12 3.5c3 4 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.5 6-10.5Z",
  bed: "M3 18v-8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M6.5 11.5a1.5 1.5 0 1 0 0 .01",
  flame: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.5 2 3 0-3 .5-5.5.5-8Z",
  snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  today: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  calendar: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4",
  settings:
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19 12l2-1-1-3-2.2.3-1.3-1.3L16.8 5l-3-1-1 2h-1.6l-1-2-3 1 .3 2.2L6.2 8.5 4 8.2l-1 3 2 1v1.6l-2 1 1 3 2.2-.3 1.3 1.3-.3 2.2 3 1 1-2h1.6l1 2 3-1-.3-2.2 1.3-1.3 2.2.3 1-3-2-1Z",
  spark: "M12 3l2 6.5L20.5 12 14 14.5 12 21l-2-6.5L3.5 12 10 9.5 12 3Z",
  lock: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 15v2",
  "cloud-off": "M3 3l18 18M8 8a5 5 0 0 0-1 0 4 4 0 0 0 0 8h10M17.5 16A3.5 3.5 0 0 0 18 9a6 6 0 0 0-7-3",
};

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={24}
      height={24}
      {...props}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
