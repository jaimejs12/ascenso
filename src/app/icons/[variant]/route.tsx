import { ImageResponse } from "next/og";

/**
 * Iconos PNG de la app generados en build (marca propia: tres barras que
 * ascienden dentro de un marco de sistema).
 */
const VARIANTS = {
  "192": { size: 192, pad: 0.16 },
  "512": { size: 512, pad: 0.16 },
  maskable: { size: 512, pad: 0.28 },
  apple: { size: 180, pad: 0.16 },
} as const;

type Variant = keyof typeof VARIANTS;

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

export async function GET(_req: Request, ctx: RouteContext<"/icons/[variant]">) {
  const { variant } = await ctx.params;
  const v = VARIANTS[(variant in VARIANTS ? variant : "512") as Variant];
  const s = v.size;
  const inner = s * (1 - v.pad * 2);
  const bar = inner * 0.2;
  const gap = inner * 0.1;
  const heights = [0.42, 0.68, 0.94];

  return new ImageResponse(
    (
      <div
        style={{
          width: s,
          height: s,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 50% 0%, #1b2f63 0%, #05070c 70%)",
        }}
      >
        <div
          style={{
            width: inner,
            height: inner,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap,
            padding: inner * 0.14,
            border: `${Math.max(2, s * 0.012)}px solid rgba(94,162,255,0.55)`,
            borderRadius: inner * 0.16,
          }}
        >
          {heights.map((h, i) => (
            <div
              key={i}
              style={{
                width: bar,
                height: inner * 0.72 * h,
                borderRadius: bar * 0.18,
                background: i === 2 ? "linear-gradient(180deg, #d9ccff, #a387ff)" : "linear-gradient(180deg, #9cc4ff, #5ea2ff)",
              }}
            />
          ))}
        </div>
      </div>
    ),
    { width: s, height: s },
  );
}
