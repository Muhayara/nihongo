import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/ui";
import { InkFilter } from "./ink";

type Tone = "ink" | "shu" | "ghost" | "quiet";

const TONES: Record<Tone, string> = {
  ink: "bg-ink text-paper hover:bg-ink-soft",
  shu: "bg-shu text-paper hover:brightness-110",
  ghost: "border border-ink/20 text-ink hover:border-ink/60",
  quiet: "text-ink-soft hover:text-ink",
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-sm px-5 py-2.5 text-sm tracking-[0.06em] transition-[background-color,border-color,color,filter,transform] duration-200 active:translate-y-px disabled:pointer-events-none disabled:opacity-40";

export function Button({ tone = "ink", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" className={cn(base, TONES[tone], className)} {...rest} />;
}

export function LinkButton({ to, tone = "ink", className, children }: { to: string; tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(base, TONES[tone], className)}>
      {children}
    </Link>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[3px] border border-current px-1.5 py-px font-sans text-[10px] opacity-55">{children}</kbd>;
}

/** Page heading: a Japanese title in brush-like mincho with a translated subtitle. */
export function PageTitle({ jp, title, intro, aside }: { jp: string; title: string; intro?: string; aside?: ReactNode }) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div className="rise">
        <div className="flex items-baseline gap-4">
          <h1 className="font-mincho text-5xl font-bold leading-none text-ink sm:text-6xl">{jp}</h1>
          <span className="label">{title}</span>
        </div>
        {intro && <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-soft">{intro}</p>}
      </div>
      {aside}
    </header>
  );
}

/** Slim heading for focused sessions (quiz, reviews) so the card fits on one screen. */
export function SessionHeader({ jp, title, note }: { jp: string; title: string; note?: string }) {
  return (
    <header className="mx-auto mb-5 flex max-w-3xl flex-wrap items-baseline gap-x-3 gap-y-1">
      <h1 className="font-mincho text-2xl font-bold text-ink">{jp}</h1>
      <span className="label">{title}</span>
      {note && <p className="w-full text-xs text-ink-faint">{note}</p>}
    </header>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-sm border border-ink/15 p-0.5 [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "shrink-0 whitespace-nowrap rounded-[1px] px-3 py-1.5 text-xs tracking-[0.08em] transition-colors",
            o.value === value ? "bg-ink text-paper" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 rounded-full border transition-colors", checked ? "border-shu bg-shu" : "border-ink/25 bg-transparent")}
    >
      <span className={cn("absolute top-0.5 size-[18px] rounded-full transition-[left,background-color]", checked ? "left-[22px] bg-paper" : "left-0.5 bg-ink/40")} />
    </button>
  );
}

/** A drop of ink spreading on wet paper. */
export function InkLoading({ text }: { text: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <div className="grid min-h-[60svh] place-items-center" role="status">
      <div className="flex flex-col items-center gap-6">
        <svg viewBox="0 0 100 100" width={96} height={96} aria-hidden>
          <defs>
            <InkFilter id={id} strength={6} />
          </defs>
          <g filter={`url(#${id})`}>
            <circle cx={50} cy={50} r={30} fill="var(--color-ink)">
              <animate attributeName="r" values="4;30;30" keyTimes="0;0.7;1" dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0.25;0" keyTimes="0;0.7;1" dur="1.8s" repeatCount="indefinite" />
            </circle>
            <circle cx={50} cy={50} r={10} fill="var(--color-ink)">
              <animate attributeName="r" values="2;12;2" dur="1.8s" repeatCount="indefinite" />
            </circle>
          </g>
        </svg>
        <p className="font-mincho text-sm tracking-[0.3em] text-ink-soft">{text}</p>
      </div>
    </div>
  );
}

/** Small statistic: the number in sans, the label underneath. */
export function Figure({ value, label, jp }: { value: ReactNode; label: string; jp?: string }) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-medium text-ink">{value}</span>
        {jp && <span className="font-mincho text-sm text-ink-faint">{jp}</span>}
      </div>
      <div className="mt-1 text-xs text-ink-faint">{label}</div>
    </div>
  );
}
