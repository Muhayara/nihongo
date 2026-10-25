import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toKatakana } from "wanakana";
import { Hanko, Petals, StrokeOrder } from "@/components/ink";
import { Button, PageTitle } from "@/components/ui";
import { WritingPad, type StrokeResult } from "@/components/WritingPad";
import { useData } from "@/data/context";
import { isKanaChar, romajiOf } from "@/data/kana";
import { useStrokes } from "@/data/load";
import { kunPlain } from "@/lib/answer";
import { searchCharacters } from "@/lib/search";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/ui";
import { useSrs } from "@/srs/store";

export default function Write() {
  const { char } = useParams();
  const data = useData();
  const navigate = useNavigate();
  const cards = useSrs((s) => s.cards);

  const learned = useMemo(() => data.kanji.filter((k) => cards[`k:${k.c}`]), [data, cards]);

  useEffect(() => {
    if (char) return;
    const pool = learned.length ? learned : data.kanji.filter((k) => k.lv === 5);
    navigate(`/write/${pool[Math.floor(Math.random() * pool.length)].c}`, { replace: true });
  }, [char, learned, data, navigate]);

  if (!char) return null;
  return <Session key={char} char={char} />;
}

function Session({ char }: { char: string }) {
  const data = useData();
  const { t } = useT();
  const navigate = useNavigate();
  const cards = useSrs((s) => s.cards);
  const writing = useSrs((s) => s.writing);
  const logWriting = useSrs((s) => s.logWriting);
  const strokes = useStrokes(char);
  const k = data.kanjiByChar.get(char);
  const kana = isKanaChar(char);
  const times = writing[char] ?? 0;

  const [guide, setGuide] = useState(times < 2);
  const [hint, setHint] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: "warn" | "miss"; text: string } | null>(null);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const [picker, setPicker] = useState("");
  const hits = useMemo(() => searchCharacters(picker, data, 12), [picker, data]);

  const learned = useMemo(
    () =>
      data.kanji
        .filter((x) => cards[`k:${x.c}`] && x.c !== char)
        .sort((a, b) => (writing[a.c] ?? 0) - (writing[b.c] ?? 0))
        .slice(0, 36),
    [data, cards, writing, char],
  );

  const another = () => {
    const pool = learned.length ? learned : data.kanji.filter((x) => x.lv === 5 && x.c !== char);
    // Favour the least-written ones.
    const pick = pool[Math.floor(Math.random() * Math.min(pool.length, 8))];
    navigate(`/write/${pick.c}`);
  };

  const onStroke = (result: StrokeResult) => {
    if (result === "ok") setFeedback(null);
    else {
      setMisses((m) => m + 1);
      setFeedback(result === "direction" ? { tone: "warn", text: t.write.wrongDir } : { tone: "miss", text: t.write.tryAgain });
    }
  };

  const onComplete = () => {
    setDone(true);
    logWriting(char);
  };

  const restart = () => {
    setResetKey((r) => r + 1);
    setDone(false);
    setMisses(0);
    setFeedback(null);
    setHint(0);
  };

  const total = strokes?.s.length ?? 0;

  return (
    <div>
      <PageTitle jp="書道" title={t.write.title} intro={t.write.intro} />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,32rem)_1fr]">
        <div>
          <div className="sheet relative overflow-hidden p-3">
            {strokes ? (
              <WritingPad
                strokes={strokes}
                guide={guide}
                hintRequested={hint}
                resetKey={resetKey}
                onStroke={onStroke}
                onComplete={onComplete}
              />
            ) : (
              <div className="aspect-square animate-pulse bg-ink/5" />
            )}
            {done && (
              <>
                {misses === 0 && <Petals count={14} />}
                {/* A calligrapher's seal in the corner of the finished sheet. */}
                <div className="pointer-events-none absolute bottom-[7%] right-[7%]">
                  <Hanko text={misses === 0 ? "優" : "良"} size={84} />
                </div>
              </>
            )}
          </div>
          {done ? (
            <div className="rise mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <div className="mr-auto">
                <p className="font-mincho text-2xl text-ink">{misses === 0 ? t.write.perfect : t.write.done}</p>
                <p className="text-xs text-ink-faint">
                  {Math.max(total - misses, 0)}/{total} {t.write.firstTry}
                </p>
              </div>
              <Button tone="ghost" onClick={restart}>
                {t.write.again}
              </Button>
              <Button onClick={another}>{t.write.another} →</Button>
            </div>
          ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button tone={guide ? "ink" : "ghost"} onClick={() => setGuide((g) => !g)} aria-pressed={guide}>
              {t.write.ghost}
            </Button>
            <Button tone="ghost" onClick={() => setHint((h) => h + 1)} disabled={done}>
              {t.write.hint}
            </Button>
            <Button tone="quiet" onClick={restart}>
              ↺ {t.write.clear}
            </Button>
            <p
              aria-live="polite"
              className={cn("ml-auto text-sm", feedback?.tone === "warn" ? "text-kin" : "text-shu", !feedback && "opacity-0")}
            >
              {feedback?.text ?? "·"}
            </p>
          </div>
          )}
        </div>

        <aside className="space-y-8">
          <div className="flex items-start gap-6">
            <div className="sheet shrink-0 p-2">
              <StrokeOrder key={`${char}-${resetKey}`} char={char} size={132} speed={0.45} />
            </div>
            <div className="min-w-0">
              {k ? (
                <>
                  <div className="font-mincho text-2xl text-ink">{k.m.slice(0, 3).join(", ")}</div>
                  <div lang="ja" className="mt-2 font-kyokasho text-base text-ink-soft">
                    <span className="text-ai">{k.on.slice(0, 3).map((r) => toKatakana(r)).join("、")}</span>
                    {k.on.length > 0 && k.kun.length > 0 && " · "}
                    {k.kun.slice(0, 3).map(kunPlain).join("、")}
                  </div>
                  <div className="mt-3 text-xs text-ink-faint">
                    N{k.lv} · {k.s} {t.item.strokes} ·{" "}
                    <Link to={`/kanji/${k.c}`} className="hover:text-shu">
                      {t.review.openItem} →
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mincho text-2xl text-ink">{kana ? romajiOf(char) : char}</div>
                  <div className="mt-3 text-xs text-ink-faint">
                    {total} {t.item.strokes} ·{" "}
                    <Link to="/kana" className="hover:text-shu">
                      かな →
                    </Link>
                  </div>
                </>
              )}
              <div className="mt-3 text-xs text-ink-faint">
                {t.write.written} <span className="text-ink">{times}</span>×
              </div>
            </div>
          </div>

          <div>
            <div className="label mb-3">{t.write.learnedOnly}</div>
            {learned.length ? (
              <ul lang="ja" className="flex flex-wrap gap-1.5">
                {learned.map((x) => (
                  <li key={x.c}>
                    <Link
                      to={`/write/${x.c}`}
                      className="grid size-10 place-items-center rounded-sm border border-ink/10 font-kyokasho text-xl text-ink hover:border-shu hover:text-shu"
                      title={x.m[0]}
                    >
                      {x.c}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-faint">{t.write.noneLearned}</p>
            )}
          </div>

          <div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (hits[0]) navigate(`/write/${hits[0].char}`);
              }}
              className="flex gap-2"
              role="search"
            >
              <input
                value={picker}
                onChange={(e) => setPicker(e.target.value)}
                placeholder={t.write.pickPlaceholder}
                aria-label={t.write.pickPlaceholder}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                size={1}
                className="w-0 min-w-0 flex-1 rounded-sm border border-ink/15 bg-transparent px-3 py-2 text-base outline-none placeholder:text-sm placeholder:text-ink-faint focus:border-ink/50"
              />
              <Button type="submit" tone="ghost" disabled={!hits.length}>
                {t.write.pick}
              </Button>
            </form>
            {picker.trim() ? (
              hits.length ? (
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t.write.results}>
                  {hits.map((h, i) => (
                    <li key={h.char}>
                      <Link
                        to={`/write/${h.char}`}
                        className={cn(
                          "flex max-w-44 items-center gap-2 rounded-sm border px-2.5 py-1.5 transition-colors hover:border-shu",
                          i === 0 ? "border-ink/40" : "border-ink/10",
                        )}
                      >
                        <span lang="ja" className="font-kyokasho text-xl leading-none text-ink">
                          {h.char}
                        </span>
                        <span className="min-w-0 truncate text-[11px] text-ink-faint">
                          {h.kind === "kanji" ? h.label : `${h.label} · ${h.kind === "hiragana" ? "Hiragana" : "Katakana"}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-ink-faint">{t.write.noMatch}</p>
              )
            ) : (
              <p className="mt-2 text-[11px] text-ink-faint">{t.write.searchHint}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
