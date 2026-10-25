import { useDeferredValue, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { isRomaji, toHiragana } from "wanakana";
import { LevelTag, StageBadge } from "@/components/items";
import { PageTitle, Segmented } from "@/components/ui";
import { useData } from "@/data/context";
import { LEVELS, type Kanji, type Level, type Vocab } from "@/data/types";
import { normalizeKana } from "@/lib/answer";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/ui";
import { stageOf, type Stage } from "@/srs/scheduler";
import { useSrs } from "@/srs/store";

const INK: Record<Stage | "none", string> = {
  none: "text-ink/25",
  seed: "text-ink/45",
  sprout: "text-ink/65",
  leaf: "text-ink/85",
  flower: "text-ink",
  fruit: "text-ink",
};

function matcher(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const kana = isRomaji(q) ? normalizeKana(toHiragana(q)) : normalizeKana(q);
  const chars = new Set([...q].filter((c) => /\p{Script=Han}/u.test(c)));
  return {
    kanji: (k: Kanji) =>
      chars.size
        ? chars.has(k.c)
        : k.m.some((m) => m.toLowerCase().includes(q)) || (!!kana && [...k.on, ...k.kun].some((r) => normalizeKana(r.replace(/[.-]/g, "")).startsWith(kana))),
    vocab: (v: Vocab) => v.w.includes(q) || v.m.toLowerCase().includes(q) || (!!kana && v.r.startsWith(kana)),
  };
}

export default function Browse() {
  const data = useData();
  const { t } = useT();
  const cards = useSrs((s) => s.cards);
  const [params, setParams] = useSearchParams();
  const level = (Number(params.get("level")) || 0) as Level | 0;
  const tab = params.get("tab") === "words" ? "words" : "kanji";
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const [limit, setLimit] = useState(120);

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setLimit(120);
  };

  const m = useMemo(() => matcher(deferred), [deferred]);
  const kanji = useMemo(() => data.kanji.filter((k) => (!level || k.lv === level) && (!m || m.kanji(k))), [data, level, m]);
  const words = useMemo(() => data.vocab.filter((v) => (!level || v.lv === level) && (!m || m.vocab(v))), [data, level, m]);

  return (
    <div>
      <PageTitle jp="漢字の壁" title={t.browse.title} intro={t.browse.intro} />

      <div className="sticky top-[57px] z-30 -mx-4 mb-8 flex flex-wrap items-center gap-3 border-b border-ink/10 bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="relative min-w-0 flex-1 basis-56">
          <input
            type="text"
            role="searchbox"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder={t.browse.search}
            aria-label={t.browse.search}
            className="w-full rounded-sm border border-ink/15 bg-transparent py-2 pl-3 pr-9 text-sm outline-none placeholder:text-ink-faint focus:border-ink/50"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 px-1 text-ink-faint hover:text-shu" aria-label="Clear">
              ✕
            </button>
          )}
        </div>
        <Segmented
          label="Level"
          value={level}
          onChange={(v) => set("level", v ? String(v) : null)}
          options={[{ value: 0 as Level | 0, label: t.browse.all }, ...LEVELS.map((lv) => ({ value: lv as Level | 0, label: `N${lv}` }))]}
        />
        <Segmented
          label="Type"
          value={tab}
          onChange={(v) => set("tab", v === "words" ? "words" : null)}
          options={[
            { value: "kanji", label: `${t.browse.kanji} · ${kanji.length}` },
            { value: "words", label: `${t.browse.words} · ${words.length}` },
          ]}
        />
      </div>

      {tab === "kanji" ? (
        <div className="space-y-12">
          {LEVELS.filter((lv) => !level || lv === level).map((lv) => {
            const list = kanji.filter((k) => k.lv === lv);
            if (!list.length) return null;
            const learned = list.filter((k) => cards[`k:${k.c}`]).length;
            return (
              <section key={lv}>
                <h2 className="mb-4 flex items-baseline gap-3 border-b border-ink/10 pb-2">
                  <span className="font-mincho text-2xl font-bold text-ink">N{lv}</span>
                  <span className="text-xs text-ink-faint">
                    {learned}/{list.length}
                  </span>
                </h2>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(3.4rem,1fr))] gap-1.5">
                  {list.map((k) => {
                    const stage = stageOf(cards[`k:${k.c}`]);
                    return (
                      <li key={k.c}>
                        <Link
                          to={`/kanji/${k.c}`}
                          lang="ja"
                          className={cn(
                            "group relative flex aspect-square flex-col items-center justify-center rounded-[2px] border border-transparent transition-colors hover:border-ink/20 hover:bg-paper-2",
                            INK[stage ?? "none"],
                          )}
                        >
                          <span className="font-kyokasho text-[1.7rem] leading-none group-hover:text-shu">{k.c}</span>
                          <span className="mt-1 w-full truncate px-1 text-center font-sans text-[9px] text-ink-faint opacity-0 transition-opacity group-hover:opacity-100">
                            {k.m[0]}
                          </span>
                          {(stage === "flower" || stage === "fruit") && (
                            <span className={cn("absolute right-1 top-1 size-1.5 rounded-full", stage === "fruit" ? "bg-kin" : "bg-shu")} />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {!kanji.length && <p className="py-16 text-center text-sm text-ink-faint">∅</p>}
        </div>
      ) : (
        <div>
          <ul className="divide-y divide-ink/10">
            {words.slice(0, limit).map((v) => (
              <li key={v.id}>
                <Link
                  to={`/word/${v.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 py-2.5 hover:bg-paper-2 sm:grid-cols-[minmax(5rem,9rem)_minmax(5rem,9rem)_minmax(0,1fr)_auto] sm:px-2"
                >
                  <span className="flex min-w-0 items-baseline gap-2 sm:contents">
                    <span lang="ja" className="truncate font-kyokasho text-xl text-ink">
                      {v.w}
                    </span>
                    <span lang="ja" className="truncate font-kyokasho text-sm text-ink-soft">
                      {v.r}
                    </span>
                  </span>
                  <span className="col-span-2 row-start-2 truncate text-sm text-ink-faint sm:col-span-1 sm:row-start-auto">{v.m}</span>
                  <span className="col-start-2 row-start-1 flex items-center gap-2 sm:col-start-auto sm:row-start-auto">
                    <span className="hidden sm:inline">
                      <StageBadge stage={stageOf(cards[`v:${v.id}`])} />
                    </span>
                    <LevelTag lv={v.lv} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {words.length > limit && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => setLimit((l) => l + 240)} className="rounded-full border border-ink/15 px-5 py-2 text-sm text-ink-soft hover:border-ink/50">
                + {Math.min(240, words.length - limit)} / {words.length - limit}
              </button>
            </div>
          )}
          {!words.length && <p className="py-16 text-center text-sm text-ink-faint">∅</p>}
        </div>
      )}
    </div>
  );
}
