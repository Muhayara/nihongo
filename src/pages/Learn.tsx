import { useEffect, useMemo, useState } from "react";
import { Hanko } from "@/components/ink";
import { KanjiStudy, VocabStudy } from "@/components/items";
import { Button, Kbd, LinkButton, PageTitle, SessionHeader } from "@/components/ui";
import { useData } from "@/data/context";
import type { ItemKey } from "@/data/types";
import { quizItem, type QuizItem } from "@/features/quiz/engine";
import { Quiz } from "@/features/quiz/Quiz";
import { useT } from "@/lib/i18n";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/ui";
import { nextLessons } from "@/srs/lessons";
import { learnedToday, useSrs } from "@/srs/store";

type Phase = "study" | "quiz" | "done";

export default function Learn() {
  const data = useData();
  const { t } = useT();
  const settings = useSrs((s) => s.settings);
  const days = useSrs((s) => s.days);
  const learnItems = useSrs((s) => s.learnItems);
  const [override, setOverride] = useState(false);
  const [round, setRound] = useState(0);
  const remainingToday = Math.max(0, settings.dailyNew - learnedToday(days));

  // The batch is fixed for the round: learning items must not reshuffle it.
  const [batchState, setBatchState] = useState<{ round: number; override: boolean; keys: ItemKey[] } | null>(null);
  let batch = batchState?.keys;
  if (!batch || batchState?.round !== round || batchState.override !== override) {
    const limit = override ? settings.batch : Math.min(settings.batch, remainingToday);
    batch = nextLessons(data, useSrs.getState().cards, settings.levels, limit);
    setBatchState({ round, override, keys: batch });
  }
  const keys = batch;

  const [phase, setPhase] = useState<Phase>("study");
  const [index, setIndex] = useState(0);
  const items = useMemo(() => keys.map((k) => quizItem(k, data)).filter((x): x is QuizItem => !!x), [keys, data]);
  const planted = keys;

  const restart = (withOverride = override) => {
    setOverride(withOverride);
    setRound((r) => r + 1);
    setPhase("study");
    setIndex(0);
  };

  const current = items[index];
  useEffect(() => {
    if (phase !== "study" || !current?.vocab || !settings.autoAudio) return;
    const id = window.setTimeout(() => speak(current.vocab!.r), 350);
    return () => window.clearTimeout(id);
  }, [phase, current, settings.autoAudio]);

  useEffect(() => {
    if (phase !== "study") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, items.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
      if (e.key === "Enter" && index === items.length - 1) setPhase("quiz");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, items.length, index]);

  if (!items.length) {
    const allDone = nextLessons(data, useSrs.getState().cards, settings.levels, 1).length === 0;
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <div className="flex justify-center">
          <Hanko text={allDone ? "皆" : "休"} size={96} />
        </div>
        <p className="mt-8 font-mincho text-xl leading-relaxed text-ink">{allDone ? t.learn.none : t.learn.limit}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {!allDone && (
            <Button tone="ghost" onClick={() => restart(true)}>
              {t.learn.anyway}
            </Button>
          )}
          <LinkButton to="/review">{t.home.startReview}</LinkButton>
        </div>
      </div>
    );
  }

  if (phase === "quiz") {
    return (
      <div>
        <SessionHeader jp="小テスト" title={t.learn.quizTitle} note={t.learn.quizIntro} />
        <Quiz
          key={round}
          items={items}
          mode="lesson"
          onItemDone={(key) => learnItems([key])}
          onComplete={() => setPhase("done")}
        />
      </div>
    );
  }

  if (phase === "done") {
    const more = nextLessons(data, useSrs.getState().cards, settings.levels, 1).length > 0;
    const left = Math.max(0, settings.dailyNew - learnedToday(days));
    return (
      <div className="mx-auto max-w-2xl py-10 text-center">
        <div className="flex justify-center">
          <Hanko text="植" size={110} />
        </div>
        <h1 className="mt-8 font-mincho text-4xl font-bold text-ink">
          {planted.length} {t.learn.planted}
        </h1>
        <ul className="mt-8 flex flex-wrap justify-center gap-3">
          {items.map((it, i) => (
            <li key={it.key} className="rise sheet px-4 py-3" style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
              <div lang="ja" className="font-kyokasho text-3xl text-ink">
                {it.display}
              </div>
              <div className="mt-1 max-w-28 truncate text-[11px] text-ink-faint">{it.meanings[0]}</div>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-ink-soft">{t.learn.plantedNote}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {more && (
            <Button tone="ghost" onClick={() => restart(left === 0 ? true : override)}>
              {t.learn.another}
            </Button>
          )}
          <LinkButton to="/">{t.review.home}</LinkButton>
        </div>
        {left > 0 && (
          <p className="mt-4 text-xs text-ink-faint">
            {left} {t.learn.remaining}
          </p>
        )}
      </div>
    );
  }

  const last = index === items.length - 1;
  return (
    <div>
      <PageTitle
        jp="学習"
        title={t.learn.title}
        intro={t.learn.intro}
        aside={
          <ol className="flex flex-wrap gap-1.5" aria-label={t.learn.title}>
            {items.map((it, i) => (
              <li key={it.key}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  className={cn(
                    "min-w-11 rounded-sm border px-2 py-1.5 font-kyokasho text-lg transition-colors",
                    i === index ? "border-ink bg-ink text-paper" : i < index ? "border-ink/30 text-ink" : "border-ink/10 text-ink-faint hover:border-ink/40",
                  )}
                  aria-current={i === index ? "step" : undefined}
                >
                  {[...it.display].slice(0, 3).join("")}
                </button>
              </li>
            ))}
          </ol>
        }
      />

      <article key={current.key} className="sheet rise relative p-6 sm:p-10">
        <div className="absolute right-5 top-4 text-[11px] tracking-[0.2em] text-ink-faint">
          {index + 1} {t.learn.of} {items.length}
        </div>
        {current.kanji ? <KanjiStudy k={current.kanji} data={data} /> : <VocabStudy v={current.vocab!} data={data} />}
      </article>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button tone="quiet" onClick={() => setIndex((i) => Math.max(i - 1, 0))} disabled={index === 0}>
          ← {t.learn.back}
        </Button>
        <span className="hidden text-[11px] text-ink-faint sm:inline">
          <Kbd>←</Kbd> <Kbd>→</Kbd>
        </span>
        {last ? (
          <Button tone="shu" onClick={() => setPhase("quiz")}>
            {t.learn.quiz} <Kbd>↵</Kbd>
          </Button>
        ) : (
          <Button onClick={() => setIndex((i) => i + 1)}>{t.learn.next} →</Button>
        )}
      </div>
    </div>
  );
}
