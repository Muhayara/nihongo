import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toKatakana } from "wanakana";
import { Columns } from "@/components/charts";
import { Enso, Hanko, StrokeOrder } from "@/components/ink";
import { LinkButton } from "@/components/ui";
import { useData } from "@/data/context";
import { PROVERBS } from "@/data/proverbs";
import { LEVELS, type Kanji } from "@/data/types";
import { useT } from "@/lib/i18n";
import { dailyIndex, greeting, japaneseDate, WEEKDAYS } from "@/lib/jdate";
import { kunPlain } from "@/lib/answer";
import { cn } from "@/lib/ui";
import { humanInterval, stageOf } from "@/srs/scheduler";
import { dayKey, dueKeys, learnedToday, liveStreak, useSrs } from "@/srs/store";
import { nextLessons } from "@/srs/lessons";

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export default function Home() {
  const data = useData();
  const { t, lang } = useT();
  const cards = useSrs((s) => s.cards);
  const days = useSrs((s) => s.days);
  const streak = useSrs((s) => s.streak);
  const settings = useSrs((s) => s.settings);
  const now = useNow();

  const due = dueKeys(cards, now).length;
  const learnedCount = Object.keys(cards).length;
  const leftToday = Math.max(0, settings.dailyNew - learnedToday(days));
  const upcoming = useMemo(() => nextLessons(data, cards, settings.levels, Math.max(leftToday, 1)), [data, cards, settings.levels, leftToday]);
  const lessons = Math.min(leftToday, upcoming.length);
  const nextDue = Object.values(cards).reduce((m, c) => (c.due > now ? Math.min(m, c.due) : m), Infinity);
  const today = days[dayKey()];
  const g = greeting(new Date(now));
  const date = japaneseDate(new Date(now));
  const fresh = learnedCount === 0;
  const currentStreak = liveStreak(streak, new Date(now));

  const label = (key: string) => (key.startsWith("k:") ? key.slice(2) : (data.vocabById.get(key.slice(2))?.w ?? ""));

  return (
    <div className="space-y-20">
      {/* hero */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="label rise flex flex-wrap gap-x-3 normal-case tracking-[0.3em]">
            <span className="font-mincho">{date.era}</span>
            <span className="font-mincho">{date.day}</span>
            <span className="font-mincho text-shu">{date.weekday}</span>
          </p>
          <h1
            lang="ja"
            className={cn(
              "bleed mt-5 whitespace-nowrap font-mincho font-bold leading-[1.05] text-ink",
              (fresh ? 6 : g.jp.length) > 5 ? "text-[clamp(2.6rem,10.5vw,5.6rem)]" : "text-[clamp(3rem,13vw,6.5rem)]",
            )}
          >
            {fresh ? "はじめまして" : g.jp}
          </h1>
          <p className="rise mt-4 max-w-lg text-sm leading-relaxed text-ink-soft" style={{ animationDelay: "0.25s" }}>
            <span className="text-ink">{fresh ? t.home.welcome : t.greeting[g.key]}.</span> {t.home.tagline}
          </p>

          {fresh ? (
            <Onboarding />
          ) : (
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <article className="sheet rise relative overflow-hidden p-6" style={{ animationDelay: "0.3s" }}>
                <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-4 font-mincho text-[10rem] leading-none text-ink opacity-[0.05]">
                  復
                </span>
                <div className="label">復習 · {t.nav.review}</div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className={cn("text-6xl font-medium", due ? "text-ink" : "text-ink-faint")}>{due}</span>
                  <span className="text-sm text-ink-soft">{t.home.due}</span>
                </div>
                {due > 0 ? (
                  <LinkButton to="/review" tone="shu" className="mt-6">
                    {t.home.startReview} →
                  </LinkButton>
                ) : (
                  <p className="mt-6 text-sm text-ink-soft">
                    {t.home.allCaught}
                    {Number.isFinite(nextDue) && (
                      <span className="mt-1 block text-ink-faint">
                        {t.home.nextReview} <span className="text-ink">{humanInterval(nextDue - now, lang)}</span>
                      </span>
                    )}
                  </p>
                )}
              </article>

              <article className="sheet rise relative overflow-hidden p-6" style={{ animationDelay: "0.4s" }}>
                <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-4 font-mincho text-[10rem] leading-none text-ink opacity-[0.05]">
                  学
                </span>
                <div className="label">学習 · {t.nav.learn}</div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className={cn("text-6xl font-medium", lessons ? "text-ink" : "text-ink-faint")}>{lessons}</span>
                  <span className="text-sm text-ink-soft">{t.home.lessons}</span>
                </div>
                {upcoming.length > 0 && (
                  <p lang="ja" className="mt-3 flex gap-2 font-kyokasho text-xl" aria-label={t.home.nextUp}>
                    {upcoming.slice(0, 5).map((k, i) => (
                      <span key={k} style={{ opacity: 1 - i * 0.17 }} className="text-ink">
                        {label(k)}
                      </span>
                    ))}
                  </p>
                )}
                {lessons > 0 ? (
                  <LinkButton to="/learn" className="mt-4">
                    {t.home.startLessons} →
                  </LinkButton>
                ) : (
                  <p className="mt-4 text-sm text-ink-faint">
                    {upcoming.length ? (
                      <>
                        {t.home.limitShort}{" "}
                        <Link to="/learn" className="text-ink-soft underline-offset-4 hover:text-shu hover:underline">
                          {t.home.bonus} →
                        </Link>
                      </>
                    ) : (
                      t.learn.none
                    )}
                  </p>
                )}
              </article>
            </div>
          )}

          {!fresh && (
            <div className="rise mt-8 flex flex-wrap items-center gap-x-10 gap-y-6" style={{ animationDelay: "0.5s" }}>
              <div className="flex items-center gap-4">
                <Hanko text={currentStreak > 0 ? `${Math.min(currentStreak, 99)}日` : "始"} size={64} />
                <div>
                  <div className="text-sm text-ink">
                    {currentStreak} {t.home.streak}
                  </div>
                  <div className="text-xs text-ink-faint">
                    {t.home.best} {streak.best}
                  </div>
                </div>
              </div>
              <Mini value={today?.learned ?? 0} label={t.home.learnedToday} />
              <Mini value={today?.reviews ?? 0} label={t.home.reviewsToday} />
              <Mini value={learnedCount} label={t.home.planted} />
            </div>
          )}
        </div>

        <OfTheDay />
      </section>

      {/* levels */}
      <section>
        <SectionTitle jp="級" title={t.home.levels} />
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {LEVELS.map((lv, i) => {
            const kanji = data.kanji.filter((k) => k.lv === lv);
            const words = data.vocab.filter((v) => v.lv === lv);
            const kl = kanji.filter((k) => cards[`k:${k.c}`]).length;
            const wl = words.filter((v) => cards[`v:${v.id}`]).length;
            const value = (kl + wl) / (kanji.length + words.length);
            const active = settings.levels.includes(lv);
            return (
              <Link
                key={lv}
                to={`/browse?level=${lv}`}
                className={cn("rise group flex flex-col items-center text-center", !active && "opacity-45")}
                style={{ animationDelay: `${0.1 * i}s` }}
              >
                <Enso value={value} size={136} tone={lv === 5 ? "var(--color-ink)" : lv === 4 ? "var(--color-ai)" : lv === 3 ? "var(--color-matcha)" : "var(--color-shu)"}>
                  <div className="font-mincho text-3xl font-bold text-ink">N{lv}</div>
                  <div className="text-xs text-ink-faint">{Math.round(value * 100)}%</div>
                </Enso>
                <div className="mt-3 text-xs text-ink-soft">
                  <span className="text-ink">{kl}</span>/{kanji.length} {t.home.kanjiUnit} · <span className="text-ink">{wl}</span>/{words.length} {t.home.wordUnit}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-12 lg:grid-cols-[1fr_1.15fr]">
        {!fresh && (
          <div>
            <SectionTitle jp="予報" title={t.home.forecast} />
            <Forecast now={now} />
          </div>
        )}
        <div className={cn(fresh && "lg:col-span-2")}>
          <SectionTitle jp="壁" title={t.home.wall} aside={<Link to="/browse" className="text-xs text-ink-faint hover:text-shu">{t.home.openWall} →</Link>} />
          <WallPreview />
          <p className="mt-3 text-xs text-ink-faint">{t.home.wallHint}</p>
        </div>
      </section>
    </div>
  );
}

function Mini({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="text-2xl font-medium text-ink">{value}</div>
      <div className="text-xs text-ink-faint">{label}</div>
    </div>
  );
}

function SectionTitle({ jp, title, aside }: { jp: string; title: string; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 border-b border-ink/10 pb-3">
      <h2 className="flex items-baseline gap-3">
        <span className="font-mincho text-2xl font-bold text-ink">{jp}</span>
        <span className="label">{title}</span>
      </h2>
      {aside}
    </div>
  );
}

function Onboarding() {
  const { t } = useT();
  const steps = [
    { jp: "学", title: t.home.step1Title, text: t.home.step1 },
    { jp: "復", title: t.home.step2Title, text: t.home.step2 },
    { jp: "実", title: t.home.step3Title, text: t.home.step3 },
  ];
  return (
    <div className="mt-10">
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.jp} className="sheet rise p-5" style={{ animationDelay: `${0.35 + i * 0.12}s` }}>
            <div className="flex items-baseline gap-2">
              <span className="font-mincho text-3xl font-bold text-shu">{s.jp}</span>
              <span className="text-sm font-medium text-ink">{s.title}</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <LinkButton to="/learn" tone="shu">
          {t.home.begin} →
        </LinkButton>
        <Link to="/kana" className="text-sm text-ink-soft underline-offset-4 hover:text-shu hover:underline">
          <span lang="ja" className="font-kyokasho">あア</span> · {t.kana.cta}
        </Link>
      </div>
    </div>
  );
}

function OfTheDay() {
  const data = useData();
  const { t, lang } = useT();
  // Re-pick only when the pool changes kind, not on every review.
  const enough = useSrs((s) => Object.keys(s.cards).length >= 8);
  const pick = useMemo(() => {
    const cards = useSrs.getState().cards;
    const learned = data.kanji.filter((k) => cards[`k:${k.c}`]);
    const pool: Kanji[] = enough && learned.length >= 4 ? learned : data.kanji.filter((k) => k.lv === 5);
    return pool[dailyIndex(pool.length)];
  }, [data, enough]);
  const proverb = PROVERBS[dailyIndex(PROVERBS.length, new Date(), 7)];

  return (
    <aside className="flex min-w-0 flex-col gap-6 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <Link to={`/kanji/${pick.c}`} className="sheet rise group flex flex-col p-6" style={{ animationDelay: "0.2s" }}>
        <div className="label">今日の漢字 · {t.home.kanjiOfDay}</div>
        <div className="mt-4 flex justify-center">
          <StrokeOrder char={pick.c} size={210} speed={0.5} />
        </div>
        <div className="mt-4 font-mincho text-xl text-ink">{pick.m.slice(0, 3).join(", ")}</div>
        <div lang="ja" className="mt-1 font-kyokasho text-sm text-ink-soft">
          <span className="text-ai">{pick.on.slice(0, 3).map((r) => toKatakana(r)).join("、")}</span>
          {pick.on.length > 0 && pick.kun.length > 0 && " · "}
          {pick.kun.slice(0, 3).map(kunPlain).join("、")}
        </div>
        <div className="mt-3 text-[11px] text-ink-faint group-hover:text-shu">
          N{pick.lv} · {pick.s} {t.item.strokes} →
        </div>
      </Link>
      <figure
        className="rise flex items-center gap-4 border-l-2 border-shu/40 pl-4 sm:max-h-[30rem] sm:flex-col sm:gap-3 sm:border-0 sm:pl-0 sm:pt-2"
        style={{ animationDelay: "0.45s" }}
        aria-label={t.home.proverb}
      >
        <div className="flex min-w-0 flex-col-reverse gap-1 sm:flex-row sm:gap-1.5">
          <span lang="ja" className="font-kyokasho text-xs leading-none tracking-[0.2em] text-ink-faint sm:tategaki sm:tracking-[0.25em]">
            {proverb.kana}
          </span>
          <blockquote lang="ja" className="font-mincho text-xl font-semibold leading-none tracking-[0.12em] text-ink sm:tategaki sm:text-2xl sm:tracking-[0.18em]">
            {proverb.jp}
          </blockquote>
        </div>
        <Hanko text="諺" size={30} animate={false} className="hidden shrink-0 sm:block" />
        <figcaption className="ml-auto max-w-[9rem] text-right text-[11px] leading-snug text-ink-faint sm:ml-0 sm:max-w-[7.5rem] sm:text-center sm:text-[10px]">
          {lang === "id" ? proverb.id : proverb.en}
        </figcaption>
      </figure>
    </aside>
  );
}

function Forecast({ now }: { now: number }) {
  const { t } = useT();
  const cards = useSrs((s) => s.cards);
  const columns = useMemo(() => {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const ends = Array.from({ length: 7 }, (_, i) => start.getTime() + (i + 1) * 86_400_000);
    const counts = Array(7).fill(0);
    for (const c of Object.values(cards)) {
      const i = ends.findIndex((end) => c.due < end);
      if (i >= 0) counts[i]++;
    }
    return counts.map((value, i) => {
      const d = new Date(start.getTime() + i * 86_400_000);
      return { value, top: i === 0 ? "今日" : WEEKDAYS[d.getDay()], bottom: `${d.getMonth() + 1}/${d.getDate()}`, highlight: i === 0 };
    });
  }, [cards, now]);
  return <Columns data={columns} label={t.home.forecast} unit={t.home.reviewsUnit} />;
}

function WallPreview() {
  const data = useData();
  const cards = useSrs((s) => s.cards);
  const levels = useSrs((s) => s.settings.levels);
  const cells = useMemo(() => {
    const ordered = data.curriculum.filter((k) => k.startsWith("k:")).map((k) => data.kanjiByChar.get(k.slice(2))!);
    const pool = ordered.filter((k) => levels.includes(k.lv));
    const list = pool.length ? pool : ordered;
    const frontier = Math.max(0, list.findIndex((k) => !cards[`k:${k.c}`]));
    const start = Math.max(0, Math.min(frontier - 40, list.length - 120));
    return list.slice(start, start + 120);
  }, [data, cards, levels]);
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(2.1rem,1fr))] gap-1">
      {cells.map((k, i) => {
        const stage = stageOf(cards[`k:${k.c}`]);
        const tone = !stage
          ? "text-ink/20"
          : stage === "seed"
            ? "text-ink/45"
            : stage === "sprout"
              ? "text-ink/65"
              : stage === "leaf"
                ? "text-ink/85"
                : "text-ink";
        return (
          <Link
            key={k.c}
            to={`/kanji/${k.c}`}
            title={k.m[0]}
            lang="ja"
            className={cn(
              "relative grid aspect-square place-items-center rounded-[2px] font-kyokasho text-lg transition-colors hover:bg-ink/5 hover:text-shu",
              tone,
            )}
            style={{ animation: `rise 0.6s var(--ease-ink) ${Math.min(i * 0.008, 0.9)}s both` }}
          >
            {k.c}
            {(stage === "flower" || stage === "fruit") && (
              <span className={cn("absolute right-0.5 top-0.5 size-1 rounded-full", stage === "fruit" ? "bg-kin" : "bg-shu")} />
            )}
          </Link>
        );
      })}
    </div>
  );
}
