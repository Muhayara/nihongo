import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router";
import { useT } from "@/lib/i18n";
import { applyTheme, cn, useUi } from "@/lib/ui";
import { dueKeys, useSrs } from "@/srs/store";

function useDueCount() {
  const cards = useSrs((s) => s.cards);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return dueKeys(cards, now).length;
}

const ICONS: Record<string, string> = {
  home: "家",
  learn: "学",
  review: "復",
  browse: "壁",
  write: "筆",
  stats: "庭",
  settings: "設",
  kana: "仮",
};

/** Who made SUMI: shown in the footer and in Settings. */
export function Credit() {
  const { t } = useT();
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      <span>
        {t.credit.by}{" "}
        <a href="https://muhayara.my.id" target="_blank" rel="noreferrer" className="text-ink-soft hover:text-shu">
          Muhayara
        </a>
      </span>
      <span aria-hidden>·</span>
      <a href="https://github.com/Muhayara" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-ink-soft hover:text-shu">
        <GithubMark />
        GitHub
      </a>
    </p>
  );
}

function GithubMark() {
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
  const { setLang, theme, setTheme } = useUi();
  const due = useDueCount();
  const location = useLocation();
  const dark = theme === "yoru" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (theme !== "auto") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("auto");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const links = [
    { to: "/", key: "home" as const },
    { to: "/learn", key: "learn" as const },
    { to: "/review", key: "review" as const },
    { to: "/browse", key: "browse" as const },
    { to: "/write", key: "write" as const },
    { to: "/stats", key: "stats" as const },
  ];
  const withKana = [...links.slice(0, 5), { to: "/kana", key: "kana" as const }, links[5]];
  const desktop = withKana.slice(1);

  return (
    <div className="min-h-svh pb-24 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex items-baseline gap-2" aria-label="SUMI home">
            <span className="font-mincho text-2xl font-bold text-ink">墨</span>
            <span className="text-[11px] tracking-[0.42em] text-ink-soft">SUMI</span>
          </NavLink>
          <nav aria-label="Main" className="hidden flex-1 items-center gap-1 md:flex">
            {desktop.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  cn("relative px-3 py-1.5 text-sm transition-colors", isActive ? "text-ink brush-underline" : "text-ink-faint hover:text-ink")
                }
              >
                {t.nav[l.key]}
                {l.key === "review" && due > 0 && (
                  <span className="ml-1.5 rounded-full bg-shu px-1.5 py-0.5 text-[10px] font-bold text-paper">{due}</span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-[11px] tracking-[0.18em]">
            <button type="button" onClick={() => setLang(lang === "id" ? "en" : "id")} className="rounded-full border border-ink/15 px-2.5 py-1 text-ink-soft hover:border-ink/40">
              {lang === "id" ? "ID" : "EN"}
            </button>
            <button
              type="button"
              onClick={() => setTheme(dark ? "washi" : "yoru")}
              className="rounded-full border border-ink/15 px-2.5 py-1 font-mincho text-ink-soft hover:border-ink/40"
              aria-label="Toggle paper"
            >
              {dark ? "夜" : "昼"}
            </button>
            <NavLink to="/settings" className="rounded-full border border-ink/15 px-2.5 py-1 font-mincho text-ink-soft hover:border-ink/40" aria-label={t.nav.settings}>
              設
            </NavLink>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 pt-4 text-[11px] tracking-[0.12em] text-ink-faint sm:px-6 md:pb-10">
        <div className="flex flex-col items-center gap-2 border-t border-ink/10 pt-5 md:flex-row md:justify-between">
          <p className="hidden md:block">墨 SUMI · KANJIDIC (EDRDG, CC BY-SA) · KanjiVG (U. Apel, CC BY-SA 3.0) · JLPT lists by J. Waller</p>
          <Credit />
        </div>
      </footer>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 backdrop-blur md:hidden">
        <ul className="grid grid-cols-7">
          {withKana.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.to === "/"}
                className={({ isActive }) => cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[10px]", isActive ? "text-shu" : "text-ink-faint")}
              >
                <span className="font-mincho text-lg leading-none">{ICONS[l.key]}</span>
                <span className="max-w-full truncate px-0.5">{t.nav[l.key]}</span>
                {l.key === "review" && due > 0 && <span className="absolute right-2 top-1.5 size-2 rounded-full bg-shu" />}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
