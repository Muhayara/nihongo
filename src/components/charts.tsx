import { useState } from "react";
import type { DayStat } from "@/srs/store";
import { dayKey } from "@/srs/store";
import { cn } from "@/lib/ui";
import { STAGES, type Stage } from "@/srs/scheduler";

// ---------------------------------------------------------------- forecast columns

export interface Column {
  value: number;
  top: string;
  bottom: string;
  highlight?: boolean;
}

/** Single-series column chart: thin columns, rounded data-end, value on the cap. */
export function Columns({ data, label, unit }: { data: Column[]; label: string; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const slot = 48;
  const width = data.length * slot;
  const plot = 112;
  const top = 18;
  const max = Math.max(1, ...data.map((d) => d.value));
  const bar = 22;
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${width} ${top + plot + 38}`} className="w-full" role="img" aria-label={label}>
        <line x1={0} x2={width} y1={top + plot + 0.5} y2={top + plot + 0.5} stroke="var(--color-ink)" strokeOpacity={0.15} />
        {data.map((d, i) => {
          const h = d.value ? Math.max(4, (d.value / max) * plot) : 0;
          const x = i * slot + (slot - bar) / 2;
          const y = top + plot - h;
          const r = Math.min(4, h);
          const path = h ? `M${x},${top + plot}V${y + r}Q${x},${y} ${x + r},${y}H${x + bar - r}Q${x + bar},${y} ${x + bar},${y + r}V${top + plot}Z` : "";
          return (
            <g key={i}>
              {path && (
                <path
                  d={path}
                  fill={d.highlight ? "var(--color-shu)" : "var(--color-ink-soft)"}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                  style={{ transition: "opacity 0.2s" }}
                />
              )}
              {d.value > 0 && (
                <text x={x + bar / 2} y={y - 6} textAnchor="middle" fontSize={11} className="fill-ink-soft font-sans tabular-nums">
                  {d.value}
                </text>
              )}
              <text x={x + bar / 2} y={top + plot + 17} textAnchor="middle" fontSize={12} className={cn("font-mincho", d.highlight ? "fill-shu" : "fill-ink-soft")}>
                {d.top}
              </text>
              <text x={x + bar / 2} y={top + plot + 32} textAnchor="middle" fontSize={9} className="fill-ink-faint font-sans tabular-nums">
                {d.bottom}
              </text>
              <rect
                x={i * slot}
                y={0}
                width={slot}
                height={top + plot}
                fill="transparent"
                tabIndex={0}
                aria-label={`${d.top} ${d.bottom}: ${d.value} ${unit}`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="outline-none"
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-sm border border-ink/15 bg-paper px-2.5 py-1.5 text-center shadow-sm"
          style={{ left: `${((hover + 0.5) / data.length) * 100}%`, top: 0 }}
        >
          <div className="text-sm font-medium text-ink">
            {data[hover].value} <span className="text-[11px] font-normal text-ink-faint">{unit}</span>
          </div>
          <div className="text-[10px] text-ink-faint">
            {data[hover].top} · {data[hover].bottom}
          </div>
        </div>
      )}
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <th scope="row">
                {d.top} {d.bottom}
              </th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// ---------------------------------------------------------------- activity heatmap

const heatLevel = (n: number) => (n === 0 ? 0 : n < 10 ? 1 : n < 30 ? 2 : n < 60 ? 3 : n < 120 ? 4 : 5);

export function Heatmap({
  days,
  weeks = 26,
  lang,
  labels,
}: {
  days: Record<string, DayStat>;
  weeks?: number;
  lang: "en" | "id";
  labels: { less: string; more: string; unit: string; title: string };
}) {
  const [hover, setHover] = useState<{ key: string; n: number; x: number; y: number } | null>(null);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  // Columns are weeks starting Monday; the last column holds today.
  const offset = (today.getDay() + 6) % 7;
  const start = new Date(today.getTime() - (offset + (weeks - 1) * 7) * 86_400_000);
  const cell = 13;
  const gap = 3;
  const cols = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = new Date(start.getTime() + (w * 7 + d) * 86_400_000);
      const key = dayKey(date);
      const stat = days[key];
      const n = stat ? stat.reviews + stat.learned + stat.written : 0;
      return { key, date, n, future: date > today };
    }),
  );
  const fmt = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short" });
  const width = weeks * (cell + gap) + 18;
  const height = 7 * (cell + gap) + 18;
  const rowLabels = ["月", "", "水", "", "金", "", "日"];
  let total = 0;
  for (const c of cols) for (const d of c) total += d.n;

  return (
    <figure className="relative">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width * 1.6}
          height={height * 1.6}
          className="max-w-none"
          role="img"
          aria-label={`${labels.title}: ${total} ${labels.unit}`}
        >
          {rowLabels.map((l, i) =>
            l ? (
              <text key={i} x={0} y={18 + i * (cell + gap) + cell - 3} fontSize={9} className="fill-ink-faint font-mincho">
                {l}
              </text>
            ) : null,
          )}
          {cols.map((col, w) => {
            const first = col[0].date;
            // Label each month where it starts; the first column only if the next label is far enough away.
            const showMonth = first.getDate() <= 7 || (w === 0 && first.getDate() <= 14);
            return (
              <g key={w}>
                {showMonth && (
                  <text x={18 + w * (cell + gap)} y={10} fontSize={9} className="fill-ink-faint font-sans">
                    {first.getMonth() + 1}月
                  </text>
                )}
                {col.map((d, i) =>
                  d.future ? null : (
                    <rect
                      key={d.key}
                      x={18 + w * (cell + gap)}
                      y={18 + i * (cell + gap)}
                      width={cell}
                      height={cell}
                      rx={2.5}
                      fill={`var(--heat-${heatLevel(d.n)})`}
                      stroke={d.key === dayKey(today) ? "var(--color-ink)" : "none"}
                      strokeWidth={0.8}
                      onPointerEnter={() => setHover({ key: d.key, n: d.n, x: w, y: i })}
                      onPointerLeave={() => setHover(null)}
                    >
                      <title>{`${d.n} ${labels.unit} · ${fmt.format(d.date)}`}</title>
                    </rect>
                  ),
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="mt-3 flex items-center justify-between gap-3 text-[11px] text-ink-faint">
        <span aria-live="polite" className="min-h-4">
          {hover ? (
            <>
              <span className="font-medium text-ink">{hover.n}</span> {labels.unit} · {fmt.format(new Date(`${hover.key}T12:00:00`))}
            </>
          ) : (
            <>
              <span className="font-medium text-ink">{total}</span> {labels.unit}
            </>
          )}
        </span>
        <span className="flex items-center gap-1">
          {labels.less}
          {[0, 1, 2, 3, 4, 5].map((l) => (
            <span key={l} className="inline-block size-2.5 rounded-[2px]" style={{ background: `var(--heat-${l})` }} />
          ))}
          {labels.more}
        </span>
      </figcaption>
    </figure>
  );
}

// ---------------------------------------------------------------- growth stages

/** Hand-drawn plant for each growth stage. */
export function Plant({ stage, size = 40, color }: { stage: Stage; size?: number; color?: string }) {
  const c = color ?? `var(--grow-${STAGES.findIndex((s) => s.id === stage) + 1})`;
  const line = { stroke: c, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <path d="M6 35.5h28" stroke="var(--color-ink)" strokeOpacity={0.25} strokeWidth={1.4} strokeLinecap="round" />
      {stage === "seed" && <ellipse cx={20} cy={31.5} rx={4.2} ry={3} fill={c} transform="rotate(-18 20 31.5)" />}
      {stage === "sprout" && (
        <>
          <path d="M20 35V25" {...line} />
          <path d="M20 26c-1-4-5-6-8-5 1 4 4 6 8 5z" fill={c} />
          <path d="M20 25c1-4 5-6 8-5-1 4-4 6-8 5z" fill={c} />
        </>
      )}
      {stage === "leaf" && (
        <>
          <path d="M20 35V13" {...line} />
          <path d="M20 29c-2-4-6-5-9-4 1 4 5 6 9 4z" fill={c} />
          <path d="M20 23c2-4 6-5 9-4-1 4-5 6-9 4z" fill={c} />
          <path d="M20 17c-2-4-5-5-8-4 1 4 4 5 8 4z" fill={c} />
          <path d="M20 13c0-4 2-6 4-7 0 4-1 6-4 7z" fill={c} />
        </>
      )}
      {stage === "flower" && (
        <>
          <path d="M20 35V15" {...line} />
          <path d="M20 29c-2-4-6-5-9-4 1 4 5 6 9 4z" fill={c} />
          <path d="M20 24c2-4 6-5 9-4-1 4-5 6-9 4z" fill={c} />
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={20} cy={7.6} rx={2.8} ry={4.2} fill="var(--color-shu)" opacity={0.85} transform={`rotate(${a} 20 12)`} />
          ))}
          <circle cx={20} cy={12} r={2.2} fill="var(--color-kin)" />
        </>
      )}
      {stage === "fruit" && (
        <>
          <path d="M20 35V20M20 22c-4-3-9-3-12 0M20 20c4-4 9-4 12-1" {...line} />
          <path d="M10 22c-3 1-5 4-4 6 3 0 5-3 4-6z" fill={c} />
          <circle cx={30.5} cy={24} r={5.2} fill="var(--color-kin)" />
          <path d="M28.5 19.2l2 1.4 2-1.4" stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <circle cx={13} cy={14} r={4} fill="var(--color-kin)" opacity={0.85} />
          <path d="M20 20c-3-3-5-5-7-6" {...line} />
        </>
      )}
    </svg>
  );
}

/** Part-to-whole stacked bar of growth stages, with a legend that doubles as the table. */
export function StageBar({ counts, lang, unit }: { counts: Record<Stage, number>; lang: "en" | "id"; unit: string }) {
  const [hover, setHover] = useState<Stage | null>(null);
  const total = STAGES.reduce((sum, s) => sum + counts[s.id], 0);
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-[3px] bg-ink/5" role="img" aria-label={STAGES.map((s) => `${lang === "id" ? s.id_ : s.en} ${counts[s.id]}`).join(", ")}>
        {total > 0 &&
          STAGES.map((s, i) =>
            counts[s.id] ? (
              <div
                key={s.id}
                className="h-full transition-opacity first:rounded-l-[3px] last:rounded-r-[3px]"
                style={{ flexGrow: counts[s.id], background: `var(--grow-${i + 1})`, opacity: hover && hover !== s.id ? 0.45 : 1 }}
                onPointerEnter={() => setHover(s.id)}
                onPointerLeave={() => setHover(null)}
                title={`${lang === "id" ? s.id_ : s.en}: ${counts[s.id]} ${unit}`}
              />
            ) : null,
          )}
      </div>
      <ul className="mt-5 grid grid-cols-5 gap-2">
        {STAGES.map((s) => (
          <li
            key={s.id}
            className={cn("flex flex-col items-center text-center transition-opacity", hover && hover !== s.id && "opacity-50")}
            onPointerEnter={() => setHover(s.id)}
            onPointerLeave={() => setHover(null)}
          >
            <Plant stage={s.id} size={44} />
            <span className="mt-1 text-2xl font-medium text-ink">{counts[s.id]}</span>
            <span className="text-[11px] text-ink-faint">
              <span className="font-mincho text-ink-soft">{s.jp}</span> {lang === "id" ? s.id_ : s.en}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
