import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router";
import { bind, toKatakana, unbind } from "wanakana";
import { Button, Kbd } from "@/components/ui";
import type { ItemKey } from "@/data/types";
import { kunPlain, normalizeKana } from "@/lib/answer";
import { useT } from "@/lib/i18n";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/ui";
import { useSrs } from "@/srs/store";
import { applyAnswer, judge, startSession, totalItems, wrapUp, type Outcome, type QuizItem } from "./engine";
import { Batsu, Hanamaru, Maru } from "./marks";

type Phase = { kind: "ask" } | { kind: "result"; ok: boolean; outcome: Outcome; input: string; perfect: boolean };

export function displaySize(text: string) {
  const n = [...text].length;
  if (n <= 1) return "text-[clamp(6rem,30vw,10rem)]";
  if (n === 2) return "text-[clamp(4.5rem,22vw,8rem)]";
  if (n === 3) return "text-[clamp(3.5rem,16vw,6.5rem)]";
  if (n <= 5) return "text-[clamp(2.75rem,11vw,5rem)]";
  return "text-[clamp(2rem,8vw,3.5rem)]";
}

export function ItemFacts({ item }: { item: QuizItem }) {
  const { t } = useT();
  const k = item.kanji;
  const v = item.vocab;
  return (
    <div className="rise grid gap-5 border-t border-ink/10 pt-5 text-left sm:grid-cols-2">
      <div>
        <div className="label">{t.item.meaning}</div>
        <p className="mt-1 font-mincho text-lg text-ink">{item.meanings.join("; ")}</p>
      </div>
      {k && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="label">{t.item.on}</div>
            <p className="mt-1 font-kyokasho text-lg text-ai">{k.on.map((r) => toKatakana(r)).join("、") || "—"}</p>
          </div>
          <div>
            <div className="label">{t.item.kun}</div>
            <p className="mt-1 font-kyokasho text-lg text-ink">{k.kun.slice(0, 5).map(kunPlain).join("、") || "—"}</p>
          </div>
        </div>
      )}
      {v && (
        <div>
          <div className="label">{t.item.reading}</div>
          <p className="mt-1 font-kyokasho text-lg text-ink">{v.r}</p>
        </div>
      )}
      <Link to={k ? `/kanji/${k.c}` : `/word/${v!.id}`} target="_blank" className="text-xs text-ink-faint underline-offset-4 hover:text-shu hover:underline sm:col-span-2">
        {t.review.openItem} →
      </Link>
    </div>
  );
}

interface Props {
  items: QuizItem[];
  mode: "lesson" | "review";
  onItemDone: (key: ItemKey, mistakes: number) => void;
  onComplete: (result: { answered: number; correct: number }) => void;
}

export function Quiz({ items, mode, onItemDone, onComplete }: Props) {
  const { t } = useT();
  const autoAudio = useSrs((s) => s.settings.autoAudio);
  const [state, setState] = useState(() => startSession(items));
  const [phase, setPhase] = useState<Phase>({ kind: "ask" });
  const [notice, setNotice] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [info, setInfo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const byKey = useMemo(() => new Map(items.map((i) => [i.key, i])), [items]);

  const cur = state.current;
  const item = cur ? byKey.get(cur.key) : undefined;
  const reading = cur?.kind === "reading";

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    if (!reading) return;
    bind(el, { IMEMode: true });
    return () => unbind(el);
  }, [reading, state.answered]);

  if (!cur || !item) return null;

  const total = totalItems(state);
  const accuracy = state.answered ? Math.round((state.correct / state.answered) * 100) : 100;

  const submit = () => {
    const input = inputRef.current?.value ?? "";
    const outcome = judge(item, cur.kind, input);
    if (outcome === "empty" || outcome === "otherKind") {
      setNotice(outcome === "otherKind" ? t.review.wantMeaning : null);
      setShake((n) => n + 1);
      return;
    }
    const ok = outcome !== "wrong";
    const perfect = ok && !state.mistakes[cur.key] && state.left[cur.key].length === 1;
    setPhase({ kind: "result", ok, outcome, input, perfect });
    setNotice(null);
    if (!ok) setInfo(true);
    if (autoAudio && reading) speak(item.vocab ? item.vocab.r : ok ? normalizeKana(input) : item.readings[0]);
  };

  const advance = () => {
    if (phase.kind !== "result") return;
    const step = applyAnswer(state, phase.ok);
    if (step.finished) onItemDone(step.finished.key, step.finished.mistakes);
    setState(step.state);
    setPhase({ kind: "ask" });
    setInfo(false);
    setShake(0);
    if (!step.state.current) onComplete({ answered: step.state.answered, correct: step.state.correct });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (phase.kind === "ask") submit();
    else advance();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (phase.kind !== "result") return;
    if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      setInfo((v) => !v);
    }
  };

  const answerText = reading
    ? item.kanji
      ? [...item.kanji.on.map((r) => toKatakana(r)), ...item.kanji.kun.slice(0, 4).map(kunPlain)].join("、")
      : item.readings.join("、")
    : item.meanings.join("; ");

  const accent = item.type === "kanji" ? "text-shu" : "text-ai";

  return (
    <div className="mx-auto max-w-3xl">
      {/* progress */}
      <div className="mb-5 flex items-center gap-4 text-xs text-ink-faint">
        <span className="tabular-nums">
          {state.done.length}/{total}
        </span>
        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-shu transition-[width] duration-700" style={{ width: `${(state.done.length / Math.max(total, 1)) * 100}%` }} />
        </div>
        <span className="tabular-nums" title={t.review.accuracy}>
          ○ {accuracy}%
        </span>
        {mode === "review" && !state.wrapping && total - state.done.length > 10 && (
          <button type="button" onClick={() => setState(wrapUp(state))} className="rounded-full border border-ink/15 px-3 py-1 hover:border-ink/50 hover:text-ink">
            {t.review.wrap}
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} className="sheet relative overflow-hidden">
        {/* the item */}
        <div className="relative flex min-h-52 items-center justify-center px-6 py-9 sm:min-h-64">
          <div className={cn("tategaki absolute left-4 top-5 font-mincho text-sm tracking-[0.3em]", accent)}>{item.type === "kanji" ? "漢字" : "語彙"}</div>
          {item.vocab && <div className="absolute right-5 top-5 rounded-sm border border-ink/15 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-ink-faint">N{item.vocab.lv}</div>}
          {item.kanji && <div className="absolute right-5 top-5 rounded-sm border border-ink/15 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-ink-faint">N{item.kanji.lv}</div>}
          <span key={cur.key} lang="ja" className={cn("bleed font-kyokasho leading-none text-ink", displaySize(item.display))}>
            {item.display}
          </span>
          {phase.kind === "result" && (
            <div key={`m${state.answered}`} className="pointer-events-none absolute right-[8%] top-1/2 -translate-y-1/2 opacity-90">
              {phase.ok ? phase.perfect ? <Hanamaru size={150} /> : <Maru size={130} /> : <Batsu size={120} />}
            </div>
          )}
        </div>

        {/* the question */}
        <div
          className={cn(
            "flex items-center justify-center gap-3 py-2.5 text-xs tracking-[0.28em] transition-colors",
            phase.kind === "result" ? (phase.ok ? "bg-matcha text-paper" : "bg-shu text-paper") : reading ? "bg-ink text-paper" : "bg-paper-3 text-ink",
          )}
        >
          <span className="font-mincho text-base tracking-normal">{reading ? "読み" : "意味"}</span>
          <span>{(item.type === "kanji" ? t.item.kanji : t.item.vocab).toUpperCase()}</span>
          <span>·</span>
          <span>{(reading ? t.review.readingQ : t.review.meaningQ).toUpperCase()}</span>
        </div>

        <div className="px-5 pb-6 pt-5 sm:px-10">
          <input
            key={state.answered}
            ref={inputRef}
            readOnly={phase.kind === "result"}
            onKeyDown={onKeyDown}
            onInput={() => notice && setNotice(null)}
            lang={reading ? "ja" : "en"}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={reading ? t.review.typeReading : t.review.typeMeaning}
            aria-label={reading ? t.review.readingQ : t.review.meaningQ}
            className={cn(
              "answer placeholder:text-base placeholder:text-ink-faint/70",
              reading ? "font-kyokasho" : "font-sans",
              shake > 0 && phase.kind === "ask" && "shake",
              phase.kind === "result" && (phase.ok ? "border-matcha! text-matcha" : "border-shu! text-shu line-through decoration-2"),
            )}
            style={shake ? { animationName: shake % 2 ? "shake" : "shake2" } : undefined}
          />

          <div className="mt-3 min-h-10 text-center text-sm" aria-live="polite">
            {notice && <p className="text-kin">{notice}</p>}
            {phase.kind === "result" &&
              (phase.ok ? (
                <p className="text-matcha">
                  {phase.outcome === "close" ? (
                    <>
                      {t.review.accepted} · <span className="text-ink-soft">{t.review.closeNote}</span> <span className="text-ink">{answerText}</span>
                    </>
                  ) : (
                    <>
                      {phase.perfect ? "花丸 · " : ""}
                      {t.review.correct}
                    </>
                  )}
                </p>
              ) : (
                <p className="text-ink-soft">
                  {t.review.answerWas}: <span className="font-kyokasho text-lg text-ink">{answerText}</span>
                </p>
              ))}
          </div>

          {phase.kind === "result" && info && <ItemFacts item={item} />}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {phase.kind === "ask" ? (
              <Button type="submit" tone="ink">
                {t.review.check} <Kbd>↵</Kbd>
              </Button>
            ) : (
              <>
                <Button tone="quiet" onClick={() => setInfo((v) => !v)}>
                  {t.review.info} <Kbd>F</Kbd>
                </Button>
                {!phase.ok && !reading && (
                  <Button tone="ghost" onClick={() => setPhase({ ...phase, ok: true, outcome: "close" })}>
                    {t.review.typo}
                  </Button>
                )}
                <Button type="submit" tone={phase.ok ? "ink" : "shu"}>
                  {t.review.continue} <Kbd>↵</Kbd>
                </Button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
