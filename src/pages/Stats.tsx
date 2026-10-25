import { useMemo } from "react";
import { Heatmap, StageBar } from "@/components/charts";
import { PageTitle } from "@/components/ui";
import { useData } from "@/data/context";
import { LEVELS } from "@/data/types";
import { useT } from "@/lib/i18n";
import { STAGES, stageOf, type Stage } from "@/srs/scheduler";
import { dayKey, useSrs } from "@/srs/store";

export default function Stats() {
  const data = useData();
  const { t, lang } = useT();
  const cards = useSrs((s) => s.cards);
  const days = useSrs((s) => s.days);
  const streak = useSrs((s) => s.streak);
  const writing = useSrs((s) => s.writing);

  const summary = useMemo(() => {
    const blank = () => Object.fromEntries(STAGES.map((s) => [s.id, 0])) as Record<Stage, number>;
    const all = blank();
    const kanji = blank();
    const vocab = blank();
    for (const [key, rec] of Object.entries(cards)) {
      const stage = stageOf(rec);
      if (!stage) continue;
      all[stage]++;
      (key.startsWith("k:") ? kanji : vocab)[stage]++;
    }
    let reviews = 0;
    let correct = 0;
    let week = 0;
    let weekCorrect = 0;
    const weekKeys = new Set(Array.from({ length: 7 }, (_, i) => dayKey(new Date(Date.now() - i * 86_400_000))));
    for (const [key, d] of Object.entries(days)) {
      reviews += d.reviews;
      correct += d.correct;
      if (weekKeys.has(key)) {
        week += d.reviews;
        weekCorrect += d.correct;
      }
    }
    const lapses = Object.values(cards).reduce((sum, c) => sum + c.lapses, 0);
    const written = Object.values(writing).reduce((a, b) => a + b, 0);
    return { all, kanji, vocab, reviews, correct, week, weekCorrect, lapses, written };
  }, [cards, days, writing]);

  const total = Object.keys(cards).length;
  const kanjiTotal = Object.keys(cards).filter((k) => k.startsWith("k:")).length;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

  return (
    <div className="space-y-16">
      <PageTitle jp="庭" title={t.stats.title} intro={t.stats.intro} />

      <section className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-6">
        <Big value={total} label={t.stats.items} />
        <Big value={kanjiTotal} label={t.home.kanjiUnit} />
        <Big value={pct(summary.weekCorrect, summary.week)} label={t.stats.retention} />
        <Big value={summary.reviews} label={t.stats.totalReviews} />
        <Big value={summary.written} label={t.stats.written} />
        <Big value={streak.best} label={t.stats.bestStreak} />
      </section>

      <section>
        <Heading jp="成長" title={t.stats.stages} />
        <StageBar counts={summary.all} lang={lang} unit={t.stats.items} />
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {(["kanji", "vocab"] as const).map((type) => (
            <div key={type} className="flex items-center gap-4 text-xs text-ink-faint">
              <span className="w-20 shrink-0 text-ink-soft">{type === "kanji" ? t.item.kanji : t.item.vocab}</span>
              <div className="flex h-2 flex-1 gap-[2px] overflow-hidden rounded-[2px] bg-ink/5">
                {STAGES.map((s, i) =>
                  summary[type][s.id] ? <div key={s.id} style={{ flexGrow: summary[type][s.id], background: `var(--grow-${i + 1})` }} title={`${s.jp} ${summary[type][s.id]}`} /> : null,
                )}
              </div>
              <span className="w-10 text-right tabular-nums text-ink">{STAGES.reduce((a, s) => a + summary[type][s.id], 0)}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <Heading jp="歩み" title={t.stats.activity} />
        <Heatmap days={days} lang={lang} labels={{ less: t.stats.less, more: t.stats.more, unit: t.stats.actions, title: t.stats.activity }} />
      </section>

      <section>
        <Heading jp="級別" title={t.stats.byLevel} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-ink/15 text-left text-[11px] uppercase tracking-[0.16em] text-ink-faint">
                <th className="py-2 font-normal">{t.stats.level}</th>
                <th className="py-2 text-right font-normal">{t.home.kanjiUnit}</th>
                <th className="py-2 text-right font-normal">{t.home.wordUnit}</th>
                <th className="py-2 text-right font-normal">{t.stats.mastered}</th>
                <th className="w-1/3 py-2 pl-6 font-normal">{t.stats.progress}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {LEVELS.map((lv) => {
                const kanji = data.kanji.filter((k) => k.lv === lv);
                const words = data.vocab.filter((v) => v.lv === lv);
                const keys = [...kanji.map((k) => `k:${k.c}`), ...words.map((v) => `v:${v.id}`)];
                const kl = kanji.filter((k) => cards[`k:${k.c}`]).length;
                const wl = words.filter((v) => cards[`v:${v.id}`]).length;
                const mastered = keys.filter((k) => {
                  const s = stageOf(cards[k]);
                  return s === "flower" || s === "fruit";
                }).length;
                const progress = (kl + wl) / keys.length;
                return (
                  <tr key={lv} className="border-b border-ink/10">
                    <td className="py-3 font-mincho text-lg font-bold text-ink">N{lv}</td>
                    <td className="py-3 text-right text-ink-soft">
                      <span className="text-ink">{kl}</span> / {kanji.length}
                    </td>
                    <td className="py-3 text-right text-ink-soft">
                      <span className="text-ink">{wl}</span> / {words.length}
                    </td>
                    <td className="py-3 text-right text-ink">{mastered}</td>
                    <td className="py-3 pl-6">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 rounded-full bg-ink/10">
                          <div className="h-full rounded-full bg-ink-soft" style={{ width: `${progress * 100}%` }} />
                        </div>
                        <span className="w-10 text-right text-xs text-ink-faint">{Math.round(progress * 100)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-ink-faint">{t.stats.masteredNote}</p>
      </section>

      <section className="grid gap-8 sm:grid-cols-3">
        <Big value={pct(summary.correct, summary.reviews)} label={t.stats.lifetime} />
        <Big value={summary.lapses} label={t.stats.lapses} />
        <Big value={Object.keys(writing).length} label={t.stats.uniqueWritten} />
      </section>
    </div>
  );
}

function Big({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rise">
      <div className="text-4xl font-medium text-ink">{value}</div>
      <div className="mt-1 text-xs text-ink-faint">{label}</div>
    </div>
  );
}

function Heading({ jp, title }: { jp: string; title: string }) {
  return (
    <h2 className="mb-6 flex items-baseline gap-3 border-b border-ink/10 pb-3">
      <span className="font-mincho text-2xl font-bold text-ink">{jp}</span>
      <span className="label">{title}</span>
    </h2>
  );
}
