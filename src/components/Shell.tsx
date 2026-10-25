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
  const desktop = [...links.slice(1, 5), { to: "/kana", key: "kana" as const }, links[5]];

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

      <footer className="mx-auto hidden max-w-6xl px-6 pb-10 pt-4 text-[11px] tracking-[0.12em] text-ink-faint md:block">
        墨 SUMI · KANJIDIC (EDRDG, CC BY-SA) · KanjiVG (U. Apel, CC BY-SA 3.0) · JLPT lists by J. Waller ·{" "}
        <a href="https://muhayara.my.id" className="hover:text-shu">
          muhayara
        </a>
      </footer>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 backdrop-blur md:hidden">
        <ul className="grid grid-cols-6">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.to === "/"}
                className={({ isActive }) => cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[10px]", isActive ? "text-shu" : "text-ink-faint")}
              >
                <span className="font-mincho text-lg leading-none">{ICONS[l.key]}</span>
                {t.nav[l.key]}
                {l.key === "review" && due > 0 && <span className="absolute right-3 top-1.5 size-2 rounded-full bg-shu" />}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
