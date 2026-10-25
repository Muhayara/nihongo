import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { toKatakana } from "wanakana";
import { Enso, Hanko, Petals } from "@/components/ink";
import { StageBadge } from "@/components/items";
import { Button, Kbd, LinkButton, SessionHeader } from "@/components/ui";
import { kunPlain } from "@/lib/answer";
import { useData } from "@/data/context";
import type { ItemKey } from "@/data/types";
import { quizItem, type QuizItem } from "@/features/quiz/engine";
import { displaySize, Quiz } from "@/features/quiz/Quiz";
import { useT } from "@/lib/i18n";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/ui";
import { humanInterval, preview, Rating, STAGES, stageOf, type Grade, type Stage } from "@/srs/scheduler";
import { dueKeys, useSrs } from "@/srs/store";

interface Result {
  key: ItemKey;
  mistakes: number;
  before: Stage | null;
  after: Stage | null;
}

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const stageRank = (s: Stage | null) => (s ? STAGES.findIndex((x) => x.id === s) : -1);

export default function Review() {
  const data = useData();
  const { t } = useT();
  const mode = useSrs((s) => s.settings.reviewMode);
  const answer = useSrs((s) => s.answer);
  const [session, setSession] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [finished, setFinished] = useState(false);

  // Snapshot the due list when the session starts.
  const [snapshot, setSnapshot] = useState<{ session: number; items: QuizItem[] } | null>(null);
  let items = snapshot?.items ?? [];
  if (!snapshot || snapshot.session !== session) {
    const keys = shuffle(dueKeys(useSrs.getState().cards));
    items = keys.map((k) => quizItem(k, data)).filter((x): x is QuizItem => !!x);
    setSnapshot({ session, items });
  }

  const grade = (key: ItemKey, rating: Grade, mistakes: number) => {
    const before = stageOf(useSrs.getState().cards[key]);
    answer(key, rating, mistakes === 0);
    const after = stageOf(useSrs.getState().cards[key]);
    setResults((r) => [...r, { key, mistakes, before, after }]);
  };

  const again = () => {
    setResults([]);
    setFinished(false);
    setSession((s) => s + 1);
  };

  if (finished) return <Summary results={results} onAgain={again} />;

  if (!items.length) return <NothingDue />;

  return (
    <div>
      <SessionHeader jp="復習" title={t.review.title} />
      {mode === "typed" ? (
        <Quiz
          key={session}
          items={items}
          mode="review"
          onItemDone={(key, mistakes) => grade(key, mistakes ? Rating.Again : Rating.Good, mistakes)}
          onComplete={() => setFinished(true)}
        />
      ) : (
        <Flashcards key={session} items={items} onGrade={grade} onComplete={() => setFinished(true)} />
      )}
    </div>
  );
}

function NothingDue() {
  const { t, lang } = useT();
  const cards = useSrs((s) => s.cards);
  const next = Object.values(cards).reduce((min, c) => Math.min(min, c.due), Infinity);
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <div className="flex justify-center">
        <Enso value={1} size={150}>
          <span className="font-mincho text-4xl text-ink">無</span>
        </Enso>
      </div>
      <p className="mt-8 font-mincho text-xl text-ink">{t.review.nothing}</p>
      {Number.isFinite(next) && (
        <p className="mt-3 text-sm text-ink-soft">
          {t.review.upNext}: <span className="text-ink">{humanInterval(next - Date.now(), lang)}</span>
        </p>
      )}
      <div className="mt-8 flex justify-center gap-3">
        <LinkButton to="/learn" tone="ghost">
          {t.home.startLessons}
        </LinkButton>
        <LinkButton to="/">{t.review.home}</LinkButton>
      </div>
    </div>
  );
}

function Summary({ results, onAgain }: { results: Result[]; onAgain: () => void }) {
  const data = useData();
  const { t } = useT();
  const cards = useSrs((s) => s.cards);
  const total = results.length;
  const perfect = results.filter((r) => r.mistakes === 0);
  const missed = results.filter((r) => r.mistakes > 0);
  const grew = results.filter((r) => stageRank(r.after) > stageRank(r.before));
  const accuracy = total ? perfect.length / total : 0;
  const due = dueKeys(cards).length;
  const label = (key: ItemKey) => (key.startsWith("k:") ? key.slice(2) : (data.vocabById.get(key.slice(2))?.w ?? "?"));
  const href = (key: ItemKey) => (key.startsWith("k:") ? `/kanji/${key.slice(2)}` : `/word/${key.slice(2)}`);

  return (
    <div className="mx-auto max-w-3xl py-6">
      {accuracy >= 0.8 && total > 0 && <Petals count={26} />}
      <div className="flex flex-col items-center text-center">
        <Hanko text="完" size={104} />
        <h1 className="mt-6 font-mincho text-4xl font-bold text-ink">{t.review.done}</h1>
        <p className="mt-3 max-w-md text-sm text-ink-soft">{t.review.sessionNote}</p>
      </div>

      <div className="mt-10 grid grid-cols-3 items-center gap-4 text-center">
        <div>
          <div className="text-4xl font-medium text-ink">{total}</div>
          <div className="mt-1 text-xs text-ink-faint">{t.review.reviewed}</div>
        </div>
        <div className="flex justify-center">
          <Enso value={accuracy} size={132} tone="var(--color-shu)">
            <div className="text-3xl font-medium text-ink">{Math.round(accuracy * 100)}%</div>
            <div className="text-[10px] tracking-[0.2em] text-ink-faint">{t.review.accuracy}</div>
          </Enso>
        </div>
        <div>
          <div className="text-4xl font-medium text-ink">{grew.length}</div>
          <div className="mt-1 text-xs text-ink-faint">{t.review.grew}</div>
        </div>
      </div>

      {grew.length > 0 && (
        <section className="mt-10">
          <h2 className="label">{t.review.grew}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {grew.map((r) => (
              <li key={r.key}>
                <Link to={href(r.key)} className="sheet flex items-center gap-3 px-3 py-2 hover:border-shu">
                  <span lang="ja" className="font-kyokasho text-xl text-ink">
                    {label(r.key)}
                  </span>
                  <span className="text-[11px] text-ink-faint">
                    {STAGES[stageRank(r.before)]?.jp ?? "·"} → <span className="text-matcha">{STAGES[stageRank(r.after)]?.jp}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {missed.length > 0 && (
        <section className="mt-8">
          <h2 className="label">{t.review.mistakes}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {missed.map((r) => (
              <li key={r.key}>
                <Link to={href(r.key)} className="flex items-center gap-2 rounded-sm border border-shu/30 px-3 py-2 hover:border-shu">
                  <span lang="ja" className="font-kyokasho text-xl text-ink">
                    {label(r.key)}
                  </span>
                  <StageBadge stage={r.after} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        {due > 0 && (
          <Button tone="shu" onClick={onAgain}>
            {t.home.startReview} · {due}
          </Button>
        )}
        <LinkButton to="/learn" tone="ghost">
          {t.home.startLessons}
        </LinkButton>
        <LinkButton to="/">{t.review.home}</LinkButton>
      </div>
    </div>
  );
}

/** Self-graded mode: recall, reveal, then rate with the real FSRS intervals on each button. */
function Flashcards({ items, onGrade, onComplete }: { items: QuizItem[]; onGrade: (key: ItemKey, rating: Grade, mistakes: number) => void; onComplete: () => void }) {
  const { t, lang } = useT();
  const autoAudio = useSrs((s) => s.settings.autoAudio);
  const cards = useSrs((s) => s.cards);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const item = items[index];
  const rec = item ? cards[item.key] : undefined;
  const intervals = useMemo(() => (rec && revealed ? preview(rec) : null), [rec, revealed]);
  const rate = (g: Grade) => {
    if (!item || !revealed) return;
    onGrade(item.key, g, g === Rating.Again ? 1 : 0);
    setRevealed(false);
    if (index + 1 >= items.length) onComplete();
    else setIndex(index + 1);
  };

  const reveal = () => {
    setRevealed(true);
    if (autoAudio && item) speak(item.vocab ? item.vocab.r : (item.kanji?.kun[0]?.replace(/[.-]/g, "") ?? item.readings[0]));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!revealed) reveal();
        else rate(Rating.Good);
      }
      const n = Number(e.key);
      if (n >= 1 && n <= 4) rate(n as Grade);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // re-bound every render so the handlers see the current card

  if (!item) return null;
  const buttons: { g: Grade; label: string; tone: string }[] = [
    { g: Rating.Again, label: t.review.again, tone: "border-shu/50 text-shu hover:bg-shu hover:text-paper" },
    { g: Rating.Hard, label: t.review.hard, tone: "border-kin/50 text-kin hover:bg-kin hover:text-paper" },
    { g: Rating.Good, label: t.review.good, tone: "border-matcha/50 text-matcha hover:bg-matcha hover:text-paper" },
    { g: Rating.Easy, label: t.review.easy, tone: "border-ai/50 text-ai hover:bg-ai hover:text-paper" },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center gap-4 text-xs text-ink-faint">
        <span className="tabular-nums">
          {index}/{items.length}
        </span>
        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-shu transition-[width] duration-700" style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
      </div>
      <div className="sheet overflow-hidden">
        <div className="relative flex min-h-56 items-center justify-center px-6 py-10 sm:min-h-64">
          <div className={cn("tategaki absolute left-4 top-5 font-mincho text-sm tracking-[0.3em]", item.kanji ? "text-shu" : "text-ai")}>
            {item.kanji ? "漢字" : "語彙"}
          </div>
          <span key={item.key} lang="ja" className={cn("bleed font-kyokasho leading-none text-ink", displaySize(item.display))}>
            {item.display}
          </span>
        </div>
        <div className="px-5 pb-8 sm:px-10">
          {revealed ? (
            <>
              <div className="text-center">
                {item.kanji ? (
                  <p lang="ja" className="font-kyokasho text-2xl text-ink">
                    <span className="text-ai">{item.kanji.on.map((r) => toKatakana(r)).join("、")}</span>
                    {item.kanji.on.length > 0 && item.kanji.kun.length > 0 && <span className="mx-3 text-ink-faint">·</span>}
                    {item.kanji.kun.slice(0, 4).map(kunPlain).join("、")}
                  </p>
                ) : (
                  <p lang="ja" className="font-kyokasho text-2xl text-ink">
                    {item.vocab!.r}
                  </p>
                )}
                <p className="mt-2 font-mincho text-xl text-ink-soft">{item.meanings.join("; ")}</p>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {buttons.map((b) => (
                  <button
                    key={b.g}
                    type="button"
                    onClick={() => rate(b.g)}
                    className={cn("flex flex-col items-center gap-1 rounded-sm border px-3 py-3 text-sm transition-colors", b.tone)}
                  >
                    <span>{b.label}</span>
                    <span className="text-[11px] opacity-75">{intervals ? humanInterval(intervals[b.g] - Date.now(), lang) : ""}</span>
                    <Kbd>{b.g}</Kbd>
                  </button>
                ))}
              </div>
              <p className="mt-6 text-center">
                <Link to={item.kanji ? `/kanji/${item.kanji.c}` : `/word/${item.vocab!.id}`} target="_blank" className="text-xs text-ink-faint hover:text-shu">
                  {t.review.openItem} →
                </Link>
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <p className="text-sm text-ink-faint">{t.review.flashHint}</p>
              <Button onClick={reveal}>
                {t.review.show} <Kbd>Space</Kbd>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
