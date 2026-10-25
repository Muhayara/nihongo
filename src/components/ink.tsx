import { useId, useState, type ReactNode } from "react";
import { useStrokes } from "@/data/load";
import { cn } from "@/lib/ui";

/** Shared SVG filter that roughens edges like ink soaking into paper. */
export function InkFilter({ id, strength = 0.9 }: { id: string; strength?: number }) {
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale={strength} xChannelSelector="R" yChannelSelector="G" />
    </filter>
  );
}

/** 田-style practice grid. */
export function Grid() {
  return (
    <g stroke="var(--color-shu)" strokeOpacity={0.22} strokeWidth={0.5} fill="none">
      <rect x={1} y={1} width={107} height={107} strokeOpacity={0.35} />
      <path d="M54.5 1v107M1 54.5h107" strokeDasharray="2 2.5" />
    </g>
  );
}

/**
 * Animated stroke order. Each stroke is drawn in sequence; click to replay.
 */
export function StrokeOrder({
  char,
  size = 260,
  speed = 0.55,
  numbers = true,
  grid = true,
  className,
}: {
  char: string;
  size?: number;
  speed?: number;
  numbers?: boolean;
  grid?: boolean;
  className?: string;
}) {
  const strokes = useStrokes(char);
  const [run, setRun] = useState(0);
  const filter = useId().replace(/:/g, "");

  return (
    <button
      type="button"
      onClick={() => setRun((r) => r + 1)}
      className={cn("group relative block", className)}
      style={{ width: size, height: size }}
      aria-label={`Stroke order of ${char}`}
    >
      <svg viewBox="0 0 109 109" className="h-full w-full">
        <defs>
          <InkFilter id={filter} />
        </defs>
        {grid && <Grid />}
        {!strokes && (
          <text x="54.5" y="80" textAnchor="middle" fontSize="80" className="fill-ink font-kyokasho opacity-80">
            {char}
          </text>
        )}
        {strokes && (
          <g key={run} fill="none" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filter})`}>
            {strokes.s.map((d, i) => (
              <path key={`g${i}`} d={d} stroke="var(--color-ink)" strokeOpacity={0.1} strokeWidth={4} />
            ))}
            {strokes.s.map((d, i) => (
              <path
                key={i}
                d={d}
                pathLength={1}
                stroke="var(--color-ink)"
                strokeWidth={4.2}
                strokeDasharray="1"
                strokeDashoffset="1"
                style={{ animation: `draw ${speed}s var(--ease-ink) ${i * speed * 0.92 + 0.15}s forwards` }}
              />
            ))}
          </g>
        )}
        {strokes && numbers && (
          <g key={`n${run}`}>
            {strokes.n.map(([x, y], i) => (
              <text
                key={i}
                x={x}
                y={y}
                fontSize={6.5}
                className="fill-shu font-sans"
                style={{ opacity: 0, animation: `rise 0.3s ease ${i * speed * 0.92 + 0.15}s forwards` }}
              >
                {i + 1}
              </text>
            ))}
          </g>
        )}
      </svg>
      <span className="absolute bottom-1 right-1 text-[10px] tracking-[0.2em] text-ink-faint opacity-0 transition-opacity group-hover:opacity-100">↻</span>
    </button>
  );
}

/** Ensō — a brush circle that fills with progress. */
export function Enso({ value, size = 120, children, tone = "var(--color-ink)" }: { value: number; size?: number; children?: ReactNode; tone?: string }) {
  const id = useId().replace(/:/g, "");
  const r = 42;
  const c = 2 * Math.PI * r;
  const v = Math.min(Math.max(value, 0), 1);
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-[100deg]">
        <defs>
          <InkFilter id={id} strength={2.4} />
        </defs>
        <circle cx={50} cy={50} r={r} fill="none" stroke="var(--color-ink)" strokeOpacity={0.08} strokeWidth={7} />
        <g filter={`url(#${id})`}>
          <circle
            cx={50}
            cy={50}
            r={r}
            fill="none"
            stroke={tone}
            strokeWidth={7.5}
            strokeLinecap="round"
            strokeDasharray={`${c * v} ${c}`}
            style={{ transition: "stroke-dasharray 1.2s var(--ease-ink)" }}
          />
          <circle cx={50} cy={50} r={r - 3.2} fill="none" stroke={tone} strokeOpacity={0.35} strokeWidth={1.6} strokeDasharray={`${c * v * 0.92} ${c}`} />
        </g>
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

/** Vermilion hanko seal. */
export function Hanko({ text, size = 72, className, animate = true }: { text: string; size?: number; className?: string; animate?: boolean }) {
  const id = useId().replace(/:/g, "");
  const vertical = text.length > 1;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cn(animate && "stamp", className)} aria-label={text}>
      <defs>
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.6" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        <rect x={6} y={6} width={88} height={88} rx={10} fill="none" stroke="var(--color-shu)" strokeWidth={7} />
        {vertical ? (
          [...text].slice(0, 3).map((ch, i, all) => (
            <text key={i} x={50} y={50 + (i - (all.length - 1) / 2) * 30 + 11} textAnchor="middle" fontSize={30} className="fill-shu font-mincho font-bold">
              {ch}
            </text>
          ))
        ) : (
          <text x={50} y={68} textAnchor="middle" fontSize={54} className="fill-shu font-mincho font-bold">
            {text}
          </text>
        )}
      </g>
    </svg>
  );
}

/** Falling sakura petals for celebrations. */
export function Petals({ count = 18 }: { count?: number }) {
  const [petals] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 2.5,
      duration: 4 + Math.random() * 3,
      drift: `${(Math.random() - 0.5) * 30}vw`,
      size: 8 + Math.random() * 8,
      key: i,
    })),
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {petals.map((p) => (
        <span
          key={p.key}
          className="absolute top-0"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.8,
            background: "color-mix(in oklab, var(--color-shu) 45%, #ffd6dc)",
            borderRadius: "80% 0 80% 0",
            ["--drift" as string]: p.drift,
            animation: `petal ${p.duration}s linear ${p.delay}s forwards`,
            opacity: 0,
          }}
        />
      ))}
    </div>
  );
}
