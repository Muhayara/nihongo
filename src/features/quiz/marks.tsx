// Red-pen marks a Japanese teacher would draw: ○ correct, × wrong, 花丸 for a perfect item.

const pt = (r: number, a: number) => `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;

function maruPath() {
  const start = -1.9;
  const parts: string[] = [];
  for (let i = 0; i <= 64; i++) {
    const a = start + (i / 64) * Math.PI * 2.08;
    const r = 34 + Math.sin(i * 0.35) * 1.4 - i * 0.03;
    parts.push(`${i ? "L" : "M"}${pt(r, a)}`);
  }
  return parts.join("");
}

function spiralPath() {
  const parts: string[] = [];
  const turns = Math.PI * 2 * 2.6;
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * turns - 1.2;
    parts.push(`${i ? "L" : "M"}${pt(3 + (i / 90) * 22, a)}`);
  }
  return parts.join("");
}

function petalPath(n = 7, r = 31, bulge = 1.42) {
  const step = (Math.PI * 2) / n;
  const off = -1.2;
  let d = `M${pt(r, off)}`;
  for (let i = 0; i < n; i++) d += `Q${pt(r * bulge, off + step * (i + 0.5))} ${pt(r, off + step * (i + 1))}`;
  return d;
}

const MARU = maruPath();
const SPIRAL = spiralPath();
const PETALS = petalPath();

const stroke = {
  fill: "none",
  stroke: "var(--color-shu)",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  pathLength: 1,
  strokeDasharray: "1",
  strokeDashoffset: "1",
};

export function Maru({ size = 120 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <path d={MARU} strokeWidth={5.5} {...stroke} style={{ animation: "draw 0.45s var(--ease-ink) forwards" }} />
    </svg>
  );
}

export function Batsu({ size = 120 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <path d="M27 24 Q50 49 75 77" strokeWidth={6} {...stroke} style={{ animation: "draw 0.22s ease-out forwards" }} />
      <path d="M74 25 Q49 50 26 76" strokeWidth={6} {...stroke} style={{ animation: "draw 0.22s ease-out 0.2s forwards" }} />
    </svg>
  );
}

export function Hanamaru({ size = 140 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <path d={SPIRAL} strokeWidth={3.6} {...stroke} style={{ animation: "draw 0.55s ease-in-out forwards" }} />
      <path d={PETALS} strokeWidth={3.6} {...stroke} style={{ animation: "draw 0.7s ease-in-out 0.5s forwards" }} />
    </svg>
  );
}
