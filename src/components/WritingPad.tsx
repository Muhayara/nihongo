import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Strokes } from "@/data/types";
import { cn } from "@/lib/ui";
import { Grid, InkFilter } from "./ink";

type Pt = [number, number];
const SAMPLES = 32;
const SVG_NS = "http://www.w3.org/2000/svg";

/** Evenly spaced points along an SVG path, in KanjiVG's 109-unit space. */
function samplePath(d: string): { points: Pt[]; length: number } {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("style", "position:absolute;width:0;height:0;visibility:hidden");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", d);
  svg.appendChild(path);
  document.body.appendChild(svg);
  const length = path.getTotalLength();
  const points = Array.from({ length: SAMPLES }, (_, i) => {
    const p = path.getPointAtLength((length * i) / (SAMPLES - 1));
    return [p.x, p.y] as Pt;
  });
  svg.remove();
  return { points, length };
}

function resample(points: Pt[]): { points: Pt[]; length: number } {
  const dists = [0];
  for (let i = 1; i < points.length; i++) dists.push(dists[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = dists[dists.length - 1];
  if (total === 0) return { points: Array.from({ length: SAMPLES }, () => points[0]), length: 0 };
  const out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const target = (total * i) / (SAMPLES - 1);
    while (j < dists.length - 2 && dists[j + 1] < target) j++;
    const span = dists[j + 1] - dists[j] || 1;
    const f = (target - dists[j]) / span;
    out.push([points[j][0] + (points[j + 1][0] - points[j][0]) * f, points[j][1] + (points[j + 1][1] - points[j][1]) * f]);
  }
  return { points: out, length: total };
}

const meanDistance = (a: Pt[], b: Pt[]) => a.reduce((sum, p, i) => sum + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / a.length;

export type StrokeResult = "ok" | "direction" | "miss";

export function judgeStroke(user: Pt[], expected: { points: Pt[]; length: number }): StrokeResult {
  const u = resample(user);
  const e = expected.points;
  // Tiny strokes (dots) are judged mostly on position.
  const isDot = expected.length < 14;
  const forward = meanDistance(u.points, e);
  const backward = meanDistance(u.points, [...e].reverse());
  const startOk = Math.hypot(u.points[0][0] - e[0][0], u.points[0][1] - e[0][1]) < 24;
  const endOk = Math.hypot(u.points[SAMPLES - 1][0] - e[SAMPLES - 1][0], u.points[SAMPLES - 1][1] - e[SAMPLES - 1][1]) < 24;
  const longEnough = isDot || u.length > expected.length * 0.35;
  if (forward < (isDot ? 18 : 13.5) && (isDot || (startOk && endOk)) && longEnough) return "ok";
  if (!isDot && backward < 13.5 && longEnough) return "direction";
  return "miss";
}

interface Props {
  strokes: Strokes;
  guide: boolean;
  hintRequested: number;
  resetKey: number;
  onStroke: (result: StrokeResult, index: number) => void;
  onComplete: () => void;
}

/** Freehand kanji writing with stroke-by-stroke checking against KanjiVG. */
export function WritingPad({ strokes, guide, hintRequested, resetKey, onStroke, onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drawing = useRef<{ pts: Pt[]; last?: { x: number; y: number; t: number }; width: number } | null>(null);
  const [done, setDone] = useState(0);
  const [misses, setMisses] = useState(0);
  const filter = useId().replace(/:/g, "");
  const expected = useMemo(() => strokes.s.map(samplePath), [strokes]);

  // Reset whenever the character or the reset counter changes.
  const [lastReset, setLastReset] = useState({ resetKey, strokes });
  if (lastReset.resetKey !== resetKey || lastReset.strokes !== strokes) {
    setLastReset({ resetKey, strokes });
    setDone(0);
    setMisses(0);
  }

  const showHint = misses >= 2 || hintRequested > 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const fit = () => {
      const size = wrap.clientWidth;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const clearCanvas = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  const toLocal = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, size: rect.width };
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (done >= strokes.s.length) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y, size } = toLocal(e);
    drawing.current = { pts: [[(x / size) * 109, (y / size) * 109]], last: { x, y, t: performance.now() }, width: size * 0.05 };
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drawing.current;
    const canvas = canvasRef.current;
    if (!d || !canvas || !d.last) return;
    const { x, y, size } = toLocal(e);
    const now = performance.now();
    const dist = Math.hypot(x - d.last.x, y - d.last.y);
    if (dist < 1.2) return;
    const speed = dist / Math.max(now - d.last.t, 1);
    // Faster brush = thinner line; pen pressure thickens it.
    const pressure = e.pressure > 0 && e.pointerType === "pen" ? 0.6 + e.pressure : 1;
    const target = Math.max(size * 0.018, Math.min(size * 0.06, size * 0.055 - speed * size * 0.012)) * pressure;
    d.width += (target - d.width) * 0.35;
    const ctx = canvas.getContext("2d")!;
    const dpr = canvas.width / size;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = d.width;
    ctx.beginPath();
    ctx.moveTo(d.last.x, d.last.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
    d.pts.push([(x / size) * 109, (y / size) * 109]);
    d.last = { x, y, t: now };
  };

  const up = () => {
    const d = drawing.current;
    drawing.current = null;
    if (!d) return;
    window.setTimeout(clearCanvas, 120);
    if (d.pts.length < 2 && expected[done]?.length > 14) return;
    const pts = d.pts.length < 2 ? [d.pts[0], d.pts[0]] : d.pts;
    const result = judgeStroke(pts, expected[done]);
    onStroke(result, done);
    if (result === "ok") {
      const next = done + 1;
      setDone(next);
      setMisses(0);
      if (next === strokes.s.length) window.setTimeout(onComplete, 350);
    } else setMisses((m) => m + 1);
  };

  return (
    <div ref={wrapRef} className="relative aspect-square w-full touch-none select-none">
      <svg viewBox="0 0 109 109" className="absolute inset-0 h-full w-full">
        <defs>
          <InkFilter id={filter} strength={1.1} />
        </defs>
        <Grid />
        {guide && (
          <g fill="none" stroke="var(--color-ink)" strokeOpacity={0.12} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round">
            {strokes.s.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        )}
        <g fill="none" stroke="var(--color-ink)" strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filter})`}>
          {strokes.s.slice(0, done).map((d, i) => (
            <path key={`${resetKey}-${i}`} d={d} pathLength={1} strokeDasharray="1" strokeDashoffset="1" style={{ animation: "draw 0.28s var(--ease-ink) forwards" }} />
          ))}
        </g>
        {showHint && done < strokes.s.length && (
          <g key={`hint-${done}-${hintRequested}`}>
            <path
              d={strokes.s[done]}
              fill="none"
              stroke="var(--color-shu)"
              strokeOpacity={0.55}
              strokeWidth={3}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset="1"
              style={{ animation: "draw 0.9s ease-in-out 0.1s forwards" }}
            />
            <circle cx={expected[done]?.points[0][0]} cy={expected[done]?.points[0][1]} r={3} fill="var(--color-shu)" />
          </g>
        )}
      </svg>
      <canvas
        ref={canvasRef}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className={cn("absolute inset-0 cursor-crosshair text-ink", done >= strokes.s.length && "pointer-events-none")}
        role="img"
        aria-label="Writing area"
      />
      <div className="pointer-events-none absolute bottom-2 right-3 text-[11px] tracking-[0.2em] text-ink-faint">
        {done}/{strokes.s.length}
      </div>
    </div>
  );
}
