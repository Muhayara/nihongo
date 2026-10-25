import { Link } from "react-router";
import { toKatakana } from "wanakana";
import { useStrokes, type Dataset } from "@/data/load";
import type { Kanji, Vocab } from "@/data/types";
import { useT } from "@/lib/i18n";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/ui";
import { STAGES, stageOf, type Stage } from "@/srs/scheduler";
import { useSrs } from "@/srs/store";
import { StrokeOrder } from "./ink";

export const STAGE_TONE: Record<Stage, string> = {
  seed: "bg-ink/10 text-ink-soft",
  sprout: "bg-matcha/15 text-matcha",
  leaf: "bg-matcha/30 text-matcha",
  flower: "bg-shu/15 text-shu",
  fruit: "bg-kin/20 text-kin",
};

export function StageBadge({ stage }: { stage: Stage | null }) {
  const { t, lang } = useT();
  if (!stage) return <span className="text-[10px] tracking-[0.14em] text-ink-faint">{t.item.notLearned}</span>;
  const info = STAGES.find((s) => s.id === stage)!;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]", STAGE_TONE[stage])}>
      <span className="font-mincho">{info.jp}</span>
      {lang === "id" ? info.id_ : info.en}
    </span>
  );
}

export function LevelTag({ lv }: { lv: number }) {
  return <span className="rounded-sm border border-shu/40 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-shu">N{lv}</span>;
}

function SpeakButton({ text, label }: { text: string; label?: string }) {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1 text-xs text-ink-soft transition-colors hover:border-shu hover:text-shu"
      aria-label={`${t.item.listen}: ${text}`}
    >
      <span aria-hidden>♪</span>
      {label ?? t.item.listen}
    </button>
  );
}

/** Kun'yomi like "か.つ": stem in ink, okurigana faded. */
function Kun({ reading }: { reading: string }) {
  const [stem, oku] = reading.replace(/^-|-$/g, "").split(".");
  return (
    <span>
      {reading.startsWith("-") && <span className="text-ink-faint">‐</span>}
      {stem}
      {oku && <span className="text-ink-faint">{oku}</span>}
      {reading.endsWith("-") && <span className="text-ink-faint">‐</span>}
    </span>
  );
}

export function KanjiStudy({ k, data, compact = false }: { k: Kanji; data: Dataset; compact?: boolean }) {
  const { t } = useT();
  const cards = useSrs((s) => s.cards);
  const examples = (data.vocabByKanji.get(k.c) ?? []).slice().sort((a, b) => b.lv - a.lv || a.w.length - b.w.length).slice(0, compact ? 4 : 10);
  const firstKun = k.kun[0]?.replace(/^-|-$/g, "").replace(".", "");
  return (
    <div className="grid gap-8 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-3">
        <div className="sheet p-3">
          <StrokeOrder char={k.c} size={compact ? 200 : 250} />
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <SpeakButton text={examples[0]?.w ?? firstKun ?? k.c} />
          {!compact && (
            <Link to={`/write/${k.c}`} className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1 text-xs text-ink-soft hover:border-shu hover:text-shu">
              筆 {t.item.practise}
            </Link>
          )}
        </div>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-faint">
          <LevelTag lv={k.lv} />
          <span>
            {k.s} {t.item.strokes}
          </span>
          {k.g && (
            <span>
              · {t.item.grade} {k.g}
            </span>
          )}
          {k.f < 9999 && (
            <span>
              · {t.item.freq} #{k.f}
            </span>
          )}
        </div>
        <h2 className="mt-3 font-mincho text-3xl font-semibold leading-tight text-ink sm:text-4xl">{k.m.slice(0, 4).join(", ")}</h2>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="label">{t.item.on}</dt>
            <dd className="mt-1 font-kyokasho text-2xl text-ai">{k.on.length ? k.on.map((r) => toKatakana(r)).join("、") : "—"}</dd>
          </div>
          <div>
            <dt className="label">{t.item.kun}</dt>
            <dd className="mt-1 font-kyokasho text-2xl text-ink">
              {k.kun.length
                ? k.kun.slice(0, 6).map((r, i) => (
                    <span key={r}>
                      {i > 0 && "、"}
                      <Kun reading={r} />
                    </span>
                  ))
                : "—"}
            </dd>
          </div>
        </dl>
        {!compact && <ComponentsRow char={k.c} data={data} />}
        <div className="mt-6">
          <div className="label">{t.item.examples}</div>
          {examples.length ? (
            <ul className="mt-2 divide-y divide-ink/10">
              {examples.map((v) => (
                <li key={v.id} className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 sm:flex-nowrap sm:items-center">
                  <span className="shrink-0 font-kyokasho text-xl text-ink sm:min-w-20">{v.w}</span>
                  <span className="shrink-0 font-kyokasho text-sm text-ink-soft sm:min-w-24">{v.r}</span>
                  <span className="w-full min-w-0 truncate text-sm text-ink-faint sm:w-auto sm:flex-1">{v.m}</span>
                  <span className="hidden shrink-0 sm:inline">
                    <StageBadge stage={stageOf(cards[`v:${v.id}`])} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-faint">{t.item.noExamples}</p>
          )}
        </div>
        <p className="mt-6 text-[11px] text-ink-faint">{t.item.meaningsEnglish}</p>
      </div>
    </div>
  );
}

function ComponentsRow({ char, data }: { char: string; data: Dataset }) {
  const { t } = useT();
  const strokes = useStrokes(char);
  const parts = strokes?.p.filter((p) => p.e !== char);
  if (!parts?.length) return null;
  return (
    <div className="mt-6">
      <div className="label">{t.item.madeOf}</div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {parts.map((p) => {
          const known = data.kanjiByChar.get(p.e);
          const inner = (
            <>
              <span className="font-kyokasho text-xl text-ink">{p.e}</span>
              <span className="text-[11px] text-ink-faint">{known ? known.m[0] : p.r ? t.item.radical : ""}</span>
            </>
          );
          return (
            <li key={p.e}>
              {known ? (
                <Link to={`/kanji/${p.e}`} className="flex items-center gap-2 rounded-sm border border-ink/15 px-2.5 py-1 hover:border-shu">
                  {inner}
                </Link>
              ) : (
                <span className={cn("flex items-center gap-2 rounded-sm border px-2.5 py-1", p.r ? "border-shu/40" : "border-ink/10")}>{inner}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function VocabStudy({ v, data }: { v: Vocab; data: Dataset }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex items-center gap-2 text-[11px] text-ink-faint">
        <LevelTag lv={v.lv} />
        <span>{t.item.vocab}</span>
      </div>
      <ruby className="mt-6 font-kyokasho text-6xl text-ink sm:text-7xl" style={{ rubyPosition: "over" }}>
        {v.w}
        {v.r !== v.w && <rt className="pb-2 text-lg tracking-[0.2em] text-ink-soft">{v.r}</rt>}
      </ruby>
      <p className="mt-6 max-w-lg font-mincho text-2xl text-ink">{v.m}</p>
      <div className="mt-5">
        <SpeakButton text={v.r} />
      </div>
      {v.k.length > 0 && (
        <ul className="mt-8 flex flex-wrap justify-center gap-3">
          {v.k.map((c) => {
            const k = data.kanjiByChar.get(c);
            return (
              <li key={c}>
                <Link to={`/kanji/${c}`} className="sheet flex flex-col items-center px-4 py-3 transition-colors hover:border-shu">
                  <span className="font-kyokasho text-3xl text-ink">{c}</span>
                  <span className="mt-1 text-[11px] text-ink-faint">{k?.m[0]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-[11px] text-ink-faint">{t.item.meaningsEnglish}</p>
    </div>
  );
}
